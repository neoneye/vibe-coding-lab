# Jacquard Loom: the workshop

A Lyon silk workshop to walk round, drawn from the same lift table as the diagrams.
`V` switches to the plain drawing, which also serves browsers without WebGL2.

## Rules

- One source of truth: point paper → effects → lift table → hooks → tie. Card holes, needles,
  hooks, cords, warp ends and the cloth are all read from it. Nothing is animated by hand.
- The mechanism runs on the phases the diagrams already had (press, griffe, shuttle, beat, turn).
- *Follow one card* explains one place on one card in seven steps, for a hole or for a blank.
  The words come from `trace` and `faceAt`, so they are true for any design.
- No score and no turntable. The dry humour is in the notes, the cat and the accidents.

## Cloth

- With k wefts a design row takes k picks. The reed packs them into one line, so the cloth
  shows one line per row: `faceAt` for the face, `backAt` for the back. The flat drawing
  does this for designs that ask for it (`tieWith: 'ground'`) or when switched on.
- `tieWith: 'ground'` ties hidden wefts at residue 7 of the shaded 8-end satins, where each
  structure has its own weft up. No specks, and no weft float over 7.
- Far away the cloth is a mip-mapped colour texture with two thread highlights at right angles.
  Close up it is a height field of round threads, marched per pixel.
- Age touches only the finished length: fading by ink (yellow, red, blue, grey), wear, moth.
  Rates are guesses; the order is what is meant.

## Drawing

- Raw WebGL2, no library: sun shadow map, lamp shadow cube, a small cube picture of the room for
  bounced light, half-size haze and corner shading, lens blur, bloom, fur in shells for the cat.
- Shadow maps are redrawn every second (sun) or third (lamp) picture while weaving, and only
  after a change otherwise. The room draws 30 pictures a second when nobody weaves and stops
  after 45 seconds.
- The number of computed pixels follows the frame time, never under half the width; the last
  picture before a rest is computed in full.

## Saving

Settings and an edited design are kept in `localStorage`. A design goes into a file or the
address (`#d=`): run lengths or packed bits, or only the name when it is still a preset. All of
it is checked on the way in. `?look=`, `?design=` and `?view=` choose the opening.
