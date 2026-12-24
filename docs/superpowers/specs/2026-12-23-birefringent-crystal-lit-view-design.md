# Birefringent crystal: the lit view

Goal: a crystal you want to pick up, in light that shows what birefringence does, with the physics of the plain
view unchanged. The plain view stays on `V` and is the fallback.

## Decisions

- **One physics core.** The `physics-core` script block holds everything that can be tested in Node. The shaders
  repeat its tracer. Solids are lists of planes (6 to 18), so new shapes need no new intersection code.
- **Two views, one canvas and one set of settings.** Rows that only work in the lit view are hidden in the plain
  one. Scenes set both; a scene that needs light from below still shows its crystal and paper in the plain view.
- **Still pictures are averaged, moving ones are not.** 48 passes with shifted pixel, lens and lamp points, then
  rendering stops. While moving, one pass with fixed points, so the same camera gives the same frame.
- **Light on the table.** Packets are traced in a vertex shader and added up as points in a 512² map: two modes,
  three colours. Shadows use rays towards the lamp instead, because packets left a visible grain in them.
- **Interference** only where two filters are present. Both modes are added as waves in 16 bands of 20 nm; the
  average over a band is what turns thick crystals white. Rings and cross follow without extra code.
- **Specimens** (rock, ice, vitamin C, tape, wedge, gypsum) are textures of lag and direction. Grains are drawn,
  colours are computed.
- **Flaws** bend the normals (steps, worn edges) or are thin air gaps with thin-film colours (cracks).
- **Laser** pieces come from `BF.beams` on the CPU and are drawn as glowing segments.
- **Panel order** follows the question a visitor asks: what crystal, what is underneath, what filter, what light.
  The classic experiments are buttons in the scene row and in the panel.

## Sources

Indices near 589 nm: Wikipedia's birefringence and calomel tables, Handbook of Mineralogy for cinnabar and
dolomite. Title of Bartholin's book: bibliography of the Mineralogical Record. Colour curves: Wyman, Sloan and
Shirley (2013). What is guessed is listed at the end of the page.
