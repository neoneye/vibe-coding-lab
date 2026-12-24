# Cooling: lit cutaway models

**Goal.** The seven coolers and the comparison are shown as real things sawn open in front
of the visitor: lit, with depth, heat as colour and cold air as mist. The experiments and
their numbers are the simulation's and do not depend on the picture.

**Structure** (all in `cooling/index.html`)
- `shared-code`: `CoolCore`, the simulation, situations, parameters and tests.
- `Geo`: small mesh maker (bevelled boxes, lathes, tubes, extruded layers, lumps, leaves).
- `GLR`: raw WebGL 2 renderer. HDR with 4x MSAA, 2048 shadow map, planar mirror, ambient
  occlusion, ray-marched mist from up to 14 capsules, depth of field, bloom. Materials are
  procedural and chosen by number.
- `Lit`: one scene per tab. `build()` makes the meshes from the settings and is run again
  when its `key()` changes; `frame()` sets arrows, mist, lights, labels from the state.
- `LV` and `renderLit`: layout, labels, the ladder and chart cards, quality, hands.
- The plain drawing (`renderPlain`) uses the same ladder, readouts and chart code. It is key
  `V`, `look=plain` in the address, and what a browser without WebGL 2 gets.

**World.** One unit is 100 units of the plain drawing. The saw cut is the plane z = 0 and
the object goes back to negative z. The camera is fitted to the free part of the stage with a
lens shift, so the cards never cover the subject.

**Fluid pipes.** One row of a small texture per pipe holds colour and vapour share along its
length. The shader draws bubbles from it, and the phase moves with the heat flow.

**Performance.** The shadow map is redrawn only when a thing has moved, the mirror on every
third frame with a still camera, cards at 8 Hz. Pixels are capped at 2.6 million and drop in
steps down to half scale when frames take longer than 20 ms. Paused and still: no drawing.

**Added to the simulation** (defaults leave every number as it was): dust in the air, mains
cuts, frost on the coil, door ajar, pot on a stand, leaning absorption unit, tilted panel,
limescale, dust on the collector glass. Their sizes are guesses and the page says so.

**Things to know**
- `key.p[3] > 0.5` means a lamp position, else a direction that must be normalised.
- Ambient occlusion must stay a bounded cosine; dividing by distance squared gives streaks
  on surfaces seen at a grazing angle.
- `window.__cool` drives the page: `setAll`, `pump`, `Lit.view(i)`, `render(dt)`.
  `?shot=1` hides the controls.
