# Leopard pattern generator

A standalone page that grows big-cat coat patterns with a Turing
reaction–diffusion model. Leopards are thought to get their rosettes in two
stages:

- **As a cub,** two chemicals settle into solid spots, called flecks.
- **As the animal grows,** three parameters change in turn. The spots open
  into rings, and the rings break into rosettes.

The coat is shown where it belongs: on the animal, as 330,000 hairs that catch
the light and move in the wind. Below it is the chemistry: the tile, the
timeline and the dispersion curve. The page also has an instant procedural
mode. Every pattern tiles seamlessly, and the tile can be exported as a PNG at
up to 4096 px.

Open `index.html` in a browser. The animal needs WebGL2 with float render
targets; without them the page shows the plain look. Only the plain look's 3D
preview loads anything from outside (three.js, from jsDelivr).

## The animal

- **Ten cats:** leopard, jaguar, cheetah, snow leopard, clouded leopard, ocelot,
  serval, king cheetah, black panther with ghost rosettes, and custom.
- **Your own pattern:** the *Pattern* group beside the animal has the sliders of
  the equations (δ, r₂, D, pigment threshold, tint in the rings, size of the
  marks, grid) or, in the fast mode, of the drawn rosettes. In the Turing mode
  the animal keeps its coat until the new one has grown, with a sign that shows
  how far it is. *Undo my changes* goes back to the species' own numbers.
- **Animal or sphere:** the same coat on a furry ball, to judge the pattern
  without a body.
- **Five places:** a kopje at sunset, a snow ridge, a rainforest, a studio, and
  a living room with a leopard-print sofa. Ten ready-made moments and
  *Surprise me* combine them.
- **Growing up:** drag the time slider, or press Restart, to watch the coat and
  the body change together from newborn to adult.
- **The pointer:** look, stroke the fur, paint pigment or erase it. Painted
  pigment goes into the running simulation.
- **About 55 sliders:** marks, melanism, hair length, density, tufts, curl,
  undercoat, sheen, wetness, age, mood, sun, moon, torch, eyeshine, wind, haze
  and the lens.
- **Keeping it:** the settings survive a reload. *Copy link* puts them in the
  address, with your own pattern numbers. *Save picture* writes a PNG without the
  controls, and *Save tile* the seamless square.
- **Keys:** 1–7 camera, G grow again, Space pause, R surprise, S save
  the picture, T save the tile, H hide the controls, V plain look.
- **In the address:** `?look=plain`, `?moment=dark`, `?species=ocelot`,
  `?place=snow`, `?view=face`, `?t=230`, `?fallback`.

How it is made: the body is a distance field (rounded cones and ellipsoids)
turned into a mesh in a worker. Hairs are instanced ribbons that look up the
pattern once, at the root. It is drawn in raw WebGL2 with a shadow map, depth
of field and bloom. The resolution follows the frame time and never rises while
the camera moves.

## The chemistry

- **Presets:**
  - leopard and jaguar, which follow the paper's schedules;
  - the others, which are the page's own analogies on the same model;
  - custom, with live sliders for D, δ and r₂.
- **The growth view:** play, pause and step through the simulation. A timeline
  marks the stages and the parameter changes, and a dispersion-curve plot shows
  which spot sizes are growing.
- **The simulation:** paint or erase pigment on the running simulation; choose
  a seed for a reproducible start, a grid of 256, 512 or 1024, and a rosette
  size.
- **Coat rendering:** edit the colours; turn fur shading on or off; add a pale
  belly (which breaks the tiling); set the pigment threshold; check the seams
  in a 2 × 2 view.
- **Fast mode:** procedural rosettes on a torus, with sliders for size, ring
  break-up, thickness, flecks and irregularity.

## The model

R. T. Liu, S. S. Liaw and P. K. Maini, *Two-stage Turing model for generating
pigment patterns on the leopard and the jaguar*, Phys. Rev. E 74, 011914
(2006). The paper uses Barrio et al.'s model:

- ∂u/∂t = Dδ∇²u + αu + v − r₂uv − αr₃uv²
- ∂v/∂t = δ∇²v − αu + βv + r₂uv + αr₃uv²

**Stage 1:** D = 0.45, δ = 6, α = 0.899, β = −0.91, r₂ = 2, r₃ = 3.5.

**Stage 2:**

| | Leopard | Jaguar |
|---|---|---|
| 1 | r₂ goes 2 → 7 | r₂ goes 2 → 7 |
| 2 | δ goes 6 → 3.8 | δ goes 6 → 1.8 |
| 3 | D goes 0.45 → 0.15 | D goes 0.45 → 0.15 |

The page's own choices, which it also lists:

- **The timings,** which the paper does not give. Each parameter changes 10
  time units after the previous one. Slower changes let a barely damped
  uniform oscillation wipe out the rings: at k = 0, Re λ = −0.0055.
- **The start:** noise of ±0.1 around the steady state. The paper's start, in
  [0, 1], sometimes blew up.
- **Periodic boundaries,** so the pattern tiles seamlessly.
- **The numerics:** a 9-point Laplacian and explicit Euler. A low D with a high
  r₂ needs a finer time step; the page cuts it for numbers set by hand.
- **Everything about rendering,** and the animal itself: body shapes, sizes of
  the marks on them, tail bands, the flecks kept on the legs, the spots of the
  face, and the timing of the ageing. They were judged by eye, not measured.

The simulation runs on the GPU as a WebGL2 shader. A copy of the same step in
plain JS is the reference that the tests run.

## Tests

```
node test.mjs
```

The tests run in about half a minute. They check:

- the dispersion relation: the peak is at k = 0.27, as in the paper, and it
  shifts as 1/√δ;
- the 9-point Laplacian and the periodic wrap-around;
- stage 1 gives about the expected number of solid flecks;
- the leopard and jaguar schedules turn the spots into rings and broken rings;
- the simulation stays finite for eight seeds;
- the procedural tile wraps exactly, and its seed is deterministic;
- the timings of all presets, solid spots for the serval, large rings for the
  clouded leopard and bars for the king cheetah;
- the faces: lips, lids, nose and spots, and the differences between the cats;
- your own numbers: they replace the species' at the end of the growth, and
  the start stays the same, and the extreme slider corners tested stay finite;
- the bodies: the mesh lies on the shape, hairs grow from the skin, the same
  seed gives the same fur, and the ground is level under the animal.
