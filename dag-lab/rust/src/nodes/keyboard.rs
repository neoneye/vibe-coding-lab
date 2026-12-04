use crate::node::{Ctx, Dsp};

/// Mono keyboard: Pitch (Hz), Gate, Velocity. Glide is an exponential slew in log-frequency.
pub struct Keyboard {
    sr: f32,
    octave: f32,
    glide_ms: f32,
    /// current log2(frequency)
    lf: f64,
    started: bool,
    last_gate: bool,
}

impl Keyboard {
    pub fn new(sr: f32) -> Keyboard {
        Keyboard { sr, octave: 0.0, glide_ms: 0.0, lf: 0.0, started: false, last_gate: false }
    }
}

impl Dsp for Keyboard {
    fn set_param(&mut self, index: usize, value: f32) {
        match index {
            0 => self.octave = value.round().clamp(-3.0, 3.0),
            1 => self.glide_ms = value.clamp(0.0, 1000.0),
            _ => {} // velocity: the host sends it with note_on, KeyState carries it
        }
    }
    fn process(&mut self, ctx: &Ctx, _inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let k = &ctx.keys;
        let target = 440f64.log2() + ((k.note - 69.0 + 12.0 * self.octave) / 12.0) as f64;
        if !self.started {
            self.lf = target;
            self.started = true;
        }
        // f64 state: an f32 slew stalls once the remaining step drops below its ulp
        let coef = if self.glide_ms > 0.0 { 1.0 - (-1.0 / (self.glide_ms as f64 * 0.001 * self.sr as f64)).exp() } else { 1.0 };
        let gate = if k.gate { 1.0 } else { 0.0 };
        let vel = k.velocity;
        let dip = k.retrigger && self.last_gate && k.gate;
        for i in 0..frames {
            self.lf += (target - self.lf) * coef;
            outputs[0][i] = self.lf.exp2() as f32;
            outputs[1][i] = if i == 0 && dip { 0.0 } else { gate };
            outputs[2][i] = vel;
        }
        self.last_gate = k.gate;
    }
}
