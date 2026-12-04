use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

/// Writes its volume-scaled input to output 0; the engine sums all Output nodes.
pub struct Output {
    volume: Smoothed,
}

impl Output {
    pub fn new(sr: f32) -> Output {
        Output { volume: Smoothed::new(sr, 10.0).init(0.7) }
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
            outputs[0][i] = inputs[0][i] * self.volume.next();
        }
    }
}
