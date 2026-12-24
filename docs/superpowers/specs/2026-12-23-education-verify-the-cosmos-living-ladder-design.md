# Verify the Cosmos: the living ladder

An explainer about nine measurements. Texts, numbers, calculators and sources are the
substance; the pictures show the same data and can be touched.

## Two looks

- **Lit** (default): a full-width opening picture of the distance ladder, nine scenes at
  the head of the chapters, and the six experiments drawn in 3D. Night or paper page.
- **Plain** (`V`, the button in the bar, `?look=plain`, or no WebGL 2): text, flat figures
  and 2D experiments. The simulation state is shared, so switching keeps it.

Look, tone, detail and motion are kept in `localStorage` under `verify-cosmos`.

## Drawing

- One WebGL 2 canvas visits the picture that is most visible or under the pointer. The
  others show a 2D copy of their last frame. Nothing is drawn off screen, and a picture
  that does not move is drawn once.
- `space`: up to ten analytic spheres with baked planet maps, eclipse shadows between
  them, stars, then glass triangles and glowing lines hidden behind the spheres.
- Full-screen shaders: Sun with Venus, Moon in the umbra, Mars in the eyepiece, well and
  gnomon, lab balance, Cavendish's shed, Fizeau's wheel.
- Text is HTML above the canvas. Resolution follows the frame time (0.5 to 1).

## Model

New functions in the shared code, with tests: Sun direction and day length, light reaching
the bottom of a well, Jupiter's distance and light time, the 1769 transit (chord, duration,
distance from two durations), Mars oppositions, diffraction limit, two torsion balances.
Every scene can send its reading to the calculator of its chapter.

## Sourced and guessed

- Sourced: latitudes and tilt of 240 BC, contact times of 1769, dimensions of Cavendish's
  balance, orbital elements, coastlines (Natural Earth, public domain).
- Guessed or invented: buildings, strata, sunspots, clouds, craters, stars outside the
  star map, starting places of Jupiter's moons, the carpentry of the shed.
- Not to scale: the opening, Rømer's scene and the Moon's distance in chapter 6. The page
  says so beside each.

## Text corrections

Herschel's flattening of Mars, 1/16, was ten times too large, not five. Snell used
triangulation, which Gemma Frisius had described before him. Hutton drew some of the first contour lines on
land. The footer lists what was checked and what rests on second-hand mentions.
