//! The Drum Machine: eleven synthesized 808/909-style voices (`voices`) played by a
//! sample-accurate 32-step sequencer.
//!
//! Params (97): 0 Run, 1 Model (0 = 808, 1 = 909), 2 Tempo (BPM), 3 Shuffle, 4 Flam (ms),
//! 5 Accent, 6 Length (steps), 7 Volume, 8 Preset (UI only, ignored here); per voice k
//! 9+4k Tune, 10+4k Decay, 11+4k Tone, 12+4k Level; pattern words 53+4k+h, where step s of
//! voice k is `(word[k][s >> 3] >> (2 * (s & 7))) & 3` (0 off, 1 on, 2 or 3 accent).
//! Outputs (12): 0 Mix, 1+k voice k. Readout: the current step, −1 when Run is off or
//! before the first step.
//!
//! Timing: steps are 16ths; step s sits at beat `s/4 + shuffle(s)`, where shuffle delays
//! odd steps by `shuffle/3` of a 16th. The position is kept in f64 beats (`base + k·inc`
//! for sample k since the last rebase) and rebased on a tempo change and at every wrap,
//! as in the Keyboard's loop sequencer: an event at beat b lands on the sample whose
//! position is nearest (round(b / inc)), with no drift over any number of passes.
//!
//! Flam: an accented hit also fires a grace hit (velocity `GRACE_VEL`) `flam` ms earlier.
//! The grace of step 0 lands at the end of the previous pass. A grace that would land on
//! its main hit's sample has no room and is skipped: so step 0 of the first pass after Run
//! on, a restart or a length change has none, nor has a flam under half a sample.
//!
//! Restart (`Dsp::restart`, the page's preset pick): step 0 on the next block, like Run
//! 0 → 1; with Run off it only rewinds. A new loop table (`ctx.loops_gen`, sent when audio
//! goes on again) rewinds the same way, on the block every Keyboard restarts its loop.
pub mod voices;

use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;
use voices::{Voice, VoiceKind};

pub const VOICES: usize = 11;
pub const STEPS: usize = 32;
pub const OUTPUTS: usize = 1 + VOICES;
pub const KNOB_BASE: usize = 9;
pub const WORD_BASE: usize = 53;
pub const PARAMS: usize = WORD_BASE + 4 * VOICES;

const P_RUN: usize = 0;
const P_MODEL: usize = 1;
const P_TEMPO: usize = 2;
const P_SHUFFLE: usize = 3;
const P_FLAM: usize = 4;
const P_ACCENT: usize = 5;
const P_LENGTH: usize = 6;
const P_VOLUME: usize = 7;

const CHH: usize = 7;
const OHH: usize = 8;
/// Velocity of a flam's grace hit (its accented main hit plays at 1).
const GRACE_VEL: f32 = 0.5;
/// Beats per step (a 16th note).
const STEP_BEATS: f64 = 0.25;
const VOLUME_MS: f32 = 10.0;
// Ranges that keep the event times in order (see `event_time`): the shortest gap between
// two steps is 1/6 beat (full shuffle), the longest flam 30 ms = 0.15 beat at 300 BPM.
const TEMPO_MIN: f64 = 40.0;
const TEMPO_MAX: f64 = 300.0;
const FLAM_MAX_MS: f64 = 30.0;

/// Test hook: one trigger the sequencer sent (sample since creation, voice, step, velocity,
/// grace hit or not).
#[cfg(test)]
#[derive(Clone, Copy, Debug)]
pub struct Hit {
    pub at: u64,
    pub k: usize,
    pub step: usize,
    pub vel: f32,
    pub grace: bool,
}

pub struct DrumMachine {
    voices: [Voice; VOICES],
    /// (Tune, Decay, Tone, Level) per voice; `dirty` voices get them at the next block (so
    /// a graph's four knob params arrive together and the first set snaps).
    knobs: [[f32; 4]; VOICES],
    dirty: [bool; VOICES],
    words: [[u16; 4]; VOICES],
    run: bool,
    tempo: f64,
    shuffle: f64,
    flam_ms: f64,
    accent: f32,
    length: usize,
    volume: Smoothed,
    sr: f64,
    // Sequencer: beat position (within the pass) of sample k since the last rebase is
    // base + k * inc.
    base: f64,
    k: u64,
    inc: f64,
    /// The next event of the pass (see `event_time`).
    cursor: usize,
    /// The last step reached, −1 before the first.
    cur_step: i32,
    /// `ctx.loops_gen` of the loop table the position belongs to: a new table (audio on
    /// again) restarts at step 0, on the block every Keyboard restarts its loop.
    gen: u32,
    #[cfg(test)]
    pub clock: u64,
    #[cfg(test)]
    pub hits: Vec<Hit>,
}

impl DrumMachine {
    pub fn new(sr: f32) -> DrumMachine {
        let tempo = 120.0;
        DrumMachine {
            voices: std::array::from_fn(|k| Voice::new(VoiceKind::ALL[k], sr)),
            knobs: [[0.0, 0.5, 0.5, 0.8]; VOICES],
            dirty: [false; VOICES],
            words: [[0; 4]; VOICES],
            run: true,
            tempo,
            shuffle: 0.0,
            flam_ms: 0.0,
            accent: 0.5,
            length: 16,
            volume: Smoothed::new(sr, VOLUME_MS).init(0.8),
            sr: sr as f64,
            base: 0.0,
            k: 0,
            inc: tempo / 60.0 / sr as f64,
            cursor: 0,
            cur_step: -1,
            gen: 0,
            #[cfg(test)]
            clock: 0,
            #[cfg(test)]
            hits: Vec::new(),
        }
    }

    /// 0 off, 1 on, 2 accent (3 counts as an accent).
    #[inline]
    fn state(&self, k: usize, s: usize) -> u16 {
        (self.words[k][s >> 3] >> (2 * (s & 7))) & 3
    }

    fn step_time(&self, s: usize) -> f64 {
        let t = s as f64 * STEP_BEATS;
        if s & 1 == 1 {
            t + self.shuffle * STEP_BEATS / 3.0
        } else {
            t
        }
    }

    fn flam_beats(&self) -> f64 {
        self.flam_ms * 0.001 * self.tempo / 60.0
    }

    fn pass_beats(&self) -> f64 {
        self.length as f64 * STEP_BEATS
    }

    /// Beat of event `e` in the current pass, in firing order: `2s` is the grace of step s
    /// (step 0's sits at the step, so it never fires: it belongs to the previous pass), `2s+1`
    /// the step itself, `2·length` the grace of the next pass's step 0, `2·length+1` the wrap.
    /// Non-decreasing in `e` for every param in range (gaps ≥ 1/6 beat > flam ≤ 0.15 beat).
    fn event_time(&self, e: usize) -> f64 {
        let n = self.length;
        if e < 2 * n {
            let s = e / 2;
            if e & 1 == 1 {
                self.step_time(s)
            } else if s == 0 {
                0.0
            } else {
                self.step_time(s) - self.flam_beats()
            }
        } else if e == 2 * n {
            self.pass_beats() - self.flam_beats()
        } else {
            self.pass_beats()
        }
    }

    /// Starts the voices in `mask` at their velocities; the closed hat chokes the open hat
    /// first (so an open hat on the same step still plays). `step` and `grace` feed the test log.
    #[cfg_attr(not(test), allow(unused_variables))]
    fn trigger(&mut self, mask: u16, vel: &[f32; VOICES], step: usize, grace: bool) {
        if mask == 0 {
            return;
        }
        if mask & (1 << CHH) != 0 {
            self.voices[OHH].choke();
        }
        for k in 0..VOICES {
            if mask & (1 << k) != 0 {
                self.voices[k].trigger(vel[k]);
                #[cfg(test)]
                self.hits.push(Hit {
                    at: self.clock,
                    k,
                    step,
                    vel: vel[k],
                    grace,
                });
            }
        }
    }

    /// Grace hits of step `s` for its accented voices.
    fn grace(&mut self, s: usize) {
        let mut mask = 0u16;
        for k in 0..VOICES {
            if self.state(k, s) >= 2 {
                mask |= 1 << k;
            }
        }
        self.trigger(mask, &[GRACE_VEL; VOICES], s, true);
    }

    /// Fires event `e` on the sample whose window ends at beat `q`.
    fn fire(&mut self, e: usize, q: f64) {
        let n = self.length;
        if e & 1 == 0 {
            // a grace (e == 2n: the next pass's step 0, flam before the wrap); none when its
            // main hit falls on this same sample (no room)
            let main = if e == 2 * n {
                self.pass_beats()
            } else {
                self.event_time(e + 1)
            };
            if main >= q {
                self.grace(if e == 2 * n { 0 } else { e / 2 });
            }
        } else {
            let s = e / 2;
            self.cur_step = s as i32;
            let normal = 1.0 - self.accent * 0.5;
            let mut mask = 0u16;
            let mut vel = [0.0; VOICES];
            for k in 0..VOICES {
                let st = self.state(k, s);
                if st > 0 {
                    mask |= 1 << k;
                    vel[k] = if st >= 2 { 1.0 } else { normal };
                }
            }
            self.trigger(mask, &vel, s, false);
        }
    }

    /// Fires every event before beat `q` (the next sample's position plus half a sample).
    fn sequence(&mut self, mut q: f64) {
        loop {
            if self.event_time(self.cursor) >= q {
                break;
            }
            if self.cursor > 2 * self.length {
                // wrap: the next pass starts at beat 0
                let l = self.pass_beats();
                self.base += self.k as f64 * self.inc - l;
                self.k = 0;
                q -= l;
                self.cursor = 0;
            } else {
                let e = self.cursor;
                self.cursor += 1;
                self.fire(e, q);
            }
        }
    }

    /// Back to step 0: the next sample plays it.
    fn rewind(&mut self) {
        self.base = 0.0;
        self.k = 0;
        self.cursor = 0;
        self.cur_step = -1;
    }

    /// A new length: a position past the new end wraps to `position mod length` (the phase
    /// within the step is kept); the cursor goes to the first event not yet passed.
    fn set_length(&mut self, n: usize) {
        let mut p = self.base + self.k as f64 * self.inc;
        self.length = n;
        let l = self.pass_beats();
        if p >= l {
            p = p.rem_euclid(l);
        }
        self.base = p;
        self.k = 0;
        if self.cur_step >= n as i32 {
            self.cur_step %= n as i32;
        }
        // events before p − half a sample fired on an earlier sample
        let passed = p - 0.5 * self.inc;
        self.cursor = (0..=2 * n + 1)
            .find(|&e| self.event_time(e) >= passed)
            .unwrap_or(2 * n + 1);
    }
}

impl Dsp for DrumMachine {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_RUN => {
                let run = value >= 0.5;
                if run != self.run {
                    // off: no new hits (ringing ones finish); on: from step 0
                    self.run = run;
                    if run {
                        self.rewind();
                    }
                }
            }
            P_MODEL => {
                let m = value.round().clamp(0.0, 1.0) as u8;
                for v in self.voices.iter_mut() {
                    v.set_model(m);
                }
            }
            P_TEMPO => {
                let tempo = (value as f64).clamp(TEMPO_MIN, TEMPO_MAX);
                if tempo != self.tempo {
                    // keep the beat position of the next sample
                    self.base += self.k as f64 * self.inc;
                    self.k = 0;
                    self.tempo = tempo;
                    self.inc = tempo / 60.0 / self.sr;
                }
            }
            P_SHUFFLE => self.shuffle = (value as f64).clamp(0.0, 1.0),
            P_FLAM => self.flam_ms = (value as f64).clamp(0.0, FLAM_MAX_MS),
            P_ACCENT => self.accent = value.clamp(0.0, 1.0),
            P_LENGTH => {
                let n = value.round().clamp(1.0, STEPS as f32) as usize;
                if n != self.length {
                    self.set_length(n);
                }
            }
            P_VOLUME => self.volume.set_target(value.clamp(0.0, 1.0)),
            i if (KNOB_BASE..WORD_BASE).contains(&i) => {
                let k = (i - KNOB_BASE) / 4;
                self.knobs[k][(i - KNOB_BASE) % 4] = value;
                self.dirty[k] = true;
            }
            i if (WORD_BASE..PARAMS).contains(&i) => {
                let k = (i - WORD_BASE) / 4;
                self.words[k][(i - WORD_BASE) % 4] = value.round().clamp(0.0, 65535.0) as u16;
            }
            // 8 Preset: the page applies presets as ordinary param updates
            _ => {}
        }
    }

    fn process(
        &mut self,
        ctx: &Ctx,
        _inputs: &[&[f32]],
        _connected: &[bool],
        outputs: &mut [Vec<f32>],
        frames: usize,
    ) {
        if ctx.loops_gen != self.gen {
            // a new node meets a table that came before it here: rewinding is a no-op then
            // (nothing has played), so step 0 still plays once, on its first sample
            self.gen = ctx.loops_gen;
            self.rewind();
        }
        for k in 0..VOICES {
            if self.dirty[k] {
                self.dirty[k] = false;
                let [t, d, c, l] = self.knobs[k];
                self.voices[k].set_knobs(t, d, c, l);
            }
        }
        for i in 0..frames {
            if self.run {
                let q = self.base + (self.k as f64 + 0.5) * self.inc;
                self.sequence(q);
                self.k += 1;
            }
            let vol = self.volume.next();
            let mut mix = 0.0;
            for (k, v) in self.voices.iter_mut().enumerate() {
                let y = v.next() * vol;
                outputs[1 + k][i] = y;
                mix += y;
            }
            outputs[0][i] = mix;
            #[cfg(test)]
            {
                self.clock += 1;
            }
        }
    }

    fn restart(&mut self) {
        self.rewind();
    }

    fn readout(&self) -> f32 {
        if self.run && self.cur_step >= 0 {
            self.cur_step as f32
        } else {
            -1.0
        }
    }
}

#[cfg(test)]
mod node_tests;
#[cfg(test)]
mod tests;
