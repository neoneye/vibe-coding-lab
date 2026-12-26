use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Feed-forward compressor. Detector: peak hold on |x| with exponential release decay, one-pole attack smoothing, converted to dB. Gain computer: standard
/// quadratic soft knee. Detects on slot 1 (sidechain) when connected, else slot 0.
/// Output 1 is `1 − compression gain` (makeup is not part of the gain reduction).
pub struct Compressor {
    sr: f32,
    threshold: Smoothed,
    ratio: Smoothed,
    knee: Smoothed,
    makeup: Smoothed,
    attack_coef: f32,
    release_coef: f32,
    env: f32,
    peak: f32,
}

fn coef(sr: f32, ms: f32) -> f32 {
    (-1.0 / (ms * 0.001 * sr)).exp()
}

impl Compressor {
    pub fn new(sr: f32) -> Compressor {
        Compressor {
            sr,
            threshold: Smoothed::new(sr, 10.0).init(-24.0),
            ratio: Smoothed::new(sr, 10.0).init(4.0),
            knee: Smoothed::new(sr, 10.0).init(6.0),
            makeup: Smoothed::new(sr, 10.0).init(6.0),
            attack_coef: coef(sr, 5.0),
            release_coef: coef(sr, 150.0),
            env: 0.0,
            peak: 0.0,
        }
    }
}

impl Dsp for Compressor {
    fn set_param(&mut self, index: usize, v: f32) {
        match index {
            0 => self.threshold.set_target(v.clamp(-60.0, 0.0)),
            1 => self.ratio.set_target(v.clamp(1.0, 20.0)),
            2 => self.knee.set_target(v.clamp(0.0, 24.0)),
            3 => self.attack_coef = coef(self.sr, v.clamp(0.1, 200.0)),
            4 => self.release_coef = coef(self.sr, v.clamp(10.0, 2000.0)),
            5 => self.makeup.set_target(v.clamp(0.0, 24.0)),
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let det = if connected[1] { 1 } else { 0 };
        for i in 0..frames {
            let t = self.threshold.next();
            let slope = 1.0 / self.ratio.next() - 1.0;
            let w = self.knee.next();
            let mk = self.makeup.next();
            let x = inputs[det][i].abs();
            let x = if x.is_finite() { x } else { 0.0 };
            // Peak hold decaying with the release constant, then a one-pole attack
            // smoother on the rising side: the level tracks the peak, not the mean.
            self.peak = flush((self.peak * self.release_coef).max(x));
            if self.peak > self.env {
                self.env = flush(self.attack_coef * self.env + (1.0 - self.attack_coef) * self.peak);
            } else {
                self.env = self.peak;
            }
            let level = 20.0 * self.env.max(1e-9).log10();
            let over = level - t;
            let red_db = if 2.0 * over < -w {
                0.0
            } else if w > 0.0 && 2.0 * over.abs() <= w {
                slope * (over + w * 0.5) * (over + w * 0.5) / (2.0 * w)
            } else {
                slope * over
            };
            let gain = 10f32.powf(red_db / 20.0);
            outputs[0][i] = inputs[0][i] * gain * 10f32.powf(mk / 20.0);
            outputs[1][i] = 1.0 - gain;
        }
    }
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.peak, self.env]
    }
}
