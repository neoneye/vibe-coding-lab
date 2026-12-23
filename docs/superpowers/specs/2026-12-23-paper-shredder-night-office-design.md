# Paper shredder: a machine in an office at night

## Goal

Show the cutting as it looks on a desk: steel discs, a sheet that is pulled in, strips that bend and
fall into a clear bin, and a table where the page is put back together. The cutting model, the pieces and the
unshredder drive the picture; the picture does not change them.

## Two views of one model

- **Lit** (default): raw WebGL 2, no library. Half-float colour with 4x multisampling, two shadow maps (desk lamp and
  window), a mirrored pass for the desk, haze, bloom and lens blur.
- **Plain**: the flat diagram and tray. `V` switches. It is also the fallback when half-float targets are missing,
  and then the controls for light, air and camera are hidden.

## How the pieces move

- Every polygon keeps its own outline and texture. A texture holds one pose per piece: position, rotation, place on the
  feed path and curl. The vertex shader rolls the piece on a cylinder, which bends paper without stretching it.
- A piece blends from the feed path to its own free pose when the cutters let go. It falls at the speed where drag
  carries its weight, and rests on a height field that keeps the volume and slumps when too steep.
- Unshredding flies the same pieces to the cutting mat, one to one in millimetres, and tapes them in the order in which
  the solver laid them down.

## Decisions

- Default is a P-2 strip cut and the minutes of a meeting that never took place: strips show the bending best,
  and the unshredder succeeds at the first try. P-4 is one menu away.
- Close views of cutters and gears take the cover off. The turntable is off.
- Settings are kept in the browser. A link with settings carries no image.
- Uploaded images never leave the page, and the page says so.
- Five places, five bins, four covers. "Surprise me" picks from them and feeds a sheet.

## Known and guessed

- From general knowledge: card 85.6 x 54 x 0.76 mm, disc 120 x 1.2 mm, track spacing 1.6 um.
- Guessed: blade wear per staple and clip, minutes to overheat, static cling, flutter, dust, sparks, arrangement of the motor and gears.
- Card and disc use the load formula for paper, by weight per area.

## Cost

While something moves, shadows take fewer samples and the two maps take turns. The resolution drops only when that
helps. A page at rest draws one full picture and stops, so the rain stands still too.

## Tests

`node paper-shredder/test.mjs` covers the cutting model and solver, fall speed, motor heat, heap volume and slope, and the
rotation of a lying piece.
