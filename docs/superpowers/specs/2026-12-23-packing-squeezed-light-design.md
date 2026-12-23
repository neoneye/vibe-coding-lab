# Packing: squares under pressure

One page, `packing/index.html`, no build and no libraries. Question: how small can a box be and still
hold N equal pieces? The visitor sees a real solver at work on pieces that look touchable.

## Solver

- **Shuffle and squeeze** (default). Overlap depth squared + load x box size, minimised with L-BFGS while
  the load goes to zero; then a few pieces are moved and it starts again (basin hopping). Some starts are
  plain rows, or rows with a strip or block at 45 degrees after Goebel.
- **Simulated annealing**: one random change at a time, box shrinks by 0.2 % when nothing overlaps. Pair
  overlaps are kept in a table. A plainly written version in `test.mjs` checks every step.
- **Honest size** (`strictBox`): the finished layout is spread until no overlap is left, and measured then.
- Crews are Web Workers made from the text of `<script id="shared-code">`; without workers the main
  thread does it in slices. Same seed, same search.
- Shapes: square, domino, triangle, pentagon, hexagon, disc. Boxes: square, any rectangle, round.

## Best known sizes

Numbers from "Squares in Squares" (David Ellsworth, after Erich Friedman) and Erich Friedman's Packing
Center, December 2026, linked on the page. The small drawings are layouts found by this solver, shown
only where the size agrees with the list. The page never claims a record.

## Pictures

- WebGL2, one instanced mesh for the pieces: shadow map with a wide lamp, a top-down height and colour
  map for contact shadow and bounced light, bloom, slight lens blur, 4x multisampling.
- Six places: polarised light, enamel tiles, removal van, ship's hold, biscuit tin, hot press.
- Forces: overlaps of the finished layout under a small load, settled until they balance on every piece.
  Stress from Flamant's point force on a half-plane, added up; exact only for an endless edge. Colours
  from sin^2 over the visible band. A pile of many rows is pressed in proportion.
- The page opens with a stored layout of eleven squares (3.8867, a little above the best known) under
  pressure, and says so. The crews start from nothing beside it; after five seconds the table shows
  their best. Other numbers open with the best known drawing where one is stored. With reduced motion
  the opening stays until the search stops, and layouts change without films.
- A film of the squeeze is recorded by the crew and replayed. A new result waits until the film has
  ended and the pressed layout has been seen for two seconds. Forces are shown with a short delay, so
  they do not flicker and a piece on the move is not dark.
- Plain view: thin outlines on white, `V`. Also the fallback without WebGL2 or half-float buffers.

## Guessed or invented

Temperatures in the hot press, all materials and lamps, the removal firm, how hard the box is pressed.

## Traps

- Two parallel edges meet in a contact with a kink; L-BFGS stalls there. Forces need a second pass.
- A layout that is not jammed slides away under the press and shows no force at all. The press then
  follows until it holds, and the smaller box is the crew's result.
- For long pieces the overlap of two shadows is not the push that separates them.
- Highlights on small rounded edges break into dots: widen them by the change of the normal per pixel.
