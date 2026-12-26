use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Smooths its input: a one-pole glide toward the input, with its own time for rising and
/// for falling. A time is how long a jump takes to cover 95 % (three time constants); 0
/// passes the input straight through. Exponential, so it behaves the same on a pitch in Hz
/// and on a ±1 control signal. Params: 0 Rise (ms), 1 Fall (ms).
pub struct Slew {
    sr: f32,
    rise: Smoothed,
    fall: Smoothed,
    /// (time in ms, coefficient) caches: `exp` only when a time moves.
    rise_c: (f32, f32),
    fall_c: (f32, f32),
    y: f32,
    started: bool,
}

/// Fraction of the remaining distance kept each sample for a 95 % time of `ms`.
fn coef(ms: f32, sr: f32) -> f32 {
    if ms <= 0.0 {
        0.0
    } else {
        (-3.0 / (ms * 0.001 * sr)).exp()
    }
}

impl Slew {
    pub fn new(sr: f32) -> Slew {
        Slew {
            sr,
            rise: Smoothed::new(sr, 10.0).init(50.0),
            fall: Smoothed::new(sr, 10.0).init(50.0),
            rise_c: (50.0, coef(50.0, sr)),
            fall_c: (50.0, coef(50.0, sr)),
            y: 0.0,
            started: false,
        }
    }
}

impl Dsp for Slew {
    fn set_param(&mut self, index: usize, value: f32) {
        let v = if value.is_finite() {
            value.clamp(0.0, 5000.0)
        } else {
            0.0
        };
        match index {
            0 => self.rise.set_target(v),
            1 => self.fall.set_target(v),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let x = inputs[0];
        let out = &mut outputs[0];
        for i in 0..frames {
            let xi = if x[i].is_finite() { x[i] } else { 0.0 };
            let r = self.rise.next();
            let f = self.fall.next();
            if r != self.rise_c.0 {
                self.rise_c = (r, coef(r, self.sr));
            }
            if f != self.fall_c.0 {
                self.fall_c = (f, coef(f, self.sr));
            }
            if !self.started {
                // a new Slew starts at its input instead of gliding up from 0
                self.y = xi;
                self.started = true;
            }
            let a = if xi >= self.y { self.rise_c.1 } else { self.fall_c.1 };
            // x − a·(x − y): exactly x when a is 0
            self.y = flush(xi - a * (xi - self.y));
            out[i] = self.y;
        }
    }

    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.y]
    }
}

#[cfg(test)]
mod tests {
    use super::Slew;
    use crate::node::Dsp;
    use crate::nodes::testkit::{ctx, max_step, run, run_with, sine};

    const SR: f32 = 48000.0;

    fn slew(rise: f32, fall: f32) -> Slew {
        let mut s = Slew::new(SR);
        s.set_param(0, rise);
        s.set_param(1, fall);
        s
    }

    /// First sample index where `x` crosses `level` (rising when `up`).
    fn first_cross(x: &[f32], level: f32, up: bool) -> usize {
        x.iter()
            .position(|&v| if up { v >= level } else { v <= level })
            .unwrap()
    }

    fn step_input(from: f32, to: f32, at: usize, n: usize) -> Vec<f32> {
        (0..n).map(|i| if i < at { from } else { to }).collect()
    }

    #[test]
    fn slew_rise_time() {
        let at = 4800;
        let x = step_input(0.0, 1.0, at, 24000);
        let y = &run(&mut slew(100.0, 100.0), SR, &[Some(&x)], x.len(), 1)[0];
        let c = first_cross(y, 0.95, true) - at;
        assert!(
            (c as f32 - 4800.0).abs() <= 96.0,
            "95 % after {c} samples, want 4800 ± 2 %"
        );
        assert!(y[at + 4320] < 0.95);
        assert!(y.iter().all(|v| *v <= 1.0), "overshoot");
    }

    #[test]
    fn slew_fall_time() {
        let at = 4800;
        let x = step_input(1.0, 0.0, at, 24000);
        let y = &run(&mut slew(100.0, 200.0), SR, &[Some(&x)], x.len(), 1)[0];
        let c = first_cross(y, 0.05, false) - at;
        assert!(
            (c as f32 - 9600.0).abs() <= 192.0,
            "95 % after {c} samples, want 9600 ± 2 %"
        );
        assert!(y[at + 8640] > 0.05);
        assert!(y.iter().all(|v| *v >= 0.0), "undershoot");
    }

    #[test]
    fn slew_zero_passes() {
        let x = sine(SR, 440.0, 0.7, 4800);
        let y = &run(&mut slew(0.0, 0.0), SR, &[Some(&x)], x.len(), 1)[0];
        assert_eq!(&x, y);
    }

    #[test]
    fn slew_scale_free() {
        let at = 480;
        let cross = |a: f32, b: f32| {
            let x = step_input(a, b, at, 12000);
            let y = &run(&mut slew(50.0, 50.0), SR, &[Some(&x)], x.len(), 1)[0];
            first_cross(y, a + 0.95 * (b - a), true)
        };
        let (c1, c2) = (cross(100.0, 200.0), cross(0.1, 0.2));
        assert!((c1 as i64 - c2 as i64).abs() <= 1, "{c1} vs {c2}");
    }

    #[test]
    fn slew_starts_at_input() {
        // a Slew added under a playing 440 Hz pitch starts there, it does not glide up from 0
        let x = vec![440.0f32; 2400];
        let y = &run(&mut slew(500.0, 500.0), SR, &[Some(&x)], x.len(), 1)[0];
        assert_eq!(y[0], 440.0);
        assert!(y.iter().all(|v| *v == 440.0));
    }

    #[test]
    fn slew_time_change_no_step() {
        let at = 480;
        let x = step_input(0.0, 1.0, at, 48000);
        let steady = max_step(&run(&mut slew(400.0, 400.0), SR, &[Some(&x)], x.len(), 1)[0]);
        let fast = max_step(&run(&mut slew(100.0, 100.0), SR, &[Some(&x)], x.len(), 1)[0]);
        let mut s = slew(400.0, 400.0);
        let y = &run_with(&mut s, &ctx(SR), &[Some(&x)], x.len(), 1, |b, d| {
            if b == 40 {
                d.set_param(0, 100.0);
            }
        })[0];
        assert!(
            max_step(y) <= 1.2 * fast.max(steady),
            "step {} vs ramp {}",
            max_step(y),
            fast
        );
    }

    #[test]
    fn slew_non_finite() {
        let mut x = vec![0.5f32; 4800];
        x[100] = f32::NAN;
        x[200] = f32::INFINITY;
        for v in x.iter_mut().skip(2400) {
            *v = 1.0;
        }
        let y = &run(&mut slew(10.0, 10.0), SR, &[Some(&x)], x.len(), 1)[0];
        assert!(y.iter().all(|v| v.is_finite()));
        assert!((y[4799] - 1.0).abs() < 1e-3);
    }
}
