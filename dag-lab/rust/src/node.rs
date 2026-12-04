/// Keyboard state shared by every Keyboard node. `retrigger` is read during the block
/// and cleared by the engine at block end.
#[derive(Clone, Copy, Debug, Default)]
pub struct KeyState {
    pub note: f32,
    pub velocity: f32,
    pub gate: bool,
    pub retrigger: bool,
}

/// Values below this are flushed to exactly 0 in recursive DSP state: a decaying state
/// would otherwise sit at a subnormal forever (slow arithmetic on x86 and in wasm there).
pub const FLUSH_BELOW: f32 = 1e-20;

#[inline]
pub fn flush(x: f32) -> f32 {
    if x.abs() < FLUSH_BELOW {
        0.0
    } else {
        x
    }
}

pub struct Ctx {
    pub sr: f32,
    pub keys: KeyState,
    pub mic: Vec<f32>,
}

pub trait Dsp {
    fn set_param(&mut self, index: usize, value: f32);
    /// `inputs[i]` is a zero slice when the slot is empty (`connected[i] == false`).
    fn process(
        &mut self,
        ctx: &Ctx,
        inputs: &[&[f32]],
        connected: &[bool],
        outputs: &mut [Vec<f32>],
        frames: usize,
    );
    /// Test hook: the node's recursive DSP state (filter integrators, delay lines, detectors).
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        Vec::new()
    }
}
