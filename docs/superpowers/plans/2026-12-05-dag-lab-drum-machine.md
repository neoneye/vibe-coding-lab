# DAG LAB Drum Machine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Drum Machine node to `dag-lab/`: 11 synthesized 808/909-style voices driven by a sample-accurate 32-step sequencer with accent, shuffle, flam and hat choke; per-voice outputs; 16 presets; a step-grid inspector.

**Architecture:** One mono node type (`drums`, code 10). All state the engine needs — globals, per-voice knobs and the pattern — travels as ordinary node params (the pattern packed into 44 integer words), so graph rewires, the intermediate graph and param patching need no new paths. The Rust node holds the sequencer and 11 voice DSPs; the current step reaches the UI through one new stats slot.

**Tech Stack:** Rust 2021 (no deps) → wasm32; vanilla JS in `dag-lab/index.html`; `cargo test`; `node dag-lab/test.mjs`; Browser pane (Chromium).

**Spec:** `docs/superpowers/specs/2026-12-05-dag-lab-drum-machine-design.md` (on top of the synth and polyphony specs of 2026-12-04)

## Global Constraints

- `dag-lab/index.html` holds a ~160 KB base64 line: never cat/Read it whole; use `grep -n` / `sed -n`. Review diffs elide it.
- cargo on this Mac: `SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk cargo test --manifest-path dag-lab/rust/Cargo.toml` (warning-free). After Rust changes `sh dag-lab/build.sh` (second run: no diff); commit the embedded wasm.
- No allocation in the per-block `process` path; NaN guard, subnormal flush, param smoothing for continuous knobs; the limiter stays behind everything.
- Edits never click: retrigger, choke, Run off, model switch, pattern edits and param moves must not step. Click tests measure level as well as sample steps.
- Node name "Drum Machine"; presets are original grooves in generic styles; no product names, logos or record beats.
- A new Drum Machine starts with an empty pattern; the demo patch is unchanged (nothing starts by itself).
- Commits to `main`, style `dag-lab: …`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Verify UI in the Browser pane; Firefox cannot be launched from these sessions (record as unchecked).

## Shared names (all tasks must agree)

**Type:** `drums`, code **10**, label `Drum Machine`, category `source`, slots `[]`, always 1 voice (resolveGraph: no inputs → 1).

**Voices, order k = 0..10:** kick, snare, ltom, mtom, htom, rim, clap, chh, ohh, cym, cow. Labels: Kick, Snare, Low Tom, Mid Tom, High Tom, Rimshot, Clap, Closed Hat, Open Hat, Cymbal, Cowbell.

**Outputs:** index 0 `Mix`, index 1+k the voice (B Kick … L Cowbell). All kind `audio`.

**Params (index: key min..max default):**
- 0 `run` 0..1 1 (int); 1 `model` 0..1 0 (int, 0 = 808, 1 = 909); 2 `tempo` 40..300 120 BPM; 3 `shuffle` 0..1 0; 4 `flam` 0..30 0 ms; 5 `accent` 0..1 0.5; 6 `length` 1..32 16 (int); 7 `volume` 0..1 0.8; 8 `preset` 0..16 0 (int, UI only — the engine ignores it).
- Per voice k: 9+4k `<v>Tune` −12..12 0 semitones; 10+4k `<v>Decay` 0..1 0.5; 11+4k `<v>Tone` 0..1 0.5; 12+4k `<v>Level` 0..1 0.8 (keys e.g. `kickTune`, `chhLevel`). Indices 9..52. Builder maps the normalised Decay/Tone per voice and model.
- Pattern words: 53+4k+h (h = 0..3) key `pw<k>_<h>`, 0..65535 (int), hidden in the inspector. Step s (0..31) of voice k is `(word[k][s>>3] >> (2*(s&7))) & 3`: 0 off, 1 on, 2 accent (3 treated as accent). Indices 53..96. **97 params total.**

**Readout:** `Dsp::readout(&self) -> f32` (default −1). Drums: current step 0..31 while running, −1 when Run is off or before the first step. Engine stats grow from 10 to **11 floats**; `stats[10]` = readout of the tapped node (−1 when none). `EngineDriver.stats()` returns `step: number`; worklet and fallback forward it in their stats message as `step`.

**Presets (`SynthCore.DRUM_PRESETS`):** 16 entries `{name, group: 'groove'|'test', model: 0|1, bpm, shuffle, flam, length, rows: {kick: 'x...x...', …}}`; a row string has one char per step (`.` off, `x` on, `X` accent), length = `length`, missing voices are empty. Order: grooves House, Techno, Electro, Boom-bap, Trap, Breakbeat, Disco, Dembow, Drum & bass, Electro-funk, Ballad, Shuffle groove; tests Sound check, Accent ladder, Hat choke, Shuffle test. Preset param value = index+1.

**JS helpers (shared-code, exported on SynthCore):** `drumStep(node, k, s) -> 0|1|2`; `setDrumStep(node, k, s, state) -> {index, value}` (mutates `node.params`, returns the param to send); `drumPresetParams(preset, index) -> {[key]: value}` (run 1, model, tempo, shuffle, flam, length, preset index, all 44 words).

## Review Focus

1. **Pattern edit or preset pick while playing** — an edit changes the next pass without restarting or clicking; a preset pick restarts at step 1 without a click from ringing voices (Task 5 wasm test).
2. **Run off while voices ring / Run on** — no new steps, ringing voices decay naturally, nothing sounds forever; Run on starts at step 1 on the next block (Task 4 test).
3. **Length lowered below the current step, tempo changed mid-play** — the position wraps into the new length on the exact sample, no burst of skipped steps firing at once (Task 4 test).
4. **Drum Machine deleted while playing, two Drum Machines into one Output** — the deleted one fades through the intermediate graph without a step; two run independently (Task 5 wasm test).
5. **Old saved patches and new nodes** — patches without a drums node load unchanged; a new Drum Machine has an empty pattern and is silent; a patch with a drums node missing some params gets defaults (Task 1 test).

---

### Task 1: JS core — node type, params, pattern helpers

**Files:** Modify `dag-lab/index.html` (shared-code: NODE_TYPES, nodeLabel, helpers, SynthTests).

**Interfaces:** Produces the type, params, outputs, helpers and label per Shared names. `nodeLabel`: `Drum Machine`, plus ` · <preset name>` when `preset` ≠ 0 (name from `SynthCore.DRUM_PRESETS` when defined, else `Preset k`), plus ` · stopped` when `run` = 0.
- [ ] **Step 1: Failing tests:** `drums_type` (code 10, 12 outputs in order, 97 params, keys/min/max/defaults at indices 0–8, 9, 52, 53, 96; pattern params flagged hidden); `drums_new_node_empty` (makeNode('drums') → every pw word 0, run 1); `drum_step_roundtrip` (set voice 3 step 17 to 2 → param index 53+4·3+2 value 2<<2 = 8; drumStep reads 2; other steps unchanged; setting back to 0 → 0); `drums_voices_one` (resolveGraph → voices 1); `drums_encode` (encodeGraph record carries 97 params); `drums_label` (preset 0 run 1 → `Drum Machine`; run 0 → `Drum Machine · stopped`); `load_patch_partial_drums` (a saved drums node with only 9 params gets defaults for the rest).
- [ ] **Step 2:** `node dag-lab/test.mjs` → FAIL.
- [ ] **Step 3:** Implement; the inspector must skip hidden params (one-line guard where params are rendered; the full drum inspector is Task 6).
- [ ] **Step 4:** PASS (core and wasm — the engine treats code 10 as absent until Task 4, outputs read 0).
- [ ] **Step 5:** Commit `dag-lab: Drum Machine node type — 97 parameters (globals, per-voice knobs, pattern packed into 44 words), 12 outputs, pattern helpers`.

### Task 2: Presets (JS data)

**Files:** Modify `dag-lab/index.html` (shared-code: `DRUM_PRESETS`, `drumPresetParams`, tests).

**Interfaces:** Consumes Task 1 helpers. Produces `DRUM_PRESETS` and `drumPresetParams` per Shared names.
- [ ] **Step 1: Failing tests:** `drum_presets_shape` (16; 12 groove then 4 test, names in Shared-names order and unique; model 0|1; 40 ≤ bpm ≤ 300; 0 ≤ shuffle ≤ 1; 0 ≤ flam ≤ 30; 1 ≤ length ≤ 32; every row key is a voice key, every row string has exactly `length` chars of `.xX`); `drum_presets_character` (House: kick on steps 0,4,8,12; Sound check: each of the 11 voices has exactly one hit and no two share a step; Accent ladder has both on and accent hits on one voice; Hat choke has an open hat followed by a closed hat less than one beat later; Shuffle test has shuffle > 0.4; every groove has ≥ 1 kick hit); `drum_preset_params` (House → run 1, preset 1, tempo = bpm, words decode back to the row strings via drumStep).
- [ ] **Step 2:** FAIL. **Step 3:** Write the 16 presets (original grooves; Trap's hat rolls via a 32-step length at double tempo or dense 16ths — your call; set model per style: 909 for house/techno/trance-like, 808 for electro/boom-bap/trap/Miami/ballad). **Step 4:** PASS.
- [ ] **Step 5:** Commit `dag-lab: 16 Drum Machine presets (12 grooves, 4 test patterns)`.

### Task 3: Rust drum voices

**Files:** Create `dag-lab/rust/src/nodes/drums/voices.rs` (+ `drums/mod.rs` declaring it), tests in `nodes_tests.rs` or `drums/tests.rs`.

**Interfaces:** Produces `pub struct Voice` per kind with `fn new(kind: VoiceKind, sr: f32) -> Self`, `fn trigger(&mut self, velocity: f32)`, `fn set_model(&mut self, model: u8)`, `fn set_knobs(&mut self, tune: f32, decay: f32, tone: f32, level: f32)`, `fn choke(&mut self)` (fast fade, 5 ms), `fn next(&mut self) -> f32`, `fn is_silent(&self) -> bool`; `pub enum VoiceKind { Kick, Snare, LowTom, MidTom, HighTom, Rim, Clap, ClosedHat, OpenHat, Cymbal, Cowbell }` in voice order k. Recipes per spec "Voices" for model 808 and 909.
- [ ] **Step 1: Failing tests:** `voice_renders` (every kind × model × {44.1, 48, 96 kHz}: triggered at velocity 1 → finite, peak in (0.05, 1.5], silent (|x| < 1e-4) within 6 s, flushes to exactly 0); `decay_param` (kick, snare, clap, ohh, cym: decay 0.9 rings measurably longer — time to −40 dB at least 1.5× decay 0.1); `tune_param` (kick, toms, cowbell: +12 semitones → dominant frequency ×2 ±5 % at the tail); `toms_ordered` (low < mid < high fundamental at defaults); `kick_models_differ` (808 kick −40 dB time > 909's; 909 has more energy above 2 kHz in the first 5 ms); `retrigger_no_step` (retrigger every voice mid-ring: no sample step > the voice's own max step in steady ringing × 1.5); `choke_fades` (ohh ringing, choke → |x| < 1e-3 within 10 ms, no step > 0.05); `velocity_scales` (velocity 0.5 → peak ≈ half ±20 %); `model_switch_no_step` (switch model while ringing: no step > steady × 1.5).
- [ ] **Step 2:** FAIL. **Step 3:** Implement (oscillators, noise, envelopes, one-pole/SVF filters; reuse `smooth.rs`/`flush` patterns; no allocation after `new`). **Step 4:** cargo PASS, warning-free.
- [ ] **Step 5:** Commit `dag-lab: synthesized 808/909-style drum voices (kick, snare, toms, rimshot, clap, hats with choke, cymbal, cowbell) in Rust`.

### Task 4: Rust Drum Machine node — sequencer, outputs, readout

**Files:** Create `dag-lab/rust/src/nodes/drums/mod.rs` content (node), modify `nodes/mod.rs` (`TYPE_DRUMS = 10`, 12 outputs, 0 slots), `node.rs` (`readout`), `engine.rs` (stats 11, readout of tapped node), `ffi.rs` if the stats length is fixed there, tests, `dag-lab/build.sh` run; `index.html` EngineDriver reads 11 stats and returns `step` (the one JS line this needs, plus the worklet/fallback stats messages forwarding `step`).

**Interfaces:** Consumes Task 3 voices; params per Shared names; produces engine behaviour + readout. Sequencer: 16th steps; step s fires at sample `round((s·0.25 + shuffleOffset(s)) · 60/tempo · sr)` from the pass start, with position kept in f64 beats and rebased on tempo change (same approach as `nodes/keyboard.rs`); shuffle delays odd steps by `shuffle · (1/3)` of a 16th; accent = step state 2 → velocity `1`, else `1 − accent·0.5`(builder may refine, accent must raise level); flam > 0 → an accented hit also fires a softer hit `flam` ms earlier (909 style; if that would be before the pass start, fire it at the step); closed hat chokes the open hat; length lowered below the position → wrap to `pos mod length`; Run 1→0 stops triggering (voices ring out), 0→1 restarts at step 0; a pattern-word change never restarts; Mix = Σ voices × level × volume; per-voice output = that voice × level × volume.
- [ ] **Step 1: Failing tests:** `step_timing` (kick on every step, 120 BPM at 48 kHz → onsets at 6000·s exactly; also 44.1/96 kHz, 77 and 300 BPM, no drift over 64 passes); `shuffle_offset` (shuffle 1 → odd steps late by 2000 samples at 120/48k); `flam_echo` (flam 20 ms, accented snare → two onsets 960 samples apart); `accent_louder`; `choke_on_closed_hat`; `run_off_rings_out` (Run off mid-cymbal → no new onsets, cymbal decays naturally, silent within 6 s; Run on → onset at the start of the next block); `tempo_change_keeps_position` (120 → 90 BPM mid-step: the next onset lands at the remaining beat distance at the new tempo, no skipped or doubled step); `length_shrink_wraps` (pos at step 20, length → 8 → next onset at the correct wrapped step, no extra onsets); `pattern_edit_no_restart` (change a word mid-pass → position unchanged, the new step plays in this pass if still ahead); `outputs_sum_to_mix`; `empty_pattern_silent`; `readout_step` (tapped drums node → stats[10] equals the current step; −1 when Run off); `bench_drums` (Sound check-like dense pattern, all voices ringing, 10 s at 48 kHz in 128 blocks < 10 % real time natively).
- [ ] **Step 2:** FAIL. **Step 3:** Implement; `sh dag-lab/build.sh` twice. **Step 4:** cargo PASS; `node dag-lab/test.mjs` PASS.
- [ ] **Step 5:** Commit `dag-lab: Drum Machine engine node — sample-accurate 32-step sequencer with accent, shuffle, flam, hat choke and Run; Mix plus per-voice outputs; current step reported to the UI`.

### Task 5: Wasm seam checks (test.mjs)

**Files:** Modify `dag-lab/test.mjs` (and index.html shared-code only if a helper is missing).

**Interfaces:** Consumes everything above through `EngineDriver` and the embedded wasm, the way existing wasm checks do.
- [ ] **Step 1: Write checks:** `drum_presets_render` (each of the 16 presets via `drumPresetParams` on a Drum Machine → Output: Output-tap peak in (0.05, 0.8913), finite, ≥ 1 onset within 2 s); `drum_onsets_on_grid` (House at 120 BPM: kick onsets within ±1 sample of 24000·n at 48 kHz); `drum_edit_mid_play` (send a pattern-word param mid-play → `step` readout continues without a jump back to 0; Output-tap max step < 0.05 around the edit); `drum_preset_restart` (preset pick mid-play restarts at step 0, no step > 0.05 from ringing voices); `drum_delete_fades` (delete the Drum Machine mid-cymbal through the driver → master max step < 0.05, silence within 100 ms); `two_drum_machines` (two nodes with different tempos into one Output → both readouts advance independently); `drum_readout_stats` (`stats().step` follows the tapped node).
- [ ] **Step 2:** Run; fix only test-side mistakes; a real engine bug goes back as a finding for Task 4 (report it).
- [ ] **Step 3:** Commit `dag-lab: wasm checks for the Drum Machine — presets render on the grid, edits and preset picks mid-play, delete fade, two machines`.

### Task 6: UI — Add menu, inspector, step grid, playhead, README

**Files:** Modify `dag-lab/index.html` (editor script, CSS), `dag-lab/README.md`.

**Interfaces:** Consumes Shared names, helpers, presets, `stats.step`.
- [ ] **Step 1:** Add menu entry; default node width fits `Drum Machine` (and shows the preset name with ellipsis); output picker below lists all 12 outputs (existing code; check it).
- [ ] **Step 2:** Drum inspector: Run/Stop button (param `run`), Preset `<select>` (None, optgroups Grooves / Tests; picking applies `drumPresetParams` as param sends, saves, updates the grid and label), Model 808|909, Tempo, Shuffle, Flam, Accent, Length, Volume (existing slider rows).
- [ ] **Step 3:** Step grid: 11 rows × Length columns, groups of 4 separated, cells cycle off → on → accent on click (send via `setDrumStep`), accent visibly distinct, playhead column from `stats.step` (~30 Hz), editing a step leaves the preset menu showing the preset name followed by ` (edited)`; per-voice Tune/Decay/Tone/Level reachable per row (e.g. click the row name to expand its knobs; one row expanded at a time). Fits at 520 px wide; no overlap; HiDPI-safe if drawn on canvas.
- [ ] **Step 4: Browser checks** (Chromium pane over http, worklet and `?fallback`): add a Drum Machine with an Output below → silent until a preset is picked; each group's first preset plays (Output peak > 0.05, playhead moves); click cells while playing (beat changes, no restart); Run off → stops, tails ring out; model switch audible change (peak/spectrum differs); kick into a Compressor sidechain via output B works; inspector fits at 520 px; no console errors; one screenshot of the drum inspector with a preset playing (scratch dir).
- [ ] **Step 5:** README: Drum Machine row in the Nodes table, a short section (voices, model, pattern editing, presets list). Commit `dag-lab: Drum Machine inspector — Run, presets in two groups, 808/909 model, step grid with accents and a playhead, per-voice knobs`.

### Task 7: Final verification and gallery

**Files:** `dag-lab/index.html` meta description (≤ 160 chars, mention the drum machine), root `README.md` dag-lab line, `dag-lab/screenshot1.jpg` only if the owner-facing look should show the drums (keep the current one unless the drum inspector makes a clearly better preview — your call, say which), `python3 build_gallery.py` outputs.
- [ ] **Step 1:** cargo + test.mjs + build.sh idempotence.
- [ ] **Step 2:** Chromium worklet / `?fallback` / file://: one groove and the Sound check play; record Firefox as unchecked.
- [ ] **Step 3:** `python3 build_gallery.py` (no dag-lab warnings). Commit `dag-lab: Drum Machine — …` (full description).
