use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// State-variable filter (Simper/Cytomic TPT). Outputs: 0 low-pass, 1 high-pass,
/// 2 band-pass, 3 notch. Damping `k = sqrt(2)·(1 − 0.985·resonance)`: resonance 0 is
/// Q ≈ 0.707 (Butterworth), resonance 1 is Q ≈ 47. Identity: in = LP + k·BP + HP.
pub struct Filter {
    sr: f32,
    cutoff: Smoothed,
    resonance: Smoothed,
    mod_depth: f32,
    ic1: f32,
    ic2: f32,
    last_fc: f32,
    last_k: f32,
    g: f32,
    a1: f32,
    a2: f32,
    a3: f32,
}

impl Filter {
    pub fn new(sr: f32) -> Filter {
        Filter {
            sr,
            cutoff: Smoothed::new(sr, 10.0).init(1200.0),
            resonance: Smoothed::new(sr, 10.0).init(0.2),
            mod_depth: 0.0,
            ic1: 0.0,
            ic2: 0.0,
            last_fc: -1.0,
            last_k: -1.0,
            g: 0.0,
            a1: 0.0,
            a2: 0.0,
            a3: 0.0,
        }
    }
}

impl Dsp for Filter {
    fn set_param(&mut self, index: usize, v: f32) {
        match index {
            0 => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            1 => self.resonance.set_target(v.clamp(0.0, 1.0)),
            2 => self.mod_depth = v.clamp(0.0, 8.0),
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let max_fc = 0.45 * self.sr;
        for i in 0..frames {
            let base = self.cutoff.next();
            let res = self.resonance.next();
            let m = inputs[1][i];
            let mut fc = base * (self.mod_depth * m).exp2();
            if !fc.is_finite() {
                fc = 20.0;
            }
            let fc = fc.clamp(20.0, max_fc);
            let k = std::f32::consts::SQRT_2 * (1.0 - 0.985 * res);
            if fc != self.last_fc || k != self.last_k {
                self.last_fc = fc;
                self.last_k = k;
                self.g = (std::f32::consts::PI * fc / self.sr).tan();
                self.a1 = 1.0 / (1.0 + self.g * (self.g + k));
                self.a2 = self.g * self.a1;
                self.a3 = self.g * self.a2;
            }
            // the slot buffer, not `connected`: an input being disconnected is still fading out
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            let v3 = x - self.ic2;
            let v1 = self.a1 * self.ic1 + self.a2 * v3;
            let v2 = self.ic2 + self.a2 * self.ic1 + self.a3 * v3;
            self.ic1 = flush(2.0 * v1 - self.ic1);
            self.ic2 = flush(2.0 * v2 - self.ic2);
            let hp = x - k * v1 - v2;
            outputs[0][i] = v2;
            outputs[1][i] = hp;
            outputs[2][i] = v1;
            outputs[3][i] = v2 + hp;
        }
    }
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.ic1, self.ic2]
    }
}
