# DAG LAB Six Nodes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six new dag-lab node types — Slew, Sample & Hold, Quantizer, Distortion, Delay, Step Sequencer — each wired,
labelled, inspected, tested and documented like the existing nodes.

**Architecture:** Each node is a vertical slice: a Rust `Dsp` in `dag-lab/rust/src/nodes/<name>.rs` (type code, params,
slots, outputs as below), a `NODE_TYPES` entry + label + core tests in `dag-lab/index.html`, wasm seam checks in
`dag-lab/test.mjs` and a README row/section. The Step Sequencer follows the Drum Machine (one instance, not broadcast
into poly consumers, f64 sample-accurate clock, `restart`/`readout`/`loops_gen`, presets with edited-state menu, a grid
inspector).

**Tech Stack:** Rust → wasm (embedded base64 via `dag-lab/build.sh`), plain JS in `dag-lab/index.html`, `node dag-lab/test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-05-dag-lab-six-nodes-design.md`

## Global Constraints

- `dag-lab/index.html` holds a ~160 KB base64 line: never cat/Read it whole; use `grep -n` / `sed -n`.
- cargo: `SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk cargo test --manifest-path dag-lab/rust/Cargo.toml` (warning-free). After Rust changes run `sh dag-lab/build.sh` twice (second run: no diff) and commit the embedded wasm.
- No allocation in `process`; non-finite input or result → 0; `flush` recursive state; continuous knobs `Smoothed` (~10 ms, first set snaps); menus switch with a ~10 ms crossfade of old/new result (Math's pending-op pattern).
- Edits never click: click tests measure level (RMS/peak) as well as sample steps.
- Type codes: Delay 12, Step Sequencer 13, Sample & Hold 14, Quantizer 15, Distortion 16, Slew 17. Categories: delay, dist → `effect`; seq → `source`; sh, quant, slew → `control`.
- Old patches load unchanged; a new node missing params gets defaults (`loadNodes`).
- Each task updates the `categories_match_spec` core test, `SHORT`, `nodeLabel`, README Nodes table (row in the table's category order) and, where the spec says, a README section.
- Commits to `main`, style `dag-lab: …`, ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Verify UI in the Browser pane (`preview_start {name:"static"}` → http://127.0.0.1:8765/dag-lab/); Firefox cannot be launched from these sessions (record as unchecked).

## Shared names (JS keys / Rust param indices)

| Node | key, code | slots | outputs | params (index: key default) |
|---|---|---|---|---|
| Slew | `slew`, 17 | Input | Out | 0 `rise` 50 ms, 1 `fall` 50 ms (0–5000, `log0` scale: 0 at the left end, see Task 1) |
| Sample & Hold | `sh`, 14 | Input, Trigger | Held | 0 `rate` 4 Hz (0.1–50 log) |
| Quantizer | `quant`, 15 | Pitch | Pitch (kind pitch) | 0 `input` 0 (Pitch (Hz) / Control (−1..1)), 1 `root` 0 (C..B), 2 `scale` 2, 3 `transpose` 0 (−24..24), 4 `octave` 4 (0–8), 5 `range` 2 (1–4) |
| Distortion | `dist`, 16 | Audio | Audio | 0 `mode` 0 (Soft, Hard, Fold, Tube), 1 `drive` 12 dB (0–48), 2 `tone` 8000 Hz (500–20000 log), 3 `bits` 16 (1–16), 4 `down` 1 (1–32), 5 `mix` 1, 6 `level` 0 dB (−24..6) |
| Delay | `delay`, 12 | Audio, Time mod | Mix, Wet | 0 `time` 375 ms (1–2000 log), 1 `sync` 0, 2 `tempo` 120 (40–300), 3 `feedback` 0.4 (0–0.95), 4 `tone` 6000 Hz (500–20000 log), 5 `modDepth` 0 ms (0–50), 6 `mix` 0.35 |
| Step Sequencer | `seq`, 13 | Clock | Pitch (pitch), Gate (gate), Velocity (level) | 0 `run` 1, 1 `tempo` 120 (40–300), 2 `rate` 2, 3 `length` 16 (1–16), 4 `gate` 50 % (5–100), 5 `glide` 60 ms (0–1000), 6 `octave` 0 (−3..3), 7 `preset` 0 (UI only); 8+s `n<s>` note 48–72 (hidden), 24+s `f<s>` flags 0–7 (hidden; bit0 on, bit1 accent, bit2 slide), s = 0..15 → 40 params |

- Quantizer scales (index: name, semitones): 0 Chromatic all · 1 Major 0 2 4 5 7 9 11 · 2 Minor 0 2 3 5 7 8 10 · 3 Dorian 0 2 3 5 7 9 10 · 4 Harmonic minor 0 2 3 5 7 8 11 · 5 Pentatonic major 0 2 4 7 9 · 6 Pentatonic minor 0 3 5 7 10 · 7 Blues 0 3 5 6 7 10 · 8 Whole tone 0 2 4 6 8 10. Reference pitch: MIDI 69 = 440 Hz.
- Delay sync (index: name, beats): 0 Off · 1 1/1 4 · 2 1/2 2 · 3 1/4 1 · 4 1/4 dotted 1.5 · 5 1/8 0.5 · 6 1/8 dotted 0.75 · 7 1/8 triplet 1/3 · 8 1/16 0.25.
- Sequencer rate (index: name, steps per beat): 0 1/4 1 · 1 1/8 2 · 2 1/16 4 · 3 1/16 triplet 6. Velocity: accent 1.0, else 0.7.
- Labels: `Slew · 50/50 ms`, `S&H · 4 Hz` (Trigger plugged: `S&H`), `Quant · C minor` (+ ` +3` when transposed), `Dist · Soft 12 dB`, `Delay · 375 ms` / `Delay · 1/8 dotted`, `Seq · <preset name>` or `Seq · 16 steps`, ` · stopped` when Run is off. SHORT: `Slew`, `S&H`, `Quant`, `Dist`, `Delay`, `Seq`.

## Review Focus

1. **Sequencer inside a Keyboard Voices 8 column (Clock from a poly Gate, or feeding a poly Osc)** — never ×N, runs once (Task 6 `seq_not_broadcast` cargo + `seq_poly` wasm; JS `voicesOf` forces 1).
2. **Delay at Feedback 0.95 with loud audio and Tone fully open for a minute** — stays bounded, no NaN (Task 5 `delay_feedback_bounded`).
3. **Quantizer input hovering on a boundary (noisy pitch)** — output does not chatter between two notes (Task 3 `quant_hysteresis`).
4. **Distortion Drive swept 0 → 48 dB while playing** — level stays roughly steady, no clicks (Task 4 `dist_drive_sweep_level`).
5. **Old patches and patches saved before these nodes** — load unchanged; a new node with params `{}` gets defaults (each task's `<node>_defaults` core test).

---

### Task 1: Slew

**Files:** Create `dag-lab/rust/src/nodes/slew.rs`; modify `nodes/mod.rs` (`pub mod slew;`, `TYPE_SLEW = 17`, make_node → `(Box<Slew>, 1, 1)`), `nodes_tests.rs`; `index.html` (NODE_TYPES.slew, `log0` slider scale, SHORT, nodeLabel, core tests); `test.mjs`; `README.md`.

**Interfaces:** Produces the `log0` param scale (slider position 0 → value 0, the rest log from `p.floor` to max; `P(..., 'log0', { floor: 1 })`), for any time knob that allows 0 (Sequencer Glide in Task 7 uses it). Pattern for later tasks: one Rust file + mod.rs line + make_node entry; JS entry + label + core tests; wasm check; README row.

- [ ] **Step 1: Failing cargo tests** (in slew.rs `#[cfg(test)]`): `slew_rise_time` (step 0→1, rise 100 ms at 48 kHz: output ≥ 0.95 at 100 ms ± 2 %, < 0.95 at 90 ms; never overshoots 1); `slew_fall_time` (1→0, fall 200 ms, same rule); `slew_zero_passes` (rise = fall = 0 → output == input bit-exact on a sine); `slew_scale_free` (jump 100→200 and 0.1→0.2 reach 95 % at the same sample ±1); `slew_time_change_no_step` (changing rise while a ramp runs: max sample step ≤ the ramp's own max step × 1.2); `slew_non_finite` (NaN input → output stays finite, recovers to the next finite input).
- [ ] **Step 2:** cargo → FAIL (missing module).
- [ ] **Step 3:** implement: one-pole per direction, coefficient `exp(-3 / (time_s · sr))` (time = 95 %), 0 → pass-through; times smoothed; `flush` state.
- [ ] **Step 4: Failing core tests** `slew_type` (code 17, slots `['Input']`, one output `Out`, params rise/fall default 50, category control), `slew_label` (`'Slew · 50/50 ms'`; rise 0 fall 1200 → `'Slew · 0/1200 ms'`), `slew_defaults`, `log0_slider` (position 0 ↔ 0; ends ↔ max; round trip within 1 %; monotone); categories test updated.
- [ ] **Step 5:** implement JS; wasm check `slew_rounds_steps` (Osc square 2 Hz level 0.5 → Slew rise 100 fall 100 → Output tap: max per-sample step < 0.002 while the unslewed tap steps 1.0). README row + one bullet on the 95 % convention and the envelope-follower recipe (Math Difference, B 0 → Slew).
- [ ] **Step 6:** cargo, build.sh ×2, `node dag-lab/test.mjs` PASS. Commit `dag-lab: Slew node — separate rise and fall times, scale-free glide for pitch and control`.

### Task 2: Sample & Hold

**Files:** Create `nodes/sh.rs` (make_node → `(Box<SampleHold>, 1, 2)`, `SampleHold::new(sr, voice)` seeds its random generator from `voice` — pass `voice` through in make_node); tests; JS; test.mjs; README.

**Interfaces:** Consumes the make_node `voice` argument (today only the test node uses it).

- [ ] **Step 1: Failing cargo tests:** `sh_edge_samples` (Input = ramp, Trigger = square 0/1 at 10 Hz: output holds the ramp value at each rising edge through 0.5, constant between edges, sample-exact); `sh_rate_when_trigger_empty` (rate 4 Hz: 4 distinct values per second ± 1, changes evenly spaced ±1 sample); `sh_random_when_input_empty` (values in [−1, 1], 1000 holds: mean |·| < 0.1, std > 0.5); `sh_voices_differ` (voice 0 and 1 instances, Input empty: sequences differ); `sh_first_value` (output before the first trigger = Input's first sample, not 0 — no leading silence); `sh_rate_change_keeps_phase` (rate 4 → 8 mid-hold: next change within 1/8 s, no double trigger).
- [ ] **Step 2–3:** FAIL; implement: internal phase accumulator used only when `connected[1]` is false; trigger edge detector with previous-sample state; xorshift32 seeded `0x9E3779B9 ^ voice·0x85EBCA6B`.
- [ ] **Step 4–5:** core tests `sh_type`, `sh_label` (`'S&H · 4 Hz'`; with `{ triggerConnected: true }` → `'S&H'`), `sh_defaults`; editor `labelOf` passes `{ triggerConnected }` for sh like Math's bConnected. wasm `sh_steps` (Osc saw 1 Hz → S&H rate 8 → tap: ≤ 9 distinct values in 1 s, all within the saw's range). README row.
- [ ] **Step 6:** suites PASS; commit `dag-lab: Sample & Hold node — samples Input on Trigger edges or its own rate, random values when Input is empty`.

### Task 3: Quantizer

**Files:** Create `nodes/quant.rs` (make_node → `(Box<Quantizer>, 1, 1)`); tests; JS (`QUANT_SCALES` shared table, exported on SynthCore); test.mjs; README (row + short section with the scale list).

**Interfaces:** Produces `pub fn quantize(midi: f32, root: u32, scale: u32) -> f32` (nearest scale note, ties go up) used by the node and its tests.

- [ ] **Step 1: Failing cargo tests:** `quant_table` (every scale, roots 0 and 7, MIDI inputs 40.0..80.0 in 0.25 steps → result is in the scale, |result − input| is minimal over scale notes); `quant_hz_mode` (input 445 Hz, C major → 440 Hz; 0 Hz and −5 → 0); `quant_control_mode` (Control, octave 4, range 2, root C: −1 → C3 (130.81 Hz), 0 → C4 (261.63 Hz), +1 → C5, values in between snap into the scale); `quant_transpose_before_snap` (C major, transpose +1, input E4 → F4 (in scale), never C#); `quant_hysteresis` (input oscillating ±0.05 semitone around the midpoint between two scale notes for 1 s → output changes at most once); `quant_scale_switch_crossfades` (scale switch while a steady pitch plays: output reaches the new note within 10 ms, monotone glide, no overshoot).
- [ ] **Step 2–3:** FAIL; implement: Hz → MIDI `69 + 12·log2(f/440)`; Control → MIDI `12·(octave+1) + root + x·6·range`; add transpose; snap with hysteresis 0.15 semitone (keep the current note while within its cell ±0.15); MIDI → Hz. Output switch on a new note is a step (by design), the scale/root menu change crossfades.
- [ ] **Step 4–5:** core tests `quant_type`, `quant_label` (`'Quant · C minor'`, root 9 scale 1 transpose 3 → `'Quant · A major +3'`), `quant_defaults`, `quant_scales_match_rust` (the JS table equals the Rust table: compare via a wasm-free list — the test spells the 9 interval lists). wasm `quant_random_melody` (Osc noise → S&H rate 8 → Quantizer Control, C minor pentatonic(6) → tap: every held value's MIDI is within 0.01 of a scale note). README.
- [ ] **Step 6:** suites PASS; commit `dag-lab: Quantizer node — snaps pitch or a −1..1 control to a scale, transpose stays in key`.

### Task 4: Distortion

**Files:** Create `nodes/dist.rs` (make_node → `(Box<Distortion>, 1, 1)`); tests; JS; test.mjs; README row.

**Interfaces:** Produces `pub fn shape(mode: u32, x: f32) -> f32` (Soft `tanh`, Hard `clamp ±1`, Fold sine-fold `sin(π/2·x)`-style wavefolder bounded ±1, Tube asymmetric e.g. `x ≥ 0 ? tanh(x) : tanh(0.6x)/0.6·0.8` — builder's curve, bounded) and the gain compensation `comp(mode, drive_db)`.

- [ ] **Step 1: Failing cargo tests:** `dist_shapes_bounded` (every mode, x over ±1000 → |shape| ≤ 1.0001, finite); `dist_drive_sweep_level` (sine 220 Hz 0.5: RMS at drive 0, 12, 24, 36, 48 dB all within ±3 dB of drive 0's RMS); `dist_drive_sweep_no_click` (drive 0 → 48 over 1 s while playing: max sample step ≤ 1.2 × the steady max step at 48 dB); `dist_aliasing` (48 kHz, sine 5100 Hz, Hard, drive 24 dB, tone 20000, bits 16, down 1: strongest DFT bin farther than 30 Hz from any harmonic k·5100 < 24000 is ≥ 45 dB below the fundamental; record the 1× (no oversampling) value in the test comment — expect it to fail at 1×); `dist_crusher` (bits 4 → output takes ≤ 16 distinct levels on a slow ramp with mix 1, drive 0, mode Hard; down 8 → output constant over runs of 8 samples); `dist_tube_no_dc` (Tube on a 220 Hz sine, drive 24: mean of 1 s after 100 ms < 1e-3); `dist_mode_switch_no_step`.
- [ ] **Step 2–3:** FAIL; implement: drive gain (smoothed) → 4× oversampled shaper (polyphase/halfband or windowed-sinc; builder) → compensation → DC blocker (Tube; harmless for all) → crusher (sample-rate hold then bit quantise; off at 16/1) → tone one-pole/biquad low-pass → mix with dry → level.
- [ ] **Step 4–5:** core tests `dist_type`, `dist_label` (`'Dist · Soft 12 dB'`, mode 2 drive 30 → `'Dist · Fold 30 dB'`), `dist_defaults`. wasm `dist_harmonics` (Osc sine 200 Hz 0.5 → Dist Hard 24 dB → tap: 3rd harmonic ≥ 0.1 × fundamental, 2nd < 0.01 × fundamental; Tube: 2nd ≥ 0.02 × fundamental). README row.
- [ ] **Step 6:** suites PASS; commit `dag-lab: Distortion node — soft, hard, fold and tube shapers oversampled, bit and rate crusher, level-matched drive`.

### Task 5: Delay

**Files:** Create `nodes/delay.rs` (make_node → `(Box<Delay>, 2, 2)`; buffer `ceil((6.0 + 0.05)·sr) + 4` samples allocated in `new`); tests; JS (`DELAY_SYNC` table exported); test.mjs; README row + short section (sync table, chorus/flanger recipe).

**Interfaces:** Produces `pub fn sync_seconds(sync: u32, tempo: f32) -> Option<f32>` (None for Off).

- [ ] **Step 1: Failing cargo tests:** `delay_echo_time` (impulse in, time 250 ms, feedback 0, mix 1: Wet peak at sample 12000 ± 1 at 48 kHz; Mix = dry·(1−mix)+wet·mix); `delay_sync_times` (sync 5 at 120 → 0.25 s; sync 1 at 40 → 6.0 s and the echo arrives — no clamp; sync 7 at 90 → 0.2222 s); `delay_feedback_decay` (feedback 0.5, tone 20000: successive echo peaks ratio 0.5 ± 0.03); `delay_tone_darkens` (tone 1000: echo 2's 8 kHz content < 0.3 × echo 1's); `delay_feedback_bounded` (white noise 0.9 for 60 s, feedback 0.95, tone 20000: output finite, peak ≤ 4.0 ≈ +12 dB over input, never NaN); `delay_time_glide_no_click` (sine 440 0.5 through Wet, time 100 → 400 ms mid-play: max sample step ≤ 1.3 × the steady sine's max step — pitch bends, no jump); `delay_time_mod` (modDepth 5 ms, Time mod = 1 Hz sine: the echo time swings 5 ms ± 0.2 ms either way).
- [ ] **Step 2–3:** FAIL; implement: circular buffer, read at `delay_samples` with 4-point Hermite (cubic) interpolation; delay time target = sync time or Time knob (+ mod·depth, clamped to [1 sample, buffer − 4]), smoothed with a one-pole ~80 ms (tape glide); feedback path: one-pole low-pass at Tone → `tanh`-style soft saturation scaled to stay transparent below ~0.5 → × feedback; Mix/Wet smoothed; `flush`.
- [ ] **Step 4–5:** core tests `delay_type` (outputs Mix, Wet; 7 params; sync options = the 9 names), `delay_label` (`'Delay · 375 ms'`; sync 6 → `'Delay · 1/8 dotted'`; time 1500 → `'Delay · 1.5 s'`), `delay_defaults`. wasm `delay_echo` (Keyboard note through Envelope/Amp → Delay sync 3 at 120 → tap Wet: first echo 0.5 s after the note onset ± 2 ms). README.
- [ ] **Step 6:** suites PASS; commit `dag-lab: Delay node — up to 6 s with tempo sync, tape-style time glide, darkening bounded feedback, Time mod for chorus and flanger`.

### Task 6: Step Sequencer engine

**Files:** Create `nodes/seq.rs` (make_node → `(Box<StepSeq>, 3, 1)`); modify `engine.rs` (`broadcast: code != TYPE_DRUMS && code != TYPE_SEQ`); tests in seq.rs and nodes_tests.rs (engine-level).

**Interfaces:** Produces the 40-param layout in Shared names; `readout()` = current step (−1 when stopped / before the first step); `restart()`; rewinds on `ctx.loops_gen`. Consumes nothing new (Drum Machine timing pattern: f64 position `base + k·inc`, rebase on tempo change and wrap).

- [ ] **Step 1: Failing cargo tests:** `seq_step_timing` (tempo 120, rate 1/16, length 16, all steps on: gate rises at sample `round(s · 0.125 · sr)` exactly, 64 passes without drift); `seq_pitch_out` (step notes 48,50,…: Pitch = 440·2^((n−69)/12) during each step; octave +1 doubles); `seq_gate_length` (gate 50 %: gate high for round(0.5 · step) samples ± 1); `seq_retrigger_at_100` (gate 100 %, consecutive on steps: gate low ≥ 1 ms (48 samples) before each step); `seq_slide_legato` (step 0 slide → step 1: gate stays high across the boundary, pitch glides from n0 to n1 over glide ms, monotone; same note + slide = tie: gate high, pitch constant); `seq_slide_into_off` (slide into an off step: gate falls at that step's start); `seq_accent_velocity` (1.0 / 0.7); `seq_length_wrap` (length 5: step 5 never plays); `seq_clock_input` (Clock connected, square 0/1 at 3 Hz: one step per rising edge, tempo ignored, gate length = 50 % of the measured gap); `seq_restart_and_loops_gen` (restart() and a new loops_gen both play step 0 on the next block; Run 0 → silence (gate 0), readout −1); `seq_locks_with_drums` (engine: Drum Machine and Sequencer both 120 BPM 1/16: step onsets coincide sample-exact over 8 bars, also after a loops_gen bump); `seq_not_broadcast` (engine: Keyboard voices 8 → Sequencer Clock from Gate, Sequencer → poly Osc: only voice 0's Osc gets pitch; master level equals a voices-1 build ± 1e-5); `seq_tempo_change_keeps_position` (as the Keyboard/Drum tests).
- [ ] **Step 2–3:** FAIL; implement. Gate per step: on (not slid into) → rises at step start, falls at start + gate%·step, but no later than step end − 1 ms; slid-into step keeps the gate from the previous step; a step with slide keeps it high to the next step's start (if the next is on). Pitch changes at step start (slide: glide over `glide` ms toward the next note, starting at the next step's start — 303 style). Velocity = accent?1.0:0.7 held from step start. Off steps: pitch holds the last note, gate 0.
- [ ] **Step 4:** cargo PASS, build.sh ×2. Commit `dag-lab: Step Sequencer engine node — 16 steps with note, accent and 303-style slide, own tempo or Clock input, locked to drums, never ×N`.

### Task 7: Step Sequencer page — type, grid, presets

**Files:** `index.html` (NODE_TYPES.seq with hidden step params; `SEQ_PRESETS` (8) + `seqPresetParams/Pick/Edited/Name/Menu` mirroring the drum helpers — refactor the drum helpers into shared generic ones only if it stays small, else mirror; `voicesOf` forces seq to 1 like reverb/comp/output; inspector `buildSeqBlock` piano roll; playhead via the existing tapped-readout path; preset pick → `synthHost.restartSequencer`); `test.mjs`; `README.md` (row + `## Step Sequencer` section).

**Interfaces:** Consumes Task 6's params and readout.

- [ ] **Step 1: Failing core tests:** `seq_type` (code 13, category source, slots `['Clock']`, 3 outputs with kinds pitch/gate/level, 40 params, 32 hidden, rate options 4); `seq_label` (`'Seq · 16 steps'`, preset 1 → `'Seq · <name>'`, run 0 → `' · stopped'` suffix); `seq_defaults` (params `{}` → run 1, tempo 120, preset 0, and the step params equal the Starter preset's notes/flags, so a new node plays something; the Rust `new()` uses the same defaults); `seq_presets_valid` (8 presets, notes 48–72, flags 0–7, length 1–16, names unique); `seq_preset_edited` (pick k → not edited; change one note → edited; pick k again → reverted); `seq_voices_forced_1` (resolveGraph: seq under a Keyboard voices 8 → voices[seq] 1); categories test (source gets `seq`).
- [ ] **Step 2–3:** FAIL; implement. Presets (builder writes them, musical, 120–130 BPM unless stated): Starter (C minor arpeggio, eighths), Acid line (16ths with slides and accents), Minor bassline, Octave pump, Arp up-down, Techno stab, Berlin school (16th sequence), Slide test (test group: alternating slide/tie cases). Grid: 25 rows C5 (top) … C3, note names in column 1 with C rows marked, 16 step columns grouped by 4 (reuse `drumGridColumn`), rows below for Accent and Slide; click empty cell → set note + on; click the lit cell → off; header shows Octave shift; playhead column highlight from the readout.
- [ ] **Step 4: wasm checks:** `seq_plays_notes` (Starter at 120 → Osc → Output tap: zero-crossing pitch per step matches the preset notes in order ±1 Hz); `seq_poly` (Keyboard voices 4 column feeding Osc from the Sequencer: master equals voices-1 build ± 1e-5); `seq_drums_lock` (Drum Machine + Sequencer at 120: Seq gate rises within 1 sample of kick onsets over 4 bars).
- [ ] **Step 5: Browser checks** (worklet and `?fallback`): add a Sequencer → Osc → Env/Amp → Output, pick every preset while playing, edit notes/accent/slide while playing, playhead moves, 520 px inspector no overlap, no console errors. Screenshot to the scratchpad.
- [ ] **Step 6:** README; suites PASS; commit `dag-lab: Step Sequencer — Add menu entry, piano-roll grid with accent and slide rows, 8 presets, playhead, wasm checks and README`.

### Task 8: Browser pass over all six

**Files:** fixes only (any file).

- [ ] **Step 1:** In the Browser pane (worklet and `?fallback`): add each of the six nodes from the Add menu into a playing patch, move every knob and menu while audio plays (scope peak changes, no console errors, meter no spikes), inspector at 520 px wide and the grid labels for overlap/truncation; the random-melody chain (Osc noise → S&H → Quantizer → Slew → Osc Pitch → Dist → Delay → Output) plays. Save one screenshot of that patch to the scratchpad.
- [ ] **Step 2:** fix what the pass finds, each fix with a failing test first where it is logic (core test or cargo); commit `dag-lab: six new nodes — browser pass fixes` (skip if nothing to fix).
