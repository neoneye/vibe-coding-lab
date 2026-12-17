use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_RATE: usize = 0;
pub const P_DEPTH: usize = 1;
pub const P_WIDTH: usize = 2;
pub const P_MIX: usize = 3;

const TAPS: usize = 3;
/// Centre delay of the three taps and the second, faster wobble of a string machine: its rate over
/// the slow one's and its share of the depth.
const CENTER_MS: [f32; TAPS] = [9.1, 13.3, 17.9];
const FAST: f32 = 9.3;
const FAST_SHARE: f32 = 0.12;
const MAX_DEPTH_MS: f32 = 8.0;
/// Below this the copies are left out: a low end spread to the sides is weak and hollow.
const LOW_HZ: f32 = 160.0;

/// Ensemble: three copies of the sound, each a little late and slowly out of tune, the way a string
/// machine makes one oscillator sound like a section. They sit left, middle and right. Slot 0 Audio
/// (voices are summed). Outputs 0 Left, 1 Right, 2 Mono.
pub struct Ensemble {
    sr: f32,
    rate: f32,
    depth: Smoothed,
    width: Smoothed,
    mix: Smoothed,
    phase: f32,
    fast: f32,
    buf: Vec<f32>,
    w: usize,
    low: [f32; 2],
}

impl Ensemble {
    pub fn new(sr: f32) -> Ensemble {
        let n = (((CENTER_MS[2] + MAX_DEPTH_MS * 1.2) * 0.001 * sr) as usize + 8).next_power_of_two();
        Ensemble {
            sr,
            rate: 0.5,
            depth: Smoothed::new(sr, 20.0).init(2.0),
            width: Smoothed::new(sr, 10.0).init(1.0),
            mix: Smoothed::new(sr, 10.0).init(0.5),
            phase: 0.0,
            fast: 0.0,
            buf: vec![0.0; n],
            w: 0,
            low: [0.0; 2],
        }
    }
}

/// Four-point Hermite read `d` samples (at least 2) behind `w`.
#[inline]
pub(crate) fn read(buf: &[f32], w: usize, d: f32) -> f32 {
    let mask = buf.len() - 1;
    let i = d as usize;
    let t = d - i as f32;
    let at = |k: usize| buf[w.wrapping_sub(k) & mask];
    let (a, b, c, e) = (at(i - 1), at(i), at(i + 1), at(i + 2));
    let c1 = 0.5 * (c - a);
    let c2 = a - 2.5 * b + 2.0 * c - 0.5 * e;
    let c3 = 0.5 * (e - a) + 1.5 * (b - c);
    ((c3 * t + c2) * t + c1) * t + b
}

impl Dsp for Ensemble {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_RATE => self.rate = v.clamp(0.01, 10.0),
            P_DEPTH => self.depth.set_target(v.clamp(0.0, MAX_DEPTH_MS)),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 1.0)),
            P_MIX => self.mix.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let third = std::f32::consts::TAU / 3.0;
        let lp = 1.0 - (-std::f32::consts::TAU * LOW_HZ / self.sr).exp();
        let mask = self.buf.len() - 1;
        for i in 0..frames {
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            // two poles: what is left of the copies has no bass
            self.low[0] = flush(self.low[0] + lp * (x - self.low[0]));
            self.low[1] = flush(self.low[1] + lp * (x - self.low[0] - self.low[1]));
            self.buf[self.w] = x - self.low[0] - self.low[1];
            self.phase = (self.phase + self.rate / self.sr).fract();
            self.fast = (self.fast + self.rate * FAST / self.sr).fract();
            let depth = self.depth.next() * 0.001 * self.sr;
            let mut tap = [0.0; TAPS];
            for (k, t) in tap.iter_mut().enumerate() {
                let turn = k as f32 * third;
                let m = (self.phase * std::f32::consts::TAU + turn).sin() + FAST_SHARE * (self.fast * std::f32::consts::TAU + turn).sin();
                *t = read(&self.buf, self.w, (CENTER_MS[k] * 0.001 * self.sr + depth * m).max(2.0));
            }
            self.w = (self.w + 1) & mask;
            let (width, mix) = (self.width.next(), self.mix.next());
            let dry = x * (1.0 - 0.5 * mix);
            let (mid, side) = (0.45 * (tap[0] + tap[1] + tap[2]), 0.8 * (tap[0] - tap[2]));
            outputs[0][i] = dry + mix * (mid + width * side);
            outputs[1][i] = dry + mix * (mid - width * side);
            outputs[2][i] = dry + mix * mid;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    #[test]
    fn wide_on_top_and_mono_in_the_bass() {
        let side = |hz: f32| {
            let o = run(&mut Ensemble::new(SR), SR, &[Some(&sine(SR, hz, 0.5, 96000))], 96000, 3);
            let d: Vec<f32> = o[0].iter().zip(&o[1]).map(|(l, r)| l - r).collect();
            assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 1.5));
            rms(&d[48000..]) / rms(&o[2][48000..])
        };
        assert!(side(1000.0) > 0.4, "{}", side(1000.0));
        assert!(side(50.0) < 0.2, "{}", side(50.0));
    }

    #[test]
    fn mix_0_is_the_input_and_width_0_is_mono() {
        let x = sine(SR, 700.0, 0.5, 24000);
        let mut d = Ensemble::new(SR);
        d.set_param(P_MIX, 0.0);
        let o = run(&mut d, SR, &[Some(&x)], 24000, 3);
        assert_eq!(o[0], x);
        let mut d = Ensemble::new(SR);
        d.set_param(P_WIDTH, 0.0);
        let o = run(&mut d, SR, &[Some(&x)], 24000, 3);
        assert_eq!(o[0], o[1]);
        assert!(mag(&o[0][8000..], SR, 700.0) > 0.05);
    }
}
