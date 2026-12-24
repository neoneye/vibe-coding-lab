# Punch card piano: an evening in Bologna

The page shows a hand-cranked cardboard-book piano after Giovanni Racca's Piano Melodico.
The mechanism is the subject. The setting is imagined, and the page says so.

## Two views of one machine

- One set of meshes and one `pose()` drive both views. `V` swaps materials, bevelled
  geometry, light and room. The plain view renders directly; it is also the fallback
  when the graphics card has no float render targets.
- The code of the evening is in five parts of one `start()` function: baked textures and
  the `surf()` material, the places, the company, the passes, the views.

## Picture

- Textures are baked on the graphics card at start: wood, plaster, terrazzo, cobbles,
  brick, cloth, cardboard fibre. `surf()` projects them from three sides and adds wear.
- Ten lamps light every surface without shadows; one spot light casts the shadows; the
  two candles add a highlight to what is near them, in the same shader.
- Passes: mirror image for the floor, main (HDR, 4 samples), contact shade and lamp haze at
  half size, depth of field, bloom, tone curve. At most 2.1 million pixels are shaded per
  frame, fewer when frames are slow and only if that helps. Saved pictures get full size.
- Blur samples are written out as constants: an array inside a shader function is slow on
  a Mac. At rest the page draws 30 pictures a second, 15 after a minute, none out of view.
- The card is six thin layers with the holes cut in the shader, so its edge has thickness.
- People, cat and candles are signed distance fields turned into meshes and then
  thinned where the surface is flat and of one colour. The cat has fur
  shells: sixteen close up, seven from across the room.
- Shaders are prepared before the first picture. Firefox has no parallel compilation, so
  there all are requested first and collected later; the works inside the case come last.

## What the controls change

- Heard as well as seen: how the card is put in, sideways creep, hammer heads, tired arm,
  tuning, noise of the works. These also exist in the plain view.
- Seen only: place, hour, weather, lamps, company, woods, metals, cardboard, camera.
- Bridges across long holes are drawn only; they do not change the notes.

## Sourced and imagined

- Sourced: cardboard books, rollers, levers, swinging hammer bar, dampers, sizes from two
  museum pieces, Bologna, 1886 and 1888.
- Worked out: lever shape, gear train, range, spacing in time.
- Imagined: walnut and gilding on this piece, arcade, parlour, workshop, listeners, cat.
- Melodies: four Italian ones follow public transcriptions; the others are from memory.

## Tests

`node punch-card-piano/test.mjs` covers cards, laying a card in the wrong way, mistakes,
sharing a card in a link, the tired arm, tunes and mechanism.
