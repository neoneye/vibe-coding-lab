# Cloud chamber: trails as falling mist

A diffusion cloud chamber on a table in a dark room. The page opens on a busy chamber and
is about one thing: reading a trail and naming what made it.

## Model

- Particles are traced in three dimensions with energy loss from NIST tables (ASTAR, PSTAR,
  ESTAR), Highland scattering, curvature p / qB, Rutherford knock-on electrons and two-body
  decays. Air pressure scales everything.
- A trail shows only inside the cold layer. The layer comes from a one-dimensional profile of
  alcohol vapour and temperature, and Thomson's critical overfullness. One factor (0.27, the
  vapour used up by the drops) is a guess and is named as one.
- Drops grow, drift with a flat flow and fall at the Stokes speed. Up to 295,000 of them live
  on the graphics card, moved by transform feedback; phones get 131,000.
- The original 2D engine is kept whole as the plain view and shares its sliders and sources.

## Picture

- WebGL 2 without a library. Two light strips at the edges light drops, haze and dry ice fog;
  a weak table lamp lights the rest. The black plate mirrors. When the camera rests, frames are
  averaged for smooth edges and lens blur.
- Five places to look from. Four ways of looking: by eye, coloured by particle, a glass plate
  of the 1930s, a negative. A long exposure keeps the brightest value of each pixel.
- Seventeen scenes, six of them discoveries (1911, 1924, 1932, 1933, 1940, 1947) in our own
  drawing, with the source on the caption. On a photographic plate the chamber stands still
  once the trail has formed, until the next exposure.
- Resolution goes down when frames are late, and further while the camera moves.
- Without WebGL 2 or half-float targets the page is the plain view, and what does not apply
  is hidden. `?look=nogl` shows that.

## Decisions

- Muons are steered along the plate by default, otherwise nearly all leave a short dash. The
  slider and the scene "Empty room" show the real angles and the real rate.
- The coil above the chamber is left out, since nobody could see past it.
- Sources are sealed objects on a plate. The page gives no instructions for getting or
  handling them.
- Rates of rare events are far above life, and the page says so.

## Tests

`node cloud-chamber/test.mjs` runs the 2D engine's tests and checks of the physics: alpha
ranges against NIST, 63 MeV in 1.5 T, knock-on rate, critical overfullness of water and the
height of the layer at three plate temperatures.
