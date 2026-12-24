# Watercolour text: a painter's table

**Goal.** A typed title dissolved by water, on a sheet one wants to touch: real paper in raking light, pigments
with character, and enough tools to paint whole sheets.

## Decisions
- One simulation, two pictures. The table (default) and the plain picture (`V`) draw the same state. With one
  opaque paint, dry letters and the rates at 1x, the equations are those of the plain title.
- Four paints at a time, one per texture channel, floating and settled. Colour by Kubelka-Munk from "over white"
  and "over black"; the covering-power slider moves the second. Tests check that one coat gives both back.
- Everything that lands on the sheet is a dab in one instanced batch, so a wash of hundreds of dabs costs one pass.
- Masking fluid is a wall for water. Salt dissolves, spreads in wet paper and pushes paint down the relative
  gradient of its concentration, which gives pale stars of useful size.
- "Dark rims" above 1x adds a drift of paint to the steep drying edge. Without the steepness test it amplified
  the paper's noise into clumps.
- Sheets are scripts: timed lists of dabs and acts (dry, brush off salt, peel), made by a seeded function.
- Equal time steps and a seeded generator: Replay repeats exactly.
- The table is ray-marched and averaged over 16 frames, then kept; the sheet is shaded each frame. A dry, still
  sheet costs nothing: one averaged pixel, read without waiting, tells whether any water is left.
- Bright painted wood and daylight, to stay apart from the ink page's dark close-up.

## Guessed or simplified
Rates, drying time, salt, the paints' colours and numbers, the light. Granulation and staining follow what makers
say in general; brands differ.

## Checks
`node watercolor-text/test.mjs`; `?selftest`; plain picture against the reference title with the same seed and drops.
