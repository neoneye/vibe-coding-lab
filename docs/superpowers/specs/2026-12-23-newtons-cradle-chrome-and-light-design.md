# Newton's cradle: chrome, light and the inside of an impact

The page shows a cradle simulated from its contact forces. The picture has two views: a lit
one, traced in WebGL 2, and a plain drawing. `V` switches between them. Without WebGL 2 or
float render targets the page opens in the plain one and hides what belongs to the lit one.

## Lit view

- Rays against exact shapes: spheres, eggs (two half ellipsoids), rods, a rounded slab, a
  plane. Up to five bounces, so the balls mirror each other. No mesh and no library.
- The room is drawn into a cube map for the reflections (with distances, so that near
  things land in the right spot) and into a half-size background. Both are kept until the
  room, the light or the camera changes. A room with movement renews its background in
  four strips, one per picture.
- What the top of the base and a shiny ground mirror is traced for each pixel in a pass of
  its own, coarser while the camera turns.
- Every ray carries its width through the bounces. Lines are never drawn thinner than that
  width, they fade instead, and a chrome rod takes four samples across.
- The height of the Moon's ground is stored once in a log-polar texture.
- The resolution follows the frame rate, between 0.5 and about 0.8 at double density. When
  everything stands still, 14 shifted pictures are averaged and drawing stops.
- Seven places. Five of them bring a cradle of their own, unless that is switched off.

## Slow motion

"Watch one impact" moves the camera in and slows time as the next contact comes closer, to
about 1/17 000. The balls turn clear and show stress as colour bands: the solution for a
flat disc under point loads, between crossed polarisers. Rings of sound grow at the true
speed for the medium. Brightness and the number of bands are chosen by eye.

## Model

- Magnets are point dipoles along the row, exact for evenly magnetised balls. The row first
  settles, since outer magnets are pushed from one side only.
- `rescale` multiplies lengths and keeps materials and gravity. String stiffness grows with
  the square, like a cross-section.
- An egg cracks when the force on it passes its own limit (the setting, give or take 12 %).
  It loses three quarters of its contents, and the energy that leaves is in the ledger.
- Contact losses are kept per ball and per contact for "Warmest ball" and the red glow.

## Sourced and guessed

Sourced: the 1987 index figures, average breaking force of eggs (32 to 36 N), speeds of
sound, lunar gravity. Guessed: stiffness and bounce of a shell, friction of the slings,
bounce of the added materials, all furniture.

## Tests

`node newtons-cradle/test.mjs` covers the ledger of all demonstrations, magnets (energy
kept, never touching, symmetric rest), scaling, eggs below and above their limit, heat,
sound pulses and every material.
