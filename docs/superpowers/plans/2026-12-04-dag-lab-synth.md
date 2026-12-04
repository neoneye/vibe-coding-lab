# DAG LAB Synth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `dag-lab/` from a graphics-flavoured grid editor into a live, audio-only modular synth whose DSP runs in a Rust/WASM engine.

**Architecture:** The editor (JS, main thread) resolves the grid layout into a graph (pure JS in a `shared-code` block, tested by `test.mjs`), encodes it as a flat `Float32Array` and sends it to one audio processor that hosts the Rust engine compiled to wasm. The processor is an AudioWorklet over http and a ScriptProcessorNode under `file://`; both run the identical `EngineDriver` JS class around the same wasm. The wasm is embedded as base64 in `index.html` by `build.sh`.

**Tech Stack:** Rust 2021, no dependencies, `wasm32-unknown-unknown`, plain `extern "C"` FFI (pattern: `swarm-genetic-programming/rust/src/ffi.rs`); vanilla JS + Web Audio; `cargo test`; `node test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-04-dag-lab-synth-design.md`

## Global Constraints

- One self-contained page: `dag-lab/index.html`; the wasm lives inside it as base64 between `<script id="synth-wasm">` tags; it must open from `file://` (fallback path) and over http (worklet path).
- Rust crate: `dag-lab/rust/`, package `dag-synth`, `crate-type = ["cdylib", "rlib"]`, no dependencies, release profile `opt-level = 3, lto = true, panic = "abort"`.
- Engine is mono; output is copied to both channels.
- Block: the worklet calls the engine with 128 frames; the fallback ScriptProcessor uses 2048. Engine buffers are sized for up to 4096 frames.
- Safety: Output nodes summed → peak limiter, ceiling −1 dBFS (0.8913), instant attack, ~50 ms release → hard clip ±1. Non-finite node outputs are zeroed and the node flagged.
- Parameter smoothing ~10 ms one-pole on continuous params; slot source changes crossfade over 20 ms.
- Microphone: off by default and forced off on page load; `getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}})` only when enabled.
- No graphics names anywhere (Texture, Blur, ColorCorrect, Screen, "Generator", "Filter" as generic add buttons). `<title>` "DAG LAB - Synth".
- Before committing UI work, verify in the Browser pane; check Chromium and Firefox where possible (CLAUDE.md). Commit to `main`.

## Shared names (both sides must agree)

Node type keys and codes (JS `NODE_TYPES[key].code` = Rust `TYPE_*` const):

| key | code | slots | outputs (index: name kind) | params (index: key min..max default) |
|---|---|---|---|---|
| `keyboard` | 0 | — | 0 Pitch `pitch`, 1 Gate `gate`, 2 Velocity `level` | 0 octave −3..3 0 (int), 1 glide 0..1000 ms 0, 2 velocity 0..1 0.8 |
| `osc` | 1 | Pitch, Pitch mod | 0 Audio `audio` | 0 wave 0..3 1 (0 sine,1 saw,2 square,3 noise), 1 duty 0.01..0.99 0.5, 2 freq 0.01..20000 Hz 220 (log), 3 octave −4..4 0, 4 semitone −12..12 0, 5 fine −100..100 cents 0, 6 modDepth 0..4 oct 0, 7 level 0..1 0.5 |
| `mic` | 2 | — | 0 Audio `audio` | 0 enabled 0..1 0, 1 gain 0..4 1 |
| `env` | 3 | Gate | 0 Level `level` | 0 attack 0.001..5 s 0.01 (log), 1 decay 0.001..5 s 0.2 (log), 2 sustain 0..1 0.6, 3 release 0.001..10 s 0.4 (log), 4 amount 0..1 1 |
| `amp` | 4 | Audio, Level | 0 Audio `audio` | 0 gain 0..2 1 |
| `mix` | 5 | Audio 1..4 | 0 Audio `audio` | 0..3 level1..4 0..2 1 |
| `filter` | 6 | Audio, Cutoff mod | 0 Low-pass, 1 High-pass, 2 Band-pass, 3 Notch (all `audio`) | 0 cutoff 20..20000 Hz 1200 (log), 1 resonance 0..1 0.2, 2 modDepth 0..8 oct 0 |
| `comp` | 7 | Audio, Sidechain | 0 Audio `audio`, 1 Gain reduction `level` | 0 threshold −60..0 dB −24, 1 ratio 1..20 4, 2 knee 0..24 dB 6, 3 attack 0.1..200 ms 5 (log), 4 release 10..2000 ms 150 (log), 5 makeup 0..24 dB 6 |
| `reverb` | 8 | Audio | 0 Mix `audio`, 1 Wet `audio` | 0 size 0..1 0.6, 1 damping 0..1 0.4, 2 predelay 0..200 ms 20, 3 mix 0..1 0.3 |
| `output` | 9 | Audio | — | 0 volume 0..1 0.7 |

Graph command buffer (`Float32Array`, all values as f32; ids < 2²⁴):
`[1 /*version*/, nodeCount, then per node: id, typeCode, paramCount, ...params, slotCount, ...(srcId, srcOut) per slot]` — empty slot is `srcId = -1, srcOut = 0`. Nodes appear in evaluation order (row, then x); a link to a node not earlier in the buffer is treated as empty.

Signal semantics (Rust): Pitch is Hz. Osc frequency = `base · 2^(octave + semitone/12 + fine/1200 + modDepth·mod)` where `base` = slot 1 if connected else `freq`. Filter cutoff = `cutoff · 2^(modDepth·mod)`, clamped to 20..0.45·sr. Envelope triggers on a rising edge through 0.5. Amp: `in · (slot2 connected ? level : 1) · gain`. Comp output 1 = `1 − linear gain`. Reverb output 0 = `dry·(1−mix) + wet·mix`, output 1 = wet.

## Review Focus

1. **Mic permission denied or no device** — the Microphone node shows the error in its inspector, its `enabled` flips back to 0, everything else keeps playing (Task 8 test).
2. **Saved patch from an older/corrupt version** (bad JSON, unknown type key, missing or out-of-range params, picks pointing at deleted nodes) — load sanitises per node and falls back to the demo patch if nothing usable remains; never a blank page (Task 1 test).
3. **Stuck or doubled notes** — keydown auto-repeat (`e.repeat`) must not retrigger; window blur / focus moving into an input releases all held notes (Task 1 and Task 9 tests).
4. **Sample rates other than 48 kHz** (44.1 k, 96 k) — engine takes the context's rate; filter clamp, envelope times, delay lengths and limiter release scale with it (Task 3/5 tests run at 44 100 and 96 000).
5. **Audio started before the wasm is ready, or the context suspended** (first key press before instantiate resolves, tab backgrounded) — output is silence until ready, queued graph/params/notes are applied on ready, no exception (Task 7 test).

---

### Task 1: JS core — catalogue, graph resolution, encoding, keys, patch load

**Files:**
- Modify: `dag-lab/index.html` (add `<script id="shared-code">` before the editor script)
- Create: `dag-lab/test.mjs` (same shape as `bat-echolocation/test.mjs`, runs `SynthCore.SynthTests.run()`)

**Interfaces:**
- Produces (on `globalThis.SynthCore`):
  - `NODE_TYPES: {[key]: {code, label, category: 'source'|'control'|'effect'|'output', slots: string[], outputs: {name, kind, domain:'audio'}[], params: {key, label, min, max, def, unit, scale:'lin'|'log', step?, options?: string[]}[]}}` — values from the table above.
  - `makeNode(type, x, y, id) -> {id, type, x, y, w, name, params:{[key]:number}, pick:{[srcId]:number}}` (w = 4, params = defaults).
  - `resolveGraph(nodes) -> {order:number[], links:{[id]: ({srcId, out}|null)[]}, extras:{[id]: number[]}, live:Set<number>}` — inputs = nodes with `y === n.y-1` overlapping `[x, x+w)`, sorted by x, filling `slots` in order; overflow ids go to `extras`; `out = n.pick[srcId] ?? 0`, clamped to `0` if ≥ the source's output count; `order` sorted by (y, x); `live` = Output nodes and every ancestor.
  - `encodeGraph(nodes, resolved, tapId|null) -> Float32Array` — includes `live ∪ {tapId} ∪ ancestors(tapId)`, in `order`.
  - `KEYMAP: {[KeyboardEvent.code]: semitoneFromC}` — `KeyZ`0 `KeyS`1 `KeyX`2 `KeyD`3 `KeyC`4 `KeyV`5 `KeyG`6 `KeyB`7 `KeyH`8 `KeyN`9 `KeyJ`10 `KeyM`11; `KeyQ`12 `Digit2`13 `KeyW`14 `Digit3`15 `KeyE`16 `KeyR`17 `Digit5`18 `KeyT`19 `Digit6`20 `KeyY`21 `Digit7`22 `KeyU`23 `KeyI`24. Base MIDI note 48 (C3) + 12·octave.
  - `class MonoKeys { press(note) -> event|null; release(note) -> event|null; releaseAll() -> event|null }` — event `{type:'on', note, retrigger:boolean}` or `{type:'off'}`; last-note priority; press of an already-held note returns null.
  - `remapPicksForDuplicate(clones, idMap) -> void` — rewrites `pick` keys of clones whose source was also cloned.
  - `loadPatch(json:string|null) -> nodes[]` — sanitises; forces every `mic.params.enabled = 0`; falls back to `demoPatch()`.
  - `demoPatch() -> nodes[]` — the spec's two columns (Keyboard / Osc saw + Envelope / Amp / Filter / Reverb / Output, and Microphone / Compressor / Filter / Reverb / Output), Envelope's `pick[keyboardId] = 1`.

- [ ] **Step 1: Write the failing tests** in `SynthTests` (each a named function; `run()` prints pass/fail and returns a boolean):
  - `resolve_overlap_and_order`: A(x0,w6,y0), B(x0,w3,y1), C(x3,w3,y1), D amp (x0,w6,y2) → `links[D] = [{srcId:B,out:0},{srcId:C,out:0}]`, `order` = [A,B,C,D].
  - `resolve_extras`: amp under three overlapping nodes → third id in `extras[amp]`, `links[amp].length === 2`.
  - `resolve_no_overlap`: node at y1 touching only at the edge (x = A.x + A.w) is not linked.
  - `resolve_pick_default_and_stored`: `pick[kb]=1` → `out:1`; no pick → 0; `pick[kb]=7` → 0.
  - `resolve_fanout_and_domain`: one source above two nodes feeds both; a test-only type injected into `NODE_TYPES` with an output of `domain:'image'` above an Amp → the Amp slot is `null` and the id listed in `extras`.
  - `resolve_live`: a chain not reaching an Output is not in `live`; its nodes are not in `encodeGraph(..., null)`; with `tapId` set to it they are.
  - `encode_layout`: demo patch → buffer[0] === 1, buffer[1] === live count, first node's typeCode === 0 (keyboard), empty slot encodes `-1, 0`.
  - `monokeys_last_note`: press 60 → on(60, retrigger true); press 64 → on(64, true); release 64 → on(60, false); release 60 → off; press 60 twice → second null.
  - `monokeys_release_all`: press 60, 62; `releaseAll()` → off; then release 62 → null.
  - `duplicate_remaps_picks`: clone Keyboard+Envelope with `idMap` → clone Envelope's `pick` key is the clone Keyboard's id, value 1.
  - `load_patch_sanitises`: `loadPatch("{bad")` → demo; unknown type dropped; missing param → default; out-of-range → clamped; `mic.enabled` 1 → 0; all-invalid → demo.
- [ ] **Step 2:** `node dag-lab/test.mjs` → FAIL (`SynthCore` undefined).
- [ ] **Step 3:** Implement the interfaces above in the `shared-code` block (no DOM access in it).
- [ ] **Step 4:** `node dag-lab/test.mjs` → all PASS, exit 0.
- [ ] **Step 5:** Commit `dag-lab: synth core — node catalogue, graph resolution (inputs left to right, output picker), encoding, mono keys, patch loading; node test.mjs`.

### Task 2: Rust engine core — graph, ordering, state by id, crossfade, Amp/Mix/Output, limiter

**Files:**
- Create: `dag-lab/rust/Cargo.toml`, `dag-lab/rust/src/lib.rs`, `src/engine.rs`, `src/node.rs`, `src/smooth.rs`, `src/limiter.rs`, `src/nodes/mod.rs`, `src/nodes/{amp,mix,output}.rs`, `src/engine_tests.rs`
- Create: `dag-lab/.gitignore` with `rust/target/`

**Interfaces:**
- Produces:
  - `pub trait Dsp { fn set_param(&mut self, index: usize, value: f32); fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize); }` — `inputs[i]` is a zero slice when the slot is empty.
  - `pub struct Ctx { pub sr: f32, pub keys: KeyState, pub mic: Vec<f32> }`; `pub struct KeyState { pub note: f32, pub velocity: f32, pub gate: bool, pub retrigger: bool }` (retrigger is read by every Keyboard node in the block and cleared by the engine at block end).
  - `pub fn make_node(type_code: u32, sr: f32) -> Option<(Box<dyn Dsp>, usize /*outputs*/, usize /*slots*/)>` in `nodes/mod.rs`.
  - `pub struct Engine` with `new(sr: f32) -> Engine`, `set_graph(&mut self, buf: &[f32]) -> usize`, `set_param(&mut self, id: u32, index: usize, value: f32)`, `note_on(&mut self, note: u32, velocity: f32, retrigger: bool)`, `note_off(&mut self)`, `input_mut(&mut self) -> &mut [f32]` (mic, 4096), `process(&mut self, frames: usize) -> &[f32]`, `set_tap(&mut self, id: u32, out: usize)`, `tap(&self) -> &[f32]`, `stats(&self) -> &[f32]` = `[outPeak, badCount, badId0..badId7]`.
  - `pub struct Smoothed` (`new(sr, ms)`, `set_target`, `next() -> f32`) and `pub struct Limiter` (`new(sr)`, `process(&mut [f32])`).

- [ ] **Step 1: Write failing tests** in `engine_tests.rs`:
  - `set_graph_keeps_state_by_id`: a node with id 5 persists across two `set_graph` calls (a counter-style test node via `#[cfg(test)]` type code 99 whose output ramps; the ramp continues, not restarts).
  - `forward_link_is_empty`: buffer where node 1 links to node 2 that comes later → node 1's slot reads zeros.
  - `amp_level_slot`: Amp with constant 0.5 on slot 1 and 0.5 on slot 2, gain 2 → output 0.5 (after smoothing settles); slot 2 empty → 1.0.
  - `mix_sums_levels`: four constants 0.1 with levels 1,1,1,0 → 0.3.
  - `output_sum_and_limiter`: two Outputs each fed a 10× amplitude sine (volume 1) → `max |out| ≤ 0.8913 + 1e-4`; all finite.
  - `slot_crossfade_no_jump`: rewire Amp slot 1 from constant 0 to constant 1 → output reaches 1 within 20 ms ± 1 sample and no sample step > 0.01 at 48 kHz.
  - `nan_is_zeroed_and_flagged`: test node emitting NaN → output finite, `stats()[1] == 1`, `stats()[2] == id`.
  - `param_smoothing`: Amp gain stepped 0→1 → output reaches 0.99 within 10 ms·5 and no sample step > 0.05.
  - `rates_44k_96k`: limiter and smoothing tests above pass at 44 100 and 96 000.
- [ ] **Step 2:** `cargo test --manifest-path dag-lab/rust/Cargo.toml` → FAIL (does not compile).
- [ ] **Step 3:** Implement. One `Vec<f32>` per node output, reused across blocks; slot crossfade = per slot `(prev_src, cur_src, fade 0..1)`.
- [ ] **Step 4:** `cargo test` → PASS.
- [ ] **Step 5:** Commit `dag-lab: Rust synth engine core — graph decode, state kept by node id, input crossfade, Amp, Mix, Output, limiter`.

### Task 3: Keyboard, Oscillator, Envelope

**Files:** Create `src/nodes/{keyboard,oscillator,envelope}.rs`, `src/nodes_tests.rs` (shared helper `render(engine, frames)`).

**Interfaces:**
- Consumes: Task 2 `Dsp`, `Ctx`, `KeyState`, `Engine::note_on/note_off`.
- Produces: type codes 0, 1, 3 in `make_node`.

- [ ] **Step 1: Write failing tests** (each at 48 000, the pitch/time ones also at 44 100 and 96 000):
  - `keyboard_outputs`: `note_on(69, 0.8, true)` → Pitch 440 Hz (±0.01), Gate 1, Velocity 0.8; `note_off()` → Gate 0.
  - `keyboard_octave_param`: octave +1 → 880 Hz.
  - `keyboard_glide`: glide = time constant τ of an exponential slew in log-frequency. τ 100 ms, 69→81 → at 100 ms pitch is 440·2^0.632 ≈ 682 Hz ± 2 %; monotonic; 880 ± 0.5 Hz by 1 s.
  - `keyboard_retrigger_edge`: note_on while gate high with retrigger → Gate has one 0 sample at block start; retrigger false → no 0.
  - `osc_frequency`: saw, no pitch input, freq 220 → zero crossings over 1 s give 220 ± 1 Hz; with Keyboard pitch 440 linked and semitone +12 → 880 ± 2.
  - `osc_pitch_mod`: modDepth 1, slot 2 constant 1 → frequency doubles.
  - `osc_duty`: square, duty 0.25 → fraction of samples above the mean in 0.25 ± 0.01; mean |·| < 0.01 (pulse = difference of two PolyBLEP saws).
  - `osc_bounded`: saw/square at 5 kHz → `max |x| ≤ level · 1.1`; noise mean ≈ 0, finite.
  - `env_adsr`: attack 0.01 → level ≥ 0.99 at 10 ms (linear ramp); after decay 0.2 → within 2 % of sustain 0.6 at attack+decay; gate off → below 1 % of start after release (time constant chosen so `release` is the time to −40 dB).
  - `env_rising_edge_only`: gate held high for 1 s triggers once; LFO square 2 Hz into Gate → 2 attacks per second.
- [ ] **Step 2:** `cargo test` → FAIL.
- [ ] **Step 3:** Implement (PolyBLEP saw; pulse = saw(φ) − saw(φ+duty); white noise from xorshift32 with a fixed seed; per-sample frequency from the formula in Shared names).
- [ ] **Step 4:** `cargo test` → PASS.
- [ ] **Step 5:** Commit `dag-lab: Keyboard (mono, glide, retrigger), Oscillator (PolyBLEP saw, duty-cycle pulse, noise, pitch mod), Envelope`.

### Task 4: Filter and Compressor

**Files:** Create `src/nodes/{filter,compressor}.rs`; tests appended to `nodes_tests.rs`.

**Interfaces:** Produces type codes 6, 7.

- [ ] **Step 1: Write failing tests:**
  - `filter_lowpass_minus3db`: cutoff 1000, resonance 0 (Q ≈ 0.707), sine 1000 Hz on output 0 → gain −3 dB ± 1 dB; 100 Hz → −0.5..0 dB; 10 kHz → < −35 dB.
  - `filter_highpass`: output 1 mirrors the above.
  - `filter_four_outputs`: LP + HP + BP·k reconstruct the input within 1e-3 (SVF identity) — confirms outputs 0..2 come from one state.
  - `filter_mod_and_clamp`: modDepth 1, slot 2 constant 1 → effective cutoff 2000; cutoff 20000 at 44 100 stays finite (clamped to 0.45·sr).
  - `filter_fast_sweep_stable`: cutoff swept 20↔20 000 at audio rate via slot 2 for 1 s, resonance 0.95 → finite, `max |x| < 10`.
  - `comp_static_curve`: threshold −24, ratio 4, knee 0, makeup 0; a steady sine at −12 dBFS → output −21 dBFS ± 0.5; at −30 dBFS → unchanged ± 0.5.
  - `comp_gain_reduction_output`: output 1 equals `1 − out/in` in steady state.
  - `comp_sidechain`: loud sidechain, quiet main → main ducked; sidechain empty → detects on main.
- [ ] **Step 2:** `cargo test` → FAIL.
- [ ] **Step 3:** Implement (Simper/Cytomic TPT SVF, `k = 2 − 2·0.98·resonance`; compressor: peak/RMS detector with attack/release in dB domain, soft knee, makeup).
- [ ] **Step 4:** `cargo test` → PASS.
- [ ] **Step 5:** Commit `dag-lab: state-variable Filter with four outputs and cutoff modulation; Compressor with sidechain and gain-reduction output`.

### Task 5: Reverb, Microphone, FFI, build.sh, wasm embed

**Files:**
- Create: `src/nodes/{reverb,mic}.rs`, `src/ffi.rs`, `dag-lab/build.sh`, `src/bench_tests.rs`
- Modify: `dag-lab/index.html` — add `<script id="synth-wasm">globalThis.SYNTH_WASM_BASE64 = "";</script>` placeholder before `shared-code`.

**Interfaces:**
- Produces (wasm exports, all `#[no_mangle] extern "C"`, one global engine like swarm's `thread_local! STATE`):
  `engine_new(sr: f32)`, `buf_alloc(len: u32) -> *mut f32`, `engine_set_graph(len: u32) -> u32`, `engine_set_param(id: u32, index: u32, value: f32)`, `engine_note_on(note: u32, velocity: f32, retrigger: u32)`, `engine_note_off()`, `engine_input_ptr() -> *mut f32`, `engine_process(frames: u32) -> *const f32`, `engine_set_tap(id: u32, out: u32)`, `engine_tap_ptr() -> *const f32`, `engine_stats_ptr() -> *const f32`.
  `build.sh` writes the base64 into the `synth-wasm` script (regex replace of that whole block, idempotent) and prints its size.

- [ ] **Step 1: Write failing tests:**
  - `reverb_decay_follows_size`: impulse in; energy at 1 s for size 0.9 > size 0.2 by > 20 dB; tail finite and below −60 dB by 15 s at size 1.
  - `reverb_mix_outputs`: mix 0 → output 0 equals dry (after predelay irrelevance); output 1 is wet only (zero for the first `predelay` ms).
  - `reverb_rates`: delay lengths scale with sr (same RT within 10 % at 44 100 and 96 000).
  - `mic_reads_input`: `input_mut()` filled with 0.25, enabled 1, gain 2 → 0.5; enabled 0 → 0.
  - `bench_demo_patch` (`#[ignore]`-free, release-profile assert loose): the demo patch (both columns, mic enabled with noise input) renders 10 s at 48 kHz in 128-frame blocks; assert native time < 10 % of 10 s, print the ratio.
- [ ] **Step 2:** `cargo test` → FAIL.
- [ ] **Step 3:** Implement reverb as an 8-line FDN (Householder feedback, mutually prime delay lengths scaled by size and sr, one-pole damping in each loop, predelay line); mic copies `ctx.mic` × gain when enabled; FFI per the list; `build.sh` after swarm's.
- [ ] **Step 4:** `cargo test` → PASS; `sh dag-lab/build.sh` → prints size; `grep -c SYNTH_WASM_BASE64 dag-lab/index.html` → 1 and the string is non-empty; running `build.sh` twice leaves `git diff` unchanged on the second run.
- [ ] **Step 5:** Commit `dag-lab: FDN Reverb, Microphone node, wasm FFI, build.sh embedding the engine in index.html`.

### Task 6: Engine driver + Node smoke test

**Files:** Modify `dag-lab/index.html` (`shared-code`: add `EngineDriver`), `dag-lab/test.mjs` (wasm smoke).

**Interfaces:**
- Produces: `class SynthCore.EngineDriver { constructor(wasmInstance, sampleRate); handle(msg); render(frames, micIn: Float32Array|null) -> Float32Array; stats() -> {peak, bad:number[], tap:Float32Array} }`.
  Messages (identical on both paths): `{t:'graph', buf:Float32Array}`, `{t:'param', id, index, value}`, `{t:'on', note, velocity, retrigger}`, `{t:'off'}`, `{t:'tap', id, out}`.
  Must be self-contained (no closure over outer names) so its source can be injected into the worklet via `EngineDriver.toString()`.
- [ ] **Step 1: Failing test** in `test.mjs` (after the core tests, only if `SYNTH_WASM_BASE64` is non-empty): instantiate the wasm from the base64 in `index.html`, `new EngineDriver(instance, 48000)`, send `encodeGraph(demoPatch())`, `on` 57 → render 0.5 s in 128 blocks → finite, peak > 0.01, ≤ 0.8913; `off` then 5 s → peak < 1e-3 at the end.
- [ ] **Step 2:** `node dag-lab/test.mjs` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `dag-lab: EngineDriver (one message protocol for worklet and fallback); Node renders the demo patch through the wasm`.

### Task 7: Audio host — worklet, fallback, mic stream

**Files:** Modify `dag-lab/index.html` (main script: `SynthHost`).

**Interfaces:**
- Consumes: `EngineDriver` (Task 6), `SYNTH_WASM_BASE64`.
- Produces: `class SynthHost { async start(); async stop(); get running; get mode /* 'worklet'|'fallback'|null */; send(msg); async setMic(enabled) -> {ok, error?}; onStats(cb) }`. Stats arrive ~30 Hz: `{peak, load /* 0..1 or null */, bad, tap}`.
  Worklet: processor source = Blob of `EngineDriver.toString()` + a processor class; wasm bytes passed in `processorOptions`, instantiated with `WebAssembly.instantiate` inside the processor (silence until ready, queued messages applied on ready). Load = time in `render` per second of audio using `globalThis.performance?.now`, else `null` (show "—"). Fallback: `ScriptProcessorNode(2048, 1, 2)` on `addModule` rejection, same driver, `performance.now` for load. `onprocessorerror` reported in the toolbar. Mic: `MediaStreamSource` → processor input; denied/no device → `{ok:false, error}`.
- [ ] **Step 1: Failing check** (Browser pane over http via a gitignored `.claude/launch.json` `static` http.server on 8765, see memory "Browser pane localStorage over http"): `javascript_tool`: `await host.start(); host.send({t:'graph', buf: SynthCore.encodeGraph(...)})`, `host.send({t:'on', note:57, velocity:.8, retrigger:true})`, wait 500 ms → `host.lastStats.peak > 0.01`, `host.mode === 'worklet'`. Fails before implementation.
- [ ] **Step 2: Messages sent before ready:** call `send` immediately after `start()` without awaiting ready → same peak result (Review Focus 5).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Re-run both checks → pass. Force the fallback (misspell `addModule` temporarily, or open from `file://`) → `mode === 'fallback'`, peak > 0.01. Revert the forcing.
- [ ] **Step 5:** Commit `dag-lab: audio host — AudioWorklet running the wasm engine, ScriptProcessor fallback under file://, mic input`.

### Task 8: Editor — synth nodes on the grid

**Files:** Modify `dag-lab/index.html` (editor script and CSS).

**Interfaces:**
- Consumes: `NODE_TYPES`, `makeNode`, `resolveGraph`, `encodeGraph`, `remapPicksForDuplicate`, `loadPatch`, `demoPatch`, `SynthHost`.
- Produces: `rewire()` — resolves, encodes, `host.send({t:'graph'})`, re-renders tabs; called on drop, each resize step, add, delete, pick change, mic toggle. Not during drag moves. `saveSoon()` — debounced `localStorage['dag-lab-synth-patch']` write in `try`.
- [ ] **Step 1:** Replace the demo `nodes` with `loadPatch(localStorage)`; delete the Generator/Filter buttons; toolbar **Add ▾** menu from `NODE_TYPES`; empty-grid context menu "Add ▸ <label>" places at the clicked cell (rejects occupied cells like drop does); node context menu keeps Delete.
- [ ] **Step 2:** Node look: label `label + key setting` ("Osc saw 220 Hz", "Filter 1.2 kHz", "Mic off"), CSS class per category colour; letter tab on the top edge over the overlap when the used output ≠ A; red tab for an `extras` source; `dim` class for nodes not in `live` and for a disabled Microphone.
- [ ] **Step 3:** Option-drag duplicate calls `remapPicksForDuplicate`; `rewire()` on drop/resize/delete; invalid drop that animates back does not rewire.
- [ ] **Step 4: Browser checks** (pane over http): demo loads with the Envelope showing a "B" tab; moving Envelope off the Keyboard row and back keeps "B"; dragging a node under a Mix with 4 sources occupied shows a red tab; reload restores the edited patch; corrupt `localStorage` value → demo patch; mic enabled before reload is off after reload; no console errors. Screenshot.
- [ ] **Step 5:** Commit `dag-lab: synth nodes on the grid — add menu, labels and category colours, output tabs, live/dim, rewiring on drop and resize, autosave`.

### Task 9: Inspector, keyboard playing, toolbar audio controls

**Files:** Modify `dag-lab/index.html`.

**Interfaces:** Consumes `SynthHost`, `MonoKeys`, `KEYMAP`, `rewire()`, `saveSoon()`.

- [ ] **Step 1: Inspector** (single selection): editable name; params as slider + numeric field with unit (log mapping for `scale:'log'`, selects for `options`, `wave` as sine/saw/square/noise, duty disabled unless square); changes send `{t:'param'}` without rewire and `saveSoon()`. **Inputs**: one row per slot — slot name, source node name or "—", picker `<select>` listing `A Pitch / B Gate / C Velocity`-style names; red row "no free input" for each extra. **Outputs** list with kinds. **Scope**: canvas of `stats.tap` for the selected node with tabs per output (`{t:'tap'}`). Microphone: enable checkbox with the headphones warning; on `setMic` failure, show the error and set `enabled = 0`. Keyboard: clickable two-octave piano strip (pointer down/up → MonoKeys).
- [ ] **Step 2: Playing:** `keydown` with `KEYMAP` code and no focused input/select/textarea → `MonoKeys.press`, ignore `e.repeat`; `keyup` → release; `-`/`=` change every Keyboard node's octave param (clamped); `blur` and `focusin` on a form control → `releaseAll()`; first note starts audio if stopped. Backspace still deletes nodes.
- [ ] **Step 3: Toolbar:** Audio on/off button; output peak meter; DSP load % ("—" when null); engine path label (worklet / fallback); red badge with node names from `stats.bad`; Reset patch (confirm, then `demoPatch()`).
- [ ] **Step 4: Browser checks:** play `Z`→`Q`: Osc label/pitch follows, scope shows a saw; hold `Z`, focus a slider → note releases (peak falls); switching Envelope's picker to A changes the tab and sound; Filter picker to B (High-pass) audible in scope; Microphone enable with a fake device (Chrome flags `--use-fake-device-for-media-stream`) → peak > 0 on that column; denied permission → error shown, checkbox off. Narrow window: inspector does not overflow. Screenshot.
- [ ] **Step 5:** Commit `dag-lab: inspector with parameters, input pickers, outputs and scope; computer-keyboard playing (mono, tracker layout); audio toolbar with meter, DSP load and engine path`.

### Task 10: Page, docs, gallery, cross-browser verification

**Files:** Modify `dag-lab/index.html` (title, description, hint text), `dag-lab/README.md`, `README.md` (dag-lab line), `gallery-tags.yaml` (`dag-lab: tool, audio`); replace `dag-lab/screenshot1.jpeg` with a new `screenshot1.*`.

- [ ] **Step 1:** `<title>DAG LAB - Synth</title>`; `<meta name="description">` ≤ 160 chars, e.g. "A Werkkzeug-style modular synth: stack nodes on a grid to wire oscillators, filters, compressor and reverb, play the keyboard or process your mic live."; inspector hint text lists playing keys. README rewritten (what it is, nodes, playing, building with `build.sh`, tests), phase-2 notes kept.
- [ ] **Step 2:** `grep -niE "texture|blur|colorcorrect|screen|generator" dag-lab/index.html dag-lab/README.md` → no graphics hits (CSS words like `screenX` excepted).
- [ ] **Step 3:** Full checks: `cargo test --manifest-path dag-lab/rust/Cargo.toml` PASS; `sh dag-lab/build.sh` leaves no diff; `node dag-lab/test.mjs` PASS; Chromium (pane, http) and Firefox (served, Firefox ≥ any recent) — demo plays, worklet path, picker, mic fake device where possible; `file://` fallback in Chromium plays. Note any browser not checked.
- [ ] **Step 4:** Screenshot of the demo patch with the Envelope selected (picker and scope visible), saved as `dag-lab/screenshot1.jpg` (remove the old `.jpeg`); `python3 build_gallery.py` → no warnings for dag-lab.
- [ ] **Step 5:** Commit `dag-lab: now a live, audio-only modular synth …` (full description of the feature, per the repo's commit style).
