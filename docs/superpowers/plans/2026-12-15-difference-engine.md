# Difference Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one page, `difference-engine/index.html`, with three tabs: (1) the method of differences in 2D, (2) the 1832 fragment of Engine No. 1 in 3D, (3) Difference Engine No. 2 in 3D with its printer. All three run on one tested adding core.

**Architecture:** One self-contained HTML file. A plain `<script id="shared-code">` block holds the core (BigInt columns, the three schedules, carry events, set-up, presets, the log fit) and its tests, which `test.mjs` runs under node. A `<script type="module">` holds the views. The views animate the event lists the core returns; they never do arithmetic themselves.

**Tech Stack:**
- three.js 0.170 (import map, jsdelivr), as in `antikythera-mechanism/`.
- Canvas 2D; BigInt.
- node for the tests.

**Spec:** `docs/superpowers/specs/2026-12-15-difference-engine-design.md`

## Global Constraints

- **One self-contained `difference-engine/index.html`** (CLAUDE.md). three.js 0.170.0 from `https://cdn.jsdelivr.net/npm/three@0.170.0/`.
- **Exact arithmetic:**
  - Values are BigInt modulo 10^digits.
  - Negative values are ten's complements.
  - Tab 1: digits as needed, no wrap shown. Tab 2: 3 columns × 6 digits. Tab 3: 8 columns × 31 digits.
- **No. 2's cycle is four handle turns:**
  1. Even → odd add (1←2, 3←4, 5←6, 7←8).
  2. Carry the odd columns.
  3. Odd → even add (2←3, 4←5, 6←7), with the 3, 5, 7 values just updated.
  4. Carry the even columns.
- **The fragment's step is one handle turn:** 1←2 add, carry, then 2←3 add, carry.
- **Carries:**
  - A wheel that passes 9→0 during an add sets its lever.
  - In the carry phase, levers are applied from the units wheel upward. A carry that rolls a 9 to 0 sets the next lever (ripple).
  - A carry out of the top wheel is lost.
- **Gallery and page:**
  - Tags `computer, history, edu` in `gallery-tags.yaml`, plus a README entry.
  - `<meta name="description">` of 160 characters at most.
  - `screenshot1.jpg`; run `python3 build_gallery.py`, which must print 0 warnings.
- **Sharpness:** the 2D canvas is sized in device pixels (retina).
- **Camera and controls:**
  - No auto-rotate.
  - Orbit with left-drag, plus shift-drag to pan.
- **URL parameters:** `?v=1|2|3` opens a tab; `?shot` is the gallery still mode; `?preset=<id>` picks a preset.
- **Debug handle:** `window.__de = { tab, engines, turn(n), setPreset(id), state() }`, for checks.
- **Reconstructions:** the page marks what is reconstructed. That covers the fragment's layout and schedule, the carry-arm drawing, and which wheels the printer reads.

## Review Focus

1. **A negative quadratic on the 6-digit fragment** (for example −x²+50x). The wheels must show the complement and the readout the signed value. This is covered by a core test in Task 1.
2. **Overflow:** 999,999 + 1 on the fragment, and the top digit on No. 2, wrap to 0 with the carry lost. They must not grow past the column. Core test in Task 1.
3. **A long run of 9s** (for example 0999…9 + 1) ripples all the way up within one carry phase, and the events list every step in order. Core test in Task 1.
4. **Pressing Turn again, or switching tabs, while the animation is still playing.** The pending animation must finish instantly (snap), so the wheels always match the engine state. View check in Task 2, used by Tasks 3 and 4.
5. **A user polynomial that's bad input** (text, fractions, degree above the tab's limit) gets a message, not a crash or NaN. Core test for `parsePoly` in Task 1; view check in Task 2.

---

### Task 1: The adding core and its tests

**Files:**
- Create: `difference-engine/index.html` (a minimal shell holding only the `shared-code` block)
- Create: `difference-engine/test.mjs` (a copy of `animal-haircut/test.mjs`, with the global renamed to `DETests`)

**Interfaces:**
- Produces (global `DE` in `shared-code`):
  - `DE.makeEngine({ cols: number, digits: number|null, schedule: 'sequential'|'fragment'|'no2' }) → eng`, where `eng = { v: BigInt[] (index 0 = table column), digits, schedule, phase: 0..3, cycle: 0 }`.
    - Column numbering follows Babbage: `v[0]` is column 1, the table. `digits: null` means no wrap (tab 1).
  - `DE.turn(eng) → { phase, events }`: one handle turn. For `no2` it does one of the four steps and advances `phase`. For the other two it does a whole step and increments `cycle`.
    - Events, in order:
      - `{ kind:'add', to, from, before: digitArray, addend: digitArray, after: digitArray, levers: number[] }`, where `levers` are the digit indices that passed 9→0;
      - `{ kind:'carry', col, seq: [{ k, before, after }] }`, the ripple in order;
      - `{ kind:'print', value }`, from No. 2's step 3.
    - Digit arrays are little-endian numbers, of length `digits` (or the needed length when `digits` is `null`).
  - `DE.setup(eng, coeffs: BigInt[] /*ascending powers*/, x0: BigInt)`: sets `v` so that `v[0]` after each full cycle is f(x0), f(x0+1), … For `no2`, the readout `v[0]` is taken after step 1 of each cycle.
  - `DE.tableValue(eng) → BigInt`: the signed value of column 1. `DE.signed(v, digits) → BigInt` and `DE.wheels(v, digits) → number[]` handle the complements.
  - `DE.parsePoly(text, maxDegree) → { coeffs } | { error: string }`. It accepts forms like `x^2+x+41`, `-x^2 + 50x`, `3x^3-2x+7`.
  - `DE.PRESETS = { 1: [...], 2: [...], 3: [...] }`. Each entry is `{ id, name, coeffs, x0, point, print, note }`; `point` is the decimal-point wheel index and `print` the default number of digits printed.
  - `DE.logPreset({ x0, nodes: 8, guard: 15, decimals: 8 }) → { coeffs?, v0: BigInt[], point, print, trueLog(x) → BigInt }`, in fixed point.
  - `DE.printWindow(value, point, print) → string`: what No. 2 prints.

- [ ] **Step 1: Write the failing tests.** Use the harness pattern from `animal-haircut` (a `DETests.add(name, fn)` registry, plus `assert`/`assertEq` on BigInt) and these cases:
  - `sequential squares`: `setup(eng(sequential,3,null), [0n,0n,1n], 0n)`. 50 turns give `tableValue` = x² for x = 1..50.
  - `every preset, every schedule`: for each preset of tabs 1, 2 and 3 on its own schedule, 200 cycles (`no2`: 4 turns per cycle) give `tableValue` equal to the exact polynomial, with the value read after the turn the spec names.
  - `no2 seventh order`: `coeffs = [5n,-3n,0n,2n,0n,0n,-1n,1n]`, x0 = −20n, 500 cycles exact.
  - `complement round trip`: `signed(wheels…)` of −1n, 6 digits, is `[9,9,9,9,9,9]` and decodes to −1n. Also check 0, 10^5 − 1, and −10^5.
  - `fragment negative quadratic`: −x² + 50x for x = 0..60 is exact. When the value is negative the wheels hold the complement.
  - `overflow wraps`: on the fragment, 999,999 plus a difference of 1 gives 0, and the carry event goes past wheel 5 without throwing. No. 2 with 31 digits behaves the same.
  - `ripple through nines`: 31 digits, col1 = 10^30 − 1, col2 = 1. The step-2 carry event has 30 ripple entries in order k = 1..30, and the result is 10^30.
  - `levers only on 9→0`: an add of 0 sets no levers; an add that passes 9→0 sets exactly that wheel's lever.
  - `parsePoly`:
    - `x^2+x+41` → `[41n,1n,1n]`; `-x^2 + 50x` → `[0n,50n,-1n]`;
    - `x^8` with max degree 7 → an error; `1/2x` → an error; `abc` → an error.
  - `log preset`:
    - The 8 node values equal `trueLog` at the nodes exactly.
    - Column 1 equals the interpolating polynomial exactly for 300 steps.
    - `printWindow` at the first node prints `3.00000000` for x0 = 1000.
    - The printed table matches `trueLog` rounded to 8 places at the nodes, and differs from it somewhere within the first 300 steps.

- [ ] **Step 2: Run the tests to see them fail.**
  Run: `node difference-engine/test.mjs`
  Expected: FAIL (`DE is not defined`).

- [ ] **Step 3: Implement `DE` in the `shared-code` block.** Notes on the parts the interfaces don't settle:
  - **Adding:** work digit by digit on little-endian wheel arrays. The sum per wheel is `(a + b) % 10`, and the lever is set if `a + b >= 10`. The carry phase walks k upward. For `digits: null`, store BigInt and grow the array as needed.
  - **`setup` for `no2`:** the four turns form a unit upper-triangular integer map on `v`. Simulate one cycle on basis vectors to get the map, then solve for the start `v` exactly over BigInt, so the readout sequence after step 1 equals f(x0 + t). Seed with the forward differences of f at x0, then correct with the triangular solve. The result must be integral; assert it.
  - **`trueLog`:** fixed-point log₁₀ with BigInt, at 40 working digits (ln through an atanh series, divided by ln 10), rounded to `guard + decimals` places.
  - **The preset lists:**
    - Tab 1: squares, cubes, triangular, x²+x+41, own polynomial (max degree 4).
    - Tab 2: squares, triangular, x²+x+41, −x²+50x, own polynomial (max degree 2).
    - Tab 3: x², x³, x⁷, the seventh-order mixed-sign one above, x²+x+41, the log table (x0 = 1000), own polynomial (max degree 7).

- [ ] **Step 4: Run the tests to see them pass.**
  Run: `node difference-engine/test.mjs`
  Expected: `N passed, 0 failed`, with every test above listed as passing.

- [ ] **Step 5: Commit.**
  ```bash
  git add difference-engine/index.html difference-engine/test.mjs
  git commit -m "difference-engine: adding core with Babbage's three schedules, carries, complements, set-up, log fit, tests"
  ```

### Task 2: The page shell and Tab 1, the method (2D)

**Files:**
- Modify: `difference-engine/index.html`

**Interfaces:**
- Consumes from Task 1: `DE.makeEngine`, `turn`, `setup`, `tableValue`, `PRESETS[1]`, `parsePoly`.
- Produces for Tasks 3 and 4:
  - The tab system: `registerTab(n, { mount(el), unmount(), resize(w,h), frame(dt), snap() })`. `snap()` finishes the pending animation at once.
  - The `?v=`, `?preset=` and `?shot` handling, and `window.__de`.
  - A shared control bar: Turn, Run/Stop, a speed slider and a preset menu. The own-polynomial field shows the `parsePoly` error inline.
  - `AnimQueue`: plays a turn's events over a time scaled by speed, and calls `snap()` when a new turn arrives before it has finished.

- [ ] **Step 1: The page skeleton.**
  - A header with the title and one-line intro, then the tabs "1 · The method", "2 · The 1832 fragment" and "3 · Engine No. 2".
  - A view area, the control bar, and a prose section per tab, written from the spec's "Facts" section, with a reconstruction note where the spec calls for one.
  - A meta description of at most 160 characters. Style it in the palette of `antikythera-mechanism/`: dark, with brass and serif headings.
- [ ] **Step 2: Tab 1's view.**
  - A DPR-sized canvas with columns value, Δ1 … Δn, as many as the preset's degree needs.
  - Each turn animates arrows from column k+1 to column k and rolls the digits.
  - A growing table beside it, with x, the engine's value, and f(x) computed directly, plus a ✓ when they agree.
- [ ] **Step 3: Verify in the browser** (preview `static`, `http://localhost:8765/difference-engine/?v=1`). Use `__de.turn(30)` and `__de.state()`:
  - Column 1 is right for squares and x²+x+41.
  - Typing `x^8` shows the error, and the page doesn't break.
  - Pressing Turn five times fast leaves the display matching `state()` (Review Focus 4).
  - No console errors.
  - Phone width (375 px): `scrollWidth` equals `clientWidth`.
- [ ] **Step 4: Commit:** `difference-engine: page shell, tabs, controls, tab 1 the method of differences`.

### Task 3: Tab 2, the 1832 fragment (three.js)

**Files:**
- Modify: `difference-engine/index.html`

**Interfaces:**
- Consumes: `registerTab`, `AnimQueue`, the control bar, `DE` with schedule `'fragment'` and `PRESETS[2]`.
- Produces: `makeFigureWheel(radius, thickness, materials) → { group, setDigit(d, t) }`, with numerals 0–9 from a canvas texture round the rim and a tab between 6 and 7. Also `makeCarryLever() → { group, set(on) }`. Task 4 reuses both.

- [ ] **Step 1: The model.**
  - A brass frame of about 708 × 620 × 500 mm, at scene scale 1 unit = 1 m.
  - Three vertical columns of 6 wheels, units at the bottom; the column order follows the spec.
  - A carry lever beside each wheel, and a handle on top.
  - OrbitControls: left-drag orbits, shift-drag pans, no auto-rotate.
- [ ] **Step 2: Animation.**
  - Per turn, the AnimQueue plays the 1←2 add (the wheels of column 1 roll by the addend digits, and the levers flip on 9→0), then the carry ripple upward, one wheel at a time, with the levers resetting.
  - Then the same for 2←3.
  - The handle turns once over the whole step.
- [ ] **Step 3: Readout and hover.**
  - Under the view, each column's signed value and wheel digits.
  - Hovering a wheel shows "column c, digit k: d".
- [ ] **Step 4: Verify in the browser** (`?v=2`):
  - The −x²+50x preset shows complement wheels when negative.
  - 999,999 wraps.
  - Screenshots: the levers flip at the right moment (pause mid-turn with a low speed).
  - Switching tabs mid-turn snaps cleanly.
  - No console errors.
- [ ] **Step 5: Commit:** `difference-engine: tab 2 the 1832 fragment in 3D`.

### Task 4: Tab 3, Engine No. 2 and its printer (three.js)

**Files:**
- Modify: `difference-engine/index.html`

**Interfaces:**
- Consumes: `makeFigureWheel`, `makeCarryLever`, `registerTab`, `AnimQueue`, `DE` with schedule `'no2'`, `PRESETS[3]`, `logPreset` and `printWindow`.

- [ ] **Step 1: The model.**
  - A frame about 3.35 m long and 2.13 m high.
  - 8 columns × 31 wheels (use instancing or shared geometry so 248 wheels stay smooth).
  - The crank at the right end; the printer and stereotype apparatus at the left.
  - A phase indicator, 1/4 to 4/4, with the step's name.
  - A readout per column: its signed value beside the complement wheels.
- [ ] **Step 2: Animation per handle turn.**
  - The phase's adds, all at once across the columns that phase uses; then, on the carry turns, the ripple up each column, drawn as carry arms going up the column digit by digit.
  - The crank turns once per handle turn.
  - Above a speed threshold the wheels snap and only the carry highlight shows.
- [ ] **Step 3: Printer.**
  - On step 3, `printWindow(value, point, print)` goes to a paper strip panel (monospace, inked look) and to a mould panel (digits pressed into plaster).
  - Settings: digits printed, columns, and a blank line every N lines.
  - The log preset adds two readouts: "first step where print ≠ true log" and "error in the guard digits now".
- [ ] **Step 4: Verify in the browser** (`?v=3`):
  - `__de.turn(4*100)` for x⁷: the print matches x⁷ to 16 digits.
  - The mixed-sign preset shows 9s on the negative columns.
  - The log preset marks a first mismatch, while the guard-digit error stays under 1 printed unit before it.
  - Run at full speed for 30 s: no frame worse than about 50 ms, and no console errors.
  - Mobile width: no overflow.
- [ ] **Step 5: Commit:** `difference-engine: tab 3 Engine No. 2 with printer and stereotype`.

### Task 5: Gallery, README, still, final checks

**Files:**
- Modify: `difference-engine/index.html` (the `?shot` still)
- Modify: `gallery-tags.yaml`, `README.md`
- Create: `difference-engine/screenshot1.jpg`

- [ ] **Step 1: The `?shot` still.**
  - It opens tab 3 a few cycles into x²+x+41, with the camera framing the engine and printer.
  - The controls are hidden, and the still is rendered synchronously (memory: rAF does not advance headless).
- [ ] **Step 2: Make `screenshot1.jpg`** with headless Chrome over `http://localhost:8765/difference-engine/?shot` (a real-GPU `--headless=new`, not SwiftShader), then check by eye that the subject is centred.
- [ ] **Step 3: Gallery and README.**
  - Add `difference-engine: computer, history, edu` to `gallery-tags.yaml` and an entry to `README.md`.
  - Run `python3 build_gallery.py`. Expected: 0 warnings, and the gallery gets a `difference-engine/` card.
- [ ] **Step 4: Final checks.**
  - `node difference-engine/test.mjs` passes.
  - All three tabs in Chromium. Firefox where possible; otherwise say it was not checked.
  - Every Review Focus line checked once more.
- [ ] **Step 5: Commit and push:** `difference-engine: gallery still, tags, README`, then `git push`.
