use crate::node::{Cell, Clock, Ctx, Dsp, SongData, MAX_TRACKS, NOTE_OFF};

pub const P_RUN: usize = 0;
pub const P_TEMPO: usize = 1;
pub const P_SPEED: usize = 2;
pub const P_LOOP: usize = 3;
/// 4 Tracks: the page sets the node's voice count from it; ignored here.
pub const P_MUTE: usize = 5;
/// Appended by the page after the node's own params: the id its song is stored under.
pub const P_SONG: usize = 6;
pub const OUTPUTS: usize = 5;

/// `Dsp::command` codes.
pub const CMD_JUMP: u32 = 0;
pub const CMD_NOTE_ON: u32 = 1;
pub const CMD_NOTE_OFF: u32 = 2;

/// A note played from the editor holds its gate at least this long, so a quick tap is heard.
const AUDITION_MIN_S: f32 = 0.03;
/// Volume changes inside a note ramp at full scale per this time (a new note jumps).
const VOL_RAMP_S: f32 = 0.004;
/// The Control output covers 63 % of the way to a new value in this time, so a value every few
/// rows makes a smooth sweep.
const CONTROL_S: f32 = 0.06;
const VIB_TABLE_STEP: f32 = std::f32::consts::TAU / 64.0;

fn midi_hz(m: f32) -> f32 {
    440.0 * ((m - 69.0) / 12.0).exp2()
}

#[derive(Clone, Copy, Default)]
struct Chan {
    /// Pitch in semitones (MIDI), and the slide target of effect 3.
    semis: f32,
    target: f32,
    played: bool,
    vol: f32,
    /// Volume as heard (ramped towards `vol`).
    vol_out: f32,
    inst: u32,
    /// Sample offset of effect 9 (in 256 samples), sent as the fraction of the Instrument output.
    offset: u32,
    gate: bool,
    /// The gate is forced low for one sample so a new note over a held one retriggers.
    force_low: bool,
    last_gate: bool,
    cell: Cell,
    // effect memory
    porta: f32,
    tone: f32,
    vib_speed: f32,
    vib_depth: f32,
    vib_phase: f32,
    slide: u32,
    /// Effect 8's value (0..1) and what the Control output has got to.
    control: f32,
    control_out: f32,
    /// Semitones added for this tick only (arpeggio, vibrato).
    bend: f32,
    // a note played from the editor
    audition: bool,
    audition_left: u32,
    audition_off: bool,
}

/// The tracker ("Mod File" on the page): plays the song stored in `ctx.songs` under its id.
/// A shared-voices node with one voice per track. Outputs per track: 0 Pitch (Hz), 1 Gate,
/// 2 Velocity (the track's volume, 0..1), 3 Instrument (number + sample offset / 256), 4 Control
/// (0..1, set by effect 8 and glided to, 0 from a rewind on).
///
/// Timing as in the classic trackers: a tick lasts 2.5 / BPM seconds and a row `speed` ticks, so
/// speed 6 gives four rows a beat. Tick times accumulate in f64; a tick falls on the sample whose
/// half-sample-late position passes it (the Drum Machine's rule), so both stay together at one
/// tempo. Run off → on, `restart` and a new loop table rewind to the start of the song.
///
/// Effects: 0xy arpeggio, 1xx/2xx slide up/down (1/16 semitone a tick), 3xx slide to note,
/// 4xy vibrato, 5xy = 3 + A, 6xy = 4 + A, 8xx Control (panning in other trackers), 9xx sample offset, Axy volume slide, Bxx jump to
/// position, Cxx volume, Dxx next position at row xx (decimal digits), E1x/E2x fine slide, E9x retrigger, EAx/EBx
/// fine volume, ECx cut, EDx delay, Fxx speed (below 20 hex) or tempo.
pub struct Tracker {
    sr: f64,
    tracks: usize,
    song_id: u32,
    run: bool,
    tempo: f64,
    speed: u32,
    pattern_loop: bool,
    mute: u32,
    cur_tempo: f64,
    cur_speed: u32,
    /// Samples since the last rewind or jump, and the time of the next tick on that clock.
    n: u64,
    next_tick: f64,
    tick: u32,
    order: usize,
    row: usize,
    /// The (order, row) playing now; None until a row has played since the last rewind or jump.
    shown: Option<(usize, usize)>,
    jump_to: Option<(usize, usize)>,
    gen: u32,
    ch: [Chan; MAX_TRACKS],
}

impl Tracker {
    pub fn new(sr: f32) -> Tracker {
        let blank = Chan { vol: 64.0, vol_out: 1.0, semis: 60.0, target: 60.0, ..Chan::default() };
        Tracker {
            sr: sr as f64,
            tracks: 4,
            song_id: u32::MAX,
            run: true,
            tempo: 125.0,
            speed: 6,
            pattern_loop: false,
            mute: 0,
            cur_tempo: 125.0,
            cur_speed: 6,
            n: 0,
            next_tick: 0.0,
            tick: 0,
            order: 0,
            row: 0,
            shown: None,
            jump_to: None,
            gen: 0,
            ch: [blank; MAX_TRACKS],
        }
    }

    fn seek(&mut self, order: usize, row: usize) {
        self.n = 0;
        self.next_tick = 0.0;
        self.tick = 0;
        self.order = order;
        self.row = row;
        self.shown = None;
        self.jump_to = None;
    }

    fn rewind(&mut self) {
        self.cur_tempo = self.tempo;
        self.cur_speed = self.speed;
        for c in self.ch.iter_mut() {
            c.control = 0.0;
        }
        self.seek(0, 0);
    }

    fn silence(&mut self) {
        for c in self.ch.iter_mut() {
            if !c.audition {
                c.gate = false;
            }
        }
    }

    /// A new note (or instrument / volume) takes effect on channel `k`.
    fn play_cell(&mut self, song: &SongData, k: usize, cell: Cell) {
        let muted = self.mute >> k & 1 == 1;
        let c = &mut self.ch[k];
        if cell.inst > 0 {
            c.inst = cell.inst as u32;
            c.vol = song.volumes[(cell.inst as usize).min(31)];
        }
        if cell.note == NOTE_OFF {
            c.gate = false;
            c.audition = false;
        } else if cell.note > 0 {
            let note = cell.note as f32;
            let slide = (cell.fx == 3 || cell.fx == 5) && c.played;
            c.target = note;
            if !slide {
                c.semis = note;
                c.played = true;
                c.vib_phase = 0.0;
                c.offset = if cell.fx == 9 { cell.param as u32 } else { 0 };
                c.audition = false;
            }
            if !slide || !c.gate {
                c.gate = !muted;
                c.force_low = c.last_gate;
            }
        }
        if cell.vol > 0 {
            c.vol = (cell.vol - 1) as f32;
        }
        if cell.fx == 0xC {
            c.vol = (cell.param as f32).min(64.0);
        }
        if cell.note > 0 && cell.note != NOTE_OFF {
            c.vol_out = c.vol / 64.0;
        }
    }

    fn vol_slide(c: &mut Chan, p: u32) {
        let (up, down) = ((p >> 4) as f32, (p & 15) as f32);
        c.vol = (c.vol + if up > 0.0 { up } else { -down }).clamp(0.0, 64.0);
    }

    fn slide_to(c: &mut Chan) {
        let d = c.target - c.semis;
        c.semis += d.clamp(-c.tone, c.tone);
    }

    fn do_tick(&mut self, song: &SongData) {
        if self.tick == 0 {
            if self.order >= song.order.len() {
                self.order = 0;
            }
            let pat = &song.patterns[song.order[self.order] as usize];
            if self.row >= pat.rows {
                self.row = 0;
            }
            self.shown = Some((self.order, self.row));
            for k in 0..self.tracks {
                let cell = pat.cells[self.row * MAX_TRACKS + k];
                self.ch[k].cell = cell;
                self.ch[k].bend = 0.0;
                let x = (cell.param >> 4) as f32;
                let y = (cell.param & 15) as f32;
                let delayed = cell.fx == 0xE && cell.param >> 4 == 0xD && cell.param & 15 > 0;
                if !delayed {
                    self.play_cell(song, k, cell);
                }
                let c = &mut self.ch[k];
                let full = cell.param as f32 / 16.0;
                match cell.fx {
                    1 | 2 if cell.param > 0 => c.porta = full,
                    3 if cell.param > 0 => c.tone = full,
                    4 => {
                        if x > 0.0 {
                            c.vib_speed = x;
                        }
                        if y > 0.0 {
                            c.vib_depth = y;
                        }
                    }
                    5 | 6 | 0xA if cell.param > 0 => c.slide = cell.param as u32,
                    8 => c.control = cell.param as f32 / 255.0,
                    0xB => self.jump_to = Some((cell.param as usize, self.jump_to.map_or(0, |j| j.1))),
                    0xD => {
                        let to = self.jump_to.map_or(self.order + 1, |j| j.0);
                        self.jump_to = Some((to, (cell.param >> 4) as usize * 10 + (cell.param & 15) as usize));
                    }
                    0xE => match cell.param >> 4 {
                        1 => c.semis += y / 16.0,
                        2 => c.semis -= y / 16.0,
                        0xA => c.vol = (c.vol + y).min(64.0),
                        0xB => c.vol = (c.vol - y).max(0.0),
                        0xC if cell.param & 15 == 0 => c.vol = 0.0,
                        _ => {}
                    },
                    0xF if cell.param > 0 => {
                        if cell.param < 32 {
                            self.cur_speed = cell.param as u32;
                        } else {
                            self.cur_tempo = cell.param as f64;
                        }
                    }
                    _ => {}
                }
            }
        } else {
            let t = self.tick;
            for k in 0..self.tracks {
                let cell = self.ch[k].cell;
                let c = &mut self.ch[k];
                c.bend = 0.0;
                match cell.fx {
                    1 => c.semis = (c.semis + c.porta).min(127.0),
                    2 => c.semis = (c.semis - c.porta).max(0.0),
                    3 => Tracker::slide_to(c),
                    4 => {}
                    5 => {
                        Tracker::slide_to(c);
                        let p = c.slide;
                        Tracker::vol_slide(c, p);
                    }
                    6 | 0xA => {
                        let p = c.slide;
                        Tracker::vol_slide(c, p);
                    }
                    0xE => {
                        let y = cell.param as u32 & 15;
                        match cell.param >> 4 {
                            9 if y > 0 && t % y == 0 => {
                                c.force_low = c.last_gate;
                                c.gate = c.gate || (cell.note > 0 && cell.note != NOTE_OFF && self.mute >> k & 1 == 0);
                            }
                            0xC if t == y => c.vol = 0.0,
                            0xD if t == y => self.play_cell(song, k, cell),
                            _ => {}
                        }
                    }
                    _ => {}
                }
            }
        }
        for c in self.ch[..self.tracks].iter_mut() {
            let p = c.cell.param as u32;
            if c.cell.fx == 0 && p > 0 {
                c.bend = [0, p >> 4, p & 15][(self.tick % 3) as usize] as f32;
            } else if c.cell.fx == 4 || c.cell.fx == 6 {
                c.bend = (c.vib_phase * VIB_TABLE_STEP).sin() * c.vib_depth / 8.0;
                c.vib_phase = (c.vib_phase + c.vib_speed) % 64.0;
            }
        }
        self.tick += 1;
        if self.tick >= self.cur_speed {
            self.tick = 0;
            self.advance(song);
        }
    }

    /// Where the next row is read from (called after a row's last tick).
    fn advance(&mut self, song: &SongData) {
        // the song may have been edited shorter since this row began
        let rows = song.order.get(self.order).map_or(1, |&p| song.patterns[p as usize].rows);
        if let Some((o, r)) = self.jump_to.take() {
            let o = if self.pattern_loop { self.order } else { o };
            let wrapped = o >= song.order.len() || o < self.order;
            self.order = if o >= song.order.len() { song.restart } else { o };
            self.row = r;
            if wrapped && self.order == 0 {
                self.reset_speed();
            }
        } else {
            self.row += 1;
            if self.row >= rows {
                self.row = 0;
                if !self.pattern_loop {
                    self.order += 1;
                    if self.order >= song.order.len() {
                        self.order = song.restart;
                        if self.order == 0 {
                            self.reset_speed();
                        }
                    }
                }
            }
        }
    }

    fn reset_speed(&mut self) {
        self.cur_tempo = self.tempo;
        self.cur_speed = self.speed;
    }

    /// The place in the song at the next sample, in beats of four rows counted from its start.
    fn clock(&self, song: &SongData) -> Clock {
        let len = 2.5 / self.cur_tempo * self.sr;
        // the row that sounds, its last tick played, and how far into that tick we are
        let ((order, row), tick, into) = match self.shown {
            Some(at) => {
                let t = if self.tick == 0 { self.cur_speed - 1 } else { self.tick - 1 };
                (at, t, (1.0 - (self.next_tick - self.n as f64) / len).clamp(0.0, 1.0))
            }
            None => ((self.order, self.row), 0, 0.0),
        };
        let before: usize = song.order.iter().take(order).map(|&p| song.patterns[p as usize].rows).sum();
        let speed = self.cur_speed as f64;
        Clock { beat: ((before + row) as f64 + (tick as f64 + into) / speed) / 4.0, step: 0.25 / (speed * len) }
    }

    /// Ticks due before the end of sample `n`.
    fn run_clock(&mut self, song: &SongData) {
        while self.next_tick < self.n as f64 + 0.5 {
            self.do_tick(song);
            self.next_tick += 2.5 / self.cur_tempo * self.sr;
        }
        self.n += 1;
    }
}

impl Dsp for Tracker {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_RUN => {
                let run = value >= 0.5;
                if run != self.run {
                    self.run = run;
                    self.silence();
                    self.rewind();
                }
            }
            P_TEMPO => {
                let t = (value as f64).clamp(32.0, 255.0);
                if t != self.tempo {
                    self.tempo = t;
                    self.cur_tempo = t;
                }
            }
            P_SPEED => {
                let s = value.round().clamp(1.0, 31.0) as u32;
                if s != self.speed {
                    self.speed = s;
                    self.cur_speed = s;
                }
            }
            P_LOOP => self.pattern_loop = value >= 0.5,
            P_MUTE => {
                self.mute = value.round().clamp(0.0, 65535.0) as u32;
                for (k, c) in self.ch.iter_mut().enumerate() {
                    if self.mute >> k & 1 == 1 && !c.audition {
                        c.gate = false;
                    }
                }
            }
            P_SONG => self.song_id = value.max(0.0) as u32,
            _ => {}
        }
    }

    fn shared_voices(&self) -> bool {
        true
    }

    fn set_voices(&mut self, n: usize) {
        self.tracks = n.clamp(1, MAX_TRACKS);
        for c in self.ch[self.tracks..].iter_mut() {
            c.gate = false;
            c.audition = false;
        }
    }

    fn process(&mut self, ctx: &Ctx, _inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        if ctx.loops_gen != self.gen {
            self.gen = ctx.loops_gen;
            self.silence();
            self.rewind();
        }
        let song = ctx.songs.iter().find(|(id, _)| *id == self.song_id).map(|(_, s)| s);
        if let Some(s) = song.filter(|_| self.run && ctx.clock.get().step == 0.0) {
            ctx.clock.set(self.clock(s));
        }
        let ramp = 1.0 / (VOL_RAMP_S * self.sr as f32);
        let glide = 1.0 - (-1.0 / (CONTROL_S * self.sr as f32)).exp();
        let voices = (outputs.len() / OUTPUTS).min(MAX_TRACKS);
        for i in 0..frames {
            if self.run {
                if let Some(s) = song {
                    self.run_clock(s);
                }
            }
            for (k, c) in self.ch[..voices].iter_mut().enumerate() {
                if c.audition {
                    c.audition_left = c.audition_left.saturating_sub(1);
                    if c.audition_off && c.audition_left == 0 {
                        c.audition = false;
                        c.gate = false;
                    }
                }
                let g = c.gate && !c.force_low;
                c.force_low = false;
                c.last_gate = g;
                let v = c.vol / 64.0;
                c.vol_out += (v - c.vol_out).clamp(-ramp, ramp);
                outputs[k * OUTPUTS][i] = midi_hz(c.semis + c.bend);
                outputs[k * OUTPUTS + 1][i] = if g { 1.0 } else { 0.0 };
                outputs[k * OUTPUTS + 2][i] = c.vol_out;
                outputs[k * OUTPUTS + 3][i] = c.inst as f32 + c.offset as f32 / 256.0;
                let d = c.control - c.control_out;
                c.control_out = if d.abs() < 1e-6 { c.control } else { c.control_out + d * glide };
                outputs[k * OUTPUTS + 4][i] = c.control_out;
            }
        }
    }

    fn restart(&mut self) {
        self.silence();
        self.rewind();
    }

    fn command(&mut self, ctx: &Ctx, cmd: u32, a: u32, b: u32, c: u32) {
        match cmd {
            CMD_JUMP => {
                self.silence();
                self.seek(a as usize, b as usize);
            }
            CMD_NOTE_ON if (a as usize) < MAX_TRACKS && (1..=119).contains(&b) => {
                let song = ctx.songs.iter().find(|(id, _)| *id == self.song_id).map(|(_, s)| s);
                let min = (AUDITION_MIN_S * self.sr as f32) as u32;
                let ch = &mut self.ch[a as usize];
                ch.semis = b as f32;
                ch.target = ch.semis;
                ch.played = true;
                ch.bend = 0.0;
                ch.inst = c.min(31);
                ch.offset = 0;
                ch.vol = song.map_or(64.0, |s| s.volumes[ch.inst as usize]);
                ch.vol_out = ch.vol / 64.0;
                ch.cell = Cell::default();
                ch.gate = true;
                ch.force_low = ch.last_gate;
                ch.audition = true;
                ch.audition_off = false;
                ch.audition_left = min;
            }
            CMD_NOTE_OFF if (a as usize) < MAX_TRACKS => {
                let ch = &mut self.ch[a as usize];
                if ch.audition {
                    ch.audition_off = true;
                }
            }
            _ => {}
        }
    }

    /// Order × 256 + row of the row playing now, with how far into the row as its fraction; −1 when stopped.
    fn readout(&self) -> f32 {
        match self.shown {
            Some((o, r)) if self.run => {
                // ticks of the row begun so far, less what is left of the last one
                let begun = if self.tick == 0 { self.cur_speed } else { self.tick } as f64;
                let left = (self.next_tick - self.n as f64) * self.cur_tempo / (2.5 * self.sr);
                (o * 256 + r) as f32 + ((begun - left) / self.cur_speed as f64).clamp(0.0, 0.98) as f32
            }
            _ => -1.0,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::node::Pattern;
    use crate::nodes::testkit::{ctx, BLOCK};

    const SR: f32 = 48000.0;
    /// Samples per row at 125 BPM, speed 6: 6 ticks of 20 ms.
    const ROW: usize = 5760;

    fn cell(note: u8, inst: u8, vol: u8, fx: u8, param: u8) -> Cell {
        Cell { note, inst, vol, fx, param }
    }

    fn song(pats: &[(usize, &[(usize, usize, Cell)])], order: &[u16]) -> SongData {
        SongData {
            order: order.to_vec(),
            restart: 0,
            volumes: [64.0; 32],
            patterns: pats
                .iter()
                .map(|(rows, cells)| {
                    let mut p = Pattern { rows: *rows, cells: vec![Cell::default(); rows * MAX_TRACKS] };
                    for &(r, t, c) in cells.iter() {
                        p.cells[r * MAX_TRACKS + t] = c;
                    }
                    p
                })
                .collect(),
        }
    }

    fn tracker() -> Tracker {
        let mut t = Tracker::new(SR);
        t.set_voices(4);
        t.set_param(P_SONG, 7.0);
        t
    }

    fn with_song(s: SongData) -> Ctx {
        let mut c = ctx(SR);
        c.songs.push((7, s));
        c
    }

    /// Outputs of track `k`: [pitch, gate, velocity, instrument, control].
    fn render(t: &mut Tracker, c: &Ctx, frames: usize, k: usize) -> Vec<Vec<f32>> {
        let mut outs = vec![vec![0.0; BLOCK]; 4 * OUTPUTS];
        let mut got = vec![Vec::new(); OUTPUTS];
        let mut at = 0;
        while at < frames {
            let n = BLOCK.min(frames - at);
            t.process(c, &[], &[], &mut outs, n);
            for o in 0..OUTPUTS {
                got[o].extend_from_slice(&outs[k * OUTPUTS + o][..n]);
            }
            at += n;
        }
        got
    }

    fn rises(g: &[f32]) -> Vec<usize> {
        (0..g.len()).filter(|&i| g[i] >= 0.5 && (i == 0 || g[i - 1] < 0.5)).collect()
    }

    #[test]
    fn rows_land_on_time_and_retrigger() {
        let n = |m| cell(m, 1, 0, 0, 0);
        let c = with_song(song(&[(4, &[(0, 0, n(60)), (1, 0, n(62)), (3, 0, cell(NOTE_OFF, 0, 0, 0, 0))])], &[0]));
        let mut t = tracker();
        let o = render(&mut t, &c, 5 * ROW, 0);
        // a note over a held one starts one sample late (the gate drops for a sample)
        assert_eq!(rises(&o[1]), vec![0, ROW + 1, 4 * ROW]);
        assert_eq!(o[1][3 * ROW - 1], 1.0);
        assert_eq!(o[1][3 * ROW], 0.0, "note off");
        assert!((o[0][10] - 261.6256).abs() < 0.01 && (o[0][ROW] - 293.6648).abs() < 0.01);
        assert_eq!(o[3][10], 1.0);
        assert_eq!(t.readout().floor(), 0.0);
        assert!((t.readout().fract() - 0.98).abs() < 0.03, "the row is nearly over: {}", t.readout());
    }

    #[test]
    fn order_list_break_jump_and_pattern_loop() {
        let a: &[(usize, usize, Cell)] = &[(1, 0, cell(0, 0, 0, 0xD, 2))];
        let b: &[(usize, usize, Cell)] = &[(3, 0, cell(0, 0, 0, 0xB, 0))];
        let c = with_song(song(&[(4, a), (4, b)], &[0, 1, 1]));
        let mut t = tracker();
        let mut seen = Vec::new();
        for _ in 0..8 {
            render(&mut t, &c, ROW, 0);
            seen.push(t.readout().floor());
        }
        assert_eq!(seen, vec![0.0, 1.0, 258.0, 259.0, 0.0, 1.0, 258.0, 259.0]);
        let mut t = tracker();
        t.set_param(P_LOOP, 1.0);
        t.command(&c, CMD_JUMP, 2, 2, 0);
        let seen: Vec<f32> = (0..4).map(|_| { render(&mut t, &c, ROW, 0); t.readout().floor() }).collect();
        assert_eq!(seen, vec![514.0, 515.0, 512.0, 513.0], "a looped pattern stays at its position");
    }

    #[test]
    fn volume_column_instrument_default_and_slide() {
        let mut s = song(&[(4, &[(0, 0, cell(60, 2, 0, 0, 0)), (1, 0, cell(0, 0, 65, 0, 0)), (2, 0, cell(0, 0, 0, 0xA, 4)), (3, 0, cell(60, 2, 17, 0xC, 8))])], &[0]);
        s.volumes[2] = 32.0;
        let c = with_song(s);
        let mut t = tracker();
        let o = render(&mut t, &c, 4 * ROW, 0);
        assert_eq!(o[2][0], 0.5, "the instrument's volume");
        assert_eq!(o[2][2 * ROW - 1], 1.0);
        assert_eq!(o[2][3 * ROW - 1], 44.0 / 64.0, "five ticks of -4");
        assert_eq!(o[2][3 * ROW + 5], 8.0 / 64.0, "Cxx wins over the column");
        let step = o[2][ROW..3 * ROW].windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max);
        assert!(step <= 1.01 / (VOL_RAMP_S * SR), "volume ramps: {step}");
    }

    #[test]
    fn pitch_effects() {
        let cells: &[(usize, usize, Cell)] = &[
            (0, 0, cell(60, 1, 0, 1, 16)),  // up 1 semitone x 5 ticks
            (0, 1, cell(60, 1, 0, 0, 0x47)), // major arpeggio
            (0, 2, cell(60, 1, 0, 0, 0)),
            (1, 2, cell(67, 1, 0, 3, 32)), // slide to G at 2 semitones a tick: there after 4 ticks
            (0, 3, cell(60, 1, 0, 4, 0x48)),
        ];
        let c = with_song(song(&[(4, cells)], &[0]));
        let semis = |hz: f32| 69.0 + 12.0 * (hz / 440.0).log2();
        let get = |k: usize| render(&mut tracker(), &c, 2 * ROW, k);
        assert!((semis(get(0)[0][ROW - 1]) - 65.0).abs() < 0.01);
        let arp = get(1);
        let tick = ROW / 6;
        let seq: Vec<i32> = (0..6).map(|t| semis(arp[0][t * tick + 10]).round() as i32).collect();
        assert_eq!(seq, vec![60, 64, 67, 60, 64, 67]);
        let tone = get(2);
        assert_eq!(rises(&tone[1]), vec![0], "a slide to a note does not retrigger");
        assert!((semis(tone[0][2 * ROW - 1]) - 67.0).abs() < 0.01);
        let vib = get(3);
        let hi = vib[0][..ROW].iter().fold(0.0f32, |m, x| m.max(semis(*x)));
        assert!(hi > 60.5 && hi < 61.1, "{hi}");
    }

    #[test]
    fn cut_delay_retrigger_tempo() {
        let cells: &[(usize, usize, Cell)] = &[
            (0, 0, cell(60, 1, 0, 0xE, 0xD3)),
            (0, 1, cell(60, 1, 0, 0xE, 0xC2)),
            (0, 2, cell(60, 1, 0, 0xE, 0x92)),
            (1, 3, cell(0, 0, 0, 0xF, 3)),
            (2, 3, cell(60, 1, 0, 0xF, 250)),
            (3, 3, cell(61, 1, 0, 0, 0)),
        ];
        let c = with_song(song(&[(4, cells)], &[0]));
        let get = |k: usize| render(&mut tracker(), &c, 3 * ROW, k);
        let tick = ROW / 6;
        assert_eq!(rises(&get(0)[1])[0], 3 * tick);
        let cut = get(1);
        assert_eq!((cut[2][10], cut[2][2 * tick + 300]), (1.0, 0.0));
        assert_eq!(rises(&get(2)[1][..ROW]), vec![0, 2 * tick + 1, 4 * tick + 1]);
        // row 1 lasts 3 ticks of 960, row 2 (tempo 250 from its start) 3 ticks of 480
        let o = get(3);
        assert_eq!(rises(&o[1])[..2], [ROW + 3 * tick, ROW + 3 * tick + 3 * 480 + 1]);
    }

    #[test]
    fn effect_8_moves_the_control_output_smoothly() {
        let c = with_song(song(&[(8, &[(1, 0, cell(0, 0, 0, 8, 255)), (6, 0, cell(60, 1, 0, 8, 51))])], &[0]));
        let mut t = tracker();
        let o = render(&mut t, &c, 8 * ROW, 0).remove(4);
        assert_eq!(o[ROW - 1], 0.0);
        assert!((o[6 * ROW - 1] - 1.0).abs() < 2e-3 && (o[8 * ROW - 1] - 0.2).abs() < 0.08);
        assert!(o.windows(2).all(|w| (w[1] - w[0]).abs() < 1e-3), "glides");
        t.restart();
        let o = render(&mut t, &c, ROW, 0).remove(4);
        assert!(o[ROW - 1] < 0.03, "a rewind starts at 0 again");
    }

    #[test]
    fn mute_stop_and_audition() {
        let c = with_song(song(&[(4, &[(0, 0, cell(60, 1, 0, 0, 0)), (2, 0, cell(60, 1, 0, 0, 0))])], &[0]));
        let mut t = tracker();
        render(&mut t, &c, 100, 0);
        t.set_param(P_MUTE, 1.0);
        assert!(render(&mut t, &c, 4 * ROW, 0)[1].iter().all(|&g| g == 0.0));
        t.set_param(P_RUN, 0.0);
        assert!(render(&mut t, &c, 500, 0)[1].iter().all(|&g| g == 0.0));
        assert_eq!(t.readout(), -1.0);
        t.command(&c, CMD_NOTE_ON, 0, 72, 5);
        t.command(&c, CMD_NOTE_OFF, 0, 0, 0);
        let o = render(&mut t, &c, 4000, 0);
        let on = o[1].iter().filter(|&&g| g >= 0.5).count();
        assert!((1400..=1500).contains(&on), "a quick tap holds the gate 30 ms: {on}");
        assert_eq!(o[3][10], 5.0);
    }

    #[test]
    fn no_song_or_a_shorter_one_is_safe() {
        let mut t = tracker();
        assert!(render(&mut t, &ctx(SR), 1000, 0)[1].iter().all(|&g| g == 0.0));
        let long = with_song(song(&[(64, &[])], &[0, 0, 0, 0]));
        t.command(&long, CMD_JUMP, 3, 60, 0);
        render(&mut t, &long, ROW / 2, 0);
        let short = with_song(song(&[(2, &[(0, 0, cell(60, 1, 0, 0, 0))])], &[0]));
        render(&mut t, &short, 4 * ROW, 0);
        assert!(t.readout() < 2.0);
    }
}
