use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_VOWEL: usize = 0;
pub const P_DEPTH: usize = 1;
pub const P_SHIFT: usize = 2;
pub const P_SHARP: usize = 3;
pub const P_MIX: usize = 4;
pub const P_LEVEL: usize = 5;

/// First three formants (Hz) of U O A E I: rounded averages for men's voices, in the order in which
/// the mouth opens and then spreads, so that a sweep passes through neighbours.
const FORMANTS: [[f32; 3]; 5] = [
    [300.0, 870.0, 2240.0],
    [570.0, 840.0, 2410.0],
    [730.0, 1090.0, 2440.0],
    [530.0, 1840.0, 2480.0],
    [270.0, 2290.0, 3010.0],
];
const GAINS: [f32; 3] = [1.0, 0.7, 0.4];

/// Vowel: three band-passes at the formants of a vowel, with a Vowel mod input that moves between
/// them. Slots: 0 Audio, 1 Vowel mod (× Mod depth, in vowels).
pub struct Vowel {
    sr: f32,
    vowel: Smoothed,
    depth: f32,
    shift: f32,
    sharp: f32,
    mix: Smoothed,
    level: Smoothed,
    s: [[f32; 2]; 3],
    /// Filter coefficients, set every `STEP` samples and held between.
    g: [f32; 3],
    k: [f32; 3],
    count: usize,
}

const STEP: usize = 16;

impl Vowel {
    pub fn new(sr: f32) -> Vowel {
        Vowel {
            sr,
            vowel: Smoothed::new(sr, 10.0).init(2.0),
            depth: 0.0,
            shift: 1.0,
            sharp: 0.5,
            mix: Smoothed::new(sr, 10.0).init(1.0),
            level: Smoothed::new(sr, 10.0).init(1.0),
            s: [[0.0; 2]; 3],
            g: [0.0; 3],
            k: [1.0; 3],
            count: 0,
        }
    }
}

impl Dsp for Vowel {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_VOWEL => self.vowel.set_target(v.clamp(0.0, 4.0)),
            P_DEPTH => self.depth = v.clamp(0.0, 4.0),
            P_SHIFT => self.shift = (v.clamp(-12.0, 12.0) / 12.0).exp2(),
            P_SHARP => self.sharp = v.clamp(0.0, 1.0),
            P_MIX => self.mix.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 4.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let at = self.vowel.next() + self.depth * inputs[1][i];
            if self.count == 0 {
                let at = if at.is_finite() { at.clamp(0.0, 4.0) } else { 0.0 };
                let j = (at as usize).min(3);
                let t = at - j as f32;
                for n in 0..3 {
                    let f = FORMANTS[j][n] * (FORMANTS[j + 1][n] / FORMANTS[j][n]).powf(t) * self.shift;
                    self.g[n] = (std::f32::consts::PI * (f / self.sr).min(0.45)).tan();
                    // bandwidth 400 Hz (blurred) to 50 Hz (whistling), wider for the higher ones
                    let bw = 400.0 * (-3.0 * self.sharp).exp2() * (1.0 + 0.35 * n as f32);
                    self.k[n] = bw / f;
                }
            }
            self.count = (self.count + 1) % STEP;
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            let mut wet = 0.0;
            for n in 0..3 {
                let (g, k, s) = (self.g[n], self.k[n], &mut self.s[n]);
                let a1 = 1.0 / (1.0 + g * (g + k));
                let v3 = x - s[1];
                let v1 = a1 * s[0] + g * a1 * v3;
                let v2 = s[1] + g * v1;
                s[0] = flush(2.0 * v1 - s[0]);
                s[1] = flush(2.0 * v2 - s[1]);
                wet += GAINS[n] * k * v1;
            }
            // narrow bands let little through: make up for it
            wet *= 1.6 + 2.4 * self.sharp;
            let m = self.mix.next();
            outputs[0][i] = (x + m * (wet - x)) * self.level.next();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, run, sine};

    const SR: f32 = 48000.0;

    fn gain(vowel: f32, m: Option<f32>, hz: f32) -> f32 {
        let mut d = Vowel::new(SR);
        d.set_param(P_VOWEL, vowel);
        d.set_param(P_DEPTH, 4.0);
        d.set_param(P_SHARP, 0.8);
        let n = 24000;
        let x = sine(SR, hz, 0.5, n);
        let k = m.map(|v| vec![v; n]);
        mag(&run(&mut d, SR, &[Some(&x), k.as_deref()], n, 1).remove(0)[4000..], SR, hz) / 0.5
    }

    #[test]
    fn formants_stand_out() {
        for (v, f) in FORMANTS.iter().enumerate() {
            let hole = (f[1] * f[2]).sqrt();
            assert!(gain(v as f32, None, f[0]) > 4.0 * gain(v as f32, None, hole), "{v}");
        }
        assert!((gain(0.0, Some(0.5), 730.0) - gain(2.0, None, 730.0)).abs() < 0.01, "the mod input moves the vowel");
    }

    #[test]
    fn dry_at_mix_0_and_bounded_when_swept() {
        let mut d = Vowel::new(SR);
        d.set_param(P_MIX, 0.0);
        let x = sine(SR, 300.0, 0.5, 4800);
        assert_eq!(run(&mut d, SR, &[Some(&x), None], 4800, 1)[0], x);
        let mut d = Vowel::new(SR);
        d.set_param(P_DEPTH, 4.0);
        d.set_param(P_SHARP, 1.0);
        let (x, m) = (sine(SR, 440.0, 1.0, 48000), sine(SR, 30.0, 1.0, 48000));
        assert!(run(&mut d, SR, &[Some(&x), Some(&m)], 48000, 1)[0].iter().all(|v| v.abs() < 8.0));
    }
}
