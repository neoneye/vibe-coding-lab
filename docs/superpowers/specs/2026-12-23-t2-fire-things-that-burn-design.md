# T2 Fire: things that burn

One page, `t2-fire/index.html`. A burning gas is simulated on the graphics card (WebGL2), and it
lights a scene, heats what stands in it and burns some of it away.

## The fire

- A velocity and pressure grid, and a four times finer grid with heat, fuel, smoke and burn rate.
- Fixed steps of 1/60 s. In slow motion the frames between two steps are made by carrying the
  picture along the wind, so 1/10 speed is still smooth.
- No limits applied to the state in each step, a pilot with a finite rate, and sources that are swept
  along the pointer's path. Clamping and stamping both leave ripples in the flames.

## The scene

- Places and things are flat drawings with height, gloss and depth. Blurred copies of the fire are
  their lamp, so the light has the colour and position of the flames.
- Wet ground mirrors the frame before this one. A ripple never samples below the water line.
- A thing keeps four numbers per cell: heat, what is left, char, burn rate. Burning cells give gas
  back to the simulation; iron only stores heat and glows. Matches and grass are strips that bend
  as they char.
- Sparks are moved on the graphics card by the same wind. Smoke is lit from inside by the fire.

## Settings

- Every setting has a neutral default and `look` defaults to `plain`, so a link that lacks the
  newer settings shows the fire over a flat quote or picture. An empty address opens the Steel hall.
- `V` switches between the lit scene and the plain look. The seven quote-and-picture presets exist
  in both. If the lit scene cannot be set up, the page stays plain and says so (`?nolit` tests it).
- The drawing size falls to half at most when frames take too long. Save PNG uses the full size.

## Simplified or guessed

- Two dimensions: flames do not wrap around things, and depth is only a layer order.
- One fuel gas with one reaction. The fuel buttons are settings chosen by eye.
- Charring speeds, ember brightness and curling are tuned to look right, not measured.
- Salt colours are the usual flame-test colours as screen colours, not computed spectra.

## Checks

`node t2-fire/test.mjs` runs the shared code: settings, links, scenes, step planning, distance
fields, strips and palettes. `window.__fire` steps the page by hand for pictures.
