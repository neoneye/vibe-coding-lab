use crate::node::{Ctx, Dsp};

pub const STEPS: usize = 16;
pub const P_RUN: usize = 0;
pub const P_TEMPO: usize = 1;
pub const P_RATE: usize = 2;
pub const P_LENGTH: usize = 3;
pub const P_GATE: usize = 4;
pub const P_GLIDE: usize = 5;
pub const P_OCTAVE: usize = 6;
/// 7 Preset: the page applies presets as ordinary param updates; ignored here.
pub const P_NOTES: usize = 8;
pub const P_FLAGS: usize = P_NOTES + STEPS;
pub const PARAMS: usize = P_FLAGS + STEPS;
/// Step flags (bits of the per-step flags param).
pub const F_ON: u32 = 1;
pub const F_ACCENT: u32 = 2;
pub const F_SLIDE: u32 = 4;
/// Rate (param 2): steps per beat for 1/4, 1/8, 1/16, 1/16 triplet.
const RATE_SPB: [f64; 4] = [1.0, 2.0, 4.0, 6.0];
const TEMPO_MIN: f64 = 40.0;
const TEMPO_MAX: f64 = 300.0;
/// The gate drops at least this long before an on-step that is not slid into.
const RETRIGGER_S: f64 = 0.001;
const VEL_ACCENT: f32 = 1.0;
const VEL_NORMAL: f32 = 0.7;
/// The default pattern (the page's "Starter" preset): a C minor arpeggio, accents on 1 and 9.
pub const STARTER_NOTES: [f32; STEPS] = [
    48.0, 51.0, 55.0, 60.0, 63.0, 60.0, 55.0, 51.0, 48.0, 51.0, 55.0, 60.0, 67.0, 63.0, 60.0, 55.0,
];
pub const STARTER_FLAGS: [u32; STEPS] = [3, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1];

fn midi_hz(m: f32) -> f32 {
    440.0 * ((m - 69.0) / 12.0).exp2()
}

/// A 16-step pitch sequencer. One instance (it does not run per voice) and, like the Drum
/// Machine, never broadcast into a polyphonic consumer (the engine reads it on voice 0 only).
/// Slot 0 Clock: when connected, each rising edge through 0.5 advances one step (Tempo and
/// Rate are ignored; a step lasts until the next edge). Outputs: 0 Pitch (Hz), 1 Gate (0/1),
/// 2 Velocity (accent 1.0, else 0.7).
/// Params: 0 Run, 1 Tempo (BPM), 2 Rate (`RATE_SPB`), 3 Length (1..16), 4 Gate (% of a step),
/// 5 Glide (ms), 6 Octave (−3..3), 7 Preset (UI only); 8+s note of step s (MIDI 48..72),
/// 24+s flags of step s (`F_ON`, `F_ACCENT`, `F_SLIDE`).
///
/// Slide works like a TB-303: a step with slide keeps the gate high into the next step (if that
/// one is on: no retrigger) and the pitch glides from its note to the next step's note over
/// Glide, starting at the next step. A slide into the same note is a tie. Every other on-step
/// retriggers: the gate drops at least `RETRIGGER_S` before it, even at Gate 100 %.
///
/// Timing as the Drum Machine: the beat position of sample k since the last rebase is
/// base + k·inc (f64), rebased on a tempo change and at every wrap; a step starts on the sample
/// whose half-sample-late position passes its beat, so at the same tempo it lands on the same
/// samples as the drums' 16ths. Run off → on, `restart` and a new loop table (`ctx.loops_gen`)
/// play step 0 on the next sample (a rewind while the gate is high drops it for that one sample,
/// so step 0 retriggers one sample late).
pub struct StepSeq {
    sr: f64,
    notes: [f32; STEPS],
    flags: [u32; STEPS],
    run: bool,
    tempo: f64,
    spb: f64,
    length: usize,
    gate_frac: f64,
    glide_ms: f32,
    octave: f32,
    base: f64,
    k: u64,
    inc: f64,
    cur_step: i32,
    /// The step before the current one (−1 after a rewind): a slide from it glides into this one.
    prev_step: i32,
    gen: u32,
    /// Current pitch in semitones (before Octave); None until a step has played.
    semis: Option<f32>,
    glide_from: f32,
    glide_to: f32,
    glide_pos: u32,
    glide_len: u32,
    vel: f32,
    // Clock input
    prev_clock: f32,
    since_edge: u64,
    gap: Option<u64>,
    /// The last Gate sample, and a rewind that lands while it is high: the next sample is forced
    /// low so step 0 still retriggers (one sample late).
    last_gate: f32,
    force_low: bool,
}

impl StepSeq {
    pub fn new(sr: f32) -> StepSeq {
        let tempo = 120.0;
        StepSeq {
            sr: sr as f64,
            notes: STARTER_NOTES,
            flags: STARTER_FLAGS,
            run: true,
            tempo,
            spb: 4.0,
            length: STEPS,
            gate_frac: 0.5,
            glide_ms: 60.0,
            octave: 0.0,
            base: 0.0,
            k: 0,
            inc: tempo / 60.0 / sr as f64,
            cur_step: -1,
            prev_step: -1,
            gen: 0,
            semis: None,
            glide_from: 0.0,
            glide_to: 0.0,
            glide_pos: 0,
            glide_len: 0,
            vel: 0.0,
            prev_clock: 0.0,
            since_edge: 0,
            gap: None,
            last_gate: 0.0,
            force_low: false,
        }
    }

    fn rewind(&mut self) {
        self.base = 0.0;
        self.k = 0;
        self.cur_step = -1;
        self.prev_step = -1;
        self.since_edge = 0;
        self.force_low = self.last_gate >= 0.5;
    }

    fn on(&self, s: usize) -> bool {
        self.flags[s] & F_ON != 0
    }

    /// Step `s` begins (`prev` the step before it, −1 for none).
    fn start_step(&mut self, s: usize, prev: i32) {
        self.prev_step = prev;
        self.cur_step = s as i32;
        if !self.on(s) {
            return;
        }
        self.vel = if self.flags[s] & F_ACCENT != 0 {
            VEL_ACCENT
        } else {
            VEL_NORMAL
        };
        let to = self.notes[s];
        let slid = prev >= 0 && self.flags[prev as usize] & (F_ON | F_SLIDE) == (F_ON | F_SLIDE);
        // a new note while the gate is still high (a Clock edge sooner than the last gap) retriggers: one sample low
        if !slid && self.last_gate >= 0.5 {
            self.force_low = true;
        }
        let len = (self.glide_ms as f64 * 0.001 * self.sr).round() as u32;
        match self.semis {
            Some(from) if slid && len > 0 && from != to => {
                self.glide_from = from;
                self.glide_to = to;
                self.glide_pos = 0;
                self.glide_len = len;
            }
            _ => {
                self.glide_len = 0;
                self.glide_to = to;
                self.semis = Some(to);
            }
        }
    }

    /// Gate level at `frac` of the current step (`step_s` seconds long).
    fn gate(&self, frac: f64, step_s: f64) -> f32 {
        if !self.run || self.cur_step < 0 {
            return 0.0;
        }
        let s = self.cur_step as usize;
        if !self.on(s) {
            return 0.0;
        }
        // a slide holds the gate to the next step's start (legato into it; an off step ends it there)
        if self.flags[s] & F_SLIDE != 0 {
            return 1.0;
        }
        let end = self.gate_frac.min(1.0 - RETRIGGER_S / step_s.max(1e-9));
        if frac < end {
            1.0
        } else {
            0.0
        }
    }

    fn pass_beats(&self) -> f64 {
        self.length as f64 / self.spb
    }

    fn set_length(&mut self, n: usize) {
        let mut p = self.base + self.k as f64 * self.inc;
        self.length = n;
        let l = self.pass_beats();
        if p >= l {
            p = p.rem_euclid(l);
        }
        self.base = p;
        self.k = 0;
        if self.cur_step >= n as i32 {
            self.cur_step %= n as i32;
        }
    }

    /// The pitch for this sample (advancing a glide).
    fn pitch(&mut self) -> f32 {
        let semis = if self.glide_pos < self.glide_len {
            let t = self.glide_pos as f32 / self.glide_len as f32;
            self.glide_pos += 1;
            let v = self.glide_from + (self.glide_to - self.glide_from) * t;
            self.semis = Some(v);
            v
        } else {
            if self.glide_len > 0 {
                self.semis = Some(self.glide_to);
                self.glide_len = 0;
            }
            self.semis.unwrap_or(self.notes[0])
        };
        midi_hz(semis + 12.0 * self.octave)
    }
}

impl Dsp for StepSeq {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_RUN => {
                let run = value >= 0.5;
                if run != self.run {
                    self.run = run;
                    if run {
                        self.rewind();
                    }
                }
            }
            P_TEMPO => {
                let tempo = (value as f64).clamp(TEMPO_MIN, TEMPO_MAX);
                if tempo != self.tempo {
                    self.base += self.k as f64 * self.inc;
                    self.k = 0;
                    self.tempo = tempo;
                    self.inc = tempo / 60.0 / self.sr;
                }
            }
            P_RATE => {
                let spb = RATE_SPB[value.round().clamp(0.0, 3.0) as usize];
                if spb != self.spb {
                    // keep the position in steps
                    let p = (self.base + self.k as f64 * self.inc) * self.spb;
                    self.base = p / spb;
                    self.k = 0;
                    self.spb = spb;
                }
            }
            P_LENGTH => {
                let n = value.round().clamp(1.0, STEPS as f32) as usize;
                if n != self.length {
                    self.set_length(n);
                }
            }
            P_GATE => self.gate_frac = (value as f64).clamp(5.0, 100.0) / 100.0,
            P_GLIDE => self.glide_ms = value.clamp(0.0, 1000.0),
            P_OCTAVE => self.octave = value.round().clamp(-3.0, 3.0),
            i if (P_NOTES..P_FLAGS).contains(&i) => self.notes[i - P_NOTES] = value.round().clamp(48.0, 72.0),
            i if (P_FLAGS..PARAMS).contains(&i) => self.flags[i - P_FLAGS] = value.round().clamp(0.0, 7.0) as u32,
            _ => {}
        }
    }

    fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        if ctx.loops_gen != self.gen {
            self.gen = ctx.loops_gen;
            self.rewind();
        }
        let clock = connected.first().copied().unwrap_or(false);
        let tempo_step_s = 60.0 / self.tempo / self.spb;
        for i in 0..frames {
            let (frac, step_s) = if clock {
                let c = inputs[0][i];
                let c = if c.is_finite() { c } else { 0.0 };
                let edge = self.prev_clock < 0.5 && c >= 0.5;
                self.prev_clock = c;
                if edge && self.run {
                    if self.cur_step >= 0 {
                        self.gap = Some(self.since_edge);
                    }
                    let cur = self.cur_step;
                    let s = if cur < 0 { 0 } else { (cur as usize + 1) % self.length };
                    self.start_step(s, cur);
                    self.since_edge = 0;
                }
                let gap_s = self.gap.map_or(tempo_step_s, |g| g as f64 / self.sr);
                let f = self.since_edge as f64 / self.sr / gap_s;
                self.since_edge += 1;
                (f, gap_s)
            } else if self.run {
                let sb = 1.0 / self.spb;
                let mut q = self.base + (self.k as f64 + 0.5) * self.inc;
                let pass = self.pass_beats();
                let mut wrapped = false;
                if q > pass {
                    self.base += self.k as f64 * self.inc - pass;
                    self.k = 0;
                    q -= pass;
                    wrapped = true;
                }
                let s = ((q / sb).floor() as usize).min(self.length - 1);
                if wrapped || s as i32 != self.cur_step {
                    let prev = self.cur_step;
                    self.start_step(s, prev);
                }
                self.k += 1;
                ((q - s as f64 * sb) / sb, tempo_step_s)
            } else {
                (0.0, tempo_step_s)
            };
            let g = if self.force_low {
                self.force_low = false;
                0.0
            } else {
                self.gate(frac, step_s)
            };
            self.last_gate = g;
            outputs[1][i] = g;
            outputs[0][i] = self.pitch();
            outputs[2][i] = self.vel;
        }
    }

    fn restart(&mut self) {
        self.rewind();
    }

    fn readout(&self) -> f32 {
        if self.run && self.cur_step >= 0 {
            self.cur_step as f32
        } else {
            -1.0
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        StepSeq, F_ACCENT, F_ON, F_SLIDE, PARAMS, P_FLAGS, P_GATE, P_GLIDE, P_LENGTH, P_NOTES, P_OCTAVE, P_RATE, P_RUN,
        P_TEMPO,
    };
    use crate::engine::Engine;
    use crate::node::Dsp;
    use crate::nodes::drums::{self, DrumMachine};
    use crate::nodes::testkit::{ctx, run, run_with};
    use crate::nodes::{TYPE_AMP, TYPE_DRUMS, TYPE_OUTPUT, TYPE_SEQ};

    const SR: f32 = 48000.0;

    fn hz(m: f32) -> f32 {
        440.0 * 2f32.powf((m - 69.0) / 12.0)
    }

    /// A sequencer at tempo 120, 1/16, length 16, gate 50 %, glide 60 ms, octave 0, every step on
    /// with note 60 unless `steps` says otherwise (index, note, flags).
    fn seq(steps: &[(usize, f32, f32)]) -> StepSeq {
        let mut s = StepSeq::new(SR);
        for (i, v) in params(steps).iter().enumerate() {
            s.set_param(i, *v);
        }
        s
    }

    fn params(steps: &[(usize, f32, f32)]) -> Vec<f32> {
        let mut p = vec![0.0f32; PARAMS];
        p[P_RUN] = 1.0;
        p[P_TEMPO] = 120.0;
        p[P_RATE] = 2.0;
        p[P_LENGTH] = 16.0;
        p[P_GATE] = 50.0;
        p[P_GLIDE] = 60.0;
        p[P_OCTAVE] = 0.0;
        for s in 0..16 {
            p[P_NOTES + s] = 60.0;
            p[P_FLAGS + s] = F_ON as f32;
        }
        for &(s, n, f) in steps {
            p[P_NOTES + s] = n;
            p[P_FLAGS + s] = f;
        }
        p
    }

    /// (pitch, gate, velocity) over `n` samples, clock slot empty.
    fn render(s: &mut StepSeq, n: usize) -> (Vec<f32>, Vec<f32>, Vec<f32>) {
        let o = run(s, SR, &[None], n, 3);
        (o[0].clone(), o[1].clone(), o[2].clone())
    }

    fn rises(g: &[f32]) -> Vec<usize> {
        let mut prev = 0.0;
        let mut v = Vec::new();
        for (i, &x) in g.iter().enumerate() {
            if prev < 0.5 && x >= 0.5 {
                v.push(i);
            }
            prev = x;
        }
        v
    }

    fn falls(g: &[f32]) -> Vec<usize> {
        (1..g.len()).filter(|&i| g[i - 1] >= 0.5 && g[i] < 0.5).collect()
    }

    #[test]
    fn seq_step_timing() {
        // a 16th at 120 BPM is 6000 samples; 64 passes (4096 steps) without drift
        let mut s = seq(&[]);
        let (_, g, _) = render(&mut s, 4096 * 6000);
        let r = rises(&g);
        assert_eq!(r.len(), 4096);
        for (k, &i) in r.iter().enumerate() {
            assert_eq!(i, k * 6000, "step {k}");
        }
    }

    #[test]
    fn seq_pitch_out() {
        let steps: Vec<(usize, f32, f32)> = (0..16)
            .map(|s| (s, 48.0 + 2.0 * s as f32 % 25.0, F_ON as f32))
            .collect();
        let mut s = seq(&steps);
        let (p, _, _) = render(&mut s, 16 * 6000);
        for (k, &(_, n, _)) in steps.iter().enumerate() {
            assert!(
                (p[k * 6000 + 3000] - hz(n)).abs() < 0.01,
                "step {k}: {} vs {}",
                p[k * 6000 + 3000],
                hz(n)
            );
        }
        let mut s = seq(&steps);
        s.set_param(P_OCTAVE, 1.0);
        let (p2, _, _) = render(&mut s, 6000);
        assert!((p2[3000] - 2.0 * hz(steps[0].1)).abs() < 0.02, "octave +1 doubles");
    }

    #[test]
    fn seq_gate_length() {
        let mut s = seq(&[]);
        let (_, g, _) = render(&mut s, 16 * 6000);
        let (r, f) = (rises(&g), falls(&g));
        for k in 0..15 {
            let len = f[k] as i64 - r[k] as i64;
            assert!((len - 3000).abs() <= 1, "step {k} gate {len} samples");
        }
    }

    #[test]
    fn seq_retrigger_at_100() {
        let mut s = seq(&[]);
        s.set_param(P_GATE, 100.0);
        let (_, g, _) = render(&mut s, 16 * 6000);
        let r = rises(&g);
        assert_eq!(r.len(), 16, "every step retriggers");
        for &i in r.iter().skip(1) {
            assert!(g[i - 48..i].iter().all(|v| *v < 0.5), "gate low for 1 ms before {i}");
        }
    }

    #[test]
    fn seq_slide_legato() {
        // step 0 slides into step 1 (60 → 67): gate stays high over the boundary, pitch glides over 60 ms
        let on = F_ON as f32;
        let mut s = seq(&[(0, 60.0, (F_ON | F_SLIDE) as f32), (1, 67.0, on)]);
        let (p, g, _) = render(&mut s, 2 * 6000);
        assert!(g[0..9000].iter().all(|v| *v >= 0.5), "no gap between step 0 and step 1");
        assert!((p[5999] - hz(60.0)).abs() < 0.01, "glide starts at step 1");
        let glide = (0.060 * SR) as usize;
        for i in 6000..6000 + glide {
            assert!(p[i + 1] >= p[i] - 1e-3, "monotone at {i}");
        }
        assert!(
            (p[6000 + glide + 1] - hz(67.0)).abs() < 0.01,
            "arrives after 60 ms: {}",
            p[6000 + glide + 1]
        );
        assert!(
            p[6000 + glide / 2] > hz(60.5) && p[6000 + glide / 2] < hz(66.5),
            "midway"
        );
        // a slide into the same note is a tie: gate high, pitch constant
        let mut s = seq(&[(0, 62.0, (F_ON | F_SLIDE) as f32), (1, 62.0, on)]);
        let (p, g, _) = render(&mut s, 2 * 6000);
        assert!(g[0..9000].iter().all(|v| *v >= 0.5));
        assert!(p[..12000].iter().all(|v| (v - hz(62.0)).abs() < 0.01));
    }

    #[test]
    fn seq_slide_into_off() {
        let mut s = seq(&[(0, 60.0, (F_ON | F_SLIDE) as f32), (1, 60.0, 0.0)]);
        let (_, g, _) = render(&mut s, 2 * 6000);
        assert!(g[..6000].iter().all(|v| *v >= 0.5), "held to the end of step 0");
        assert!(g[6000..12000].iter().all(|v| *v < 0.5), "falls at the off step's start");
    }

    #[test]
    fn seq_accent_velocity() {
        let mut s = seq(&[(1, 60.0, (F_ON | F_ACCENT) as f32)]);
        let (_, _, v) = render(&mut s, 2 * 6000);
        assert_eq!(v[100], 0.7);
        assert_eq!(v[6100], 1.0);
    }

    #[test]
    fn seq_length_wrap() {
        let mut s = seq(&[(5, 72.0, F_ON as f32)]);
        s.set_param(P_LENGTH, 5.0);
        let (p, g, _) = render(&mut s, 20 * 6000);
        assert_eq!(rises(&g).len(), 20);
        assert!(p.iter().all(|v| (v - hz(60.0)).abs() < 0.01), "step 5 (72) never plays");
    }

    #[test]
    fn seq_clock_input() {
        // a 3 Hz square clock: one step per rising edge, tempo ignored; gate 50 % of the measured gap (16000)
        let n = 48000 * 2;
        let clk: Vec<f32> = (0..n).map(|i| if i % 16000 < 8000 { 1.0 } else { 0.0 }).collect();
        let steps: Vec<(usize, f32, f32)> = (0..16).map(|s| (s, 48.0 + s as f32, F_ON as f32)).collect();
        let mut s = seq(&steps);
        let o = run(&mut s, SR, &[Some(&clk)], n, 3);
        let (p, g) = (&o[0], &o[1]);
        let r = rises(g);
        assert_eq!(r, (0..6).map(|k| k * 16000).collect::<Vec<_>>());
        for (k, &i) in r.iter().enumerate() {
            assert!(
                (p[i + 10] - hz(48.0 + k as f32)).abs() < 0.01,
                "edge {k} plays step {k}"
            );
        }
        let f = falls(g);
        for k in 1..5 {
            assert!(
                (f[k] as i64 - r[k] as i64 - 8000).abs() <= 1,
                "gate {} samples",
                f[k] as i64 - r[k] as i64
            );
        }
    }

    #[test]
    fn seq_clock_irregular_retriggers() {
        // clock edges at 0, 48000, 96000 and 104320 (a hand-played Keyboard Gate): the last edge comes while the gate
        // (50 % of the last 1 s gap) is still high; the new step must still retrigger (one sample low, then high)
        let n = 120000;
        let clk: Vec<f32> = (0..n)
            .map(|i| if [0, 48000, 96000, 104320].iter().any(|&e| i >= e && i < e + 4000) { 1.0 } else { 0.0 })
            .collect();
        let steps: Vec<(usize, f32, f32)> = (0..16).map(|s| (s, 48.0 + s as f32, F_ON as f32)).collect();
        let o = run(&mut seq(&steps), SR, &[Some(&clk)], n, 3);
        let r = rises(&o[1]);
        assert_eq!(r, vec![0, 48000, 96000, 104321]);
        assert!((o[0][104330] - hz(51.0)).abs() < 0.01, "the 4th edge plays step 4");
    }

    #[test]
    fn seq_restart_and_loops_gen() {
        let steps: Vec<(usize, f32, f32)> = (0..16).map(|s| (s, 48.0 + s as f32, F_ON as f32)).collect();
        let mut s = seq(&steps);
        let mut c = ctx(SR);
        let mut o = vec![vec![0.0f32; 128]; 3];
        let zero = vec![0.0f32; 128];
        let block = |s: &mut StepSeq, c: &crate::node::Ctx, o: &mut Vec<Vec<f32>>| {
            s.process(c, &[&zero], &[false], o, 128);
        };
        for _ in 0..200 {
            block(&mut s, &c, &mut o);
        }
        assert_eq!(s.readout(), 4.0, "25600 samples: step 4");
        s.restart();
        block(&mut s, &c, &mut o);
        // the restart lands while step 4's gate is high: one low sample, then step 0's gate rises
        assert_eq!(
            (s.readout(), o[1][0], o[1][1]),
            (0.0, 0.0, 1.0),
            "restart: step 0 on the next block, retriggered"
        );
        assert!((o[0][0] - hz(48.0)).abs() < 0.01);
        for _ in 0..100 {
            block(&mut s, &c, &mut o);
        }
        c.loops_gen += 1;
        block(&mut s, &c, &mut o);
        assert_eq!(s.readout(), 0.0, "a new loop table rewinds");
        s.set_param(P_RUN, 0.0);
        block(&mut s, &c, &mut o);
        assert_eq!(s.readout(), -1.0);
        assert!(o[1].iter().all(|v| *v == 0.0), "Run off: gate 0");
    }

    #[test]
    fn seq_tempo_change_keeps_position() {
        // halfway through step 2 at 120 BPM, switch to 60 BPM: step 3 starts 3000 · 2 samples later
        let mut s = seq(&[]);
        let o = run_with(&mut s, &ctx(SR), &[None], 40000, 3, |b, d| {
            if b == 117 {
                // sample 14976: step 2 (12000..18000) is at 2976/6000
                d.set_param(P_TEMPO, 60.0);
            }
        });
        let r = rises(&o[1]);
        assert_eq!(r[3], 14976 + 2 * (18000 - 14976), "step 3 at {}", r[3]);
    }

    #[test]
    fn seq_locks_with_drums() {
        // Drum Machine (kick on every step) and Sequencer, both 120 BPM 16ths: step starts coincide
        // sample-exact over 8 bars, also after a loop-table bump mid-bar
        let mut d = DrumMachine::new(SR);
        let mut dp = drum_params();
        dp[drums::WORD_BASE] = 0x5555 as f32;
        dp[drums::WORD_BASE + 1] = 0x5555 as f32;
        for (i, v) in dp.iter().enumerate() {
            d.set_param(i, *v);
        }
        let mut s = seq(&[]);
        let mut c = ctx(SR);
        let zero = vec![0.0f32; 128];
        let mut dout = vec![vec![0.0f32; 128]; drums::OUTPUTS];
        let mut sout = vec![vec![0.0f32; 128]; 3];
        let mut gate = Vec::new();
        for b in 0..(8 * 16 * 6000 / 128) {
            if b == 333 {
                c.loops_gen += 1;
            }
            d.process(&c, &[], &[], &mut dout, 128);
            s.process(&c, &[&zero], &[false], &mut sout, 128);
            gate.extend_from_slice(&sout[1]);
        }
        let hits: Vec<usize> = d
            .hits
            .iter()
            .filter(|h| h.k == 0 && !h.grace)
            .map(|h| h.at as usize)
            .collect();
        let r = rises(&gate);
        assert!(hits.len() > 100);
        assert_eq!(r.len(), hits.len());
        for (a, b) in r.iter().zip(&hits) {
            // the rewind lands while step 7's gate is high: step 0 retriggers one sample late (a low sample)
            let late = if *b == 333 * 128 { 1 } else { 0 };
            assert_eq!(*a, b + late, "drum hit at {b}");
        }
    }

    fn drum_params() -> Vec<f32> {
        let mut p = vec![0.0f32; drums::PARAMS];
        p[0] = 1.0;
        p[2] = 120.0;
        p[5] = 0.5;
        p[6] = 16.0;
        p[7] = 0.8;
        for k in 0..drums::VOICES {
            p[drums::KNOB_BASE + 4 * k + 1] = 0.5;
            p[drums::KNOB_BASE + 4 * k + 2] = 0.5;
            p[drums::KNOB_BASE + 4 * k + 3] = 0.8;
        }
        p
    }

    /// Graph buffer v2: (id, code, voices, params, links).
    fn graph(nodes: &[(f32, u32, usize, Vec<f32>, Vec<(f32, f32)>)]) -> Vec<f32> {
        let mut b = vec![2.0, nodes.len() as f32];
        for (id, code, voices, params, links) in nodes {
            b.extend_from_slice(&[*id, *code as f32, *voices as f32, params.len() as f32]);
            b.extend_from_slice(params);
            b.push(links.len() as f32);
            for (s, o) in links {
                b.extend_from_slice(&[*s, *o]);
            }
        }
        b
    }

    #[test]
    fn seq_not_broadcast() {
        // the Sequencer's Gate into an N-voice Amp (as in a Keyboard column): voice 0 reads it, the other
        // voices read silence, so the Output matches 1 voice
        let master = |n: usize| {
            let mut e = Engine::new(SR);
            e.set_graph(&graph(&[
                (1.0, TYPE_SEQ, 1, params(&[]), vec![(-1.0, 0.0)]),
                (2.0, TYPE_AMP, n, vec![0.5], vec![(1.0, 1.0), (-1.0, 0.0)]),
                (3.0, TYPE_OUTPUT, 1, vec![1.0], vec![(2.0, 0.0)]),
            ]));
            let mut x = Vec::new();
            let mut quiet = true;
            for _ in 0..200 {
                x.extend_from_slice(e.process(128));
                quiet &= (1..n).all(|v| e.node_out(2, 0, v).iter().all(|s| *s == 0.0));
            }
            (x, quiet)
        };
        let (one, _) = master(1);
        assert!(one.iter().fold(0.0f32, |m, v| m.max(v.abs())) > 0.1, "it sounds");
        for n in [4, 8] {
            let (x, quiet) = master(n);
            let diff = x.iter().zip(&one).fold(0.0f32, |m, (a, b)| m.max((a - b).abs()));
            assert!(
                diff < 1e-6 && quiet,
                "voices {n}: differs by {diff}, other voices quiet {quiet}"
            );
        }
    }

    #[test]
    fn seq_drums_type_codes() {
        assert_eq!((TYPE_SEQ, TYPE_DRUMS), (13, 10));
    }
}
