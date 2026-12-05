# DAG LAB Math Node Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Math node in dag-lab: two inputs A and B, one output, an Operation menu (13 operations), a B-value knob used when B is unplugged.

**Architecture:** A per-voice Rust node (`nodes/math.rs`, type code 11, 2 slots, 1 output) with a pure `apply(op, a, b)` function, a smoothed B knob and a short crossfade on operation change; the JS side adds the node type, its label and wasm seam checks. Everything else (graph, polyphony read rules, inspector option menus, scope) is existing machinery.

**Tech Stack:** Rust → wasm (embedded base64 via `dag-lab/build.sh`), plain JS in `dag-lab/index.html`, `node dag-lab/test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-05-dag-lab-math-node-design.md`

## Global Constraints

- `dag-lab/index.html` holds a ~160 KB base64 line: never cat/Read it whole; use `grep -n` / `sed -n`.
- cargo: `SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk cargo test --manifest-path dag-lab/rust/Cargo.toml` (warning-free). After Rust changes run `sh dag-lab/build.sh` twice (second run: no diff) and commit the embedded wasm.
- No allocation in `process`; non-finite results → 0; subnormal flush; smoothing for continuous knobs; the limiter stays behind everything.
- Edits never click: an Operation switch or a B-knob move while audio runs must not step. Click tests measure level as well as sample steps.
- Commits to `main`, style `dag-lab: …`, ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Verify UI in the Browser pane (`preview_start {name:"static"}` → http://127.0.0.1:8765/dag-lab/, also `?fallback`); Firefox cannot be launched from these sessions (record as unchecked).

## Shared names

- Type `math`, code **11**, label `Math`, category `control`, slots `['A', 'B']`, outputs `[A_OUT('Out')]`. Rust `TYPE_MATH = 11`, `make_node` → `(Box<Math>, 1, 2)`.
- Params: 0 `op` 0..12 default **2** (`{ step: 1, options: MATH_OPS.map(o => o.name) }`); 1 `b` "B value" −1000..1000 default **1** (lin; fine values are typed into the number box).
- Operations, index: name, result (A unplugged = 0; B = input B if connected, else the smoothed `b` knob):
  0 Add `a+b` · 1 Subtract `a−b` · 2 Multiply `a·b` · 3 Divide `b==0 ? 0 : a/b` · 4 Min · 5 Max · 6 Average `(a+b)/2` ·
  7 Length `sqrt(a²+b²)` · 8 Difference `|a−b|` · 9 Modulo `b==0 ? 0 : a − b·floor(a/b)` · 10 Greater `a>b ? 1 : 0` ·
  11 Less `a<b ? 1 : 0` · 12 Power `a==0 ? 0 : sign(a)·|a|^b` (so 0^negative → 0).
  Any non-finite result → 0. Out-of-range op index → treated as Multiply.
- JS `MATH_OPS` (shared code, exported on SynthCore): `[{ name, sym }]` in the order above, where `sym(a, b)` returns the
  formula text: `A + B`, `A − B`, `A × B`, `A ÷ B`, `min(A, B)`, `max(A, B)`, `avg(A, B)`, `√(A² + B²)`, `|A − B|`,
  `A mod B`, `A > B`, `A < B`, `A ^ B`.
- Grid label: `Math · <sym('A', B)>` where B is `'B'` when slot B is connected, else the knob value formatted with up to
  3 significant digits (`Math · A × 0.5`, `Math · A + 100`). `nodeLabel(n, ctx)` gains an optional second argument
  `{ bConnected: boolean }` (default true → `'B'`); the grid passes it from the resolved graph where node labels are drawn.

## Review Focus

1. **Operation switched while a loud signal plays** — no click: the old and new results crossfade over 10 ms (Task 1 `op_switch_no_step`, measured as level and step).
2. **Divide/Modulo/Power at or near B = 0, and A = 0 with B < 0** — finite output, 0 where the spec says 0, never NaN reaching the limiter (Task 1 `apply_table`, `non_finite_is_zero`).
3. **B plugged in and later unplugged (rewire) mid-play** — B falls back to the knob without restarting anything; the knob value is smoothed from its last value, not jumped from 0 (Task 1 `b_unplug_uses_knob`).
4. **Math inside a polyphonic Keyboard column** — runs per voice; voices don't share state (crossfade, smoothing) (Task 1 `per_voice_independent`).
5. **Old saved patches** — patches without a math node load unchanged; a math node missing params gets defaults (Task 2 `math_defaults`).

---

### Task 1: Rust Math node

**Files:** Create `dag-lab/rust/src/nodes/math.rs`; modify `dag-lab/rust/src/nodes/mod.rs` (`pub mod math;`, `TYPE_MATH = 11`, make_node entry); tests in `dag-lab/rust/src/nodes_tests.rs` (node level) and a `#[cfg(test)]` module in math.rs for `apply`; run `dag-lab/build.sh`.

**Interfaces:** Produces `pub fn apply(op: u32, a: f32, b: f32) -> f32` and `pub struct Math` (`Math::new(sr)`, `Dsp` impl: params 0 op, 1 b; inputs[0] A, inputs[1] B with `connected[1]` deciding knob fallback).

- [ ] **Step 1: Failing tests:**
  - `apply_table`: every op over a = {−3, −0.5, 0, 0.5, 2}, b = {−2, −0.5, 0, 0.5, 3}, compared to a reference written in the test from the Shared names formulas (|err| ≤ 1e-6 relative); explicit cases `apply(3,1,0)==0`, `apply(9,-1,3)==2`, `apply(9,1,0)==0`, `apply(12,0,-1)==0`, `apply(12,-8,1.0/3.0)≈-2`, `apply(10,1,1)==0`, `apply(11,0,1)==1`.
  - `non_finite_is_zero`: `apply(2, f32::MAX, 10.0)`, `apply(12, 1e30, 10.0)`, `apply(0, f32::NAN, 1.0)` all return 0.
  - `unknown_op_is_multiply`: `apply(99, 2, 3) == 6`.
  - `b_unplug_uses_knob`: node with B connected to a constant 5 then (via `connected[1] = false`) unplugged with knob 2, op Add, A = 1 → output 6 then smoothly → 3 within 20 ms, no step > 0.05 per sample.
  - `knob_smoothed`: B knob 1 → 2 with A = 1, op Multiply → output ramps, max step < 0.01.
  - `op_switch_no_step`: A = 0.9-amplitude 220 Hz sine, B = 0.8 sine at 330 Hz, switch Multiply → Max → Subtract mid-block at 48 kHz: max sample step ≤ 1.2 × the larger of the two ops' natural max step, and the 1 ms RMS never exceeds max(RMS old, RMS new) by more than 10 %; the switch completes within 10 ms (output equals the new op exactly from +10 ms).
  - `per_voice_independent`: two Math instances fed different inputs, one switches op → the other's output is bit-identical to a reference.
  - `math_in_engine`: through `Engine` with the test constant node (`konst`) as A and B: graph Math(op Divide) reading konst 6 and konst 3 → 2; unplugged B → 6 ÷ knob.
- [ ] **Step 2:** run, see them FAIL (missing module).
- [ ] **Step 3:** implement. Crossfade: keep `prev_op`, `fade` 0..1 advancing by `1/(0.010·sr)` per sample; output `(1−fade)·apply(prev) + fade·apply(op)`; a new op during a fade makes the op with the larger weight the new `prev` and restarts the fade. B knob via `Smoothed::new(sr, 10.0).init(1.0)`. Output passes through `flush`.
- [ ] **Step 4:** cargo PASS (warning-free); `sh dag-lab/build.sh` twice; `node dag-lab/test.mjs` PASS (JS unchanged).
- [ ] **Step 5:** Commit `dag-lab: Math engine node — 13 operations on A and B, B-value knob when B is unplugged, click-free operation switch`.

### Task 2: JS node type, label, wasm checks, README, browser

**Files:** `dag-lab/index.html` (NODE_TYPES.math, MATH_OPS, SHORT, nodeLabel + grid call site, core tests, SynthCore export), `dag-lab/test.mjs` (wasm checks), `dag-lab/README.md` (Nodes table row + a short Math section listing the operations and the B-knob rule).

**Interfaces:** Consumes Task 1's engine node (type code 11, params op/b, slots A/B). Produces `SynthCore.MATH_OPS` and `nodeLabel(n, { bConnected })`.

- [ ] **Step 1: Failing core tests:** `math_type` (code 11, slots `['A','B']`, 1 output, params op default 2 with 13 options in Shared-names order, b default 1); `math_label` (`nodeLabel(n)` → `'Math · A × B'`; with `{ bConnected: false }` and b 0.5 → `'Math · A × 0.5'`; op 7 → `'Math · √(A² + B²)'`; b 100, op 0, unplugged → `'Math · A + 100'`); `math_defaults` (`loadNodes` of a math node with params `{}` → op 2, b 1; a patch without math loads as before); update the category test (control: `['env','amp','mix','math']`).
- [ ] **Step 2:** FAIL; **Step 3:** implement; the inspector's existing option-select and slider rows render the params (check, don't rebuild); grid labels use `{ bConnected }` from the resolved graph.
- [ ] **Step 4: wasm checks in test.mjs:** `math_ring_mod` (Osc 300 Hz × Osc 200 Hz sines through Math Multiply → Output: spectrum energy near 100 Hz and 500 Hz, little at 200/300 Hz); `math_pitch_double` (Keyboard Pitch → Math Multiply with B unplugged, b 2 → Oscillator Pitch slot: oscillator frequency doubles vs b 1, measured by zero crossings); `math_op_switch_seam` (switch op mid-play through the driver queue → Output-tap max step < 0.05 on smooth inputs); `math_poly` (Keyboard Voices 4 column with a Math node: renders, per-voice, no level change vs Voices 1 for one held note).
- [ ] **Step 5: Browser checks** (worklet and `?fallback`): add Math under two oscillators, switch every operation while audio plays (no console errors, audible change via scope peak), unplug B by moving a node (label switches to the knob value), inspector at 520 px no overlap. Save one screenshot to the scratchpad.
- [ ] **Step 6:** README; `node dag-lab/test.mjs` PASS; commit `dag-lab: Math node — Add menu entry, operation menu, formula label, wasm checks and README`.
