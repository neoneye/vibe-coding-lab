# Triangle Game of Life: a rose window, solids and a rule laboratory

**Goal.** The page opens on something alive and beautiful, and then lets a visitor do real work with
life on triangles: draw, compare rules, find gliders, take patterns away.

**Engine** (`shared-code`, tested by `test.mjs`)
- One byte per triangle: 128 + age when alive, 127 counting down after death. The next byte comes
  from a table (neighbours x byte), the counts from row sums. About 20-30 ms for a million
  triangles, 6-8 ms for a globe of 82,000.
- Neighbours: 3 across the edges, 12 that touch, or the 9 at the corners only. Optional slow dying.
- Boards: a sheet with or without an edge, a sheet with a round mask, an icosahedral globe
  (60 triangles there have 11 neighbours).
- Symmetries as orbits of a triangle, for drawing and for random starts.
- `analyse` names a pattern (still life, oscillator, glider) by running it alone; `experiment` is one
  try of the finder; `fate` is one dot in the map of rules.

**Views**
- Rose window: a chapel by exact ray intersection. The window is drawn once into a picture with
  smaller copies; floor, columns, dust and reflections read the light from it along the sun's direction.
  The 24 small lights show the population of the last 24 generations.
- Kaleidoscope and light table: the same glass straight on, folded by three mirrors or not.
- Field, globe, ring: one instanced prism, five materials. The crystal follows the ray inside the
  prism through four reflections. A field without an edge is drawn with its copies.
- Plain: the flat canvas board with its two themes, also the fallback without WebGL 2 (`?nogl`).

**Decisions**
- The bar holds play, step, clear, random, speed, size, rule and theme in every view. The three
  classic rules come first in the list and have scenes of their own.
- Dragging draws. A drag that starts beside the board, the right button or Shift moves the view.
- "Fresh seeds when nothing new happens" is on in most scenes and is switched off by Clear.
- The board is redrawn only when something changes. Dots are saved (down to half) when frames are slow.
- Nothing turns by itself. Sound is off until switched on.

**Sourced, simplified, guessed**
- Rules and glider periods: Bays 1994 and 2005. The patterns were found by the finder on the page
  and are checked by the tests against the printed periods. Not found: the glider of 2/3 and the
  period-80 glider of 2,7,8/3.
- The claim that three neighbours allow no gliders is argued on the page and tried in the tests.
- Room light, dust and materials are estimates by eye.
