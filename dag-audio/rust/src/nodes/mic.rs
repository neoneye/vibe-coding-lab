use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

/// Microphone: copies the engine's input buffer (`Ctx.mic`) times gain while enabled
/// (param 0 >= 0.5), else silence. Off by default.
pub struct Mic {
    enabled: bool,
    gain: Smoothed,
}

impl Mic {
    pub fn new(sr: f32) -> Mic {
        Mic { enabled: false, gain: Smoothed::new(sr, 10.0).init(1.0) }
    }
}

impl Dsp for Mic {
    fn set_param(&mut self, index: usize, value: f32) {
        match index {
            0 => self.enabled = value >= 0.5,
            1 => self.gain.set_target(value.clamp(0.0, 4.0)),
            _ => {}
        }
    }
    fn process(&mut self, ctx: &Ctx, _inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let g = self.gain.next();
            outputs[0][i] = if self.enabled { ctx.mic[i] * g } else { 0.0 };
        }
    }
}
