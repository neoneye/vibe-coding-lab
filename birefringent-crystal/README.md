# Birefringent Crystal

A ray-traced calcite crystal (Iceland spar) on a collector's label. Everything underneath shows up twice.
Below the picture is a plain-language explanation of why, with a live Huygens-wavelet diagram, a chart of the
colours between two polarizing filters, and the history of the stone.

There are two views, and `V` switches between them. The lit view has rooms, shadows, light traced through the
crystal onto the table, flaws and interference colours. The plain view is a clean drawing in even light, and it is
also what a browser without WebGL 2 half-float buffers gets.

## Things to try

The buttons under the picture load a scene; every setting can be changed afterwards.

- **Seeing double:** a collector's desk, the classic textbook photo, a page set after Bartholin's book of 1669, a
  final reminder, a ruler to measure the shift with.
- **Light:** low sun with rainbows on the slate, black sand, northern lights, a laser that splits in two, and a
  prism that makes two rainbows.
- **Which way it wiggles:** a polarizing filter in a brass wheel, and two stacked crystals that give 4, 3, 2 or 1
  images.
- **Between two filters:** rings and cross, a slice of rock, vitamin C, sticky tape, a quartz wedge, glacier ice,
  gypsum flakes under calcite.
- **Other crystals:** calomel, tourmaline, cinnabar, and a card trick.

## Settings

- **Crystal:** a natural cleavage rhomb (true 101.92° calcite geometry), a rectangular block, a six-sided slab or a
  cut stone, or none. Length, width, thickness, rotation, position, and the tilt and turn of the optic axis. "Natural
  optic axis" restores 44.6°.
- **Material:** 13 presets from ice to cinnabar, glass as the control (no doubling), or your own nₒ and nₑ. Dispersion
  (can be exaggerated), own colour, amber tint, frosted sides, reflections.
- **Flaws:** inner cracks with rainbows, how wide they are, cleavage steps, worn edges.
- **Underneath:** word + line, label, title page, ruler, reminder, eye chart, cards, music, bar code, star chart,
  newspaper, graph paper, lines, dots, checkerboard, target, colour chart, your own image, and more. Text, font,
  paper size and position, colours, and the surface it lies on.
- **Second crystal:** turned relative to the first, with its own thickness and optionally a half-wave plate or a
  rotator in between. Four buttons load the classic experiments: same way round (2 images), turned 180° (1), turned
  45° (4 in a parallelogram), and a half-wave plate at 22.5° (3 in a row at ¼, ½, ¼).
- **Polarizer:** a wheel over the crystal or a filter over the whole view, its angle, and slow turning.
- **Light from below:** a light table with a filter, and thin specimens to put on it.
- **Laser:** wavelength or red-green-blue together, direction, aim, polarization, haze.
- **Place and light, Display:** room, lamp, window or blinds, blur by depth, exposure, glow; ordinary or
  extraordinary image only, colour code, spin.

Drag to look around, drag the crystal or the wheel to move it, drag the wheel's rim to turn it, scroll or pinch to
zoom, right-drag or shift-drag to pan. Keys: `Q`/`E` rotate the crystal, `A`/`D` turn the filter, `P` filter on or
off, `H` panel, `V` view. "Copy link" makes an address with the current settings, "Save picture" a PNG.
`?scene=shore` opens a scene and `?view=plain` the plain view.

## How it renders

Everything is drawn by WebGL2 fragment shaders. At the crystal surface the
ordinary ray follows Snell's law. For the extraordinary ray, the tangential wave vector stays the same and
the normal component solves the index ellipsoid `k∥²/nₒ² + k⊥²/nₑ² = 1`. The ray then walks off along the
energy direction `k/nₑ² + (k·a)a(1/nₒ² − 1/nₑ²)`. Rays that reach the bottom face read the paper directly.
Rays that hit a side face either refract out or reflect totally and keep going. The page renders on
demand, not every frame.

With a second crystal, a beam that leaves one crystal through the thin gap is traced into the other and split
again. Each part is weighted by Malus's law, cos² of the angle between the arriving polarization (after the
optional plate) and the second crystal's ordinary polarization. That makes up to 4 light paths per pixel and
colour channel. Paths that land on the same spot add in brightness, because their polarizations are crossed.
In the plain view, stacking with dispersion drops smoothing from four samples per pixel to one.

The lit view averages 48 slightly shifted passes while nothing moves and then stops. While something moves it draws
one coarser pass per frame and lowers the resolution if the graphics card is slow. For the light on the table, a grid
of light packets is traced from the lamp through the crystal, separately for the two modes and three colours, and
collected in a texture. Shadow edges come from straight rays to points on the lamp.

Between two filters the two modes are added as waves, for 16 bands of wavelength from 400 to 700 nm, and turned into
screen colours with a fit to the CIE 1931 curves (Wyman, Sloan and Shirley, 2013). The rings and the dark cross of
the "Rings and cross" scene are not drawn: they follow from the slant of each ray.

## Tests

    node test.mjs

The tests run the physics core from `<script id="physics-core">`. They cover:

- the rhomb geometry (optic axis 44.6° from the face)
- the walk-off formula (6.23° for calcite)
- vector refraction against the formula and the Huygens construction
- the parallel-slab check
- a ray traced through the rhomb (shift = thickness · tan ρ along the axis direction)
- two stacked crystals: same way round (2 images, double shift), turned 180° (1 image), turned 45° (4 equal
  images in a parallelogram), a half-wave plate at 22.5° (3 images in a row at ¼, ½, ¼), rotators, cos² weights
  and conservation of light for slanted views
- the six-sided and cut solids, and the indices
- thin beams: landing spots, polarized light, parallel exit through parallel sides
- the colours between filters and their order, the lag of a slab, and the reflection of an air-filled crack

## Not modelled

Partial internal reflections (only total ones are followed; for the weaker ones the lit view looks up the room),
optical activity, and biaxial crystals (gypsum and the rock minerals are treated as thin films with one Δn). The plate
between stacked crystals is idealised: it has no thickness and works the same for every colour. A ray passes through
each crystal at most once. The plain view has no light patches and no interference colours.

Guessed or drawn by hand: how strongly most of the crystals spread colours, the body colours, the places of the flaws,
the grains of rock, ice and vitamin C, and the lag of one layer of tape (205 nm).
