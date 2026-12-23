# Faraday waves: shaken jewels

Goal: a page that runs fast in every browser, shows the waves as real liquids under real lamps, and covers what Faraday
waves do: travel in narrow channels, build patterns in an open bath, carry droplets.

## Calculation

- One engine, Rust compiled to WebAssembly (`faraday-waves/rust/`, embedded by `build.sh`), in a Web Worker started from a
  Blob; if that fails it runs on the page. No GPU compute: the grids are small (≈ 100–250 cells across), and the engine beats
  both WebGL and WebGPU passes on them, because a pass over a small grid costs more to start than to run.
- **Channels** (`channel.rs`): the linear capillary-gravity model with modelled saturation and streaming flow. `FaradayCore`
  in the page is the reference; the tests compare the two cell by cell. The slow flow is updated every 28 steps.
- **Open bath** (`bath.rs`): Zhang & Viñals 1997, quasi-potential equations to third order, with the finite-depth operator
  k·tanh(kH). Pseudo-spectral, linear part exact, Adams-Bashforth for the rest, 16 steps per shake. Periodic; the tray is
  a frame. A brake on crests above |h|k = 0.45 keeps strong shaking finite. It is ours and the page says so.
- **Droplets** (`WalkerCore`): the stroboscopic path-memory model of Oza, Rosales & Bush 2013, constants for 20 cSt at 80 Hz.
  Wall push and contact between drops are guesses.
- The worker gets whole wave cycles, so the picture always lands on the chosen strobe phase. The number of cycles per
  request follows the measured cost, which keeps the clock honest on slow machines.

## Picture

- Heights → cubic B-spline texture (height, slopes, dye) → a fine sheet. Reflections are traced in the fragment shader
  against the lamps, the channel walls (distance field) and the droplets. Clear liquids refract the floor, with caustics
  from the area change of a bent light grid.
- The plate is built from the outline of the distance field, so every channel shape gets real walls.
- Shaker or loudspeaker, oscilloscope with the computed drive and surface traces, mug. In slow motion the plate rides
  up and down by A/Ω², exaggerated like the waves.
- The plain look (`V`, `?plain`) needs no half-float targets and is the fallback.
- Nothing is drawn when nothing changes. The resolution goes down if frames take too long, never in a drag.

## Honesty

What is computed, simplified and guessed is listed in the page's About sheet. In particular: stripes come from the brake,
quasicrystals start from a hint of themselves (the slow test grows one from noise), and the look of a liquid has no
effect on its motion.

## Tests

`node faraday-waves/test.mjs`: dispersion, thresholds, engine against reference, travel and ratchets, volume, eightfold and
square spectra, droplet speed against the published formula, orbiting pair.
