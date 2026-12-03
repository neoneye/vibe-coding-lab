# Game of Life Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the 3D Game of Life into sound so its patterns can be heard. Each living cell contributes a 440 Hz wave, phase-shifted by `(x + y + z) / 3`. The waves are summed and divided by the total number of cells, and played through built-in oscillators.

**Architecture:**
- **Pure maths** goes in a new `GOL_SOUND` module in the `<script id="shared-code">` block of `game-of-life/index.html`, tested in Node by `test.mjs`:
  - per-cell phase bins for every lattice
  - a histogram of the living cells
  - the harmonic sums `H_k`
  - the wave's Fourier coefficients `c_k`
  - conversion to `PeriodicWave` arrays
- **Page code** in the module script gets an audio engine:
  - two `OscillatorNode`s with phases locked together, crossfading on each update
  - gain, then a limiter, then an analyser
  - a "Sound" group in the panel with a small scope canvas

**Tech Stack:** plain JS in the existing page (three.js r170 is already there and stays untouched); Web Audio (`createPeriodicWave` with `disableNormalization: true`); Node 22 for tests.

**Spec:** `docs/superpowers/specs/2026-12-03-game-of-life-audio-design.md`

## Global Constraints

- **Phase.** `phase = (x + y + z) / 3`, with x, y, z being the cell centroid divided by N, wrapped into [0,1). Phases are binned into `B = 4096` bins.
- **Alive** means `state === 1`. All other states are silent.
- **Sum.** `H_k = (1 / nc) · Σ_alive e^{i·2π·k·φ}`, where `nc` is the total number of cells (`w.nc`).
- **Band limit:** `K = floor((sampleRate / 2) / f)`. That is 54 at 440 Hz and 48 kHz.
- **Waves** have period 1, values in −1..1, and duty `d` in 0.01..0.99:
  - **Sine:** `sin(2πt)`. Duty doesn't apply; its slider is disabled.
  - **Sine with duty:** `sin(2πt/d)` for t < d, 0 otherwise.
  - **Saw/triangle:** rises −1 → +1 over [0, d), then falls +1 → −1 over [d, 1).
  - **Square:** +1 for t < d, −1 otherwise.
  - `c_k` comes from a 4096-sample DFT. DC is dropped.
- **Defaults:** sound off, sine, duty 0.5, 440 Hz, gain 0 dB after the literal ÷ nc.
- **Crossfade:** 10 ms, linear, between two oscillators started at the same time.
- **Updates:** at most one audio update per animation frame, and only when the state changed.
- **Gain:** a slider from 0 to +80 dB. The **Auto** button sets it once so the current wave peaks at −12 dBFS. A `DynamicsCompressor` acts as a limiter: threshold −6 dB, ratio 20, attack 3 ms.
- **Pause and clear.** Pausing keeps the tone. Clear (or zero living cells) makes it silent.
- **Repo rules** (CLAUDE.md):
  - Verify in the browser before committing: no overlapping text, margins present, Chromium and Firefox where possible.
  - The `<meta name="description">` stays at or under ~160 characters.
  - Rebuild the gallery with `python3 build_gallery.py`.
  - Commit straight to main, with messages ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Turning sound on before any click.** Browsers refuse to start audio without a user gesture. The AudioContext must be created inside the checkbox handler, and a URL parameter must not try to start sound at load. → Task 2 browser step: load with no click and check there are no console errors.
2. **Changing lattice, grid size or neighbourhood while sound is on.** The phase bins must be rebuilt for the new world, or the histogram indexes past the end. → Task 1 test "phase bins have one entry per cell for every lattice", and Task 2 browser step "switch lattice with sound on".
3. **Speed "max"** runs many generations per frame. Audio must update once per frame, not once per generation, or the scheduled ramps pile up. → Task 2 browser step at max speed, checking that the RMS stays steady and there are no errors.
4. **A dead world** (all cells dead, or Clear). `H_k` is all zero; Auto must not divide by zero or set +∞ dB. → Task 1 test "an empty world has zero harmonics", and Task 2's Auto guard.
5. **Very high frequency** (2000 Hz gives K = 12). Bars and scope must use the current K, with no stale higher harmonics. → Task 1 test "bandLimit", and Task 2 browser check at 2000 Hz.

---

### Task 1: Sound maths in shared code

**Files:**
- Modify: `game-of-life/index.html`. Add a `GOL_SOUND` IIFE in the shared-code block after the `GOL` module, using `GOL.TETRA`, `GOL.CRYSTAL_TET`, `GOL.CRYSTAL_OCTA` and `GOL.A15_TETS`. Add `GolTests.add(...)` tests next to the existing ones.

**Interfaces:**
- Produces `GOL_SOUND` with:
  - `B` (4096) and `SHAPES = ['sine', 'sineDuty', 'tri', 'square']`
  - `cellCentroids(w) → Float64Array(3 * w.nc)`, in voxels, not wrapped
  - `phaseBins(w) → Uint16Array(w.nc)`: the bin `floor(B · φ) % B`, where `φ = (fx + fy + fz) / 3` and `f* = ((c / N) mod 1)`
  - `histogram(state, bins, out?) → Uint32Array(B)`: counts `state === 1` per bin
  - `harmonics(hist, nc, K) → { re: Float64Array(K + 1), im }`: `H_k`, with index 0 unused
  - `waveSample(shape, d, t) → number`
  - `waveCoeffs(shape, d, K) → { re, im }`: complex `c_k` for k = 1..K, where `w(t) = Σ_k c_k e^{i2πkt} + conj`
  - `toPeriodic(c, H, K) → { real: Float32Array(K + 1), imag }`: with `a_k = c_k · H_k`, `real[k] = 2·Re(a_k)` and `imag[k] = −2·Im(a_k)`; index 0 is 0
  - `synth(real, imag, n) → Float32Array(n)`: one cycle evaluated as `Σ real[k]·cos(2πkt) + imag[k]·sin(2πkt)`
  - `bandLimit(sampleRate, f) → integer`
- Centroids per lattice, in voxels:
  - **cube:** voxel + 0.5
  - **tetra:** voxel + the mean of the `TETRA[k]` corners
  - **crystal:** a d4 is voxel + the mean of `CRYSTAL_TET[p]`; a d8 sits at its odd voxel's min corner, where the octahedron is centred
  - **a15:** `4 × unit cell + the mean of A15_TETS[k]`
  The cell index layout is the same as `World` and `refill()` (crystal d8 at `nv + (v >> 1)` for odd voxels).

- [ ] **Step 1: Write the failing tests.** Add `GolTests.add` entries:
  - `"sound: phase bins have one entry per cell for every lattice"`:
    - for (lattice, N) in [cube 8, tetra 8, crystal 8, a15 12] with r = 1
    - `phaseBins(w).length === w.nc`
    - every centroid divided by N, taken mod 1, lies in [0,1)
    - every bin is < B
  - `"sound: a single living cell with a sine gives |H_1| = 1/nc"`:
    - an A15 world with N = 12 and one cell set to 1
    - `Math.hypot(H.re[1], H.im[1])` is within 1e-12 of `1 / w.nc`
  - `"sound: two cells half a cycle apart cancel the fundamental"`:
    - a hand-made histogram with one count at bin 0 and one at bin B/2, nc = 100
    - `|H_1| < 1e-12`, and `|H_2|` is within 1e-12 of 0.02
  - `"sound: an empty world has zero harmonics"`: every `H_k` is exactly 0 for an all-dead state.
  - `"sound: square with duty 0.5 has no even harmonics"`: `|c_2|`, `|c_4|` and `|c_6|` are < 1e-3, and `|c_1|` is within 1e-3 of `2/π`.
  - `"sound: saw (tri with d = 0.99) falls off as 1/k"`: `|c_k| · k` is within 5% of `|c_1|` for k = 2..8.
  - `"sound: histogram path matches a direct per-cell sum"`:
    - an A15 world with N = 16, seeded at density 0.35 with `mulberry32(7)`
    - `|H_k|` from the histogram matches a direct sum over the exact φ (not binned), to within 1e-3 relative, for k = 1..10
  - `"sound: toPeriodic and synth reproduce the summed sine"`:
    - a single living cell, sine
    - `synth(toPeriodic(...), 256)` matches `sin(2π(t + φ)) / nc` within 1e-9 at all 256 points
  - `"sound: bandLimit"`: `bandLimit(48000, 440) === 54`, `bandLimit(44100, 440) === 50`, and `bandLimit(48000, 2000) === 12`.

- [ ] **Step 2: Run `node test.mjs`** in `game-of-life/`. Expected: the new tests FAIL (`GOL_SOUND` is undefined); the old ones pass.

- [ ] **Step 3: Implement `GOL_SOUND`** per the interfaces. In `harmonics`, loop over the bins with `hist[b] > 0` and accumulate `cos` and `sin` of `2πkb/B`. A precomputed `B`-entry cos/sin table, indexed by `(k·b) % B`, keeps it exact and fast.

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 5: Commit:** `game-of-life: sound maths (phase bins, harmonic sums, wave coefficients)`.

### Task 2: Audio engine, Sound panel and scope

**Files:**
- Modify: `game-of-life/index.html`, page code only:
  - a "Sound" block in `#panel` after the Colour `<label>`, using the plain `<label>`, `.seg`, `.hint` and `.row` the panel already has (no new wrapper class)
  - a `createSound()` function in the module script
  - calls into it from `frame()`, `setCombo`, `clear` and `reseed`
  - `window.__gol.sound` for review

**Interfaces:**
- Consumes: `GOL_SOUND.*` from Task 1; `sim.world` (`state`, `nc`, `N`, `lattice`); the `dirty` flag.
- Produces `createSound() → sound` with:
  - `enable(on)`: creates the AudioContext on first enable, inside the click handler
  - `setShape(shape)`, `setDuty(d)`, `setFreq(f)`, `setGainDb(db)`, `auto()`
  - `rebuild(world)`: recompute the phase bins
  - `update(world)`: histogram → H → PeriodicWave → crossfade
  - `analyser`, and `last = { real, imag, K, peak }` for the scope and tests

**Audio graph:** `oscA` and `oscB` (started at the same `t0`) → `gainA` and `gainB` (the crossfade) → `level` (gain in dB) → `limiter` (`DynamicsCompressor`) → `analyser` → `destination`.

**Each update:**
1. Set the new wave on the idle oscillator.
2. Ramp its gain from 0 to 1 over 10 ms, and the active one's from 1 to 0.
3. Swap which oscillator is active.

If K is 0 or the world is silent, set both crossfade gains to 0.

**`auto()`:**
1. Take the peak of `synth(real, imag, 512)`.
2. If the peak is below 1e-12, leave the gain as it is.
3. Otherwise set `level` to `0.251 / peak` (−12 dBFS) and update the slider, clamped to 0..80 dB.

**Scope:** a canvas about 240 × 90 CSS px, with the backing store in device pixels (retina). Draw:
- one cycle of `synth(...)`, scaled by the current level
- below it, bars of `|a_k|` for k = 1..K, normalised to their maximum
Redraw it whenever `update` runs.

- [ ] **Step 1: Run `node test.mjs`** to confirm the shared code is green.

- [ ] **Step 2: Build the panel group:**
  - a "Sound" checkbox
  - a Wave select (Sine, Sine with duty, Saw/triangle, Square)
  - Duty: a range 1..99, disabled for Sine, showing the value
  - Frequency: a range 20..2000, default 440, showing Hz
  - Gain: a range 0..80 dB with an Auto button, showing dB
  - the scope canvas
  - one hint line: "Sine: only loudness changes. Other waves: the pattern shows as timbre."

- [ ] **Step 3: Implement `createSound()`** and wire it in:
  - `frame()` calls `sound.update(sim.world)` when the sound is enabled and `dirty`, before `dirty` is cleared
  - `setCombo` calls `sound.rebuild(world)`
  - `clear` and `reseed` mark the state dirty, as they already do

- [ ] **Step 4: Verify in the Browser pane.**
  - Serve with `.claude/launch.json` "static" (http.server on 127.0.0.1:8765; use 127.0.0.1, not localhost) and open `http://127.0.0.1:8765/game-of-life/`. The pane pauses rAF while hidden, so drive it with `__gol.step(n)` and `__gol.sound.update(__gol.sim.world)`.
  - Load without clicking: no audio errors in the console.
  - Click Sound on:
    - with Sine, the analyser RMS is above 0 after Auto
    - stepping 20 generations changes the RMS; log the values
    - with Square at 50%, the bars show only odd harmonics on a symmetric pattern, or at least differ from Sine
  - Max speed for 3 s: no errors, and the RMS stays finite.
  - Switch to Cubes, then 64³, with sound on: no errors, and the sound continues.
  - At 2000 Hz the bars show 12 harmonics.
  - Clear: the RMS falls to about 0.
  - Take screenshots of the panel with the scope at 1280×720 and 375×812: no overlap.
  - Reset the viewport afterwards.

- [ ] **Step 5: Run `node test.mjs`** again. Expected: everything passes.

- [ ] **Step 6: Commit:** `game-of-life: hear the patterns — summed-harmonic synth with scope`.

### Task 3: README, description, gallery

**Files:**
- Modify: `README.md` at the repo root. The "All experiments" list has **no entry for `game-of-life/`**, a gap left by the folder rename; add one in alphabetical order, in the list's `- [name](dir/) -- description.` style, covering the 3D lattices and the sound. The project has no README of its own, and this task does not add one.
- Modify: `game-of-life/index.html`, the `<meta name="description">` only.
- Run: `python3 build_gallery.py` from the repo root.

- [ ] **Step 1: Add the root README entry for `game-of-life/`**, in one or two sentences in the list's style. Keep the detail in the page's own panel hint, not in a long README. Cover:
  - the mapping: 440 Hz per living cell, phase `(x + y + z) / 3`, summed and divided by all cells
  - what you hear: with a sine only the loudness changes; with other waves the pattern shows as timbre; at slow speeds oscillators pulse
  - the controls, Auto, and the band limit (no aliasing)
  - the review handle `__gol.sound`

- [ ] **Step 2: Update the description** to mention sound, keeping it at or under 160 characters. Check the length with `python3 -c`.

- [ ] **Step 3: Run `python3 build_gallery.py`.** Expected: no warning for game-of-life. Commit only the files it changed that relate to this page.

- [ ] **Step 4: Check Firefox** if a real window is available. Otherwise say so in the report.

- [ ] **Step 5: Run `node test.mjs`, then commit:** `game-of-life: README and description for the sound`.
