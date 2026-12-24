# Asphalt: night shift

A drawing program in hot mix, seen from the side of the road at night.

## The model

- 2.4 x 1.6 m in 5 mm cells. Each cell keeps a stack of layers: solids, air voids,
  temperature. The DOM-free part is the `shared-code` block; `test.mjs` runs its tests.
- Tools change only the model. The road-side picture and the plain drawing board read the
  same state, so a drawing can move between them (`V`).
- Material is moved and squeezed by raking and rolling, never created or lost.
- Rain, bitumen content, drum weight, a dry drum, plate, heater, chippings, imprints and
  years of traffic have the right direction. Their sizes are chosen by hand, and the About
  dialog says so.

## The picture

- Raw WebGL2, HDR with 4x multisampling. The mat is a height field at 10 mm with stones
  from a baked tile; loose stones are instances.
- Two lamps and the sky cast shadows. A planar reflection at half size serves the wet road;
  its mip levels stand in for roughness. Lamp light in mist is marched at quarter size.
- Machines are built in code. Their width follows the tool size.
- The render scale follows the frame time between 0.5 (0.6 on a phone) and 0.72. A paused page draws nothing.
- Without WebGL2 or half-float targets (`?nosite` forces it) the plain drawing board is
  used, and what does not apply to it is hidden.

## Decisions

- Pause stops the crew as well as the clock; starting a demo ends the pause.
- Tool size is remembered per tool, because a paver and a paint line differ tenfold.
- Imprints smaller than a few cells are drawn larger (the cat's paws, by half).
- The camera stays where it is put. Only the crew moves by itself.
- Sites are recipes of tool strokes run through the model, not stored pictures.

## Address

`#scene=...` from Copy link, `?look=plain|site`, `?nosite`, `?selftest[&report=]`.
