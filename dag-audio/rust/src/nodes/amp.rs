use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

pub struct Amp {
    gain: Smoothed,
}

impl Amp {
    pub fn new(sr: f32) -> Amp {
        Amp { gain: Smoothed::new(sr, 10.0).init(1.0) }
    }
}

impl Dsp for Amp {
    fn set_param(&mut self, index: usize, value: f32) {
        if index == 0 {
            self.gain.set_target(value);
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let lvl = connected[1];
        for i in 0..frames {
            let l = if lvl { inputs[1][i] } else { 1.0 };
            outputs[0][i] = inputs[0][i] * l * self.gain.next();
        }
    }
}
