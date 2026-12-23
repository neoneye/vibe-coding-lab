# The Pythagorean Cup by lamplight

One hydraulic model, two pictures of it: a ray-marched cup on a table (WebGL2) and a flat
section drawing (SVG). The drawing is an inset beside the lit cup, and the whole page when
the plain look is chosen (`V`), or when WebGL2 with float targets is missing.

## Model (`shared-code`, tested by `node pythagorean-cup/test.mjs`)

- Bowl, ring and tube as communicating volumes, for five bowl shapes. A weir starts the
  flow at the crest, a siphon runs once the bore has filled, and air at the intake holes ends it.
- Friction in the tube: Poiseuille when laminar, Blasius when turbulent. A viscous drink
  creeps over the crest as a film. Mercury does not wet clay and stands above the line first.
- Density, viscosity, surface tension and vapour pressure per drink; gravity and air
  pressure per place. If the pressure at the crest falls below the vapour pressure, the rope parts.
- Lean changes the effective heights of crest, holes and outlet.
- Banquet: up to five copies of the cup and guests who each stop the jug at their own level.

## Picture

- The cup is a solid of revolution: its section is baked into a distance texture, then holes
  and the cutting plane are taken out of it. Light bends by Snell's law at air, glass and
  drink, and is absorbed along its way. The skeleton is baked into a 3D distance texture.
- Lamps light the cloth through a separate light map. Glass cups add photon-traced caustics.
- The stain spreads on a grid, fed with the volume that left the cup.
- Still pictures refine over 40 frames and then stop drawing. Moving ones lower the
  resolution (down to 0.3) to keep pace.
- Rays are tested against bounding boxes first, so only nearby objects are marched.
- No `backdrop-filter` on the panels: blurring an animated canvas costs Firefox most of its frame rate.

## Guessed or chosen by eye

Garum and hemlock tea (all numbers), drink colours, wicking speed, small waves, splashes and
bubbles, the guests. The cohesion that can hold a siphon together in a vacuum is left out.
The slug that primes the tube fills it at the overflow rate.

## Address parameters

`?play`, `?banquet=1`, `?step=N`, `?reveal=NN`, `?shot=name`, `?look=plain`, `?nosave`, and
`?c=…` from "Copy link".
