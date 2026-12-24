# Tesla valve: two milled blocks on a table

**Goal.** Show at a glance that the same channel lets water through easily one way and
badly the other, and let a visitor change everything that matters: shape, liquid, size,
pump. Two equal blocks lie side by side, pumped equally hard in opposite directions.

## Physics
- D2Q9 lattice-Boltzmann on the graphics card (WebGL2, 480/960/1440 cells long, both
  valves in one texture), recursive-regularised collision, Guo forcing, Smagorinsky 0.1.
  Periodic left to right; the pump is an even body force, equal to a constant pressure drop.
- The class `LBM` in the shared code is the reference. It drives the plain page and can be
  chosen under "Computed by". Zigzag at 480 x 88: ratio 1.26 there, 1.27 on the card.
- Only push x width^3 / viscosity^2 matters. `latticeFor` turns liquid, width and pump into
  lattice units, keeps lattice speeds small, and says so when a case is too thin or too thick.
- Reference case: 3 mm channel, water at 20 C, 62 Pa over 80 mm.
- `STATES` holds a developed flow for each shape (240 x 88, three bytes a cell), so the page
  opens with the right ratio. `CURVES` holds flow against push for the chart. Both depend on
  the outlines: when a shape changes, compute them again.
- Beats and shaking are averaged over whole beats only. A shake starts a quarter beat in, so
  that it leaves no net drift; the plain pipe under it is the control and must go to 0.

## Honest numbers
- Resistance ratio at equal flow for the patent shape: 1.0 at Re 9, 1.3 at 82, 3.1 at 180,
  5.4 at 493. Measured on a real channel (Nguyen et al. 2021): about 2 from Re 300 on.
  A flat calculation overstates it, and the page says so.
- Outlines are own drawings after published shapes. "Best of 55 trials" is a random search
  on a coarse grid.
- Light, metal, depth and ducks are for the eye.

## Picture
- A still layer (blocks traced per pixel, channel marched through a distance field) is
  accumulated over 14 jittered frames; ink, beads and fields go on top each frame. When
  paused and settled nothing is drawn.
- Ink is a 1920 x 704 texture carried by the flow; beads move by transform feedback.
- Resolution follows the frame rate and never rises during a drag.

## Rules
- `V` changes to the plain page, which also appears when there is no WebGL2 or the graphics
  context is lost.
- `?prewarm=N`, `?plain`, `?scene=N` and `?look=nogl` work; a link carries every setting and
  the drawn channel.

**Tests.** `node tesla-valve/test.mjs`, about 30 s: solver, geometry, scaling, plain-pipe flow
against Hagen-Poiseuille, stored flows, links, drawing.
