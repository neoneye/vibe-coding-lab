use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

#[derive(Clone, Copy, PartialEq)]
enum Stage {
    Idle,
    Attack,
    Decay,
    Release,
}

/// ADSR: linear attack from the current level, exponential decay/release whose time
/// parameter is the time to cover 99 % of the distance (-40 dB). Triggers on a rising
/// edge of the Gate input through 0.5. Slot 1 Velocity (connected when the page feeds the envelope
/// a whole note): scales the level, slewed over 2 ms.
pub struct Envelope {
    sr: f32,
    attack: f32,
    decay: f32,
    sustain: f32,
    release: f32,
    amount: Smoothed,
    level: f32,
    stage: Stage,
    slope: f32,
    gate: bool,
    vel: f32,
}

impl Envelope {
    pub fn new(sr: f32) -> Envelope {
        Envelope {
            sr,
            attack: 0.01,
            decay: 0.2,
            sustain: 0.6,
            release: 0.4,
            amount: Smoothed::new(sr, 10.0).init(1.0),
            level: 0.0,
            stage: Stage::Idle,
            slope: 0.0,
            gate: false,
            vel: 1.0,
        }
    }
    /// Per-sample coefficient of an exponential approach covering 99 % in `t` seconds.
    fn coef(&self, t: f32) -> f32 {
        1.0 - (0.01f32.ln() / (t.max(0.001) * self.sr)).exp()
    }
}

impl Dsp for Envelope {
    fn set_param(&mut self, index: usize, v: f32) {
        match index {
            0 => self.attack = v.clamp(0.001, 5.0),
            1 => self.decay = v.clamp(0.001, 5.0),
            2 => self.sustain = v.clamp(0.0, 1.0),
            3 => self.release = v.clamp(0.001, 10.0),
            4 => self.amount.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dc = self.coef(self.decay);
        let rc = self.coef(self.release);
        let vel_in = if connected.get(1).copied().unwrap_or(false) { inputs.get(1) } else { None };
        let vel_step = 1.0 / (0.002 * self.sr);
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            if g && !self.gate {
                self.stage = Stage::Attack;
                self.slope = (1.0 - self.level) / (self.attack * self.sr).max(1.0);
            } else if !g && self.gate && self.stage != Stage::Idle {
                self.stage = Stage::Release;
            }
            self.gate = g;
            match self.stage {
                Stage::Idle => {}
                Stage::Attack => {
                    self.level += self.slope;
                    if self.level >= 1.0 {
                        self.level = 1.0;
                        self.stage = Stage::Decay;
                    }
                }
                Stage::Decay => self.level = flush(self.level + (self.sustain - self.level) * dc),
                Stage::Release => {
                    self.level -= self.level * rc;
                    if self.level < 1e-5 {
                        self.level = 0.0;
                        self.stage = Stage::Idle;
                    }
                }
            }
            self.vel += (vel_in.map_or(1.0, |v| v[i]) - self.vel).clamp(-vel_step, vel_step);
            outputs[0][i] = self.level * self.amount.next() * self.vel;
        }
    }
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.level]
    }
}
