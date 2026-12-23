# Skin texture: skin through a macro lens

A generator of skin that repeats without a seam. The same patch can be seen flat, as a
texture, or bent into hills, folds, a finger or a ball and photographed from millimetres
away. Everything is drawn in one page with WebGL2 and no libraries.

## How the skin is made

- **Net of fine lines.** A jittered triangular lattice gives primary and secondary lines
  and the small triangles between them. Pores and hairs sit on its crossings, so the
  JavaScript that places them and the shader that draws them share one integer hash.
- **Marks.** Pores, goosebumps, freckles, moles, pimples, warts, spots, sweat and stretch
  marks are stamped into the maps, wrapped at the tile edge.
- **Colour.** 31 wavelengths. Melanin sits in a thin outer layer (Kubelka-Munk), blood in a
  deep scattering layer (Jensen's diffusion formula). A vein is not blue: it removes red.
  Skin tone is one number, the share of melanin, and the ten chips are even lightness steps.
- **Light.** Two highlights with a roughness that follows oil and relief, softened red,
  light through thin parts, and ultraviolet fluorescence for the Wood's lamp.

## Sourced and guessed

Blood absorption (Prahl), melanin and scattering (Jacques) and line depths come from
published numbers. Paleness of the outer layer, carotene, inks and the bruise colours are
set by eye. Sizes of pores, mites and hair are general knowledge. The page says so, and
says that it is no medical tool. Creatures are inventions or sketches.

## Decisions

- Presets spread evenly over light, middle and dark skin, and `test.mjs` checks it.
- Only surfaces. No body parts beyond hand, cheek, lip, arm, elbow, finger and scalp.
- While something moves: one steady sample per pixel with a cheap blur. At rest: 96 samples
  through a real lens opening, and then drawing stops.
- While a slider moves the maps are baked at 1024, and at 2048 when it stops.
- Maps are saved in blocks of 1024 with a margin, so 4096 fits on modest graphics cards.
- The plain drawing (`V`) runs on the processor. It is also what a browser without WebGL2
  or float textures shows.

## Tests

`node skin-texture/test.mjs` covers colour, bruise rates, the lattice, placement of marks,
links, presets, shapes and the plain drawing's own checks.
