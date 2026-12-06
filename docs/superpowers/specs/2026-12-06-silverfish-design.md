# Silverfish: design notes

- **Date:** 2026-12-06.
- **Directory:** `silverfish/`. It holds a single `index.html`, plus `test.mjs` and `screenshot1.jpg`.
- **Sister pages:** `centipede/`, `spider/`, `snake/` (same layout, species cards, low fish-eye camera, kinematic core in `<script id="shared-code">` tested by `node test.mjs`).

## What the owner asked for

- "a 3d simulator for these insects that kind of scares me, with lots of parameters", like `queen-clothing/` and `shoggoth/`.
- "keep it grounded in reality, but also show close up what these animals look like."
- "Potential use can be in a computer game where the scare effect is important."
- "I'm not sure if there are more animals in that family", with links to *Silverfish* and *Ctenolepisma longicaudatum* on Wikipedia.
- Asked which way to go (one close-up animal or also a crowd scene), the owner said "Just dive in". Everything below that is not quoted is my call.

## As built (my calls)

- **Animals.** Seven Zygentoma plus one look-alike: common silverfish, grey/paper silverfish, four-lined silverfish, firebrat, *Tricholepidion gertschi* (scaleless "living fossil", ocelli), a blind cave nicoletiid (*Coletinia*), the ant-nest silverfish *Atelura formicaria*, and the shore bristletail *Petrobius maritimus* (Archaeognatha), tagged "bristletail" and the only one that jumps. Facts are from the Wikipedia pages for each (read 2026-12-06). *Atelura* proportions and size are my estimate (its page is a stub). Speeds are estimates; no measured running speeds were found.
- **Body.** A chain of 14 plates (head, 3 thorax, 10 abdomen), follow-the-leader with a side-bend limit per joint, and a travelling-wave wriggle along the abdomen when running. Plates are superellipse rings that overlap backwards like roof tiles; each plate's front blends to the size of the plate in front so the outline is smooth. Scales are a procedural ribbed-shingle texture in real millimetres, with iridescence and metalness for the silver sheen.
- **Legs.** Six legs on alternating tripods with planted feet, a flat coxa and flattened femur, spines and tarsal claws.
- **Appendages.** Antennae, palps and the three tails are curves with a wavering sweep. They are drawn as instanced ringed links with bristle whorls, kept above the ground and under covers.
- **Behaviour.** Four modes. **Explore** is stop and go. **Dart and freeze** is escape speed with zigzags. **Hide** runs under the nearest cover the animal fits under, where fitting means the gap is taller than the tallest segment. **Jump** works for bristletails only: an abdomen snap, then a ballistic flight aimed to land inside the room; silverfish dart instead.
- **Light.** The light button works as a light switch. Turning it on sends photophobic animals to hide, which triggers the infestation scatter. Turning it off brings them out again after random delays.
- **Crowd.** "How many" runs up to 200 animals, all instanced. Every animal runs the full simulation: separation steering, and at most 3 substeps for animals other than the one the camera follows.
- **Places.** Bathroom tiles under a bath mat, an old book page (pseudo-text, foxing, grazing marks) under a closed book, floorboards with plank gaps under a loose board, bark and litter under bark, a rocky shore (lichen, barnacles) under a flat stone, and a cave floor. The gap under the cover is a slider, and the default is 1.5 × body height.
- **View.** Cameras: face to face, low by the head, whole animal, from above, from behind, the whole room, and free orbit. The camera keeps line of sight over stones and covers and swaps sides away from a cover. There is a BokehPass macro depth of field and a fish-eye post pass.
- **Reference shapes** (owner request, 2026-12-06: the wide view read as stretched). Small matte cubes and blue spheres of a round size near 0.13 × body length (1 mm for *Lepisma*) are scattered on the ground, with some at twice that size. They are solid: they are part of the height the body, feet and appendages rest on, animals steer round them, and antennae bend up along a cube's side. The ground mesh uses `terrain()` (without props), so the shapes don't raise tents in it. The scale bar names their sizes. There is a View checkbox, `?props=0` to turn them off, and they are on by default.
- **Extras.** **Moult** leaves a translucent cast skin, at most three at a time. **Save 3D model (.glb)** exports the followed animal in its current pose via GLTFExporter, for game use. **Save image** is also available.
- **Not built.** Courtship (described in text only), climbing walls, and the bath-trap scene (described in text only).

## Testing

- `node silverfish/test.mjs` runs 17 core tests: ranges, sizes, tripods, IK, duty factor, no foot sliding, reach, chain spacing and bend limit, ground and cover clearance, hiding, too-low cover, light scatter with 40 animals, bristletail ballistics, silverfish not jumping, appendage length and ground, and no NaN in any preset, mode or scene.
- `?selftest[&report=URL]` presses every control, runs every species in every mode, scatters a 60-animal crowd with the light, makes a bristletail jump and reruns the core tests. It passes in headless Chrome and Firefox.
- URL parameters for shots: `species`, `mode`, `cam`, `n`, `light=0`, `scene`, `t` (seconds to pre-run), `dof=0`, `fish`, `zoom`, `seed`. The `__sf.shot(w, h)` helper renders at a fixed size.
