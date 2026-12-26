use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

/// A new Output node fades in over this time (no pop when it appears under a sounding chain).
const FADE_IN_MS: f32 = 20.0;

/// Writes its volume-scaled input to output 0; the engine sums all Output nodes.
pub struct Output {
    volume: Smoothed,
    /// 0..1 linear fade-in gain, 1 once settled.
    fade: f32,
    fade_inc: f32,
}

impl Output {
    pub fn new(sr: f32) -> Output {
        Output { volume: Smoothed::new(sr, 10.0).init(0.7), fade: 0.0, fade_inc: 1.0 / (FADE_IN_MS * 0.001 * sr) }
    }
}

impl Dsp for Output {
    fn set_param(&mut self, index: usize, value: f32) {
        if index == 0 {
            self.volume.set_target(value);
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            self.fade = (self.fade + self.fade_inc).min(1.0);
            outputs[0][i] = inputs[0][i] * self.volume.next() * self.fade;
        }
    }
}
