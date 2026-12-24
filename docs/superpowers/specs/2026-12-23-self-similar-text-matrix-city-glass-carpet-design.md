# The self-similar matrix of text: city, stained glass, carpet

One page, `self-similar-text-matrix/index.html`. The matrix is shown as a thing with light and
material, and the numbers stay the numbers.

## Looks

- **City** (opening view): every cell is a tower, height and colour are the value, water is a window
  the text never uses. Drawn by one WebGL 2 fragment shader that follows each ray cell by cell
  through the three nested grids; one shadow ray, one mirrored ray.
- **Stained glass** and **Carpet**: the same nesting painted on a plane. Panes have their own tilt,
  streaks and lead; the knots are thirds of thirds (27 = 3 × 3 × 3), so they always line up with cells.
- **Plain**: the flat heat map on a 2D canvas, pixel for pixel. `V` switches. It is also the fallback
  without WebGL 2 or after a lost graphics context.

## Decisions

- Towers of the next depth rise when their cells are 3 to 11 px wide, and the block below them sinks
  to a low plate as it fills the picture. So nothing outgrows the window at any zoom, and heights
  compare only within one depth. The page says so.
- Each depth has its own whole-number cell and remainder, computed in double precision, because
  19,683 cells a side times the detail inside a cell is too fine for 32-bit floats.
- Depth 3 is kept in an atlas of 27 × 27 blocks, filled for a few milliseconds per frame from the
  centre outwards, with an index from the four middle letters to their six-letter windows.
- At rest the picture is refined over 20 frames and kept. Traffic and the reading light are drawn
  over it, hidden behind towers by the stored distance.
- The reading light moves the cut through the book and lights the cell of every gap: this is how the
  matrix is counted. Lights fade slowly and are left out when a cell fills much of the picture, so
  nothing large flashes.
- Surprise and Compare keep orange and blue in every look, because the texts name these colours.
- Scenery (windows, traffic, ripples, wear, border) carries no data, and the page says so.

## Tests

`test.mjs` runs the checks in the shared code and compares counts, row sums, babble and every pixel of
the flat picture at depths 1 and 2, plus three blocks of depth 3, in four colour modes and three
letter orders, with recorded fingerprints.
