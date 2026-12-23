# Ink chromatography: the wet bench

**Goal:** see ink come apart on a real-looking sheet: water that bulges and soaks in, dyes that
crawl and feather, a strip hanging in a tank, a round filter, flowers folded from the results, and
an ultraviolet lamp. The four dyes and their Rf values stay the centre of the page.

## Experiments
- **Word:** drops on lettering. Tools: dropper, wet brush, spray, pen, ink eraser, blotter, hair dryer, tilt.
- **Strip:** six inks, Washburn's law, live Rf and a curve of every dye in every lane.
- **Round:** liquid fed at the middle. The front obeys R² ln(R/r0) − (R² − r0²)/2 = K t; a dye moves at Rf
  times the flow, so it ends at √(ri² + Rf(R² − ri²)). Creases stretch the front by a given shape.
- **Flowers:** finished filters worked out at once from that law and gathered into ruffles that keep their length.
- **The case:** a document and five black pens, one of which wrote it. Three stories; a seed deals the pens.

## Drawing
Raw WebGL 2, half-float targets, no libraries.
1. The simulation's fields are copied to filterable textures, then baked at twice the grid: smooth dye, the
   height of water and swollen paper, and their slopes.
2. The bench with its props (ray-marched), the glass tank or the ink bottle is drawn only when the camera or the
   light changes, and gathers eight shifted samples at rest.
3. The sheet: a short march to the water's surface, refraction down to the paper, Beer–Lambert colour, fibre relief,
   lens-like light under a drop, reflections of a window, light from behind, fluorescence with crowding.
4. Depth of field and glow at half size, tone curve at full size.

`V` switches to the flat drawing, which is also the fallback. Nothing is drawn while nothing changes; the
resolution drops to half at most when frames come late.

## Sourced, simplified, guessed
- Sourced: Washburn's law, the square-root rule for round filters (Ganguli 1955), the history.
- Invented: the dyes, all Rf values, the strengths of the glow, the cases.
- Set by eye: the character of the papers, the pace of the solvents, the buckling, the water's profile.

## Tests
`test.mjs` covers colour, Rf, the sheet's fingerprint, the disc law and the square-root rule, solvable cases, and
links that ignore nonsense. `?selftest` presses every control and checks the measured Rf. `?plain-only` forces
the flat drawing.
