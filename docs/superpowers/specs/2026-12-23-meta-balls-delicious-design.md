# Metaballs: blobs you want to touch

**Goal.** Show what a metaball is, and make it good enough to eat: real light, a dozen materials, motion with weight, and the field itself cut open.

## What is on the page

- **Materials (12):** mercury, liquid gold, ferrofluid, honey, jelly, lamp wax, soap film, glass, slime, sea creature, molten metal, enamel.
- **Motion (9):** four shapes at rest, two balls, orbit, weightless liquid, puddle, dripping tap, lava lamp, letters in jelly, swimmer. Blobs can be dragged and flung.
- **Field:** four falloffs (Blinn, Wyvill, inverse square, exponential), threshold, reach, blend exponent, a section plane with contour lines, a chart of two balls on a line, and the field value under the pointer.
- **Places (7):** studio, sunset, lounge, kitchen, neon street, foundry, sea floor.
- 14 presets, surprise, PNG, share link. `V` shows the plain drawing: four shapes, one shader, no surroundings. It is also what a browser without WebGL2 or float textures gets.

## How it is drawn

1. Every frame all balls (up to 128) are summed into four 3D textures: distance-like value and normal, colour and heat, surface settings, nearest core. Rays march through the textures, so a picture costs about the same for 4 balls as for 80.
2. The sum F becomes a length with the inverse of the falloff: `R · (inv(F) − inv(threshold))`. Beside a big ball this overstates the way to a small one, so it is held below the distance to the nearest bare ball. Without that, thin arms vanish.
3. Surroundings are painted into two cube maps, with lamps (reflections) and without (looking straight at them).
4. Resolution drops when frames come late and rises slowly, never during a drag. At rest the picture refines over 24 frames, then drawing stops.
5. Every bounce and refraction carries the width of its pixel along and reads a copy of the room blurred that much. Without that, lamps squeezed into a rim show up as loose white dots while things move.

## Physics

- Liquids are particles after Clavet, Beaudoin and Poulin (2005): double density relaxation, plus viscosity.
- Lava lamp: wax takes heat from the bulb at the bottom and loses it higher up; its density follows its temperature.
- Letters: springs between neighbours after the cutters are lifted. Firm jelly is also pulled back to its shape, or an F would always fall over.
- Orbit: each ball is pulled by the big one only.

## Sourced, and not

- Looked up: Blinn 1982, Wyvill's polynomial (1986), Ricci's blend (1973), Clavet et al. 2005, the lava lamp of 1963.
- Chosen by eye: every physical number, the ferrofluid spikes (an even pattern of cones, not a magnetic calculation), the film thickness pattern, the scattering, the animal.

## Tests

`node meta-balls/test.mjs`: falloffs and inverses, blending, picking, pieces, mould and letters, orbit energy, the lamp warm and cold, every preset for 12 seconds, share links, surprise, and that the opening preset nearly always shows necks between its blobs.
