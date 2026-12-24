# Torus shooter: a lit ring on a copper-bar stage

A demo-scene stage from around 1990 with the light of today: a red-and-white enamel ring
tumbles between copper bars over a mirror floor, holes glow like melted rock, and a small
yellow walker lives on the ring while somebody fires at it.

## The game
- Rules, keys, limits and balance are one block of code without a browser (`shared-code`).
  `test.mjs` holds the same rules written out a second time and plays both, shot for shot.
- Everything that changes the rules is an option and off: other surfaces, power-ups, timed
  rounds, scatter, speeds. "Back to the normal rules" puts them right.
- The computer can play either side at three levels. It flies a shot forward to see where
  it lands; the shooter waits for the walker or the hole, the walker steps aside.
- Walking keys pressed and released between two frames still count as a step.

## The surfaces
- A tube round a circle whose cross-section holds 1 to 3 strands and turns on its way round:
  ring, knots, linked rings, Möbius band, square ring, beads, and the figure-eight immersion
  of a Klein bottle. All stay within 0.42 of the circle, so the hole is always the same size.
- The walker stands on exactly the surface that is drawn. Each surface has a safety factor
  for the ray's steps, checked in the tests against a cloud of points.

## The picture
- WebGL 2, one pass per view. Distance function: tube, joined with up to 32 stuck shapes,
  minus up to 32 carved ones. A coarse 3D grid holds a bit for every shape near a cell, so a
  ray asks only those.
- Key light with shadows, light from the place, one mirror bounce, seven kinds of filling
  for the holes. The places are formulas of a direction, so mirrors show them too.
- Glow, softened edges, scan lines or a glass tube, 4096 or 64 colours with a dither, and a
  scroller in the last pass. Sparks are points with a depth test.
- Sharpness drops from 0.8 to 0.5 of the screen's pixels when frames come late, and climbs
  back later.
- `V` shows the plain picture (WebGL 1). It takes over when WebGL 2 or half-float targets
  are missing.

## Decisions
- The opening is a ring with a past, played by two computers. The first key, click or
  button starts a game on a whole ring.
- The walker's lens is 65 degrees in the lit picture and 45 in the plain one. Both players
  look at the same screen, so it hides or reveals nothing.
- A touch on the shooter's picture fires; on the walker's picture a tap fires and a drag
  looks round. Phones get the pictures one above the other, a fire button and four arrows.
- Sound is off until switched on.
- Light, glow and speeds are chosen for the eye, not measured. The page says so.
