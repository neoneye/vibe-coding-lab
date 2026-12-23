# Spider: dew and dread

Spiders seen from much too close: fur, wet eyes, silk with dew, and the places where people
meet them. "Plain" shows the same animals as simple shapes on flat ground; `V` toggles. The
model of walking, jumping, courting and web building is the same in both looks.

## Parts

- **SpiderCore** (`shared-code`): gait, hydraulics, jumps, threat, courtship, and an orb web
  built in the true order (bridge, Y, frame and radii, auxiliary spiral, capture spiral). Also
  the species, the parameters, and the packing of settings into a link.
- **NightForest**: the shared picture engine from `centipede/` (mist, depth of field, bloom,
  fish-eye), with an opening for a page's own places, and for a lamp close to the lens.
- **Animal**: skin, jointed legs, up to about 30,000 hairs as camera-facing ribbons, eyes.
- **Sets**: bath, cellar, bedside; moss and autumn leaves come from NightForest.
- **Web**: threads as instanced ribbons that grow and sway, dew as small lenses.

## Decisions

- It opens on a garden spider in a dewy web before the moon. Centipedes keep the forest floor.
- Web mode has a world of its own (an upright plane), so the place is not used there, and its
  sliders are hidden.
- Room sets are scaled to the spider like the rest of the scene: right for a house spider. The
  scale bar gives real sizes.
- Hairs have a least width in pixels, so that they stay fine without flickering.
- The camera stays inside rooms. If frames are slow, fewer pixels are drawn, down to half. A
  paused picture is not redrawn. Without half-float textures, or if a shader fails: Plain.

## Sourced, simplified and guessed

- Sourced: sizes of the species, *Maratus* courtship (Girard et al. 2011), webs on drugs (Witt;
  Noever et al. 1995, not peer reviewed), fluorescence (Andrews et al. 2007), eyeshine.
- Simplified: one interference layer for blues and greens, the retina tube of jumping spiders
  as a dark patch, threads drawn thicker than life, webs that sway but don't carry forces.
- Guessed: fluorescent colours per species, dances of kinds nobody has studied, strength of
  the drug effects, number of radii and size of the web per kind.

## Checks

`node spider/test.mjs` runs the core tests. `?selftest` presses every control and tries every
species in every mode; in the close-up it compares the picture with and without the animal.
