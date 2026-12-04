/// Keyboard state shared by every Keyboard node. `retrigger` is read during the block
/// and cleared by the engine at block end.
#[derive(Clone, Copy, Debug, Default)]
pub struct KeyState {
    pub note: f32,
    pub velocity: f32,
    pub gate: bool,
    pub retrigger: bool,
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
}
