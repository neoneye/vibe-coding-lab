use super::ensemble::read;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_DECAY: usize = 0;
pub const P_SIZE: usize = 1;
pub const P_TONE: usize = 2;
pub const P_LOW_CUT: usize = 3;
pub const P_SHIMMER: usize = 4;
pub const P_INTERVAL: usize = 5;
pub const P_WATER: usize = 6;
pub const P_DRIFT: usize = 7;
pub const P_FREEZE: usize = 8;
pub const P_WIDTH: usize = 9;
pub const P_DRY: usize = 10;
pub const P_WET: usize = 11;

const LINES: usize = 8;
/// Loop lengths in samples at 48 kHz at full size: 85 to 230 ms.
const LENGTHS: [f32; LINES] = [4099.0, 4903.0, 5689.0, 6599.0, 7573.0, 8647.0, 9811.0, 11003.0];
const SMEAR: [[f32; 4]; 2] = [[347.0, 521.0, 1009.0, 1693.0], [367.0, 487.0, 1061.0, 1621.0]];
/// Water: this many all-passes of this many samples hold low notes back longer than high ones.
const ICE: usize = 96;
const ICE_STEP: usize = 5;
const ICE_G: f32 = 0.72;
/// Length of a grain of the left pitch shifter; the right one's are longer, so that they do not beat together.
const GRAIN: f32 = 3600.0;

struct Ring {
    buf: Vec<f32>,
    w: usize,
}

impl Ring {
    fn new(len: usize) -> Ring {
        Ring { buf: vec![0.0; (len + 8).next_power_of_two()], w: 0 }
    }
    #[inline]
    fn push(&mut self, x: f32) {
        self.w = (self.w + 1) & (self.buf.len() - 1);
        self.buf[self.w] = flush(x);
    }
    #[inline]
    fn back(&self, d: usize) -> f32 {
        self.buf[self.w.wrapping_sub(d) & (self.buf.len() - 1)]
    }
    #[inline]
    fn read(&self, d: f32) -> f32 {
        read(&self.buf, self.w, d.max(2.0))
    }
}

/// Moves what it is fed by an interval: two grains that fade into each other.
struct Shifter {
    ring: Ring,
    phase: f32,
}

impl Shifter {
    #[inline]
    fn next(&mut self, x: f32, ratio: f32, grain: f32) -> f32 {
        self.ring.push(x);
        self.phase = (self.phase + (1.0 - ratio) / grain).rem_euclid(1.0);
        let other = (self.phase + 0.5).fract();
        let w = (std::f32::consts::PI * self.phase).sin().powi(2);
        w * self.ring.read(4.0 + self.phase * grain) + (1.0 - w) * self.ring.read(4.0 + other * grain)
    }
}

/// Abyss: a reverb for places without walls. Up to a minute of tail, which can climb or sink by an interval every time it
/// comes round (Shimmer), drift in pitch, or stand still for good (Freeze). Water makes a sound travel as it does along a
/// sheet of ice: high notes arrive first, so a click becomes a falling chirp. Slots: 0 Left, 1 Right.
/// Outputs 0 Left, 1 Right, 2 Mono.
pub struct Abyss {
    sr: f32,
    decay: f32,
    size: Smoothed,
    tone: f32,
    low_cut: f32,
    shimmer: Smoothed,
    ratio: f32,
    water: Smoothed,
    drift: Smoothed,
    freeze: Smoothed,
    width: Smoothed,
    dry: Smoothed,
    wet: Smoothed,
    ice: Vec<f32>,
    ice_at: usize,
    smear: [[Ring; 4]; 2],
    lines: [Ring; LINES],
    damp: [f32; LINES],
    thin: [f32; LINES],
    shift: [Shifter; 2],
    phase: [f32; 2],
}

impl Abyss {
    pub fn new(sr: f32) -> Abyss {
        let k = sr / 48000.0;
        let s = |ms: f32, v: f32| Smoothed::new(sr, ms).init(v);
        Abyss {
            sr,
            decay: 9.0,
            size: s(300.0, 0.7),
            tone: 4200.0,
            low_cut: 90.0,
            shimmer: s(30.0, 0.0),
            ratio: 2.0,
            water: s(30.0, 0.0),
            drift: s(50.0, 0.3),
            freeze: s(60.0, 0.0),
            width: s(20.0, 1.0),
            dry: s(10.0, 1.0),
            wet: s(10.0, 0.4),
            ice: vec![0.0; ICE * ICE_STEP],
            ice_at: 0,
            smear: std::array::from_fn(|c| std::array::from_fn(|i| Ring::new((SMEAR[c][i] * k) as usize))),
            lines: std::array::from_fn(|i| Ring::new((LENGTHS[i] * k) as usize + 256)),
            damp: [0.0; LINES],
            thin: [0.0; LINES],
            shift: std::array::from_fn(|c| Shifter { ring: Ring::new((1.21 * GRAIN * k) as usize + 64), phase: 0.25 * c as f32 }),
            phase: [0.0, 0.37],
        }
    }
}

impl Dsp for Abyss {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_DECAY => self.decay = v.clamp(0.3, 60.0),
            P_SIZE => self.size.set_target(v.clamp(0.1, 1.0)),
            P_TONE => self.tone = v.clamp(200.0, 20000.0),
            P_LOW_CUT => self.low_cut = v.clamp(10.0, 2000.0),
            P_SHIMMER => self.shimmer.set_target(v.clamp(0.0, 1.0)),
            P_INTERVAL => self.ratio = (v.round().clamp(-12.0, 12.0) / 12.0).exp2(),
            P_WATER => self.water.set_target(v.clamp(0.0, 1.0)),
            P_DRIFT => self.drift.set_target(v.clamp(0.0, 1.0)),
            P_FREEZE => self.freeze.set_target(v.round().clamp(0.0, 1.0)),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 1.0)),
            P_DRY => self.dry.set_target(v.clamp(0.0, 1.0)),
            P_WET => self.wet.set_target(v.clamp(0.0, 2.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let k = self.sr / 48000.0;
        let pole = |hz: f32| 1.0 - (-std::f32::consts::TAU * (hz / self.sr).min(0.45)).exp();
        let (lp0, hp0) = (pole(self.tone), pole(self.low_cut));
        let size0 = self.size.value();
        let keep0: [f32; LINES] = std::array::from_fn(|n| 10f32.powf(-3.0 * LENGTHS[n] * size0 / 48000.0 / self.decay));
        for i in 0..frames {
            let clean = |x: f32| if x.is_finite() { x } else { 0.0 };
            let (l, r) = (clean(inputs[0][i]), clean(inputs[1][i]));
            let (size, shimmer, water, drift) = (self.size.next(), self.shimmer.next(), self.water.next(), self.drift.next());
            let (freeze, width, dry, wet) = (self.freeze.next(), self.width.next(), self.dry.next(), self.wet.next());
            let mut d = [l, r];
            // along the ice: every step of the chain is a ring of ICE_STEP samples in one buffer
            let mut x = 0.5 * (l + r);
            if water > 0.0 {
                let at = self.ice_at;
                for cell in self.ice.chunks_exact_mut(ICE_STEP) {
                    let late = cell[at];
                    let v = x + ICE_G * late;
                    cell[at] = v;
                    x = late - ICE_G * v;
                }
                if x.abs() < 1e-18 {
                    x = 0.0;
                }
                self.ice_at = (at + 1) % ICE_STEP;
                for v in d.iter_mut() {
                    *v += water * (1.3 * x - *v);
                }
            }
            let chirp = [d[0] - l, d[1] - r];
            for (c, x) in d.iter_mut().enumerate() {
                for (n, a) in self.smear[c].iter_mut().enumerate() {
                    let g = if n < 2 { 0.7 } else { 0.6 };
                    let late = a.back((SMEAR[c][n] * k) as usize);
                    let v = *x - g * late;
                    a.push(v);
                    *x = late + g * v;
                }
            }
            for (p, hz) in self.phase.iter_mut().zip([0.11, 0.073]) {
                *p = (*p + hz / self.sr).fract();
            }
            let a = (self.phase[0] * std::f32::consts::TAU).sin_cos();
            let b = (self.phase[1] * std::f32::consts::TAU).sin_cos();
            let wob = [a.0, b.1, -a.1, -b.0, a.1, b.0, -a.0, -b.1];
            let mut v = [0.0f32; LINES];
            for n in 0..LINES {
                let x = self.lines[n].read(LENGTHS[n] * k * size + (1.0 + wob[n]) * 60.0 * k * drift);
                // frozen: nothing is lost and nothing comes in
                let keep = keep0[n] + freeze * (0.9999 - keep0[n]);
                let (lp, hp) = (lp0 + freeze * (1.0 - lp0), hp0 * (1.0 - freeze));
                self.damp[n] = flush(self.damp[n] + lp * (x - self.damp[n]));
                self.thin[n] = flush(self.thin[n] + hp * (self.damp[n] - self.thin[n]));
                v[n] = keep * (self.damp[n] - (1.0 - freeze) * self.thin[n]);
            }
            let wl = v[0] - v[2] + v[4] - v[6];
            let wr = v[1] - v[3] + v[5] - v[7];
            if shimmer > 0.0 {
                // one direction out of the four that each side's lines span is moved and put back: never more than was
                // taken, so it cannot run away
                let grain = [GRAIN * k, 1.21 * GRAIN * k];
                let s = shimmer * (1.0 - freeze);
                for c in 0..2 {
                    let part = 0.5 * [wl, wr][c];
                    let y = self.shift[c].next(part, self.ratio, grain[c]);
                    for (n, sign) in [0.5, -0.5, 0.5, -0.5].iter().enumerate() {
                        v[2 * n + c] += s * sign * (y - part);
                    }
                }
            }
            for step in [1usize, 2, 4] {
                for n in 0..LINES {
                    if n & step == 0 {
                        let (a, b) = (v[n], v[n + step]);
                        v[n] = a + b;
                        v[n + step] = a - b;
                    }
                }
            }
            let into = 1.0 - freeze;
            for (n, line) in self.lines.iter_mut().enumerate() {
                let sign = if n & 2 == 0 { 0.4 } else { -0.4 };
                line.push(v[n] * 0.353_553_4 + into * sign * d[n % 2]);
            }
            let mid = 0.5 * (wl + wr);
            let out = [
                dry * l + wet * (mid + width * (wl - mid) + 0.5 * into * chirp[0]),
                dry * r + wet * (mid + width * (wr - mid) + 0.5 * into * chirp[1]),
            ];
            outputs[0][i] = out[0];
            outputs[1][i] = out[1];
            outputs[2][i] = 0.5 * (out[0] + out[1]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn through(set: &[(usize, f32)], secs: f32, f: impl Fn(usize) -> f32) -> Vec<Vec<f32>> {
        let mut d = Abyss::new(SR);
        for &(i, v) in [(P_DRY, 0.0), (P_WET, 1.0)].iter().chain(set) {
            d.set_param(i, v);
        }
        let x: Vec<f32> = (0..(secs * SR) as usize).map(f).collect();
        run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3)
    }
    fn blip(hz: f32) -> impl Fn(usize) -> f32 {
        move |i| if i < 9600 { 0.5 * (i as f32 * std::f32::consts::TAU * hz / SR).sin() * (i as f32 * std::f32::consts::PI / 9600.0).sin() } else { 0.0 }
    }
    fn at(y: &[f32], t: f32) -> f32 {
        rms(&y[(t * SR) as usize..((t + 0.5) * SR) as usize])
    }

    #[test]
    fn decays_in_its_time() {
        for decay in [3.0, 12.0] {
            let o = through(&[(P_DECAY, decay), (P_TONE, 20000.0), (P_LOW_CUT, 10.0)], 5.0, |i| if i < 9600 { 0.3 * ((i * i) as f32 * 0.00003 + i as f32 * 0.02).sin() } else { 0.0 });
            let db = 20.0 * (at(&o[0], 1.0) / at(&o[0], 4.0)).log10();
            let want = 60.0 * 3.0 / decay;
            assert!((db / want - 1.0).abs() < 0.25, "{decay} s: {db} dB in 3 s, want {want}");
        }
    }

    #[test]
    fn freeze_holds_and_lets_nothing_in() {
        let mut d = Abyss::new(SR);
        d.set_param(P_DRY, 0.0);
        d.set_param(P_WET, 1.0);
        let f = blip(400.0);
        let x: Vec<f32> = (0..48000).map(&f).collect();
        run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3);
        d.set_param(P_FREEZE, 1.0);
        let silence = vec![0.0; 480000];
        let o = run(&mut d, SR, &[Some(&silence), Some(&silence)], silence.len(), 3);
        let (a, b) = (at(&o[0], 1.0), at(&o[0], 9.0));
        assert!(b > 0.6 * a && b < 1.5 * a, "{a} then {b}");
        let loud: Vec<f32> = (0..96000).map(|i| 0.5 * (i as f32 * 0.3).sin()).collect();
        let o = run(&mut d, SR, &[Some(&loud), Some(&loud)], loud.len(), 3);
        assert!(at(&o[0], 1.0) < 1.5 * a, "new sound stays out");
    }

    #[test]
    fn shimmer_climbs_and_never_grows() {
        let o = through(&[(P_DECAY, 20.0), (P_SHIMMER, 0.8), (P_INTERVAL, 12.0), (P_TONE, 20000.0), (P_DRIFT, 0.0)], 5.0, blip(440.0));
        let (bin, s) = spectrum(&o[0][96000..], SR);
        let near = |f: f32| (-90..=90).map(|k| s[((f / bin) as i32 + k) as usize]).fold(0.0, f32::max);
        assert!(near(880.0) > 0.2 * near(440.0), "octave {} against {}", near(880.0), near(440.0));
        let long = through(&[(P_DECAY, 60.0), (P_SHIMMER, 1.0), (P_INTERVAL, 7.0), (P_LOW_CUT, 10.0)], 20.0, |i| if i < 48000 { 0.5 * (i as f32 * 0.05).sin() } else { 0.0 });
        assert!(at(&long[0], 19.0) < at(&long[0], 2.0), "{} then {}", at(&long[0], 2.0), at(&long[0], 19.0));
    }

    #[test]
    fn water_holds_low_notes_back() {
        // a click through the ice: when do 300 Hz and 3 kHz arrive?
        let mut d = Abyss::new(SR);
        for (i, v) in [(P_WATER, 1.0), (P_DRY, 0.0), (P_WET, 1.0), (P_DECAY, 0.3)] {
            d.set_param(i, v);
        }
        let mut x = vec![0.0; 9600];
        x[10] = 1.0;
        let o = run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3).remove(0);
        let when = |hz: f32| {
            let mut best = (0.0, 0);
            for s in (0..3600).step_by(60) {
                let m = crate::nodes::testkit::mag(&o[s..s + 480], SR, hz);
                if m > best.0 {
                    best = (m, s);
                }
            }
            best.1 as f32 / 48.0
        };
        assert!(when(300.0) > when(3000.0) + 15.0, "300 Hz after {} ms, 3 kHz after {} ms", when(300.0), when(3000.0));
    }

    #[test]
    fn survives_moving_everything() {
        let mut d = Abyss::new(SR);
        let mut peak = 0.0f32;
        for k in 0..60 {
            for p in 0..12 {
                let lo_hi = [(0.3, 60.0), (0.1, 1.0), (200.0, 20000.0), (10.0, 2000.0), (0.0, 1.0), (-12.0, 12.0), (0.0, 1.0), (0.0, 1.0), (0.0, 1.0), (0.0, 1.0), (0.0, 1.0), (0.0, 1.0)][p];
                d.set_param(p, lo_hi.0 + (lo_hi.1 - lo_hi.0) * (((k * 7 + p * 13) % 11) as f32 / 10.0));
            }
            let x: Vec<f32> = (0..9600).map(|i| 0.4 * ((i + k * 9600) as f32 * 0.037).sin()).collect();
            for v in run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3).concat() {
                assert!(v.is_finite());
                peak = peak.max(v.abs());
            }
        }
        assert!(peak < 12.0, "{peak}");
    }
}
