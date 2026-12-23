# Napier's bones and the slide rule: a desk by candlelight

Three instruments of the 1600s on one desk: ten rods and a root plate, two sliding rulers, and
the brass Circles of Proportion. The visitor works the same sum on each and compares.

## Rules for the picture

- The numbers must be readable at all times. Light, wear and tarnish stop before they hide a
  figure, and the panel below the desk repeats the reading as flat drawing.
- One unit is one centimetre. The candle fades less with distance than a real one, so the far end
  of a ruler can still be read. The page says so.
- Nothing turns by itself. The candle moves to the instrument you look at, unless that is off.
- "Plain" (key V) is the same desk in even light. It is also what a browser without half-float
  render targets gets, with the room settings hidden.

## What can be done

- Multiply, divide and take square roots on all three instruments. On the rods this is a story in
  steps, with bands, carries and remainders. The other two set themselves up.
- Cut a scale from a table of logarithms, race a clerk, find four misprints in a printed table.
- The hinge between the brass arms has friction. Below full grip the second arm lags.
- Reading glass (a second camera, not an enlarged picture) and an optional cursor.

## Sourced, simplified, guessed

- Sourced: rod faces (Glaisher's list), scales and size of the disc (a museum's description of an
  Allen disc), the dates in the history, division and roots on the rods.
- Simplified: friction, the order in which the marks are cut.
- Guessed: seconds per act in the race, the room, the letters, the printed page.

## How it is drawn

- three.js. Nearly all surfaces share one shader with branches, so it is compiled once. Separate
  shaders took over ten seconds to start.
- Soft shadows: a fixed set of samples finds what blocks the light, then blurs by its distance.
  Five outer samples decide whether the other eleven are needed. No noise in time, so a moving
  camera gives a steady picture.
- Lamps that are off skip both shadow and shading. This and the five samples took a frame from
  about 35 to 15 ms at 1440x900, density 2, along with a cap of 2.2 million pixels.
- The resolution falls to 55 % at the lowest when frames are slow. An idle desk draws 30 frames a
  second for the flame, and 15 after a minute.
- Skull and mouse are distance functions turned into meshes after the first picture is shown.

## Tests

`node napiers-bones-and-slide-rule/test.mjs` covers the rods, scales, stories, race, misprints and
hinge. They need no browser.
