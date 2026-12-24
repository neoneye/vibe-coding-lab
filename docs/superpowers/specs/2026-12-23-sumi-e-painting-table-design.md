# Sumi-e: a painting table

A drawing program for ink on rice paper. The sheet lies on a table in window light, with the
tools around it. The work comes first: the sheet fills the stage, ink and brush sit at the top of
the panel, and the table is drawn once and then only composited.

## Ink

- A grid of 20 cells to the centimetre holds water, glue, floating and bound pigment (RGBA32F).
  Water spreads by invasion percolation, carbon travels slower than water, and glue keeps pace.
- Ink that binds where the hair touches goes into a second layer at twice the resolution, so
  hairs, dry streaks and edges stay sharp while the halo stays soft.
- A brush is 64 to 260 bristles with their own water and pigment. Segments are drawn with
  telescoping ends, so a stroke has no beads.
- Pale strokes leave a white seam where an earlier stroke left its glue.
- Only the wet rectangle is simulated. A dry sheet costs nothing.

## Table

- The table and its things are ray marched, 32 samples in all, into three textures. Each frame
  then only lights the paper, the window shadow, the wet sheen and gold, and draws the brush.
- The pointer goes through the camera, so ink lands under the brush at every lean angle.
- The things work: stone, dish, ink stick, bowl, seal, brush rest, tea.
- "Hang it" mounts the sheet as a scroll in an alcove, 36 samples, redrawn when something changes.

## Behaviour

- `V` switches between the table and a flat sheet. If the table's shaders cannot be had, only the
  flat sheet is offered. `?gl=flat` tests that.
- Demonstrations are lists of brush strokes run through the same brush. Touching the sheet takes
  over. A demonstration never costs the visitor a painting: undo brings it back, with its shape.
- A demonstration's paper and shape are not saved as the visitor's own choice.
- URL parameters: `demo`, `seed`, `paper`, `light`, `cloth`, `silk`, `wall`, `look=flat`, `done`,
  `hang`, `selftest`, `report`.

## Measured and guessed

Absorbency, brush rates, ink colours, drying and buckling are tuned by eye. The table light is one
lamp or window, a dim room and one reflection. The page says so.

## Tests

`node sumi-e/test.mjs` runs the brush, paper, demonstration and camera tests. `?selftest` presses
every control and runs every demonstration in the browser.
