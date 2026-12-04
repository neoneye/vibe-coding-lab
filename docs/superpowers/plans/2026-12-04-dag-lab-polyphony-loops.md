# DAG LAB Polyphony + Preset Loops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the `dag-lab/` synth polyphonic (voices in the engine, automatic merge at Reverb/Compressor/Output) and give the Keyboard node 20 preset loops played sample-accurately by the engine.

**Architecture:** JS resolves a voice count per node and sends it in a version-2 graph buffer; the Rust engine keeps per-voice DSP state and output buffers and applies broadcast / per-voice / sum rules per input slot. The Keyboard node becomes a polyphonic source with its own voice allocator and loop sequencer; raw key events and a loop table (JS data) reach it through the engine.

**Tech Stack:** Rust 2021 (no deps) → wasm32, plain FFI; vanilla JS; `cargo test`; `node dag-lab/test.mjs`; Browser pane (Chromium) + Firefox.

**Spec:** `docs/superpowers/specs/2026-12-04-dag-lab-polyphony-loops-design.md` (extends `docs/superpowers/specs/2026-12-04-dag-lab-synth-design.md`)

## Global Constraints

- `dag-lab/index.html` holds a ~160 KB base64 line in `<script id="synth-wasm">`: never cat/Read the whole file; use `grep -n` / `sed -n` ranges. Review diffs elide it.
- `cargo test` on this Mac: `SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk cargo test --manifest-path dag-lab/rust/Cargo.toml`. After Rust changes: `sh dag-lab/build.sh` (second run leaves no diff); commit the embedded wasm.
- Max 8 voices. Voices = 1 must behave exactly as today (all existing mono tests keep passing, adapted only for the new buffer/FFI shapes).
- "Edits never click" holds per voice; the one allowed click: lowering a node's voice count while those voices sound.
- No allocation in the per-block `process` path (allocation in `set_graph` / `set_loops` is fine).
- Classical loops: public-domain compositions only; synth/unusual loops: original patterns. No copyrighted melodies.
- Commits to `main`, repo style `dag-lab: …`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Verify UI in the Browser pane (Chromium) and Firefox where possible.

## Shared names (all tasks must agree)

**Keyboard params** (index: key min..max default): 0 octave −3..3 0, 1 glide 0..1000 ms 0, 2 velocity 0..1 0.8, **3 voices 1..8 8 (int), 4 loop 0..20 0 (int, 0 = Off), 5 tempo 40..240 BPM 120**.

**Graph buffer v2:** `[2, nodeCount, then per node: id, typeCode, voices, paramCount, ...params, slotCount, ...(srcId, srcOut)]`; empty slot `-1, 0`; nodes in evaluation order. Version-1 buffers are rejected (return 0).

**Voice-count rule (JS `resolveGraph` → `resolved.voices[id]`):** keyboard → `params.voices`; reverb/comp/output → 1; others → max voice count over connected slots, 1 if none.

**Input read rule (engine, per slot, consumer voices cv, source voices sv, consumer voice v):** `sv == cv` → source voice v; `sv == 1` → source voice 0; `cv == 1 && sv > 1` → sum of all source voices; `1 < sv < cv` → v < sv ? source voice v : silence. Crossfades apply this per voice to old and new sources.

**Engine messages (JS):** `{t:'graph', buf}`, `{t:'param', id, index, value}`, `{t:'on', note, velocity}`, `{t:'off', note}`, `{t:'tap', id, out}`, `{t:'loops', buf}`.

**FFI (replaces the note exports):** `engine_note_on(note: u32, velocity: f32)`, `engine_note_off(note: u32)`, `loops_alloc(len: u32) -> *mut f32`, `engine_set_loops(len: u32) -> u32` (loop count accepted, 0 if malformed). Others unchanged.

**Loops buffer:** `[1, count, then per loop: beats, noteCount, ...(startBeat, lengthBeats, midiNote, velocity) × noteCount]`. Loop index k in the buffer = Keyboard `loop` param value k+1.

**Loop table (JS `SynthCore.LOOPS`):** 20 entries `{name, category, bpm, beats, exercises, notes: [[start, len, note, vel], …]}`, order = spec list order (8 classical, 8 synth, 4 unusual).

## Review Focus

1. **Chord taps before audio is ready / in one block** — every note of the chord must sound for at least one block; no note dropped by queue compaction (Task 5 test).
2. **Stuck notes when voices shrink, the loop changes, or audio stops while keys are held** — lowering voices drops held notes on removed voices from tracking; loop change releases loop notes; Audio off releases all (Task 4 and Task 6 tests).
3. **Loop notes that cross the loop end** (`start + len > beats`) — their note-off wraps to `(start + len) − beats` in the next pass; no note held forever, none cut at the wrap (Task 4 test).
4. **Audio stop/start and engine fallback restart** — the loop table is re-sent on every engine start; a loop selected before audio starts plays from beat 0 when it does (Task 6 browser check; the table resend is exercised by Task 5's `loop_plays` on a fresh engine).
5. **Two Keyboards with different voice counts into one Mix; Keyboard deleted while its loop plays** — fewer-voice rule applies; the deleted Keyboard keeps sounding through the 30 ms intermediate graph and fades, no click (Task 3 and Task 5 tests).

---

### Task 1: JS core — Keyboard params, voice counts, graph v2, held keys

**Files:** Modify `dag-lab/index.html` (`shared-code`: NODE_TYPES, resolveGraph, encodeGraph, MonoKeys → HeldKeys, demoPatch, nodeLabel, SynthTests).

**Interfaces:**
- Produces: Keyboard params per Shared names; `resolveGraph(nodes)` adds `voices: {[id]: number}`; `encodeGraph(nodes, resolved, tapId)` writes v2; `class HeldKeys { press(note) -> boolean /*false if already held*/; release(note) -> boolean; releaseAll() -> number[] }` (replaces MonoKeys; export `HeldKeys`, remove `MonoKeys`); `nodeLabel` for keyboard = `Keyboard ×N` (no ×1) plus ` · <loop name>` when loop ≠ 0 (name from `SynthCore.LOOPS` if defined, else `Loop k`).
- [ ] **Step 1: Failing tests:** `voices_keyboard_param` (keyboard with voices 6 → 6); `voices_merge_types` (keyboard 8 → osc 8 → amp 8 → reverb 1 → output 1; comp 1); `voices_max_of_inputs` (amp with poly audio + mono level from a free osc → 8; free osc → 1; mic → 1); `voices_two_keyboards` (Mix under keyboards with 8 and 4 → 8); `encode_v2_layout` (buf[0] === 2; each node record has voices after typeCode; keyboard record carries 6 params); `heldkeys` (press 60 true, press 60 false, release 61 false, releaseAll → [60, …] then empty); `demo_keyboard_defaults` (voices 8, loop 0, tempo 120); update existing MonoKeys/encode tests to the new shapes; `load_patch_old_keyboard` (a saved keyboard with 3 params gets voices 8, loop 0, tempo 120).
- [ ] **Step 2:** `node dag-lab/test.mjs` → FAIL.
- [ ] **Step 3:** Implement. Demo patch: lower the oscillator `level` so a four-note chord through the demo chain peaks near −6 dBFS (value chosen in Task 5 when it can be measured; start at 0.2).
- [ ] **Step 4:** Core tests PASS (wasm checks are expected to fail until Task 5 — note it in the report, do not change them here).
- [ ] **Step 5:** Commit `dag-lab: voice counts per node, graph format v2, Keyboard voices/loop/tempo parameters, held-key set`.

### Task 2: The 20 loops (JS data)

**Files:** Modify `dag-lab/index.html` (`shared-code`: `LOOPS`, `encodeLoops`, tests).

**Interfaces:** Produces `SynthCore.LOOPS` (Shared names) and `encodeLoops(loops) -> Float32Array` (Loops buffer format).
- [ ] **Step 1: Failing tests:** `loops_count_and_categories` (20; 8 classical, 8 synth, 4 unusual, in that order); `loops_names_unique`; `loops_notes_valid` (every note: 0 ≤ start < beats, len > 0, 21 ≤ note ≤ 108 integer, 0 < vel ≤ 1; 40 ≤ bpm ≤ 240; beats a positive multiple of 0.25; `exercises` non-empty); `loops_have_character` (loop 1 Bach prelude ≥ 64 notes; loop 20 has ≥ 10 simultaneous notes at some instant; loop 9 acid has at least one overlapping pair (slide); loop 17 ratchet has notes ≤ 1/16 beat long; loop 18 spans ≥ 72 semitones; loop 19 has a gap ≥ 2 beats with no note); `encode_loops_layout` (header [1, 20], first loop's beats and note count, round-trip of one note).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Write the 20 loops per the spec list (names as listed; classical openings 2–8 bars, faithful pitches and rhythms from the public-domain scores, arranged for one keyboard; synth/unusual original). Keep the data compact (one line per bar where possible).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `dag-lab: 20 preset loops (8 classical, 8 synth, 4 unusual) as note data`.

### Task 3: Rust engine — per-voice nodes

**Files:** Modify `dag-lab/rust/src/engine.rs`, `node.rs`, `nodes/mod.rs`, every node file only if needed for the trait change, `engine_tests.rs`, `nodes_tests.rs` (test helpers build v2 buffers), `ffi.rs` (unchanged signatures in this task).

**Interfaces:**
- Produces: `trait Dsp` gains `fn shared_voices(&self) -> bool { false }` and `fn set_voices(&mut self, _n: usize) {}`. A shared-voices node (Keyboard) is ONE instance whose `outputs` slice has `voices × nout` buffers laid out voice-major (`v * nout + out`); other nodes get one instance per voice, each called with its own `nout` buffers and per-voice `inputs`. `Entry` stores `voices` and outs voice-major for every node type. `set_graph` decodes v2. Tap = sum over voices of the tapped output. NaN/Inf zeroing per voice buffer, node flagged once. `node_state(id)` (test hook) concatenates voices.
- [ ] **Step 1: Failing tests:** `v2_decode_rejects_v1`; `poly_per_voice` (TestNode type 99 is told its voice index at creation — `make_node` takes the voice index for test nodes only — and outputs the constant `voice_index + 1`; a 3-voice TestNode into a 3-voice Amp: Amp voice v = v+1; Amp tap = 6); `flush_per_voice` (a 4-voice Filter fed silence after a burst: every voice's state is exactly 0 after 60 s); `poly_to_merge_sums` (3-voice source into Output → master = sum before limiter, check Output tap); `mono_broadcast` (1-voice constant into 4-voice Amp level slot → each voice scaled); `fewer_voices_silent` (2-voice source into 4-voice Amp → voices 2,3 zero); `crossfade_per_voice_no_jump` (rewire a 4-voice slot between two sources, no step > 0.01 per voice); `voice_count_change_keeps_state` (8→4 keeps voices 0..3 state continuous; 4→8 new voices start silent); `nan_flag_poly` (NaN in one voice → zeroed, node flagged once); `existing tests pass with voices = 1` (all current tests migrated to v2 helpers); `bench_poly_chain` (8-voice osc+env+amp+filter into reverb/output, 10 s at 48 kHz in 128 blocks < 10 % real time natively).
- [ ] **Step 2:** `cargo test` → FAIL.
- [ ] **Step 3:** Implement. Keep `KeyState` global for now (Task 4 replaces it); Keyboard stays mono with `voices` ignored in this task.
- [ ] **Step 4:** `cargo test` → PASS, warning-free.
- [ ] **Step 5:** Commit `dag-lab: engine runs nodes per voice — graph v2 with voice counts, per-slot broadcast / per-voice / sum rules, per-voice crossfades and NaN guard, tap sums voices`.

### Task 4: Rust Keyboard — voices, allocation, loop sequencer, FFI, build

**Files:** Modify `rust/src/node.rs` (Ctx), `engine.rs`, `nodes/keyboard.rs`, `ffi.rs`, tests; run `dag-lab/build.sh`.

**Interfaces:**
- Consumes: Task 3 shared-voices Dsp contract.
- Produces: `Ctx` replaces `keys: KeyState` with `events: Vec<KeyEvent>` (`KeyEvent { on: bool, note: u8, velocity: f32 }`, all at block start, cleared by the engine after the block) and `loops: Vec<LoopData>` (`LoopData { beats: f32, notes: Vec<(f32 start, f32 len, u8 note, f32 vel)> }`, sorted by start). `Engine::note_on(note, velocity)`, `note_off(note)`, `set_loops(buf) -> usize`. FFI per Shared names (`engine_note_on/off` new signatures, `loops_alloc`, `engine_set_loops`; a separate loops buffer). Keyboard params per Shared names.
  Keyboard behaviour: per voice pitch/gate/velocity outputs; glide per voice; held notes tracked per (note, source ∈ {Keys, Loop}). Voices = 1: last-note priority across both sources, retrigger (one-sample gate dip) on a new note while gate high, return to the most recent still-held note without retrigger. Voices > 1: new note → free voice (gate off) released longest ago, else steal the voice with the oldest note (one-sample dip); note-off releases the voice holding that (note, source). Loop: when `loop` ∈ 1..=loops.len(), advance beat position by `tempo/60/sr` per sample, fire note-on at `start` and note-off at `start+len` (wrapped modulo `beats` if past the end) on the exact sample; at wrap continue; `loop` change → release all Loop-source notes, restart at beat 0; `tempo` change keeps the position; loop notes use `octave`; no table → silent. `voices` lowered → notes on removed voices dropped from tracking.
- [ ] **Step 1: Failing tests:** keep every existing keyboard test green with the new FFI (mono, glide, retrigger, octave); `poly_chord` (on 60, 64, 67 with voices 8 → three voices gate 1 with 261.6/329.6/392.0 Hz); `poly_release_by_note`; `poly_free_voice_preference` (released-longest-ago voice reused); `poly_steal_oldest` (9 notes on 8 voices → oldest stolen, its gate dips one sample); `source_separation` (key 60 held + loop note 60 off → key stays held, mono and poly); `loop_timing` (loop with a note at beat 1 at 120 BPM, 48 kHz → note-on at sample 24000 exactly; also 44.1 k and 96 k, and 90 BPM); `loop_wrap_noteoff` (note start 3.5 len 1 in a 4-beat loop → off at beat 0.5 of the next pass); `loop_change_releases`; `tempo_change_keeps_position`; `loop_without_table_silent`; `voices_shrink_drops_notes` (hold 6 notes, voices → 2, release all → no stuck gate); `mono_loop_chord_last_note`; `set_loops_malformed_returns_0`; `poly_glide_per_voice` (glide 100 ms, voice 0 at 60 then a new note on the same voice slides from 60, other voices unaffected); `new_keyboard_ignores_held_keys` (keys held, then a Keyboard added by a new graph → its gates stay 0 until the next on); `bench_dense_loop` (8-voice demo chain playing loop 1 from a test table, 10 s at 48 kHz in 128 blocks < 10 % real time natively).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; `sh dag-lab/build.sh` twice (no diff on the second run).
- [ ] **Step 4:** `cargo test` PASS.
- [ ] **Step 5:** Commit `dag-lab: polyphonic Keyboard node — voice allocation with oldest-note stealing, keys and loop tracked separately, sample-accurate loop sequencer with wrap; raw note on/off and loop table over FFI`.

### Task 5: JS engine driver and host — v2, notes FIFO, loops, param patching

**Files:** Modify `dag-lab/index.html` (`shared-code` EngineDriver; SynthHost), `dag-lab/test.mjs`.

**Interfaces:**
- Consumes: Task 1 encodeGraph v2, Task 2 encodeLoops/LOOPS, Task 4 FFI.
- Produces: `EngineDriver.decodeGraph/transitionGraph` for v2 (voices carried through the intermediate graph); `EngineDriver.patchParam(buf, id, index, value) -> boolean` and `handle('param')` patches `cur` and `pendingFinal` (fixes the stale-param regression); `handle` for `{t:'on', note, velocity}`, `{t:'off', note}`, `{t:'loops', buf}` (copies into `loops_alloc`, calls `engine_set_loops`); `enqueue`: notes are an ordered FIFO capped at 256 (drop oldest), never merged; graphs/params/taps compaction unchanged; loops: keep only the last; `drain` stops before an `off` whose note had an `on` earlier in the same drain. `SynthHost` sends `{t:'loops', buf: encodeLoops(LOOPS)}` first on every engine (re)start (worklet and fallback).
- [ ] **Step 1: Failing tests (core):** `queue_notes_fifo` (chord on 60,64,67 then offs → all six kept in order); `queue_note_cap`; `drain_per_note_rule` (on 60, on 64, off 60, off 64 → first drain applies both ons only); `patch_param_in_buffers`; `transition_v2_keeps_voices`. **Wasm (test.mjs):** `chord_sums` (voices 8, on 60/64/67 → Output tap peak > single-note peak × 2); `mono_still_mono` (voices 1, two notes → one pitch); `loop_plays` (send loops, set Keyboard loop 1 tempo 120 → peak > 0.01 within 0.5 s, no bad ids); `every_loop_renders` (each of the 20 loops 4 s → finite, peak ≤ 0.8913, ≥ 1 note sounded); `stale_param_regression` (two Osc→Output chains, mute one Output by param, delete it → master peak stays < 0.01 over 100 ms); `quick_chord_tap` (on 60, 64, then offs in one queue before ready → both sounded); `delete_looping_keyboard` (Keyboard on loop 10 into Osc→Output, delete the Keyboard mid-note → no sample-to-sample step > 0.05 at the Output tap, silence within 100 ms); `demo_chord_level` (demo patch, 4-note chord → Output tap peak between 0.35 and 0.7; adjust the demo osc level from Task 1 until it is).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `node dag-lab/test.mjs` PASS (all core + wasm).
- [ ] **Step 5:** Commit `dag-lab: engine driver for graph v2 and raw notes — notes queue in order (chord taps survive), loop table sent on every engine start, slider values patched into the held graphs (no stale-parameter blip on delete)`.

### Task 6: UI — Keyboard inspector, chords from keys, badges

**Files:** Modify `dag-lab/index.html` (editor script, CSS), `dag-lab/README.md`.

**Interfaces:** Consumes HeldKeys, LOOPS, Keyboard params, `resolved.voices`, host messages.
- [ ] **Step 1:** Computer keys and piano strip → `HeldKeys`; press sends `{t:'on', note, velocity: firstKeyboard.params.velocity}` (raw, every press), release sends `{t:'off', note}`; `releaseAll()` on blur / focus into a control / Audio off sends an `off` per returned note. Piano strip shows held notes (several when voices > 1).
- [ ] **Step 2:** Keyboard inspector: Voices slider (1–8), **Loop** `<select>` with "Off" then `<optgroup>` Classical / Synth / Unusual listing `LOOPS` names (value = index+1), Tempo slider; picking a loop also sets `tempo` to the loop's `bpm` (two param sends + saveSoon + label update); the loop's `exercises` line shown under the menu. Voices change → `rewire()` (voice counts change). Grid label per Task 1 nodeLabel.
- [ ] **Step 3:** "×N" badge (N > 1) at the top-right of every polyphonic node; must not overlap output-letter tabs (top-left) or the label (ellipsis).
- [ ] **Step 4: Browser checks** (Chromium pane over http, worklet and `?fallback`; Firefox headless or interactive): demo loads, badges ×8 on Keyboard/Osc/Env/Amp/Filter (not on Reverb/Output/Mic column); chord on keys Z+C+B → `lastStats.peak` higher than one key; each category's first loop plays (peak > 0.01) and the label shows its name; switching loops while playing leaves no stuck note after Off (peak → 0 within the release + reverb tail); hold keys, set voices 8 → 2 → release → silence; Audio off/on with a loop selected → loop resumes from beat 0; inspector fits at 520 px; no console errors. Screenshot of the Keyboard inspector with a loop selected.
- [ ] **Step 5:** README: polyphony (voices, merge rule, badges) and loops (list of 20 with one line each). Commit `dag-lab: Keyboard inspector with Voices, Loop menu (20 presets in three groups) and Tempo; chords from the computer keys and the piano strip; ×N badges on polyphonic nodes`.

### Task 7: Final verification and gallery

**Files:** `dag-lab/index.html` meta description (mention polyphony + loops, ≤ 160 chars), `dag-lab/screenshot1.jpg` (retake with a loop playing and the Keyboard inspector visible), `python3 build_gallery.py` output files.
- [ ] **Step 1:** Full test run: cargo + node + build.sh idempotence.
- [ ] **Step 2:** Chromium (worklet, `?fallback`, `file://`) and Firefox: one loop per category plays; chord from keys; record what was not checked.
- [ ] **Step 3:** Screenshot, check it (no clipped UI), `python3 build_gallery.py` no dag-lab warnings.
- [ ] **Step 4:** Commit `dag-lab: polyphony and preset loops — …` (full description, repo style).
