# How a Mirror Works: the mirror room

A room to walk round, above the five flips and the explanation. It answers the page's question with things instead
of matrices: where the image is, what a mirror swaps, and why turning round is not the same as being reflected.

## Picture
- One fragment shader follows each ray backwards from the eye and reflects it at every mirror. No image is flipped by
  hand, so the corner, bent glass, the corridor and reflections of reflections follow from the law of reflection.
- The guest is a wooden lay figure (distance functions) with a red right hand, a blue left hand and a card to read.
  Its distances are kept in a coarse 3D texture for shadows and empty space; the frame's relief in a 2D texture.
- In motion one steady sample per pixel at 0.38 to 1 of full size; at rest 72 samples are averaged at full size and
  drawing stops.
- "Behind the glass" treats the whole wall plane as reflecting, dimmed outside the glass. That shows the image room
  in its place behind the wall.
- "In the frame" replaces the reflection (x, y, -z) by a half turn about an axis in the glass, using the same five
  matrices as the flips. The twin does the turn step by step.

## Places
Wall, behind the glass, turned not flipped, corner, two mirrors at an angle, corridor, fairground glass, steam, old
silver, broken glass, pool, kaleidoscope. The kaleidoscope has its own shader and a small simulation of falling pieces.

## The visitor's camera
- Opt-in and local. The picture is a flat screen standing in the room, seen by way of the mirrors.
- With the camera on, glass is clean, flat and whole: no steam, spots, cracks, ripples or bevel, and bent glass shows
  the wooden figure only. The colours pass the tone curve unchanged except for the light lost in each reflection.

## Calculated and guessed
- Calculated and tested in the shared block: image points, light paths by the image method, number of images, strip of
  half the height, clock reading, curvature and magnification, paths in the tube.
- By eye: light between walls, tints, old silver, steam, crack pattern. Candlelight is not thrown back by mirrors;
  sunlight is, once. The skewed corridor mirror tilts its normal, not its plane.

## Kept
The five flips, `?flip`, `?all`, `?t`, the camera, the sheet and the table. `V` switches to the plain page, which is
also what appears without WebGL 2. `?room=` holds a shared setting; the last one is remembered in the browser.
