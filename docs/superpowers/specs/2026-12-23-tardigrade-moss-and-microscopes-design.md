# Tardigrade: moss, eight microscopes, eggs and a spacecraft

`tardigrade/index.html`. The model of the animal (gait, spine, moulting, tun, survival tests)
is described in `2026-12-06-tardigrade-design.md`. This note covers how it is drawn and where it lives.

## Two ways of drawing

- **Detailed** (default) and **Plain drawing** (checkbox, key V, `?style=plain`). `?rich=0`, or a
  browser without float render targets, gives the plain one only.
- Both read the same `lab`. One WebGL renderer, two scenes that never mix.

## The detailed picture

- Skin: a distance field of trunk, folds, plates, legs and mouth cone at rest, meshed once with surface
  nets (`skinMesh`, tested closed), then bent on the graphics card by the 25 spine frames and eight leg
  curves, read from a small float texture. One row per animal, so a crowd is one draw call.
- The body is clear: organs and ground are drawn first, then the body bends and tints that picture,
  using its measured thickness (front minus back depth).
- Light modes share one function, `optics()`: absorption, edge, scatter, retardation, fluorescence and
  slope. Dark field, DIC, crossed polars, bright field and fluorescence differ only in how they mix them.
- Then haze with light shafts, depth of field, glow, tone mapping.
- Things between the camera and the animal shrink away, and algal threads give way to the hero.
- Resolution drops when frames take over 21 ms and returns later, never during a drag. A paused or
  hidden picture is not redrawn.

## Places, neighbours, views

- Places: agar, gel, slide, sand, moss leaf, moss cushion, meltwater hole, outside a spacecraft. The last
  has no water: animals start as tuns, and "Bring them in, add water" moves them to their own place.
- Rotifers and nematodes are simple walkers that keep out of the animals. They are scenery.
- Ten ready-made views and "Surprise me". Every setting is in the link that "Copy link" makes.

## Sourced and guessed

- Sourced: sizes, gait, survival numbers, the tun (papers on the page); cones on *Paramacrobiotus* eggs
  (published species descriptions); tardigrades and rotifers in cryoconite holes; dried tuns on FOTON-M3.
- Guessed: all light, dyes and interference colours, the moss and sand, numbers of neighbours, the other
  egg shells, and speed doubling per 10 °C of water temperature.

## Tests

`node tardigrade/test.mjs`: also a closed skin for every species, the skin following the skeleton, the tun,
neighbours staying out of bodies, settings and views, revival from space, egg shells. `?selftest` presses
every control in the browser.
