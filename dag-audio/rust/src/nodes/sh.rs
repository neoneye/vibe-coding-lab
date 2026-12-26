use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

/// Sample & Hold: on each rising edge of Trigger through 0.5 (as the Envelope's gate) it takes the
/// Input's value and holds it. With Trigger empty its own Rate (Hz) triggers; with Input empty it
/// takes a random value in −1..1 (each voice its own sequence). Before the first edge it holds the
/// Input's first sample, so a new node starts at its input. Params: 0 Rate (Hz).
pub struct SampleHold {
    sr: f32,
    rate: Smoothed,
    /// Internal clock phase 0..1; a trigger when it wraps.
    phase: f64,
    prev_trig: f32,
    held: f32,
    started: bool,
    rng: u32,
}

impl SampleHold {
    pub fn new(sr: f32, voice: usize) -> SampleHold {
        let seed = 0x9E37_79B9u32 ^ (voice as u32).wrapping_mul(0x85EB_CA6B);
        SampleHold {
            sr,
            rate: Smoothed::new(sr, 10.0).init(4.0),
            phase: 0.0,
            prev_trig: 0.0,
            held: 0.0,
            started: false,
            rng: if seed == 0 { 1 } else { seed },
        }
    }

    /// Uniform in [−1, 1] (xorshift32).
    fn random(&mut self) -> f32 {
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        (x as f64 / u32::MAX as f64 * 2.0 - 1.0) as f32
    }
}

impl Dsp for SampleHold {
    fn set_param(&mut self, index: usize, value: f32) {
        if index == 0 {
            self.rate
                .set_target(if value.is_finite() { value.clamp(0.1, 50.0) } else { 4.0 });
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let (x, trig) = (inputs[0], inputs[1]);
        let (has_in, has_trig) = (connected[0], connected[1]);
        let out = &mut outputs[0];
        for i in 0..frames {
            let rate = self.rate.next() as f64;
            let fire = if has_trig {
                let t = trig[i];
                let edge = self.prev_trig < 0.5 && t >= 0.5;
                self.prev_trig = if t.is_finite() { t } else { 0.0 };
                edge
            } else {
                self.prev_trig = 0.0;
                self.phase += rate / self.sr as f64;
                if self.phase >= 1.0 {
                    self.phase -= self.phase.floor();
                    true
                } else {
                    false
                }
            };
            if fire || !self.started {
                self.started = true;
                let v = if has_in { x[i] } else { self.random() };
                self.held = if v.is_finite() { v } else { 0.0 };
            }
            out[i] = self.held;
        }
    }

    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.held, self.phase as f32]
    }
}

#[cfg(test)]
mod tests {
    use super::SampleHold;
    use crate::node::Dsp;
    use crate::nodes::testkit::{ctx, run, run_with};

    const SR: f32 = 48000.0;

    fn sh(voice: usize, rate: f32) -> SampleHold {
        let mut s = SampleHold::new(SR, voice);
        s.set_param(0, rate);
        s
    }

    /// Indices where `x` changes value.
    fn changes(x: &[f32]) -> Vec<usize> {
        (1..x.len()).filter(|&i| x[i] != x[i - 1]).collect()
    }

    #[test]
    fn sh_edge_samples() {
        let n = 48000;
        let ramp: Vec<f32> = (0..n).map(|i| i as f32 / n as f32).collect();
        let trig: Vec<f32> = (0..n).map(|i| if i % 4800 < 2400 { 1.0 } else { 0.0 }).collect();
        let y = &run(&mut sh(0, 4.0), SR, &[Some(&ramp), Some(&trig)], n, 1)[0];
        for i in 0..n {
            let edge = i - i % 4800;
            assert_eq!(y[i], ramp[edge], "sample {i}");
        }
    }

    #[test]
    fn sh_rate_when_trigger_empty() {
        let y = &run(&mut sh(0, 4.0), SR, &[None, None], 48000, 1)[0];
        let c = changes(y);
        assert!((3..=5).contains(&c.len()), "{} changes in 1 s", c.len());
        for w in c.windows(2) {
            assert!(
                (w[1] - w[0]) as i64 - 12000 <= 1 && 12000 - ((w[1] - w[0]) as i64) <= 1,
                "gap {}",
                w[1] - w[0]
            );
        }
    }

    #[test]
    fn sh_random_when_input_empty() {
        let y = &run(&mut sh(0, 50.0), SR, &[None, None], 48000 * 20, 1)[0];
        let held: Vec<f64> = (0..1000).map(|k| y[k * 960 + 480] as f64).collect();
        assert!(held.iter().all(|v| (-1.0..=1.0).contains(v)));
        let mean = held.iter().sum::<f64>() / 1000.0;
        let std = (held.iter().map(|v| (v - mean) * (v - mean)).sum::<f64>() / 1000.0).sqrt();
        assert!(mean.abs() < 0.1 && std > 0.5, "mean {mean}, std {std}");
    }

    #[test]
    fn sh_voices_differ() {
        let a = &run(&mut sh(0, 10.0), SR, &[None, None], 48000, 1)[0];
        let b = &run(&mut sh(1, 10.0), SR, &[None, None], 48000, 1)[0];
        assert_ne!(a, b);
    }

    #[test]
    fn sh_first_value() {
        // no leading silence: before the first trigger edge the output is the input's first sample
        let x = vec![0.75f32; 4800];
        let trig = vec![0.0f32; 4800];
        let y = &run(&mut sh(0, 4.0), SR, &[Some(&x), Some(&trig)], 4800, 1)[0];
        assert!(y.iter().all(|v| *v == 0.75));
    }

    #[test]
    fn sh_rate_change_keeps_phase() {
        // 4 Hz: changes every 12000 samples; switch to 8 Hz at sample 6016 (block 47), halfway through a hold
        let mut s = sh(0, 4.0);
        let y = &run_with(&mut s, &ctx(SR), &[None, None], 48000, 1, |b, d| {
            if b == 47 {
                d.set_param(0, 8.0);
            }
        })[0];
        let c = changes(y);
        let next = *c.iter().find(|&&i| i > 6016).unwrap();
        assert!(
            next - 6016 <= 6000,
            "next change {next}, more than 1/8 s after the switch"
        );
        assert!(next > 6016 + 1000, "triggered at once on the rate change ({next})");
    }

    #[test]
    fn sh_non_finite_input() {
        let x = vec![f32::NAN; 4800];
        let y = &run(&mut sh(0, 40.0), SR, &[Some(&x), None], 4800, 1)[0];
        assert!(y.iter().all(|v| *v == 0.0));
    }
}
