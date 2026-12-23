# Monte Carlo π: chance on a casino table

`monte-carlo-pi/index.html`, one file, raw WebGL2, no libraries.

## What it shows

Five experiments, one estimate of π each, counted when a point lands:

- **Rain**: points on a square table with a dish of one of eleven shapes.
- **Needles**: Buffon's needles on floorboards, any length, straight or bent.
- **Cube**: a ball in a cube, with RANDU's 15 planes to look along.
- **Jars**: the ball's share of the cube in 1 to 20 dimensions.
- **Bell**: many whole runs, one marble each, against the curve chance predicts.

Eight number sources: random, Sobol, Halton, golden steps, RANDU, a tiny generator,
the middle square, and a player who aims. Charts: error, estimate, the price of a digit,
and a race between sources.

`V` switches to the plain flat page, which is also the fallback without WebGL2.

## Decisions

- Logic is in `shared-code` and tested by `test.mjs`: areas, crossings, sources, spreads.
- Even points are described by what was measured: for a curved edge the error falls about
  as n^(-3/4), not as 1/n. A test holds the slope.
- The number lamps show wrong digits in red. "Off by" stands beside what chance alone
  would give, so a lucky estimate can be recognised as luck.
- "Throw like Lazzarini" stops at the first 355/113, and says so. After 100 lots without
  luck it starts again and counts the attempt.
- Landed points are stamped into a 2048 x 2048 texture (normal, height, code), so the
  cost of a picture does not grow with the number of points.
- The relief shows where more points fell than their fair share. It is exaggerated.
- The room is painted once into a panorama. Reflections use it with a box correction.
- Resolution follows the frame time. A paused, still picture is not drawn again.
- After a lost WebGL context everything is built again and the points are stamped again.

## Simplified or invented

Falling things follow a plain fall without air, and do not collide or roll. Positions are
drawn before the fall. The four places, the dart player's wage and his aim are invented.
