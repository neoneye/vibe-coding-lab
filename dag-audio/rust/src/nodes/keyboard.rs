use crate::engine::MAX_VOICES;
use crate::node::{Ctx, Dsp, LoopData};

/// Where a held note comes from: a note-off releases only a note of the same source, so
/// a loop's note-off never releases a held key of the same pitch (and vice versa).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Src {
    Keys,
    Loop,
}

/// Held (note, source) pairs of the mono stack: at most 128 notes × 2 sources.
const MAX_HELD: usize = 256;
/// Loop notes sounding at once (each waits for its note-off); a note-on past this is skipped.
const MAX_PENDING_OFFS: usize = 128;
/// Pitch of a voice before its first note (C3, as the mono keyboard always had).
const START_NOTE: u8 = 48;

#[derive(Clone, Copy)]
struct Voice {
    note: u8,
    src: Src,
    vel: f32,
    gate: bool,
    /// Order stamps of the last note start / release (stealing takes the oldest start, a
    /// new note takes the free voice released longest ago; 0 = never).
    on_order: u64,
    off_order: u64,
    /// A note started on this sample while the gate output was high: output 0 once.
    dip: bool,
    /// The gate output of the previous sample.
    last_out: bool,
    /// current log2(frequency); f64: an f32 slew stalls once the step drops below its ulp
    lf: f64,
    started: bool,
    /// exp2 cache: `hz` is the frequency of `hz_lf`.
    hz_lf: f64,
    hz: f32,
}

impl Voice {
    const FRESH: Voice = Voice {
        note: START_NOTE,
        src: Src::Keys,
        vel: 0.0,
        gate: false,
        on_order: 0,
        off_order: 0,
        dip: false,
        last_out: false,
        lf: 0.0,
        started: false,
        hz_lf: f64::NAN,
        hz: 0.0,
    };
}

/// Polyphonic keyboard. Shared-voices node: outputs Pitch (Hz), Gate, Velocity per voice,
/// voice-major (`v * 3 + out`). Keys arrive as raw events in `Ctx::events`; the loop
/// sequencer plays `Ctx::loops[loop - 1]` sample-accurately at `tempo`.
///
/// Voices = 1: last-note priority over keys and loop together (the `held` stack), a new
/// note while the gate is high dips the gate for one sample, releasing the newest note
/// returns to the most recent still-held one without a dip. Voices > 1: a new note takes
/// the free voice released longest ago, else steals the voice with the oldest note (one-
/// sample dip); a note-off releases the voice holding that (note, source).
pub struct Keyboard {
    sr: f32,
    octave: f32,
    glide_ms: f32,
    voices: usize,
    v: [Voice; MAX_VOICES],
    order: u64,
    /// Mono only: held (note, source, velocity), oldest first.
    held: Vec<(u8, Src, f32)>,
    /// Loop param: 0 = off, k plays `ctx.loops[k - 1]`.
    loop_sel: usize,
    tempo: f64,
    /// `ctx.loops_gen` of the table the sequencer position belongs to.
    gen: u32,
    // Sequencer. Beat position of sample k (counted from the last rebase) = base + k * inc,
    // rebased on a tempo change and at every wrap, so it neither drifts nor grows.
    base: f64,
    k: u64,
    inc: f64,
    /// Next note (index into the sorted notes) to start in the current pass.
    next_on: usize,
    /// Sounding loop notes: (note-off beat in the current pass's coordinates, note).
    offs: Vec<(f64, u8)>,
    /// Earliest beat at which anything happens (next start, next off, or the wrap).
    next_due: f64,
}

impl Keyboard {
    pub fn new(sr: f32) -> Keyboard {
        let tempo = 120.0;
        Keyboard {
            sr,
            octave: 0.0,
            glide_ms: 0.0,
            voices: 1,
            v: [Voice::FRESH; MAX_VOICES],
            order: 0,
            held: Vec::with_capacity(MAX_HELD),
            loop_sel: 0,
            tempo,
            gen: 0,
            base: 0.0,
            k: 0,
            inc: tempo / 60.0 / sr as f64,
            next_on: 0,
            offs: Vec::with_capacity(MAX_PENDING_OFFS),
            next_due: f64::NEG_INFINITY,
        }
    }

    fn stamp(&mut self) -> u64 {
        self.order += 1;
        self.order
    }

    /// Starts a note on voice `i` (retrigger dip when its gate output is high).
    fn start(&mut self, i: usize, note: u8, src: Src, vel: f32) {
        let t = self.stamp();
        let v = &mut self.v[i];
        v.dip |= v.last_out;
        v.note = note;
        v.src = src;
        v.vel = vel;
        v.gate = true;
        v.on_order = t;
    }

    fn release(&mut self, i: usize) {
        let t = self.stamp();
        let v = &mut self.v[i];
        v.gate = false;
        v.off_order = t;
    }

    fn note_on(&mut self, note: u8, src: Src, vel: f32) {
        if self.voices == 1 {
            self.held.retain(|h| !(h.0 == note && h.1 == src));
            if self.held.len() < MAX_HELD {
                self.held.push((note, src, vel));
            }
            self.start(0, note, src, vel);
            return;
        }
        let n = self.voices;
        // the same (note, source) again: retrigger its voice rather than doubling it
        let i = (0..n)
            .find(|&i| self.v[i].gate && self.v[i].note == note && self.v[i].src == src)
            .or_else(|| (0..n).filter(|&i| !self.v[i].gate).min_by_key(|&i| self.v[i].off_order))
            .unwrap_or_else(|| (0..n).min_by_key(|&i| self.v[i].on_order).unwrap_or(0));
        self.start(i, note, src, vel);
    }

    fn note_off(&mut self, note: u8, src: Src) {
        if self.voices == 1 {
            let Some(pos) = self.held.iter().position(|h| h.0 == note && h.1 == src) else { return };
            let newest = pos + 1 == self.held.len();
            self.held.remove(pos);
            if newest {
                match self.held.last() {
                    // back to the most recent still-held note: no retrigger
                    Some(&(n, s, vel)) => {
                        let v = &mut self.v[0];
                        v.note = n;
                        v.src = s;
                        v.vel = vel;
                    }
                    None => self.release(0),
                }
            }
            return;
        }
        if let Some(i) = (0..self.voices).find(|&i| self.v[i].gate && self.v[i].note == note && self.v[i].src == src) {
            self.release(i);
        }
    }

    /// Releases every loop note and puts the sequencer back at beat 0.
    fn restart_loop(&mut self) {
        if self.voices == 1 {
            let top_was_loop = self.held.last().map_or(false, |h| h.1 == Src::Loop);
            self.held.retain(|h| h.1 != Src::Loop);
            if top_was_loop {
                match self.held.last() {
                    Some(&(n, s, vel)) => {
                        let v = &mut self.v[0];
                        v.note = n;
                        v.src = s;
                        v.vel = vel;
                    }
                    None => self.release(0),
                }
            }
        } else {
            for i in 0..self.voices {
                if self.v[i].gate && self.v[i].src == Src::Loop {
                    self.release(i);
                }
            }
        }
        self.offs.clear();
        self.base = 0.0;
        self.k = 0;
        self.next_on = 0;
        self.next_due = f64::NEG_INFINITY;
    }

    /// Fires everything due on the sample whose events lie before beat `q` (the sample's
    /// position plus half a sample: an event at beat b lands on sample round(b / inc)).
    /// Note-offs go first, so notes that touch end-to-start retrigger.
    fn sequence(&mut self, l: &LoopData, mut q: f64) {
        let mut j = 0;
        while j < self.offs.len() {
            if self.offs[j].0 < q {
                let note = self.offs.swap_remove(j).1;
                self.note_off(note, Src::Loop);
            } else {
                j += 1;
            }
        }
        let beats = l.beats as f64;
        loop {
            if let Some(&(start, len, note, vel)) = l.notes.get(self.next_on) {
                if (start as f64) >= q {
                    break;
                }
                self.next_on += 1;
                // a note whose note-off cannot be tracked is skipped (never a stuck gate)
                if self.offs.len() < MAX_PENDING_OFFS {
                    self.offs.push((start as f64 + len as f64, note));
                    self.note_on(note, Src::Loop, vel);
                }
            } else if beats < q {
                // wrap: the next pass starts at beat 0; offs past the end land in it
                self.base += self.k as f64 * self.inc - beats;
                self.k = 0;
                q -= beats;
                for o in self.offs.iter_mut() {
                    o.0 -= beats;
                }
                self.next_on = 0;
            } else {
                break;
            }
        }
        let mut due = l.notes.get(self.next_on).map_or(beats, |n| n.0 as f64);
        for o in self.offs.iter() {
            due = due.min(o.0);
        }
        self.next_due = due;
    }
}

impl Dsp for Keyboard {
    fn set_param(&mut self, index: usize, value: f32) {
        match index {
            0 => self.octave = value.round().clamp(-3.0, 3.0),
            1 => self.glide_ms = value.clamp(0.0, 1000.0),
            // 2 velocity: the page sends it with each key event; 3 voices: the engine
            // sets the voice count (set_voices)
            4 => {
                let sel = value.round().clamp(0.0, 1000.0) as usize;
                if sel != self.loop_sel {
                    self.loop_sel = sel;
                    self.restart_loop();
                }
            }
            5 => {
                let tempo = value.clamp(40.0, 240.0) as f64;
                if tempo != self.tempo {
                    // keep the beat position of the next sample
                    self.base += self.k as f64 * self.inc;
                    self.k = 0;
                    self.tempo = tempo;
                    self.inc = tempo / 60.0 / self.sr as f64;
                }
            }
            _ => {}
        }
    }

    fn shared_voices(&self) -> bool {
        true
    }

    fn set_voices(&mut self, n: usize) {
        let n = n.clamp(1, MAX_VOICES);
        if n == self.voices {
            return;
        }
        // notes on removed voices are dropped: they can never hang a gate later
        for v in self.v[n..].iter_mut() {
            *v = Voice::FRESH;
        }
        self.held.clear();
        if n == 1 && self.v[0].gate {
            let v = self.v[0];
            self.held.push((v.note, v.src, v.vel));
        }
        self.voices = n;
    }

    fn process(&mut self, ctx: &Ctx, _inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for ev in ctx.events.iter() {
            if ev.on {
                self.note_on(ev.note, Src::Keys, ev.velocity);
            } else {
                self.note_off(ev.note, Src::Keys);
            }
        }
        if ctx.loops_gen != self.gen {
            self.gen = ctx.loops_gen;
            self.restart_loop();
        }
        // no table (yet) or a loop past it: silent, and the position does not advance
        let table = self.loop_sel.checked_sub(1).and_then(|i| ctx.loops.get(i));
        let coef = if self.glide_ms > 0.0 { 1.0 - (-1.0 / (self.glide_ms as f64 * 0.001 * self.sr as f64)).exp() } else { 1.0 };
        let l440 = 440f64.log2();
        for i in 0..frames {
            if let Some(l) = table {
                let q = self.base + (self.k as f64 + 0.5) * self.inc;
                if q > self.next_due {
                    self.sequence(l, q);
                }
                self.k += 1;
            }
            for (vi, v) in self.v[..self.voices].iter_mut().enumerate() {
                let target = l440 + ((v.note as f32 - 69.0 + 12.0 * self.octave) / 12.0) as f64;
                if !v.started {
                    v.lf = target;
                    v.started = true;
                }
                v.lf += (target - v.lf) * coef;
                if v.lf != v.hz_lf {
                    v.hz_lf = v.lf;
                    v.hz = v.lf.exp2() as f32;
                }
                let g = v.gate && !v.dip;
                v.dip = false;
                v.last_out = g;
                outputs[vi * 3][i] = v.hz;
                outputs[vi * 3 + 1][i] = if g { 1.0 } else { 0.0 };
                outputs[vi * 3 + 2][i] = v.vel;
            }
        }
    }
}
