# Prime Lab 1: numbers as columns of light

The page draws the natural numbers along one line and compares two views of the same
stretch, one above the line and one below. The light view turns every mark into a lamp.

## Views

- **Split**: a sea at night, a sky or plain darkness. The top half stands above the water
  and is mirrored in it, the bottom half hangs below the surface.
- **Avenue**: the same two halves as the two sides of a wet street, to walk along.
- **visualization1**: divisors in a plane where both axes share one scale.
- **Plain drawing** (`V`): flat bars and dots. Also what shows without WebGL 2 with
  half-float targets, or when the graphics context is lost.

## How it is drawn

One renderer decides every mark in device pixels. Plain: it fills rectangles on the 2D
canvas. Light: the same rectangles go into a buffer of 12-byte marks and are drawn as
instances into a half-float target, followed by a bloom pyramid and a full-screen shader
for sky, water and street. Text stays on the 2D canvas on top.

The marks and the bloom are redone only when something changed. The surroundings run at
about 30 pictures a second, and stand still with "reduce motion". The resolution drops to
half in steps when a machine is slow.

## What the light means

- Bars: a non-prime with d divisors is lit to 0.16 + 0.84·(1 − e^(−(d−2)/5)) of the height,
  a prime with gap g to the next one to 0.16 + 0.84·(1 − e^(−g/7)). The constants are
  chosen for a good spread, nothing more. A slider turns the effect off.
- Colour: smallest prime factor, prime or not, or number of divisors, with a legend.
- The angler anchors over the longest stretch without a prime in view. The rest of the
  scenery is decoration.

## Modes, exhibits, posters

24 modes in the `MODES` table. Five of them are Totient φ, Largest factor, Divisor count,
Prime gaps and Collatz steps. 14 exhibits set range, modes and light together. A poster is
the same view drawn again at its own size, in four sizes. Share puts the view in the address.

## Tests

`node prime-lab1/test.mjs` runs the unit tests and compares 41 recorded fingerprints: the
number functions and the marks of twenty modes (visualization1 included) over hundreds to
thousands of numbers. It also checks that exhibits name existing modes and that Collatz
paths below 50 million stay inside the exact integers.
