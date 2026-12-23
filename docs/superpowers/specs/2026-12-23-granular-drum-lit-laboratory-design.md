# Granular drum: a lit laboratory and a solver for every browser

The page turns a thin drum of up to 80 000 beads and shows how avalanches sort them by size. It has two looks:
the **lit picture**, a photographed drum on rollers, and the **plain drawing**. `V` switches between them. A
browser without WebGL 2 float targets gets the plain drawing only.

## Model

- `DrumCore` in the shared code is the reference, in JavaScript and 64-bit floats. WebGPU and WebGL 2 solve the
  same equations; `__drum.crossCheck(steps, settle, kind)` runs either beside it and returns the largest difference.
- The WebGL 2 solver draws two passes per step: contacts, then beads. JavaScript makes the list of neighbours,
  once for at most 100 steps, from the positions read back after the last batch.
- **The list must not miss a pair.** A missed pair overlaps deeply before the next list, is thrown apart, and the
  drum stops sorting. So fast beads look several cells around, and a bead at rest counts as moving at half the
  speed of the fastest one near it. Two tests guard this.
- Weight, uneven sizes, stickiness, the shaker table and the drives are part of all three solvers.
- Order of choice: WebGPU, WebGL 2, JavaScript with 2 500 beads. `?solver=`, `?cpu`, `?nogpu`, `?nogl` force one.

## Picture

- One WebGL 2 renderer serves all solvers. Beads are spheres drawn on flat quads into position, normal and
  colour textures; light, shadow, occlusion, glass, lens blur, glow and tone follow in separate passes.
- Glass beads bend the view of the previous picture, so neighbours show through upside down.
- The drum is always a round disc with the shape cut out of it, so that it can turn on rollers.
- Reflections come from a small procedural room, one for each place. In the studio the backdrop has a colour.
- At rest 40 pictures with a shifted pixel grid are averaged. Then drawing stops.
- Nothing turns the camera by itself.

## Speed

- `Pace` follows the time between pictures. Late pictures lower the steps per batch first and the resolution second.

## Decisions

- The page opens on a stored state: the first drum after four turns, made by this model, 16 bits per coordinate.
  *Refill* starts from mixed beads. The page says so.
- The look of a bead never sets its weight. Heat, sound and the room are dressing, and the page says that too.
- Presets hold model, colours, materials and light. A link stores only what differs from its preset.
- The motor's note and the engraving are the only jokes.
