use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

pub struct Mix {
    levels: [Smoothed; 4],
}

impl Mix {
    pub fn new(sr: f32) -> Mix {
        Mix { levels: std::array::from_fn(|_| Smoothed::new(sr, 10.0).init(1.0)) }
    }
}

impl Dsp for Mix {
    fn set_param(&mut self, index: usize, value: f32) {
        if index < 4 {
            self.levels[index].set_target(value);
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let mut s = 0.0;
            for k in 0..4 {
                s += inputs[k][i] * self.levels[k].next();
            }
            outputs[0][i] = s;
        }
    }
}
