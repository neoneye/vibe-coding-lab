use std::collections::HashMap;

use crate::limiter::Limiter;
use crate::node::{flush, Cell, Clock, Ctx, Dsp, KeyEvent, LoopData, Pattern, SampleData, SongData, MAX_TRACKS};
use crate::nodes::{make_node, TYPE_DESK, TYPE_DRUMS, TYPE_DRUM_VOICE, TYPE_OUTPUT, TYPE_SEQ};

pub const MAX_FRAMES: usize = 4096;
pub const MAX_VOICES: usize = 16;
const MAX_SLOTS: usize = 16;
/// Key events kept between two blocks (extras are dropped: no allocation while running).
pub const MAX_EVENTS: usize = 256;
/// Shortest loop accepted by `set_loops` (bounds the sequencer's wraps per sample).
const MIN_LOOP_BEATS: f32 = 1.0 / 16.0;
const MAX_LOOP_BEATS: f32 = 1024.0;
const CROSSFADE_MS: f32 = 20.0;
const MAX_BAD: usize = 8;
/// Stats floats: [0] master peak, [1] flagged-node count, [2..2+MAX_BAD] flagged ids,
/// [2+MAX_BAD] the tapped node's readout (−1 when none).
pub const STATS_LEN: usize = 3 + MAX_BAD;
const STAT_READOUT: usize = 2 + MAX_BAD;
/// Corner of the master-bus DC blocker (one-pole high-pass before the limiter).
const DC_BLOCK_HZ: f32 = 5.0;

/// (source id, output). An output of `VOICE_LINK` or more reads a range of the source's voices:
/// `VOICE_LINK * (first + 1) + output` gives consumer voice v the source's voice first + v (Get
/// Track takes its tracks from a Tracker this way).
type Link = Option<(u32, usize)>;
pub const VOICE_LINK: usize = 64;
/// (position of the source entry, index into its `outs` as seen from voice 0)
type Resolved = Option<(usize, usize)>;

struct Slot {
    cur: Link,
    cur_r: Resolved,
    /// Voice count of `cur`'s source when it was linked: the read rule uses it, so a source
    /// changing its voice count under an unchanged link crossfades like a rewire.
    cur_sv: usize,
    /// Consumer voices below this read `cur`; the others read nothing from it. A rewire
    /// sets it to the node's live voice count, so voices draining at that moment keep only
    /// what they read before and fade out (a mono source broadcast into them would
    /// otherwise start a note there).
    cur_n: usize,
    /// Sources being faded out, with their weight at the start of the fade (weights sum
    /// to 1 together with the incoming source's 0), the voice count they are read with,
    /// and the consumer voices that read them (below that count: the `cur_n` they had,
    /// capped at the voices the node ran then, so a voice the node just gained gets
    /// nothing from them). Rewiring mid-fade keeps the blend.
    olds: Vec<(Link, Resolved, f32, usize, usize)>,
    /// The node glides this slot itself when a source is plugged into it while empty
    /// (`Dsp::glides_on_plug`): the engine then takes the source in at full weight.
    own_plug: bool,
    /// 0..1; 1 = crossfade finished.
    fade: f32,
}

struct Entry {
    id: u32,
    code: u32,
    /// 1..=MAX_VOICES, the count the graph asks for.
    voices: usize,
    /// Voices running: `voices` plus removed voices still draining (fading out over
    /// CROSSFADE_MS). Consumers read up to `run`; `process` lowers it once a draining voice
    /// is silent, and buffers past it are freed by the next `set_voices` (never in `process`).
    run: usize,
    /// outputs per voice
    nout: usize,
    /// One instance per voice, or one for all voices when `shared`; empty for an absent type.
    dsps: Vec<Box<dyn Dsp>>,
    shared: bool,
    /// Voice-major: `outs[v * nout + o]`.
    outs: Vec<Vec<f32>>,
    /// A 1-voice node whose outputs reach every voice of a polyphonic consumer (the mono
    /// broadcast rule). False for the Drum Machine and the Step Sequencer: a poly node reads it on voice 0 only, so
    /// a merge downstream sums it once, at any voice count.
    broadcast: bool,
    slots: Vec<Slot>,
    /// Voice-major: `inbufs[v * slots.len() + k]`.
    inbufs: Vec<Vec<f32>>,
    /// Output gain of each voice, 0..1. It ramps up to 1 for voices below `voices` (voices
    /// added to an existing node fade in: a mono source broadcast into them would otherwise
    /// step in) and down to 0 for draining voices (`voices..run`).
    vfade: [f32; MAX_VOICES],
}

/// How consumer voice `v` (of `cv` running) reads a slot whose source had `sv` voices
/// when linked (the source may run fewer now: voices it no longer has read as silence).
/// A mono source reaches every voice when `broadcast`, else voice 0 only.
enum Read {
    Voice(usize),
    Sum,
    Silence,
}

#[inline]
fn read_rule(sv: usize, cv: usize, v: usize, broadcast: bool) -> Read {
    if sv == cv {
        Read::Voice(v)
    } else if sv == 1 {
        if broadcast || v == 0 {
            Read::Voice(0)
        } else {
            Read::Silence
        }
    } else if cv == 1 {
        Read::Sum
    } else if v < sv {
        Read::Voice(v)
    } else {
        Read::Silence
    }
}

/// Fills `buf` with consumer voice `v` of a settled slot read with source voice count `sv`.
fn read_block(left: &[Entry], r: Resolved, sv: usize, cv: usize, v: usize, buf: &mut [f32]) {
    let n = buf.len();
    let Some((p, o)) = r else {
        buf.fill(0.0);
        return;
    };
    let s = &left[p];
    match read_rule(sv, cv, v, s.broadcast) {
        Read::Voice(u) if u * s.nout + o < s.run * s.nout => buf.copy_from_slice(&s.outs[u * s.nout + o][..n]),
        Read::Sum => {
            buf.copy_from_slice(&s.outs[o][..n]);
            for u in 1..sv.min(s.run) {
                for (d, x) in buf.iter_mut().zip(&s.outs[u * s.nout + o][..n]) {
                    *d += *x;
                }
            }
        }
        Read::Voice(_) | Read::Silence => buf.fill(0.0),
    }
}

/// Sample `k` of consumer voice `v` of a slot source (used while a crossfade runs).
#[inline]
fn read_sample(left: &[Entry], r: Resolved, sv: usize, cv: usize, v: usize, k: usize) -> f32 {
    let Some((p, o)) = r else { return 0.0 };
    let s = &left[p];
    match read_rule(sv, cv, v, s.broadcast) {
        Read::Voice(u) if u * s.nout + o < s.run * s.nout => s.outs[u * s.nout + o][k],
        Read::Sum => (0..sv.min(s.run)).map(|u| s.outs[u * s.nout + o][k]).sum(),
        Read::Voice(_) | Read::Silence => 0.0,
    }
}

/// The plain output and the first voice of a link's output number.
fn split_output(o: usize) -> (usize, Option<usize>) {
    if o < VOICE_LINK {
        (o, None)
    } else {
        (o % VOICE_LINK, Some(o / VOICE_LINK - 1))
    }
}

/// Index into a source's `outs` for output `o`, if it has that output (and that voice).
fn out_index(o: usize, nout: usize, voices: usize) -> Option<usize> {
    let (o, first) = split_output(o);
    (o < nout && first.map_or(true, |f| f < voices)).then(|| first.unwrap_or(0) * nout + o)
}

pub struct Engine {
    sr: f32,
    ctx: Ctx,
    entries: Vec<Entry>,
    limiter: Limiter,
    /// DC blocker: pole and the previous input/output sample.
    dc_r: f32,
    dc_x1: [f32; 2],
    dc_y1: [f32; 2],
    /// Left and right. Output nodes play on both; only a Desk makes them differ.
    out: [Vec<f32>; 2],
    tap_sel: Option<(u32, usize)>,
    tap_buf: Vec<f32>,
    tap_len: usize,
    stats: Vec<f32>,
}

fn rd(b: &[f32], pos: &mut usize) -> Option<f32> {
    let v = *b.get(*pos)?;
    *pos += 1;
    Some(v)
}

struct Decoded {
    id: u32,
    code: u32,
    voices: usize,
    params: Vec<f32>,
    links: Vec<Link>,
}

fn decode(buf: &[f32]) -> Option<Vec<Decoded>> {
    let mut p = 0;
    if rd(buf, &mut p)? != 2.0 {
        return None;
    }
    let n = rd(buf, &mut p)? as usize;
    let mut v = Vec::new();
    for _ in 0..n {
        let id = rd(buf, &mut p)?;
        let code = rd(buf, &mut p)?;
        let voices = rd(buf, &mut p)?;
        let pc = rd(buf, &mut p)? as usize;
        if id < 0.0 || code < 0.0 || !(voices >= 1.0) || pc > buf.len() {
            return None;
        }
        let voices = (voices as usize).min(MAX_VOICES);
        let mut params = Vec::with_capacity(pc);
        for _ in 0..pc {
            params.push(rd(buf, &mut p)?);
        }
        let sc = rd(buf, &mut p)? as usize;
        if sc > buf.len() {
            return None;
        }
        let mut links = Vec::with_capacity(sc);
        for _ in 0..sc {
            let s = rd(buf, &mut p)?;
            let o = rd(buf, &mut p)?;
            links.push(if s < 0.0 || o < 0.0 { None } else { Some((s as u32, o as usize)) });
        }
        v.push(Decoded { id: id as u32, code: code as u32, voices, params, links });
    }
    Some(v)
}

/// Decodes a loops buffer `[1, count, per loop: beats, noteCount, (start, length, note,
/// velocity) × noteCount]`; `None` when malformed (see `LoopData` for the rules).
fn decode_loops(buf: &[f32]) -> Option<Vec<LoopData>> {
    let mut p = 0;
    if rd(buf, &mut p)? != 1.0 {
        return None;
    }
    let count = rd(buf, &mut p)?;
    if !(count >= 0.0) || count as usize > buf.len() {
        return None;
    }
    let mut loops = Vec::with_capacity(count as usize);
    for _ in 0..count as usize {
        let beats = rd(buf, &mut p)?;
        let nc = rd(buf, &mut p)?;
        if !(MIN_LOOP_BEATS..=MAX_LOOP_BEATS).contains(&beats) || !(nc >= 0.0) || nc as usize > buf.len() {
            return None;
        }
        let mut notes = Vec::with_capacity(nc as usize);
        for _ in 0..nc as usize {
            let (start, len, note, vel) = (rd(buf, &mut p)?, rd(buf, &mut p)?, rd(buf, &mut p)?, rd(buf, &mut p)?);
            let ok = (0.0..beats).contains(&start)
                && len > 0.0
                && len <= beats
                && (0.0..=127.0).contains(&note)
                && note.fract() == 0.0
                && vel.is_finite();
            if !ok {
                return None;
            }
            notes.push((start, len, note as u8, vel.clamp(0.0, 1.0)));
        }
        // stable insertion sort by start (chord notes keep their order); the page sends
        // sorted data, so this is one pass, and it keeps std's large sort out of the wasm
        for i in 1..notes.len() {
            let mut j = i;
            while j > 0 && notes[j - 1].0 > notes[j].0 {
                notes.swap(j - 1, j);
                j -= 1;
            }
        }
        loops.push(LoopData { beats, notes });
    }
    if p != buf.len() {
        return None;
    }
    Some(loops)
}

const MAX_ROWS: usize = 128;
const MAX_PATTERNS: usize = 256;
const MAX_ORDER: usize = 256;

/// Decodes a song buffer `[1, restart, orderLen, ...order, patternCount, per pattern: rows, then
/// rows × 16 cells of two floats (note + 128·inst + 4096·vol, fx + 16·param), 32 instrument
/// volumes]`; `None` when malformed (see `SongData` for what holds afterwards).
fn decode_song(buf: &[f32]) -> Option<SongData> {
    let mut p = 0;
    let int = |p: &mut usize, max: usize| -> Option<usize> {
        let v = rd(buf, p)?;
        (v >= 0.0 && v <= max as f32).then_some(v as usize)
    };
    if int(&mut p, 1)? != 1 {
        return None;
    }
    let restart = int(&mut p, MAX_ORDER)?;
    let n = int(&mut p, MAX_ORDER)?;
    let mut order = Vec::with_capacity(n);
    for _ in 0..n {
        order.push(int(&mut p, MAX_PATTERNS)? as u16);
    }
    let count = int(&mut p, MAX_PATTERNS)?;
    let mut patterns = Vec::with_capacity(count);
    for _ in 0..count {
        let rows = int(&mut p, MAX_ROWS)?;
        if rows == 0 || p + rows * MAX_TRACKS * 2 > buf.len() {
            return None;
        }
        let mut cells = Vec::with_capacity(rows * MAX_TRACKS);
        for _ in 0..rows * MAX_TRACKS {
            let a = int(&mut p, (1 << 19) - 1)?;
            let b = int(&mut p, (1 << 12) - 1)?;
            cells.push(Cell {
                note: (a & 127) as u8,
                inst: (a >> 7 & 31) as u8,
                vol: (a >> 12).min(65) as u8,
                fx: (b & 15) as u8,
                param: (b >> 4) as u8,
            });
        }
        patterns.push(Pattern { rows, cells });
    }
    let mut volumes = [0.0; 32];
    for v in volumes.iter_mut() {
        *v = int(&mut p, 64)? as f32;
    }
    let ok = p == buf.len() && restart < order.len() && order.iter().all(|&o| (o as usize) < patterns.len());
    ok.then_some(SongData { order, restart, patterns, volumes })
}

/// Decodes a sample bank `[1, count, per sample: number, rate, loopStart, loopLen, length,
/// ...samples]`; `None` when malformed.
fn decode_bank(buf: &[f32]) -> Option<Vec<SampleData>> {
    let mut p = 0;
    if rd(buf, &mut p)? != 1.0 {
        return None;
    }
    let count = rd(buf, &mut p)?;
    if !(0.0..=31.0).contains(&count) {
        return None;
    }
    let mut bank = Vec::with_capacity(count as usize);
    for _ in 0..count as usize {
        let (number, rate) = (rd(buf, &mut p)?, rd(buf, &mut p)?);
        let (start, len, n) = (rd(buf, &mut p)?, rd(buf, &mut p)?, rd(buf, &mut p)?);
        let ok = (1.0..=31.0).contains(&number) && (100.0..=400_000.0).contains(&rate) && start >= 0.0 && len >= 0.0 && n >= 0.0;
        if !ok || start + len > n || n as usize > buf.len() - p {
            return None;
        }
        let pcm = buf[p..p + n as usize].iter().map(|x| if x.is_finite() { x.clamp(-1.0, 1.0) } else { 0.0 }).collect();
        p += n as usize;
        bank.push(SampleData { number: number as u32, rate, loop_start: start as usize, loop_len: len as usize, pcm });
    }
    (p == buf.len()).then_some(bank)
}

/// Replaces (or adds) the value stored under `id`.
fn store<T>(list: &mut Vec<(u32, T)>, id: u32, value: T) {
    match list.iter_mut().find(|(i, _)| *i == id) {
        Some(e) => e.1 = value,
        None => list.push((id, value)),
    }
}

impl Engine {
    pub fn new(sr: f32) -> Engine {
        Engine {
            sr,
            ctx: Ctx {
                sr,
                events: Vec::with_capacity(MAX_EVENTS),
                loops: Vec::new(),
                loops_gen: 0,
                mic: vec![0.0; MAX_FRAMES],
                songs: Vec::new(),
                banks: Vec::new(),
                clock: Default::default(),
            },
            entries: Vec::new(),
            limiter: Limiter::new(sr),
            dc_r: (-2.0 * std::f32::consts::PI * DC_BLOCK_HZ / sr).exp(),
            dc_x1: [0.0; 2],
            dc_y1: [0.0; 2],
            out: [vec![0.0; MAX_FRAMES], vec![0.0; MAX_FRAMES]],
            tap_sel: None,
            tap_buf: vec![0.0; MAX_FRAMES],
            tap_len: 0,
            stats: {
                let mut s = vec![0.0; STATS_LEN];
                s[STAT_READOUT] = -1.0;
                s
            },
        }
    }

    /// Decodes the graph command buffer; returns the number of nodes now in the graph
    /// (0 and the old graph kept when the buffer is malformed).
    pub fn set_graph(&mut self, buf: &[f32]) -> usize {
        let decoded = match decode(buf) {
            Some(d) => d,
            None => return 0,
        };
        let mut old: HashMap<u32, Entry> = self.entries.drain(..).map(|e| (e.id, e)).collect();
        let mut entries: Vec<Entry> = Vec::with_capacity(decoded.len());
        // id -> (position, output count, voices) of nodes earlier in the buffer
        let mut earlier: HashMap<u32, (usize, usize, usize)> = HashMap::new();
        for d in decoded {
            if earlier.contains_key(&d.id) {
                continue; // duplicate id: first wins
            }
            // the voices the node ran until now
            let mut prev_run = 0usize;
            let (mut entry, created) = match old.remove(&d.id) {
                Some(mut e) if e.code == d.code => {
                    prev_run = e.run;
                    // voices 0..min(old, new) keep their state; added voices fade in
                    set_voices(&mut e, d.voices, self.sr, true);
                    (e, false)
                }
                _ => (self.new_entry(d.id, d.code, d.voices, d.links.len()), true),
            };
            for dsp in entry.dsps.iter_mut() {
                for (i, v) in d.params.iter().enumerate() {
                    if v.is_finite() {
                        dsp.set_param(i, *v);
                    }
                }
            }
            for (k, slot) in entry.slots.iter_mut().enumerate() {
                let want = d.links.get(k).copied().flatten().filter(|(id, o)| {
                    earlier.get(id).map_or(false, |(_, n, sv)| out_index(*o, *n, *sv).is_some())
                });
                let want_sv = want.and_then(|(id, o)| earlier.get(&id).map(|e| (e, o))).map_or(1, |((_, _, sv), o)| {
                    // a voice range is as wide as the consumer (voices past the source's are silent)
                    split_output(o).1.map_or(*sv, |_| d.voices)
                });
                // a rewire, or the same link whose source changed its voice count
                let rewire = want != slot.cur || want_sv != slot.cur_sv;
                // after a rewire only the live voices read the new source; otherwise a node
                // gaining voices extends the readers
                let want_n = if rewire { d.voices } else { slot.cur_n.max(d.voices) };
                if created {
                    // a new node starts settled on its links (every voice reads them): no fade-in
                    slot.cur = want;
                } else {
                    // more readers mid-fade fade the current source in for them like a rewire
                    // (a draining voice grown back got only the old sources so far); in a
                    // settled slot a voice outside the readers has finished draining (gain 0)
                    if rewire && slot.own_plug && slot.cur.is_none() && slot.olds.is_empty() && want.is_some() {
                        // plugged into a settled empty slot the node glides itself: no engine fade
                        // on top (the two fades multiplied: a dip or a bump)
                        slot.cur = want;
                        slot.fade = 1.0;
                    } else if rewire || (want_n != slot.cur_n && slot.fade < 1.0) {
                        // weights now: old ones scale by (1 - fade), the current one is `fade`
                        let keep = 1.0 - slot.fade;
                        let mut olds: Vec<(Link, Resolved, f32, usize, usize)> = slot
                            .olds
                            .iter()
                            .map(|(l, _, w, sv, n)| (*l, None, w * keep, *sv, *n))
                            .collect();
                        olds.push((slot.cur, None, slot.fade, slot.cur_sv, slot.cur_n.min(prev_run)));
                        olds.retain(|(_, _, w, _, _)| *w > 1e-4);
                        slot.olds = olds;
                        slot.cur = want;
                        slot.fade = 0.0;
                    }
                    slot.cur_n = want_n;
                }
                slot.cur_sv = want_sv;
                let res = |l: Link| l.and_then(|(id, o)| earlier.get(&id).and_then(|(p, n, sv)| out_index(o, *n, *sv).map(|i| (*p, i))));
                slot.cur_r = res(slot.cur);
                for o in slot.olds.iter_mut() {
                    o.1 = res(o.0);
                }
            }
            earlier.insert(d.id, (entries.len(), entry.nout, entry.voices));
            entries.push(entry);
        }
        self.entries = entries;
        self.entries.len()
    }

    fn new_entry(&self, id: u32, code: u32, voices: usize, link_count: usize) -> Entry {
        let (dsps, nout, nslots) = match make_node(code, self.sr, 0) {
            Some((d, o, s)) => (vec![d], o, s),
            None => (Vec::new(), 0, link_count),
        };
        let nslots = nslots.min(MAX_SLOTS);
        let own_plug: Vec<bool> = (0..nslots).map(|k| dsps.first().map_or(false, |d| d.glides_on_plug(k))).collect();
        let mut e = Entry {
            id,
            code,
            voices: 1,
            run: 1,
            nout,
            shared: dsps.first().map_or(false, |d| d.shared_voices()),
            dsps,
            outs: (0..nout).map(|_| vec![0.0; MAX_FRAMES]).collect(),
            broadcast: code != TYPE_DRUMS && code != TYPE_SEQ && code != TYPE_DRUM_VOICE,
            // a freshly created slot starts settled (fade = 1): no fade-in on creation
            slots: (0..nslots)
                .map(|k| Slot {
                    cur: None,
                    cur_r: None,
                    cur_sv: 1,
                    cur_n: MAX_VOICES,
                    olds: Vec::new(),
                    fade: 1.0,
                    own_plug: own_plug[k],
                })
                .collect(),
            inbufs: (0..nslots).map(|_| vec![0.0; MAX_FRAMES]).collect(),
            vfade: [1.0; MAX_VOICES],
        };
        // a new node starts with all its voices settled
        set_voices(&mut e, voices, self.sr, false);
        e
    }

    pub fn set_param(&mut self, id: u32, index: usize, value: f32) {
        if let Some(e) = self.entries.iter_mut().find(|e| e.id == id) {
            if !value.is_finite() {
                return;
            }
            for d in e.dsps.iter_mut() {
                d.set_param(index, value);
            }
        }
    }

    /// Queues a key press for every Keyboard node (applied at the next block's start).
    /// Notes above 127 are ignored.
    pub fn note_on(&mut self, note: u32, velocity: f32) {
        let velocity = if velocity.is_finite() { velocity.clamp(0.0, 1.0) } else { 0.0 };
        self.push_event(true, note, velocity);
    }

    /// Queues a key release (releases that note from the keys only, never a loop note).
    pub fn note_off(&mut self, note: u32) {
        self.push_event(false, note, 0.0);
    }

    fn push_event(&mut self, on: bool, note: u32, velocity: f32) {
        if note <= 127 && self.ctx.events.len() < MAX_EVENTS {
            self.ctx.events.push(KeyEvent { on, note: note as u8, velocity });
        }
    }

    /// Replaces the loop table; returns the loop count (0 and the old table kept when the
    /// buffer is malformed).
    pub fn set_loops(&mut self, buf: &[f32]) -> usize {
        match decode_loops(buf) {
            Some(l) => {
                self.ctx.loops = l;
                self.ctx.loops_gen = self.ctx.loops_gen.wrapping_add(1);
                self.ctx.loops.len()
            }
            None => 0,
        }
    }

    /// Stores the song of the Tracker with this id (playing on from where it is); false and the old
    /// song kept when malformed.
    pub fn set_song(&mut self, id: u32, buf: &[f32]) -> bool {
        decode_song(buf).map(|s| store(&mut self.ctx.songs, id, s)).is_some()
    }

    /// Stores the sample bank of the Tracker with this id; false and the old bank kept when malformed.
    pub fn set_bank(&mut self, id: u32, buf: &[f32]) -> bool {
        decode_bank(buf).map(|b| store(&mut self.ctx.banks, id, b)).is_some()
    }

    /// A node-specific event (see `Dsp::command`); an absent id does nothing.
    pub fn command(&mut self, id: u32, cmd: u32, a: u32, b: u32, c: u32) {
        if let Some(d) = self.entries.iter_mut().find(|e| e.id == id).and_then(|e| e.dsps.first_mut()) {
            d.command(&self.ctx, cmd, a, b, c);
        }
    }

    /// A node's readout now (see `Dsp::readout`), tapped or not; −1 when absent.
    pub fn readout(&self, id: u32) -> f32 {
        self.entries.iter().find(|e| e.id == id).and_then(|e| e.dsps.first()).map_or(-1.0, |d| d.readout())
    }

    pub fn input_mut(&mut self) -> &mut [f32] {
        &mut self.ctx.mic[..]
    }

    /// Restarts node `id`'s sequence (see `Dsp::restart`); an absent id does nothing.
    pub fn restart(&mut self, id: u32) {
        if let Some(e) = self.entries.iter_mut().find(|e| e.id == id) {
            for d in e.dsps.iter_mut() {
                d.restart();
            }
        }
    }

    pub fn set_tap(&mut self, id: u32, out: usize) {
        self.tap_sel = Some((id, out));
    }

    pub fn tap(&self) -> &[f32] {
        &self.tap_buf[..self.tap_len]
    }

    /// Test hook: a node's recursive state (see `Dsp::state`), its voices concatenated.
    #[cfg(test)]
    pub fn node_state(&self, id: u32) -> Vec<f32> {
        self.entries.iter().find(|e| e.id == id).map_or(Vec::new(), |e| e.dsps.iter().take(e.run).flat_map(|d| d.state()).collect())
    }

    /// Test hook: one voice of one output over the last block (empty when absent or no
    /// longer running).
    #[cfg(test)]
    pub fn node_out(&self, id: u32, out: usize, voice: usize) -> Vec<f32> {
        self.entries
            .iter()
            .find(|e| e.id == id)
            .filter(|e| out < e.nout && voice < e.run)
            .map_or(Vec::new(), |e| e.outs[voice * e.nout + out][..self.tap_len].to_vec())
    }

    pub fn stats(&self) -> &[f32] {
        &self.stats
    }

    /// The right side of the last block (`process` returns the left).
    pub fn right(&self) -> &[f32] {
        &self.out[1][..self.tap_len]
    }

    pub fn process(&mut self, frames: usize) -> &[f32] {
        let frames = frames.min(MAX_FRAMES);
        let inc = 1.0 / (CROSSFADE_MS * 0.001 * self.sr);
        let mut bad = 0usize;
        self.ctx.clock.set(Clock::default());
        for s in self.stats.iter_mut() {
            *s = 0.0;
        }
        for i in 0..self.entries.len() {
            let (left, rest) = self.entries.split_at_mut(i);
            let Entry { id, voices, run, nout, dsps, shared, outs, slots, inbufs, vfade, .. } = &mut rest[0];
            // a draining voice that ended the last block silent stops (consumers later in this
            // block read silence for it, which is what it ended on); not while a slot fade
            // runs, since lowering `cv` mid-fade would change how the old sources are read
            // (a poly source read as voice 0 would jump to the sum of its voices)
            while *run > *voices && vfade[*run - 1] <= 0.0 && slots.iter().all(|s| s.fade >= 1.0) {
                *run -= 1;
            }
            // `cv` is the running count: draining voices read their inputs like the others
            let (cv, voices, nout, ns) = (*run, *voices, *nout, slots.len());
            for (k, slot) in slots.iter_mut().enumerate() {
                if slot.fade >= 1.0 {
                    for v in 0..cv {
                        let r = if v < slot.cur_n { slot.cur_r } else { None };
                        read_block(left, r, slot.cur_sv, cv, v, &mut inbufs[v * ns + k][..frames]);
                    }
                } else {
                    // every voice of the slot fades with the same weights; each source reaches
                    // only its readers (see `cur_n` and `olds`)
                    let f0 = slot.fade;
                    let mut f_end = f0;
                    for v in 0..cv {
                        let mut f = f0;
                        for (n, o) in inbufs[v * ns + k][..frames].iter_mut().enumerate() {
                            f = (f + inc).min(1.0);
                            let mut acc =
                                if v < slot.cur_n { read_sample(left, slot.cur_r, slot.cur_sv, cv, v, n) * f } else { 0.0 };
                            for (_, r, w, sv, readers) in slot.olds.iter() {
                                if r.is_some() && v < *readers {
                                    acc += read_sample(left, *r, *sv, cv, v, n) * w * (1.0 - f);
                                }
                            }
                            *o = acc;
                        }
                        f_end = f;
                    }
                    slot.fade = f_end;
                    if f_end >= 1.0 {
                        slot.olds.clear();
                    }
                }
            }
            if dsps.is_empty() {
                continue;
            }
            let empty: &[f32] = &[];
            let mut conn = [false; MAX_SLOTS];
            for k in 0..ns {
                conn[k] = slots[k].cur_r.is_some();
            }
            if *shared {
                let mut refs: [&[f32]; MAX_SLOTS * MAX_VOICES] = [empty; MAX_SLOTS * MAX_VOICES];
                for (r, b) in refs.iter_mut().zip(inbufs.iter()) {
                    *r = &b[..frames];
                }
                dsps[0].process(&self.ctx, &refs[..cv * ns], &conn[..ns], &mut outs[..cv * nout], frames);
            } else {
                for (v, d) in dsps.iter_mut().enumerate().take(cv) {
                    let mut refs: [&[f32]; MAX_SLOTS] = [empty; MAX_SLOTS];
                    for k in 0..ns {
                        refs[k] = &inbufs[v * ns + k][..frames];
                    }
                    d.process(&self.ctx, &refs[..ns], &conn[..ns], &mut outs[v * nout..(v + 1) * nout], frames);
                }
            }
            for (v, g) in vfade.iter_mut().enumerate().take(cv) {
                let up = v < voices;
                if up && *g >= 1.0 {
                    continue;
                }
                let g0 = *g;
                // the drain lands on exactly 0 after CROSSFADE_MS (no rounding residue)
                let ramp = |f: f32| if up { (f + inc).min(1.0) } else if f - inc < 0.5 * inc { 0.0 } else { f - inc };
                for o in outs[v * nout..(v + 1) * nout].iter_mut() {
                    let mut f = g0;
                    for x in o[..frames].iter_mut() {
                        f = ramp(f);
                        *x *= f;
                    }
                }
                let mut f = g0;
                for _ in 0..frames {
                    f = ramp(f);
                }
                *g = f;
            }
            let mut flagged = false;
            for o in outs[..cv * nout].iter_mut() {
                for x in o[..frames].iter_mut() {
                    if !x.is_finite() {
                        *x = 0.0;
                        flagged = true;
                    }
                }
            }
            if flagged {
                if bad < MAX_BAD {
                    self.stats[2 + bad] = *id as f32;
                }
                bad += 1;
            }
        }
        self.ctx.events.clear();

        for (side, out) in self.out.iter_mut().enumerate() {
            let out = &mut out[..frames];
            out.fill(0.0);
            for e in self.entries.iter().filter(|e| (e.code == TYPE_OUTPUT || e.code == TYPE_DESK) && e.nout > 0) {
                let o = if e.code == TYPE_DESK { side } else { 0 };
                for v in 0..e.run {
                    for (d, s) in out.iter_mut().zip(&e.outs[v * e.nout + o][..frames]) {
                        *d += *s;
                    }
                }
            }
            // Pitch, Gate or Envelope straight into an Output is DC: keep it off the speakers.
            for s in out.iter_mut() {
                let x = *s;
                let y = flush(x - self.dc_x1[side] + self.dc_r * self.dc_y1[side]);
                self.dc_x1[side] = x;
                self.dc_y1[side] = y;
                *s = y;
            }
        }
        let [left, right] = &mut self.out;
        self.limiter.process(&mut left[..frames], &mut right[..frames]);
        self.stats[0] = left[..frames].iter().chain(&right[..frames]).fold(0.0f32, |m, x| m.max(x.abs()));
        self.stats[1] = bad as f32;

        self.tap_len = frames;
        self.stats[STAT_READOUT] = self
            .tap_sel
            .and_then(|(id, _)| self.entries.iter().find(|e| e.id == id))
            .and_then(|e| e.dsps.first())
            .map_or(-1.0, |d| d.readout());
        // the tap of a polyphonic node is the sum of its voices
        let tap = &mut self.tap_buf[..frames];
        tap.fill(0.0);
        if let Some((id, o)) = self.tap_sel {
            if let Some(e) = self.entries.iter().find(|e| e.id == id && o < e.nout) {
                for v in 0..e.run {
                    for (d, s) in tap.iter_mut().zip(&e.outs[v * e.nout + o][..frames]) {
                        *d += *s;
                    }
                }
            }
        }
        &self.out[0][..frames]
    }
}

/// Sets a node's voice count. Voices 0..min(running, n) keep their state; removed voices
/// keep running while they drain (gain ramping to 0 in `process`); a node growing again
/// during a drain reuses its draining voices (their gain ramps back up from where it is);
/// voices beyond those get fresh instances and zeroed buffers (fading in when `fade_new`).
/// A shared-voices node (Keyboard) drops removed voices at once (its consumers drain) and
/// starts its new voices silent itself: no gain ramps.
fn set_voices(e: &mut Entry, n: usize, sr: f32, fade_new: bool) {
    // `live`: voices whose state stays; `keep`: voices running from now on. Voices past
    // `live` (a finished drain) are freed here, since `process` only lowers `run`.
    // A shared-voices node and an absent type (nothing to drain) change at once.
    let at_once = e.shared || e.dsps.is_empty();
    let (live, keep) = if at_once { (e.voices.min(n), n) } else { (e.run, e.run.max(n)) };
    if e.shared {
        e.dsps[0].set_voices(n);
    } else if !e.dsps.is_empty() {
        e.dsps.truncate(live);
        for v in live..keep {
            if let Some((d, _, _)) = make_node(e.code, sr, v) {
                e.dsps.push(d);
            }
        }
    }
    let ns = e.slots.len();
    e.outs.truncate(live * e.nout);
    e.outs.resize_with(keep * e.nout, || vec![0.0; MAX_FRAMES]);
    e.inbufs.truncate(live * ns);
    e.inbufs.resize_with(keep * ns, || vec![0.0; MAX_FRAMES]);
    let fade = fade_new && !e.shared;
    for v in live..keep {
        e.vfade[v] = if fade { 0.0 } else { 1.0 };
    }
    e.voices = n;
    e.run = keep;
}
