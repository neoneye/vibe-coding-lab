# Centipede: the night forest

The animals walk through a rainforest floor at night, filmed with a macro lens. "Plain" shows
the same animals as simple shapes on flat ground; `V` toggles between the two. The walking,
coiling and climbing model is the same in both and knows nothing about the picture.

## Parts

- **NightForest** (`<script id="night-forest">`): the setting, with no knowledge of centipedes.
  It needs only three.js and the renderer, and can be copied into another page whole. Its header
  comment has the calls: `create`, `setWorld`, `setUnit`, `set`, `beginPress/press/endPress`,
  `update`, `render`, `resize`, `material`, `shadowMaterial`, `dispose`.
- **The film animal** (page script): plates, head, beads and jointed limbs with a chitin material:
  relief, pattern, thin-film interference, light through thin parts, beads of water, own light
  and fluorescence.
- **Core** (`shared-code`): also holds the parameters of the skin, so that links, species and
  tests cover them, and steers animals round mushrooms, ferns and each other.

## Decisions

- Moss, leaves and drops are instanced and repeat in a square ahead of the camera, so the ground
  has no end and costs the same everywhere. Feet write into a press map; moss and leaves bend
  under them and rise again.
- The frame is drawn in linear light, then mist (marched at a third of the size, through the
  shadow map), depth of field (half size), discs for specks and fireflies, bloom, and one last
  pass with fish-eye, colour fringes and tone curve.
- The light keeps its angle to the camera, mostly from behind, since that is what makes amber legs
  and leaves glow.
- Focus is on the eyes in the head views and on the nearest part near the middle in the others.
- If frames are slow the picture is drawn with fewer pixels, down to half. A paused picture is not
  redrawn. Without half-float textures, or if a shader fails, the page stays in Plain.
- A species that glows turns the lamp off when chosen, and the next one turns it back on.

## Sourced and guessed

- Sourced: species sizes and leg counts, *Motyxia* light (peak 495 nm) and its use as a warning
  (Marek et al. 2011), fluorescent flat-backed millipedes, *Desmoxytes purpurosea* colour,
  *Arthropleura* size and head (2021 and 2024 papers).
- Simplified: the film interferes at three wavelengths only, glow is far brighter than in life,
  and moss, leaves and mushrooms are scaled to the animal rather than to each other.
- Guessed: how strong iridescence and translucency are per species, fluorescence of centipedes,
  and the colour, gait and speed of *Arthropleura*.

## Checks

`node centipede/test.mjs` runs the core tests. `?selftest` presses every control and tries every
species in every mode; in the forest it compares the picture with and without the animal.
