# Tin foil: things made of foil, in a room

The page has two views. "Plain, flat sheet" is a height map seen from above. "In a room" is a
camera at a table, with the sheet or a thing wrapped in, folded from or made of foil. `V`
switches between them.

## What is simulated

- **Light:** each lamp and each foil is a spectrum (tables in `shared-code`). They are
  multiplied and turned into colour per pair, for 32 angles, so the room view and the plain view
  give the same metal colours. Coloured things on the table have pigment spectra too.
- **Holographic foil:** the grating equation, d(sin a + sin b) = m x wavelength, with the
  spectrum of the lamp. The groove density is a slider. The patches are drawn, not measured.
- **Film foil:** two-beam interference in a thin clear film. The thickness is a choice.
- **Creases:** the lower envelope of random planes in space, in four sizes, laid over the shape.
  It looks like crumpled foil; it is not a simulation of folding.
- **Shapes:** each is a surface P(u, v) baked on the graphics card into position, normal and mask
  textures. Pleats, twist and seams are written by hand.
- **Room:** painted by a shader into a cube map, which the foil mirrors. It is not a real place.
  The other things on the table are ellipsoids and cylinders, traced one by one, so foil mirrors
  them at the right position.

## Writing

Only the flat sheet can carry text, so "Write in foil" stands above the scenes and goes there: with
the first letter a smooth sheet of the same foil takes the place of whatever is on the table, seen
from higher up and lit by a low lamp. Table, room and small things stay. A switch chooses pressed in
or under the foil, a button leads back to what was there, and the two lists with font, size and
depth follow below. On a sheet scene the field changes that scene's own text and nothing else.

## How the picture is made

- A still picture is the average of 64, each with its own offset inside the pixel, point on the
  lens and point on the lamp. That gives smooth edges, depth of field and soft shadows.
- In motion one picture is drawn, at a lower resolution chosen from the measured frame time and
  without offsets, so the same angle always gives the same picture.
- Candle light is kept in two separate layers, flame to the left and to the right. Flicker only
  mixes them, so a finished picture can flicker without being drawn again.
- When 64 are done and no candle burns or steam rises, nothing is drawn.

## Traps

- The vertex shader's normal texture needs a unit of its own even when it is not used, or two
  samplers of different types share unit 0 and nothing is drawn.
- `readPixels` or saving needs a forced final pass: the picture on screen may be skipped.
- Rays that stay above the low things on the table skip them. Order the list with tall ones first.

## If the room view cannot run

Without WebGL2 (or when the room shaders fail) the page stays in the plain view and hides the room
controls. `?noroom` forces that. `?look=plain`, `?preset=` and `?selftest` also work.
