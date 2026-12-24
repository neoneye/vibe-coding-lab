# Chladni plate: a lit plate

The page opens on a brass plate on its shaker, on a workbench at night. A low lamp makes every ridge
of sand throw a shadow. `V` switches to a plain drawing of the same simulation.

## Parts

- **Model** (`shared-code`): plate modes, modal response, sources, sand. Added there: a knock
  (`strike`), the main shapes of the shaking (`mainShapes`), J0 and hologram light, water ripples,
  settings for a link, a violin outline. The two hot loops are small functions of their own
  (`ringMode`, `covRow`): Firefox compiles them reliably that way, four to five times faster, and the
  results are the same to the last bit.
- **Sand in a worker** (`SandDesk`, `crew`): the page owns the grains; a worker steps them with the same
  code and random-number state and sends them back. A result is dropped if the grains were changed by
  hand meanwhile. Without a worker the page does the steps itself. On the page they had made each slow
  frame slower. Outlines with many edges use `polyTester`, exact and about fifteen times faster.
- **StageGLSL / Stage**: WebGL 2 without a library. Order of a frame: bending of the plate as a
  512² texture (cubic B-spline over the node grid), shadow map, mirror picture, scene with 4x MSAA,
  soft focus, glow, tone. Outline, rim and distance field come from `shape.inside`, so drawn outlines
  work as well.
- **Page**: places, camera, tools (look, pour, sweep, knock), presets, link, picture.

## Decisions

- Grains keep their flat model. `Sand.hopStep` draws each jump as an arc between the places the model
  gives; it uses its own random numbers. Only grains above the hop threshold leave the plate: below it,
  crowding pushes them aside and they slide. Heap height is the volume of the grains in a cell, limited to
  the slope loose sand holds.
- For one pure tone the bending is the steady response at that pitch. For any other signal it is the
  three main shapes, each with its own slow clock.
- Laser: J0²(4π·swing/λ), with the number of rings capped, as if the shaker were turned down.
- Water: wavelength from the gravity-capillary relation at half the pitch, threshold from small
  damping in the liquid and at the plate. Amount and square pattern are drawn.
- The lit view averages the shaking 45 times a second at most, and draws nothing while paused, off
  screen or in a hidden tab. Resolution falls to half at the lowest, only when the graphics card is
  what is slow.
- Without WebGL 2 or float targets, or with `?plain`, the plain drawing is used and controls that need
  the lit view are left out.

## Sources

Chladni 1787; Faraday 1831; Powell and Stetson 1965 (time-average holograms). The visit to Napoleon in
February 1809, the prize of 3000 francs and Germain's award in 1816: Stöckmann, "Chladni meets
Napoleon", 2007, and biographies of Germain. Violin outline: typical proportions, not one instrument.
