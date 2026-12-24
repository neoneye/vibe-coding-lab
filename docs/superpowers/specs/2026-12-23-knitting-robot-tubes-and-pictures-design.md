# Knitting robot: tubes, pictures, written patterns

The workshop view of `knitting-robot/`: what it can make, and how it stays fast.

## What it does

- **In the round.** `compileRow`, `Knitting` and `YarnPath` take `round`: every row is a
  right-side row, worked from right to left, and the yarn is one spiral. Rows of different
  length line up by angle, so a crown closes evenly. The needle is two short tips and a cable
  whose curve grows until the loops fit. Fewer stitches than reach round are stretched along
  the needle (real knitters change to short needles).
- **Shaped pieces.** The hat decreases on four lines from 36 to 4 stitches. Worn, its height
  at each row follows from the ring's circumference and the length of the row.
- **The turn.** The right hand swings the full needle round, the left takes it half-way, the
  empty needle is thrown across and caught. The throw is invented and the page says so.
- **Ripping out.** `rewind(moves)` knits the same chart again up to a count and keeps the
  places of the loops that remain. "Rip it out at night" does it to every finished piece.
- **Blocking.** The yarn is pushed aside round every yarn over, so lace shows its holes.
- **Pictures.** Average per square, one threshold (Otsu's), two yarns. Nothing is uploaded.
- **Written pattern.** Rows in the usual abbreviations with counted runs and one repeat. The
  tests read the words back and compare them with the chart.

## Speed

- Noise comes from textures, not from arithmetic in the metal and yarn shaders.
- Only the used rows of the yarn textures are sent, colours only when the stitches change.
- Shadows use a coarser tube. With a still camera, the blurred room and the shadows take
  turns, one of them each frame.
- Only the part of the picture between the panels is drawn.
- The chart is drawn once; the progress marks go on top.

## Decisions

- A piece begun back and forth starts again when the method changes, at the same height.
- Presets choose their own method; the plain look always knits back and forth.
- The two-colour limit stays: that is what the stitch graph and the hands can carry.

## Not done

Seams, thumbs, short needles for small rounds, cloth computed as cloth.
