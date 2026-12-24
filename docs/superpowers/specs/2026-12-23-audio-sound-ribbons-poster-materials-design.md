# Sound Ribbons: posters in silk, ink, neon and relief

A recording becomes a ribbon: height is loudness, color is a measured quality of the sound. The
ribbon can be made of a material and laid out as a poster worth printing.

## What is data and what is decoration

- The outline and the hue come from the same columns and value ranges as the flat drawing.
- Folds, threads, light, shadow and paper are decoration, and the legend says so.
- `V` shows the flat drawing, which has its own renderer. Its pixels do not depend on the
  materials.

## Parts

- `shared-code` holds `Ribbon` (analysis, key figures, color scales), `Demo` (four computed
  sounds) and `Poster` (where a moment lies on the sheet). `test.mjs` runs its tests.
- Analysis runs in a worker made from the text of that block, or on the page's own thread
  where workers are missing.
- A WebGL 2 renderer draws the ribbons as strips: time along, thickness across. One float
  texture per recording carries height, sounding or not, roughness, onsets and color.
- Words, pitch lines and scales are drawn on a 2D canvas above it.
- Without WebGL 2 or float targets only the flat drawing is offered.

## Layouts

Rows, lines of text, river, rings, dials and spiral. `Poster.at(segment, time, across)` gives a
point and its inverse finds the time under the pointer, so hovering and click-to-play work in
every layout.

## Sound

- The page is silent, and asks for no microphone, until a click.
- At full volume, recorded speed and no loop the audio graph is a source connected to the
  output, with no extra nodes.
- The opening sounds are synthesized with a fixed seed. They leave when a visitor's own
  recording arrives.

## Cost

The paper is drawn once and kept. Frames are drawn only while something moves: with movement
and gleam at zero the page stands still.
