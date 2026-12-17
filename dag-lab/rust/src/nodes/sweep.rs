use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_POSITION: usize = 0;
pub const P_RESONANCE: usize = 1;
pub const P_DEPTH: usize = 2;
pub const P_LEVEL: usize = 3;

/// Nothing happens this close to the middle.
const REST: f32 = 0.02;
const LOW_HZ: f32 = 38.0;
const HIGH_HZ: f32 = 19000.0;
const STEP: usize = 8;

/// Sweep: the one-knob filter of a DJ mixer, for stereo. Left of the middle it is a low-pass that closes, right of it a
/// high-pass that opens, both 24 dB an octave. Slots: 0 Left, 1 Right, 2 Position mod (x Mod depth).
/// Outputs 0 Left, 1 Right, 2 Mono.
pub struct Sweep {
    sr: f32,
    position: Smoothed,
    res: Smoothed,
    depth: f32,
    level: Smoothed,
    /// Two filters in a row for each side.
    s: [[[f32; 2]; 2]; 2],
    g: f32,
    k: [f32; 2],
    /// How much of the filtered sound is heard, and which side of the knob made it.
    wet: f32,
    high: bool,
    count: usize,
}

impl Sweep {
    pub fn new(sr: f32) -> Sweep {
        Sweep {
            sr,
            position: Smoothed::new(sr, 15.0).init(0.0),
            res: Smoothed::new(sr, 15.0).init(0.3),
            depth: 0.0,
            level: Smoothed::new(sr, 10.0).init(1.0),
            s: [[[0.0; 2]; 2]; 2],
            g: 1.0,
            k: [1.0; 2],
            wet: 0.0,
            high: false,
            count: 0,
        }
    }
}

impl Dsp for Sweep {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_POSITION => self.position.set_target(v.clamp(-1.0, 1.0)),
            P_RESONANCE => self.res.set_target(v.clamp(0.0, 1.0)),
            P_DEPTH => self.depth = v.clamp(0.0, 1.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 2.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let at = self.position.next() + self.depth * if inputs[2][i].is_finite() { inputs[2][i] } else { 0.0 };
            let (res, level) = (self.res.next(), self.level.next());
            if self.count == 0 {
                let at = at.clamp(-1.0, 1.0);
                let x = ((at.abs() - REST) / (1.0 - REST)).max(0.0);
                // the side changes only while the filter is not heard
                if self.wet < 1e-3 {
                    self.high = at > 0.0;
                    if x > 0.0 {
                        self.s = [[[0.0; 2]; 2]; 2];
                    }
                }
                let same = (at > 0.0) == self.high;
                let hz = if self.high { LOW_HZ * (HIGH_HZ / LOW_HZ).powf(if same { x } else { 0.0 }) } else { HIGH_HZ * (LOW_HZ / HIGH_HZ).powf(if same { x } else { 0.0 }) };
                self.g = (std::f32::consts::PI * (hz / self.sr).min(0.45)).tan();
                // Butterworth when Resonance is 0; only the second filter peaks
                self.k = [1.848, 0.765 * (1.0 - 0.93 * res)];
            }
            self.count = (self.count + 1) % STEP;
            let want = if (at.abs() > REST) && ((at > 0.0) == self.high) { 1.0 } else { 0.0 };
            self.wet += (want - self.wet) * 0.004;
            if self.wet < 1e-5 {
                self.wet = 0.0;
            }
            let trim = level * (1.0 - 0.35 * res * self.wet);
            let mut y = [0.0; 2];
            for c in 0..2 {
                let dry = if inputs[c][i].is_finite() { inputs[c][i] } else { 0.0 };
                let mut x = dry;
                if self.wet > 0.0 {
                    for (s, k) in self.s[c].iter_mut().zip(self.k) {
                        let a = 1.0 / (1.0 + self.g * (self.g + k));
                        let v3 = x - s[1];
                        let v1 = a * s[0] + self.g * a * v3;
                        let v2 = s[1] + self.g * v1;
                        // a loud peak bends instead of running away
                        s[0] = flush((2.0 * v1 - s[0]).clamp(-8.0, 8.0));
                        s[1] = flush((2.0 * v2 - s[1]).clamp(-8.0, 8.0));
                        x = if self.high { x - k * v1 - v2 } else { v2 };
                    }
                }
                y[c] = (dry + self.wet * (x - dry)) * trim;
            }
            outputs[0][i] = y[0];
            outputs[1][i] = y[1];
            outputs[2][i] = 0.5 * (y[0] + y[1]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, run, sine};

    const SR: f32 = 48000.0;

    fn gain(position: f32, hz: f32) -> f32 {
        let mut d = Sweep::new(SR);
        d.set_param(P_POSITION, position);
        d.set_param(P_RESONANCE, 0.0);
        let x = sine(SR, hz, 0.5, 24000);
        let o = run(&mut d, SR, &[Some(&x), Some(&x), None], 24000, 3);
        assert_eq!(o[0], o[1]);
        mag(&o[0][8000..], SR, hz) / 0.5
    }

    #[test]
    fn left_takes_the_highs_right_the_lows_and_the_middle_nothing() {
        assert_eq!((gain(0.0, 100.0) * 1e3).round(), 1e3);
        assert_eq!((gain(0.0, 8000.0) * 1e3).round(), 1e3);
        assert!(gain(-0.6, 100.0) > 0.9 && gain(-0.6, 6000.0) < 0.001, "{} {}", gain(-0.6, 100.0), gain(-0.6, 6000.0));
        assert!(gain(0.6, 100.0) < 0.001 && gain(0.6, 6000.0) > 0.9, "{} {}", gain(0.6, 100.0), gain(0.6, 6000.0));
    }

    #[test]
    fn bounded_across_the_whole_knob_with_full_resonance() {
        let mut d = Sweep::new(SR);
        d.set_param(P_RESONANCE, 1.0);
        d.set_param(P_DEPTH, 1.0);
        let x = sine(SR, 110.0, 0.8, 96000);
        let m = sine(SR, 1.3, 1.0, 96000);
        let o = run(&mut d, SR, &[Some(&x), Some(&x), Some(&m)], 96000, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 8.0));
    }
}
