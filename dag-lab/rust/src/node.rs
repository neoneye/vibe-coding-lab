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

/// Tracks of a song (a pattern row always stores this many cells).
pub const MAX_TRACKS: usize = 8;
/// `Cell::note` of a note-off.
pub const NOTE_OFF: u8 = 127;

/// One pattern cell: note 0 none, 1..=119 MIDI, `NOTE_OFF`; inst 0 none, 1..=31; vol 0 none,
/// else volume + 1 (0..64); fx 0..15 with its parameter byte.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cell {
    pub note: u8,
    pub inst: u8,
    pub vol: u8,
    pub fx: u8,
    pub param: u8,
}

/// `rows` × `MAX_TRACKS` cells, row-major.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Pattern {
    pub rows: usize,
    pub cells: Vec<Cell>,
}

/// A tracker song. Invariants (checked when decoded): at least one pattern and one position,
/// every position names a pattern, `restart` is a position.
#[derive(Clone, Debug, PartialEq)]
pub struct SongData {
    pub order: Vec<u16>,
    pub restart: usize,
    pub patterns: Vec<Pattern>,
    /// Default volume (0..64) per instrument number; [0] is unused.
    pub volumes: [f32; 32],
}

/// One sample of a bank: `rate` is the playback rate (Hz) that sounds as C4 (MIDI 60). It loops
/// over `loop_start..loop_start + loop_len` when `loop_len` > 0 (checked to lie inside `pcm`).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct SampleData {
    pub number: u32,
    pub rate: f32,
    pub loop_start: usize,
    pub loop_len: usize,
    pub pcm: Vec<f32>,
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
    /// Tracker songs and sample banks by the id of the node that owns them.
    pub songs: Vec<(u32, SongData)>,
    pub banks: Vec<(u32, Vec<SampleData>)>,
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
    /// A node-specific event (the Tracker: jump, editor notes); others ignore it.
    fn command(&mut self, _ctx: &Ctx, _cmd: u32, _a: u32, _b: u32, _c: u32) {}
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
