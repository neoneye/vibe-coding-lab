# 3D Game of Life: hearing the patterns, design (short)

Date: 2026-12-03
Directory: `game-of-life/` (one `index.html`, with `test.mjs` running the tests in its `shared-code` block).

## Intent and why

The owner wants to **hear the patterns** of the 3D Game of Life, telling still lifes, oscillators and chaos apart by ear. The first experiment uses the lattice **"All d4" with the 3×3×3 neighbourhood** (A15, r = 1, which is the page's default).

The mapping is the owner's:
- one 440 Hz wave per **living** cell
- each cell's wave is phase-shifted by its position: `phase = (x + y + z) / 3`, with x, y, z in 0..1
- all the waves are summed and divided by the total number of cells
- the wave shape can be changed: sine, saw/triangle, square, each with a duty cycle

## Goals, non-goals, anti-goals

**Goals:**
- A faithful, exact rendering of that mapping.
- Each generation's sound is clearly audible.
- A small picture of what you hear: one cycle of the summed wave, and the harmonic bars.

**Non-goals (option B, declined by the owner):**
- per-axis phase weights or other phase mappings
- pitch by position
- birth or death clicks
- music or sequencing

**Anti-goals:**
- Controls that colour the sound more than the patterns do.
- Aliasing that invents tones that aren't in the maths.
- Clicks at each new generation.

## Approaches

The owner picked approach 1.

1. **Built-in oscillators fed the summed harmonics (chosen).**
   - Each generation, compute the harmonic coefficients of the summed wave and give them to the browser's own oscillator as a custom `PeriodicWave`.
   - Two oscillators take turns and crossfade over about 10 ms.
   - Exact, band-limited and simple. It works when the page is opened from disk.
2. **AudioWorklet wavetable player.** This gives full control of the crossfade, but AudioWorklets fail on `file://`, so it would need a fallback path, and band-limiting would have to be added by hand. Rejected.
3. **One oscillator per living cell.** This would mean tens of thousands of oscillators. Rejected.

## The maths

- **Base wave.** Let `w(t)` be the base wave, with period 1 and values in −1..1. Its complex Fourier coefficients are `c_k`, for k ≥ 1. The constant (DC) part is dropped, because a `PeriodicWave` ignores it.
- **Summed signal:** `s(t) = (1/N_total) · Σ_alive w(f·t + φ_i)`.
- **Its harmonic k:** `c_k · H_k`, where `H_k = (1/N_total) · Σ_alive e^{i·2π·k·φ_i}`.
- **Cell position.** φ_i is computed from the cell's centroid divided by the world size, so x, y, z each lie in 0..1 on the wrap-around world, and `φ = (x + y + z) / 3`.
- **Phase histogram.** To keep this cheap at 64³, sort the living cells into a histogram of B = 4096 phase bins (each cell's bin is precomputed). Then compute `H_k` from the histogram:
  - cost: B × K per update, not cells × K
  - error: at most 1/B of a cycle, which is far below audibility
- **Band limit:** `K = floor((sampleRate/2) / f)`, about 54 at 440 Hz and 48 kHz.

What this means for the owner:
- With a **sine**, only `H_1` is used, so you always hear one 440 Hz tone whose **loudness** follows how the living cells line up along the x+y+z diagonal.
- With the **other shapes**, every harmonic gets its own `H_k`, so the spatial structure is heard as **timbre**.

## Waves

All waves have a period of 1, values in −1..1, and a duty `d` in 0.01..0.99. The duty slider is disabled for a plain sine (my call).

- **Sine:** a plain `sin(2πt)`.
- **Sine with duty:** one full sine period squeezed into the first `d` of the cycle, then 0 for the rest. At d = 1 it is a plain sine.
- **Saw/triangle:**
  - it rises from −1 to +1 over the first `d` of the cycle, then falls back over the rest
  - d = 0.5 is a triangle, d → 1 a rising saw, d → 0 a falling saw
- **Square:** +1 for the first `d` of the cycle, −1 for the rest.

Compute `c_k` numerically, with a DFT of a 4096-sample table of the wave. Do this only when the shape or the duty changes.

## Decided (my calls, stated to the owner, not objected to)

- **Alive** means state 1. Decaying states (2..C−1, in rules with more than 2 states) are silent.
- **Crossfade.** Each audio update crossfades over 10 ms from the old wave to the new one, using two oscillators started together, so their phases stay locked.
- **Update rate:**
  - Audio updates follow the latest generation, at most once per animation frame.
  - At the "max" speed, several generations per frame are heard as one.
  - When the speed is slower than the frame rate, each generation is heard as one step, so the generation rhythm itself is audible: a period-2 oscillator is heard as a 2-step pulse.
- **Level:**
  - The literal ÷ all cells stays the default.
  - A **Gain** slider in dB (0 to +80) sits after it, with an **Auto** button. Auto sets the gain once, so that the current generation peaks at about −12 dBFS. After that, louder and quieter generations keep their relative level: no constant auto-levelling, which would hide the patterns.
  - A `DynamicsCompressor` set as a limiter protects ears and speakers.
- **Controls:** a new "Sound" group in the existing panel:
  - an on/off checkbox (off by default; browsers need a click anyway)
  - wave select (sine, sine with duty, saw/triangle, square)
  - a duty slider
  - frequency, 20..2000 Hz, default 440
  - gain with Auto
  - a small canvas showing one cycle of the summed wave, plus harmonic magnitude bars
- **Lattices.** It works on every lattice and neighbourhood, since every cell has a centroid. The owner's experiment is simply the default setting.
- **Muted when stopped.** When the simulation is paused, the current generation's tone keeps sounding. When the world is cleared, it goes silent.

## Testing

Add to `GolTests` (Node, through `test.mjs`). The phase table, histogram, `H_k` and wave coefficients live in shared code.

- A single living cell with a sine: `|H_1| = 1/N_total`.
- Two cells half a cycle apart cancel: `|H_1| ≈ 0`, and `|H_2| = 2/N_total`.
- Square with d = 0.5: the even harmonics are about 0. Saw with d → 1: `|c_k| ∝ 1/k`.
- Phases lie in [0,1). The A15 centroids divided by N lie in [0,1)³.
- The histogram path and a direct per-cell sum agree to 1e-3 on a random soup.
- The band limit is K = 54 at 440 Hz and 48 kHz.

**In the browser** (Browser pane):
- Meter the RMS on the master output with an AnalyserNode. A random soup is audible after Auto. The tone changes level and timbre as generations change.
- The scope and bars update.
- No console errors.
- The panel has no overlap at desktop and mobile widths.
- Check Chromium, and Firefox if a window is available.

## Docs

- README: a "Sound" section, explaining what you hear (sine means loudness only, other shapes mean timbre) and the controls.
- Keep the `<meta name="description">` at or under 160 characters and mention sound.
- Run `python3 build_gallery.py`.
- The screenshot stays as it is.

## Left to the builder

- Panel layout details.
- The scope's look.
- The exact Auto target and the limiter settings.
- How to precompute the per-cell phase bins for each lattice.

## Later changes (owner's requests, 2026-12-03)

- **No plain Sine.** "Sine with duty" covers it.
- **Duty as a crossing point** (the owner's sketch). The duty is where the wave turns from its first half to its second:
  - Sine with duty is a positive half-sine over [0, d), then a negative half-sine over [d, 1).
  - Square is +1, then −1.
  - Saw/triangle rises, then falls.

  The duty runs from 5% to 95%, default 50%, where Sine with duty is exactly sin(2πt) and Square is symmetric. This replaces an earlier version, where the sine was squeezed into [0, d) and followed by silence.
- **Per-cell fades.** A cell fades in when it is born and fades out when it dies. The owner picked a **Fade** slider: 10–2000 ms, default 250 ms, the same length at every speed. At high speeds, cells that flicker never reach full loudness.

  My calls:
  - The fade is linear in amplitude.
  - A cell that dies mid-fade fades out from wherever it had reached.
  - Fades keep running while the simulation is paused.
  - Clear and a new world fade out and in rather than cutting.
  - Auto measures the generation as it sounds once every fade has finished.

  The sum becomes `H_k = (1/N_total) · Σ a_i(t) e^{i2πkφ_i}`, kept as a phase histogram weighted by amplitude. It is updated every animation frame while any cell is still fading. The 10 ms crossfade between successive frames turns that into a smooth, piecewise-linear envelope.
- **Multiply mix** (the owner's request). A **Mix** select switches between two mappings:
  - **Add:** each cell plays the wave shifted by (x + y + z) / 3. This is the original mapping.
  - **Multiply:** each cell plays f(t + x)·f(t + y)·f(t + z), with x, y, z its centroid per axis in 0..1. The owner chose time running through each factor, over a fixed loudness f(x)·f(y)·f(z).

  The cell fades and the division by all cells are unchanged. The factors keep their DC part (square 2d−1, sine with duty 2(2d−1)/π), since inside a product it matters.

  The product is computed one cycle at a time:
  - band-limited factor tables of Kf harmonics
  - T samples per cycle, with 3·Kf < T/2, so nothing aliases
  - a radix-2 FFT, giving harmonics up to min(K, 3·Kf)

  A budget of 4·10⁶ cell-samples per update sets T. A typical soup gets the full factor band; very large counts get fewer factor harmonics.
- **ADSR per cell** (the owner's request). This replaces the Fade slider. Each cell has an Attack, Decay, Sustain, Release envelope, with the sustain held while the cell is alive.

  My calls:
  - Linear segments.
  - Each time is for a full 0↔1 swing. A release from a 50% sustain takes half the Release time.
  - Release starts from wherever the cell is, even mid-attack. A reborn cell attacks from wherever it is.
  - A new Sustain level moves the held cells to it at the decay rate.
  - The times run 0–2000 ms. The defaults are A 250 ms, D 250 ms, S 100%, R 250 ms, which equal the old 250 ms fade.
  - Auto measures the generation at the attack peak (level 1), so nothing exceeds the target.
- **FM by share alive** (the owner's request). An **FM** checkbox swaps the Frequency slider for two: **Alive** (default 200 Hz) and **Dead** (default 300 Hz), each 20–2000 Hz.
  - The frequency is `f = FDead + (FAlive − FDead) · alive / all cells`. All alive plays FAlive, none alive plays FDead, and 25% alive plays 275 Hz. The owner picked this direction, where the names win over the first worked example, which gave 225 Hz.

  My calls:
  - FM is off by default, so the owner's 440 Hz experiment stays the default.
  - Alive means state 1, counted per generation rather than weighted by the envelopes. A cleared world glides to FDead while its cells release.
  - Both oscillators glide to the new frequency over the same 10 ms, so their phases stay locked.
  - The band limit uses the higher of the two frequencies, so nothing aliases anywhere in the range.
- **Add as a mean of three axis waves** (the owner's request, 2026-12-04). Add now plays `(f(t + x) + f(t + y) + f(t + z)) / 3` per cell. This replaces the original single shift by `(x + y + z) / 3`, and it parallels Multiply.
  - Its harmonic k is `c_k · H_k`, with `H_k = (1/(3·nc)) Σ_alive Σ_axis e^{i2πk·axis}`.
  - The phase histogram counts each cell once per axis, using the same per-axis bins as Multiply.
  - The envelopes, the division by all cells, the band limit and FM are unchanged.
  - My call: the old (x + y + z) / 3 mapping is removed, not kept as a third mix. The owner relabelled Add, so it was read as a replacement.
- **Echo, cutoff, resonance, reverb** (the owner's request, 2026-12-04). These effects sit on the summed sound, between the Gain and the limiter, in the order lowpass → echo → reverb.

  My calls:
  - Each effect gets a second slider: echo a Delay, reverb a Tail.
  - Every effect starts dry, so the default sound is unchanged.
  - **Cutoff:** a log scale from 20 Hz to 20 kHz, default 20 kHz.
  - **Resonance:** 0–20 dB, the lowpass Q.
  - **Echo:** 0–90%. The amount is both the send and the feedback, so the repeats fall as echo, echo², and so on. The delay runs 20–1000 ms, default 300 ms.
  - **Reverb:** 0–100% wet, added to the dry signal. The impulse is a generated stereo noise burst with an exponential decay, reaching −60 dB at the Tail time (0.2–8 s, default 2 s).
  - The scope and Auto still show and measure the dry sum; the limiter catches any resonance or echo build-up.
- **The owner's defaults and a Reset** (the owner's request, 2026-12-04). The owner's tuned panel became the defaults. This replaces the 440 Hz Add sine with dry effects:
  - Multiply, sine with duty at 47%
  - A 60 ms, D 60 ms, S 12%, R 130 ms
  - FM on, Alive 867 Hz, Dead 429 Hz
  - Gain +45.5 dB
  - cutoff 211 Hz (slider step 341), resonance 5 dB
  - echo 6% at 100 ms
  - reverb 36% with a 5.1 s tail

  A **Reset** button beside the Sound checkbox returns every sound setting to these defaults.

  My calls:
  - Sound still starts off and Reset leaves it on or off, since browsers need a click before audio can start.
  - The hidden Frequency (used when FM is off) stays 440 Hz.
- **A second preset** (the owner's request, 2026-12-04). The owner's second tuned panel is added. A **Sound preset** select now sits under the Sound checkbox, with the Reset button beside it.
  - **Resonant hum** (the default) is the patch above.
  - **Square sparks** is:
    - Add, Square at 11% duty
    - A 90 ms, D 70 ms, S 0%, R 170 ms
    - FM on, Alive 2000 Hz, Dead 20 Hz
    - Gain +39.5 dB
    - cutoff 518 Hz (slider step 471), resonance 8 dB
    - echo 16% at 80 ms
    - reverb 71% with a 3.1 s tail

  My calls:
  - I named the presets.
  - Choosing a preset sets every sound setting. Reset returns to the chosen preset, not always the first.
  - Changing a slider does not change the picker.
