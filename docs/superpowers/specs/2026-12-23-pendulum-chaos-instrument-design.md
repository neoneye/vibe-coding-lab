# Pendulum: an instrument for chaos

One page, `pendulum/index.html`, raw WebGL2, no libraries. Seven experiments share one
stage, one set of charts and one clock.

## Experiments

- **Chain:** one to six links, rods or springs, springs in the joints, a support that is
  shaken up and down, sideways or in a circle, or a motor on the first arm.
- **Swarm:** 1 024 to 65 536 double or triple pendulums that start a hair apart, on the
  graphics card. Above 8 192 only a part of them is drawn with rods.
- **Flip map:** two start angles, coloured by the time until an arm goes over the top.
  Click to start from a point, wheel and drag to move about.
- **Wave** and **Coupled:** a row of pendulums, tuned lengths or joined by springs.
- **Foucault:** the bob and the floor in the frame of the Earth, with skittles.
- **Magnets:** a bob over two to seven magnets, with the basins painted on the table.

## Physics

- The chain solves the full equations for point weights on massless links (mass matrix,
  Cholesky). Two links are tested against the textbook formulas. Fourth order Runge-Kutta,
  1 ms steps. Drift of the energy over one minute, relative to the energy that lifts
  everything from hanging to upright: about 4e-9 for two links, 5e-8 for three. Two worse
  integrators can be chosen to see what they do.
- The Lyapunov exponent follows a second pendulum 1e-8 away, pulled back at intervals
  (Benettin). It is an average since the start, so it settles slowly.
- The Poincaré section is taken when the upper arm passes straight down. "Fill" follows 44
  other starts with the same energy.
- The dark middle of the map has too little energy to flip. The tests confirm it by running.
- The wave's lengths are for small swings. Wide swings are slower by the same factor for
  all, so it comes back together, only later.
- The magnets are a common simplified model, softened attraction plus a linear pull home.
  Skittles fall when the bob comes near and do not push back.
- Air drag, friction in bearings and the weight of the arms are left out or folded into one
  damping number. Rooms, colours and the glow are free invention.

## Picture

Light painting: every lamp's path is kept in a float texture and drawn as ribbons,
brighter where the lamp was slow, as on film. Shadow map, mirrored table, bloom and haze.
The resolution falls when frames are late and is never raised during a drag. A paused page
stops drawing.

`V` shows a plain 2D drawing with the angle and length charts. It is also the fallback
without WebGL2 or float textures (`?nogl` forces it) and has only the chain.

## Tests

`node pendulum/test.mjs`: periods, normal modes, energy, Kapitza, exponent, wave, beats,
Foucault, magnets, links and presets. `window.__pend` is the handle for browser tests.
