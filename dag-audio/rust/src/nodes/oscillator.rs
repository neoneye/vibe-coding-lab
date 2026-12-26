use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

/// Oscillator: sine, PolyBLEP saw, PolyBLEP pulse (difference of two saws), white noise.
pub struct Oscillator {
    sr: f32,
    wave: u32,
    duty: Smoothed,
    freq: Smoothed,
    octave: f32,
    semitone: f32,
    fine: f32,
    mod_depth: f32,
    level: Smoothed,
    phase: f32,
    rng: u32,
}

fn blep(t: f32, dt: f32) -> f32 {
    if t < dt {
        let x = t / dt;
        x + x - x * x - 1.0
    } else if t > 1.0 - dt {
        let x = (t - 1.0) / dt;
        x * x + x + x + 1.0
    } else {
        0.0
    }
}

fn saw(t: f32, dt: f32) -> f32 {
    2.0 * t - 1.0 - blep(t, dt)
}

impl Oscillator {
    pub fn new(sr: f32) -> Oscillator {
        Oscillator {
            sr,
            wave: 1,
            duty: Smoothed::new(sr, 10.0).init(0.5),
            freq: Smoothed::new(sr, 10.0).init(220.0),
            octave: 0.0,
            semitone: 0.0,
            fine: 0.0,
            mod_depth: 0.0,
            level: Smoothed::new(sr, 10.0).init(0.5),
            phase: 0.0,
            rng: 0x1234_5678,
        }
    }
}

impl Dsp for Oscillator {
    fn set_param(&mut self, index: usize, v: f32) {
        match index {
            0 => self.wave = (v.round().clamp(0.0, 3.0)) as u32,
            1 => self.duty.set_target(v.clamp(0.01, 0.99)),
            2 => self.freq.set_target(v.clamp(0.01, 20000.0)),
            3 => self.octave = v.clamp(-4.0, 4.0),
            4 => self.semitone = v.clamp(-12.0, 12.0),
            5 => self.fine = v.clamp(-100.0, 100.0),
            6 => self.mod_depth = v.clamp(0.0, 4.0),
            7 => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let tune = self.octave + self.semitone / 12.0 + self.fine / 1200.0;
        let max_f = 0.49 * self.sr;
        for i in 0..frames {
            let base = if connected[0] { inputs[0][i] } else { self.freq.next() };
            let m = if connected[1] { inputs[1][i] } else { 0.0 };
            let f = (base * (tune + self.mod_depth * m).exp2()).clamp(1e-3, max_f);
            let f = if f.is_finite() { f } else { 1e-3 };
            let dt = f / self.sr;
            let lvl = self.level.next();
            let d = self.duty.next();
            let t = self.phase;
            let x = match self.wave {
                0 => (t * std::f32::consts::TAU).sin(),
                1 => saw(t, dt),
                2 => {
                    let t2 = (t + d).fract();
                    // peak-normalised: the pulse levels are -2d and 2(1-d)
                    (saw(t, dt) - saw(t2, dt)) / (2.0 * d.max(1.0 - d))
                }
                _ => {
                    self.rng ^= self.rng << 13;
                    self.rng ^= self.rng >> 17;
                    self.rng ^= self.rng << 5;
                    (self.rng as f32 / 2147483648.0) - 1.0
                }
            };
            outputs[0][i] = x * lvl;
            self.phase = (t + dt).fract();
        }
    }
}
