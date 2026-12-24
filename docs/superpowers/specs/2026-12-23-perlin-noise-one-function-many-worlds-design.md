# Perlin noise: one function, many worlds

One noise function shown as nine worlds, taken apart in two explaining views, and made
into seamless tiles. Single page, raw WebGL2, no libraries.

## Views

- Worlds: land, organic, clouds, planet, sea, fire, marble, wood, flow. A divider shows the bare
  field on the left of the same picture.
- Explained: "How it works" (lattice, arrows, tilted planes, fade curve, one sample with
  its numbers) and "Octaves" (sheets that add up, a needle with the numbers of each).
- Tile maker: the fixed-point engine with 128 to 2048 pixels, colour, 16-bit height and
  normal map, a program to copy, and a comparison with the graphics card.
- `V` is the plain tile page. It is also what a browser without WebGL2 gets (`?nogl`).

## Organic: the chain of operations

- A row of up to 12 steps. The step "Add up the octaves" stands in it: steps before it
  are done to every octave, steps after it to the sum. Each has a small picture.
- `OPS` in the shared code holds every step in JavaScript and GLSL. The four modes of the
  tile maker as chains give the engine's sums bit for bit; a test checks that.
- The result is baked once per change, into a cube map round a body (traced inwards from
  outside, so a body must be star-shaped) or a 1024 tile. The normals come from the baked
  positions, so the chain runs once per texel. Nothing is drawn while nothing changes.
- Flesh: red light uses blurred normals, blue the sharp ones; red never gets less than
  blue, or rainbows appear. Vessels are zero lines of two more sums.
- "Surprise me" and "Random" draw from recipes and palettes, and `lively()` turns down
  flat, cut-off, blurred and grainy results.
- The worlds have Sinus, Absolute + Sinus, a gain below zero, amplify and gamma too.

## Noise

- `PerlinEngine` (16.16 fixed point) is untouched; hashes in the tests pin its octaves.
- `FIXED_GLSL` makes the same octaves in 32-bit integers. The tile maker uses it only
  after a sample in the browser agreed bit for bit, else JavaScript does the work.
- The worlds use a floating-point twin with the same table and directions, in JavaScript
  and GLSL. Free axes wrap at 3 x 65536: a multiple of 3, or simplex comes apart.
- Seamless in x and y: every octave gets a whole number of cells. Time is one more axis;
  simplex turns its gradients instead (flow noise).

## Drawing

- Scenes go to a half-float target, then bloom, tone curve and the divider. The scale
  drops from 1 to 0.5 when frames take too long. Views without motion stop drawing.
- Rain runs in a worker made from a Blob, in steps of 24 000 drops, and conserves soil.
- While the time axis moves, volumes are filled a quarter per frame and swapped, the land
  is worked out every third frame and the planet uses smaller maps.
- Ray-marching a shape twisted around an axis needs smaller steps near that axis;
  overshooting showed up as fine lines in the shadow.

## Code

The `shared-code` block holds the engine, float noise, rain, PNG writer and exports;
`node perlin-noise/test.mjs` runs it. In the page, each view is an object with `params`,
`presets`, `bake` and `draw`; panel, links, storage and "Surprise me" read the lists.
Links hold only what differs from the defaults: `#land,sun=12,seed=5`.
`window.__noise` is a handle for scripts.
