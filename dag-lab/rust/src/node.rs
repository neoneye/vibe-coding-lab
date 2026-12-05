/// A raw key press or release from the page. The engine collects them between blocks;
/// every Keyboard node applies them at the start of the next block.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct KeyEvent {
    pub on: bool,
    pub note: u8,
    pub velocity: f32,
}

/// One preset loop: its length in beats and its notes as (start beat, length in beats,
/// MIDI note, velocity), sorted by start; every start is in `0..beats`, every length in
/// `(0, beats]` (a note may end in the next pass).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct LoopData {
    pub beats: f32,
    pub notes: Vec<(f32, f32, u8, f32)>,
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
    /// Key events for this block (applied at its start), cleared by the engine after it.
    pub events: Vec<KeyEvent>,
    /// The loop table; Keyboard `loop` value k plays `loops[k - 1]`.
    pub loops: Vec<LoopData>,
    /// Bumped by every accepted `set_loops`: a Keyboard restarts its loop on a new table.
    pub loops_gen: u32,
    pub mic: Vec<f32>,
}

/// One DSP state. The engine keeps one instance per voice of a node and calls each with
/// that voice's `inputs` (one per slot) and `outputs` (one per output). A shared-voices
/// node (`shared_voices() == true`) is ONE instance for all voices instead: its `inputs`
/// are `voices × slots` and its `outputs` `voices × outputs`, both voice-major
/// (`v * count + index`).
pub trait Dsp {
    fn set_param(&mut self, index: usize, value: f32);
    /// `inputs[i]` is a zero slice when the slot is empty (`connected[i] == false`);
    /// `connected` has one flag per slot (the same for every voice).
    fn process(
        &mut self,
        ctx: &Ctx,
        inputs: &[&[f32]],
        connected: &[bool],
        outputs: &mut [Vec<f32>],
        frames: usize,
    );
    /// True for a node that runs all its voices in one instance (see the trait docs).
    fn shared_voices(&self) -> bool {
        false
    }
    /// Voice count of a shared-voices node (called at creation and on every change).
    fn set_voices(&mut self, _n: usize) {}
    /// True for a slot whose emptiness the node handles itself and that it glides from its
    /// fallback when a source is plugged in (Math's B): the engine takes the source in at full
    /// weight instead of fading it in from 0 on top.
    fn glides_on_plug(&self, _slot: usize) -> bool {
        false
    }
    /// Back to the start of a sequence on the next block (Drum Machine: step 0); others ignore it.
    fn restart(&mut self) {}
    /// A value the page shows for the tapped node (Drum Machine: the current step); −1 = none.
    fn readout(&self) -> f32 {
        -1.0
    }
    /// Test hook: the node's recursive DSP state (filter integrators, delay lines, detectors).
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        Vec::new()
    }
}
