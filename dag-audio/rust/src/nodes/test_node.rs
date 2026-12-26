use crate::node::{Ctx, Dsp};

/// Test-only source. Params: 0 kind (0 constant, 1 ramp +0.001/sample, 2 NaN, 3 sine,
/// 4 constant voice index + 1, 5 NaN on voice 1 else voice index + 1), 1 value / amplitude,
/// 2 frequency Hz.
pub struct TestNode {
    sr: f32,
    voice: usize,
    kind: u32,
    value: f32,
    freq: f32,
    counter: f32,
    phase: f32,
}

impl TestNode {
    pub fn new(sr: f32, voice: usize) -> TestNode {
        TestNode { sr, voice, kind: 0, value: 0.0, freq: 440.0, counter: 0.0, phase: 0.0 }
    }
}

impl Dsp for TestNode {
    fn set_param(&mut self, index: usize, value: f32) {
        match index {
            0 => self.kind = value as u32,
            1 => self.value = value,
            2 => self.freq = value,
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, _inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            outputs[0][i] = match self.kind {
                0 => self.value,
                1 => {
                    self.counter += 0.001;
                    self.counter
                }
                2 => f32::NAN,
                4 => self.voice as f32 + 1.0,
                5 if self.voice == 1 => f32::NAN,
                5 => self.voice as f32 + 1.0,
                _ => {
                    self.phase = (self.phase + self.freq / self.sr).fract();
                    self.value * (self.phase * std::f32::consts::TAU).sin()
                }
            };
        }
    }
}
