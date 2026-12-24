# Double-slit experiment: one at a time in a dark laboratory

**Goal.** Show in one picture that a particle lands in one spot and that many of them draw a
wave, then let a visitor look at the slits, choose late, and erase, without mystification.

## Physics
- Each slit is nine point sources, e^(ikr)/sqrt(r), in two dimensions. `Physics` serves the plain
  drawing, `Slits` in the shared code the laboratory; tests compare the two. The surface is the
  same sum on the graphics card (checked against the shared code: largest error 0.1 % of the peak).
- A source has the strength width / mean width, so a narrow slit counts for less.
- A lens between source and plate keeps the slits in step. With five and seven slits it also
  gathers the beam on the screen; otherwise the pattern at this distance is not a grating's.
- Blur is averaged: eleven directions for a wide source, thirteen wavelengths for a short wave
  train, nine colours for white light.
- Detector: interference times sqrt(1 - D^2), the same for every pair of slits.
- Eraser: a hit is drawn from |a|^2 + |b|^2. The partner is asked afterwards: "+" has the chance
  |a + b|^2 / 2 of that. Both sorted halves add up to the pile without fringes (tested).
- Delayed choice: a coin after the slits decides between the screen and two telescopes. At high
  rates one coin serves about a second of particles, so that the blind can be seen.
- Readouts: the share of fringes fitted to 96 counted bins, and the odds between "the slits
  interfere" and "separate slits".

## Real sizes
Wavelengths beside the slider follow Bach 2013 (electrons), Carnal and Mlynek 1991 (helium),
Zeilinger 1988 (neutrons, about 20 angstrom) and Arndt 1999 (C60). Light: 32 nm a unit.
The geometry is not to scale, and the page says so.

## Picture
- WebGL2 without a library: wave pass, hits added into two half-float pictures (colour, and one
  channel for each answer), screen picture with mip levels that also lights the room, 4x
  multisampled scene, mist, glow, tone curve.
- Slopes of the wave are written in the wave pass; differences of half-float heights are grainy.
- Reflections of the dotted screen blur with the footprint of the pixel, or they sparkle.
- The resolution follows the frame rate, 0.5 to 1. Paused and still: nothing is drawn.
- The eyes are the detector: lids open with its quality. A box on the shelf is not opened.

## Rules
- `V` changes to the plain drawing; settings travel along, and only what was changed there comes
  back. It also appears without WebGL2 or when the graphics context is lost.
- `?plain`, `?nogl`, `?seed=N`; settings live in the address after `#` when copied, and in
  localStorage. `window.__slits` steps the page by hand for tests.
- One experiment-changing setting clears the hits; the partner's question and the sorting do not.

**Tests.** `node dual-slit-experiment/test.mjs`, a second or two.
