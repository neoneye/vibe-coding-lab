use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_RATE: usize = 0;
pub const P_DEPTH: usize = 1;
pub const P_CENTER: usize = 2;
pub const P_FEEDBACK: usize = 3;
pub const P_STAGES: usize = 4;
pub const P_MIX: usize = 5;

const MAX_STAGES: usize = 12;

/// Phaser: a chain of all-pass filters added to the input cuts notches that a slow sine moves up and
/// down. Slots: 0 Audio, 1 Sweep mod (octaves, added to the sine's).
pub struct Phaser {
    sr: f32,
    rate: f32,
    depth: Smoothed,
    center: Smoothed,
    feedback: Smoothed,
    stages: usize,
    mix: Smoothed,
    phase: f32,
    s: [f32; MAX_STAGES],
    last: f32,
}

impl Phaser {
    pub fn new(sr: f32) -> Phaser {
        Phaser {
            sr,
            rate: 0.2,
            depth: Smoothed::new(sr, 10.0).init(1.5),
            center: Smoothed::new(sr, 10.0).init(800.0),
            feedback: Smoothed::new(sr, 10.0).init(0.4),
            stages: 6,
            mix: Smoothed::new(sr, 10.0).init(0.5),
            phase: 0.0,
            s: [0.0; MAX_STAGES],
            last: 0.0,
        }
    }
}

impl Dsp for Phaser {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_RATE => self.rate = v.clamp(0.0, 20.0),
            P_DEPTH => self.depth.set_target(v.clamp(0.0, 4.0)),
            P_CENTER => self.center.set_target(v.clamp(50.0, 8000.0)),
            P_FEEDBACK => self.feedback.set_target(v.clamp(0.0, 0.95)),
            P_STAGES => {
                let n = [4, 6, 8, 12][v.round().clamp(0.0, 3.0) as usize];
                if n != self.stages {
                    self.stages = n;
                    self.s[n..].fill(0.0);
                }
            }
            P_MIX => self.mix.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let oct = self.depth.next() * (self.phase * std::f32::consts::TAU).sin() + inputs[1][i];
            self.phase = (self.phase + self.rate / self.sr).fract();
            let f = self.center.next() * oct.exp2();
            let f = if f.is_finite() { f.clamp(20.0, 0.42 * self.sr) } else { 20.0 };
            let g = (std::f32::consts::PI * f / self.sr).tan();
            let a = g / (1.0 + g);
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            let fb = self.feedback.next();
            // the loop is driven less as it feeds back more, so that its peaks stay near the input's level
            let mut y = x * (1.0 - 0.5 * fb) + fb * self.last;
            for s in self.s[..self.stages].iter_mut() {
                let v = (y - *s) * a;
                let low = v + *s;
                *s = flush(low + v);
                y = 2.0 * low - y; // first-order all-pass
            }
            self.last = flush(y);
            outputs[0][i] = x + self.mix.next() * (y - x);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    fn gain(set: &[(usize, f32)], hz: f32) -> f32 {
        let mut d = Phaser::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let x = sine(SR, hz, 0.5, 24000);
        mag(&run(&mut d, SR, &[Some(&x), None], 24000, 1).remove(0)[8000..], SR, hz) / 0.5
    }

    #[test]
    fn notches_where_they_should_be() {
        // still, 4 stages at 1 kHz, no feedback: each turns by 2·atan(f / 1 kHz), so half mix cancels at 180° and 540°
        let still = [(P_DEPTH, 0.0), (P_CENTER, 1000.0), (P_FEEDBACK, 0.0), (P_STAGES, 0.0), (P_MIX, 0.5)];
        let at = |deg: f32| 1000.0 * (deg.to_radians() / 8.0).tan();
        assert!(gain(&still, at(180.0)) < 0.02, "{}", gain(&still, at(180.0)));
        assert!(gain(&still, at(540.0)) < 0.02);
        assert!((gain(&still, at(360.0)) - 1.0).abs() < 0.02);
        assert!((gain(&[(P_DEPTH, 0.0), (P_FEEDBACK, 0.0), (P_MIX, 1.0)], 3000.0) - 1.0).abs() < 0.01, "all-pass");
    }

    #[test]
    fn stays_bounded_and_goes_quiet() {
        let mut d = Phaser::new(SR);
        for (i, v) in [(P_FEEDBACK, 0.95), (P_STAGES, 3.0), (P_RATE, 8.0), (P_DEPTH, 4.0)] {
            d.set_param(i, v);
        }
        let mut x = sine(SR, 200.0, 1.0, 48000);
        x.extend(vec![0.0; 48000]);
        let y = run(&mut d, SR, &[Some(&x), None], 96000, 1).remove(0);
        assert!(y.iter().all(|v| v.is_finite() && v.abs() < 8.0));
        assert!(rms(&y[90000..]) < 1e-4);
    }
}
