# Only a Tree: a moonlit room in 320x180 greys

## Fixed points
320x180 pixels and at most 256 greys are the form of the game. The whole tree is never shown. No gore.
The rules on an ordinary night (how fast time passes, how fast the tree comes nearer and calms down) are
checked number by number in `test.mjs`.

## Two pictures, one night
`renderPlain` draws the window, the bed and the feet. `renderLit` follows the light: moon, cloud, mist, leaves,
glass, curtain, then the air of the room (shafts, dust, breath on an 80x45 grid) and the bed, where the window's
light bends over the legs. V switches. Both are plain JavaScript over typed arrays, so they run in node and need no
WebGL, and there is nothing to fall back from.

The room is painted into four layers (faint light, moon, lightning, day), only again when something has moved.
The title is a shadow on the bed, made of twigs. The rules appear one line at a time.

## Speed
Every pixel was worked out anew in each frame, and the result was stretched into a canvas of the size of the
window. What is kept instead: distances to the moon, noise, the grain, the bed's perspective, the duvet while no
leg moves, and the sky, which is refreshed a fifth at a time. The thicket is regrown a few bushes per frame, about 25
times a second, in a hidden pair of buffers. The canvas is 320x180 and CSS enlarges it by a whole number of
screen pixels. Behind closed eyes only the darkness is drawn.

## Things that may have moved
Door, picture, the woman in it, chair, coat, toy, and the house across the field. At most one changes per sleep,
often none, and the worse states need more dread. It has no effect on the tree. In the morning one line says what
moved most. The thoughts about the room come whether or not anything moved.

## Settings
"The night" holds difficulty, length, weather, room, light, picture and what makes it easier: a gentle night that
cannot be lost, softer or no lightning, written-down sounds, no shaking. Only what differs from the usual night goes
into a link. "Surprise me" leaves the easier settings alone. Reduced motion starts with slow lightning and no shaking.

## Traps
- Breath added to the buffer that the shafts are smoothed in feeds on itself and turns white: lay it over a copy.
- With two or four greys, raise the contrast before the dither, or the subject drowns in dots.
- On a phone the 3x5 letters are five pixels high, so the words also stand under the picture.
- Time the renderer with `new Function`, not in a `vm` context, which makes it several times slower.
