# Shell generator: the collector's drawer

Goal: a shell you want to pick up, in a place that suits it, with the coiling model and
the patterns left exactly as testable as they are.

## Two looks, one engine
- `lit` is the default, `plain` the simple 3D view with all sliders in a column. `V`, a
  button and `?look=plain` switch. Both use the same `shared-code` engine.
- No float render targets, or a shader that doesn't compile: plain, and the button goes.
- Settings are one table (`PARAMS`). Sliders, presets, share link and tests read it.

## Light
- Sky light and its shadowing: 128 depth pictures, summed into one texel per vertex for
  the outer and the inner wall, and into a map of the floor. Only when something changed.
- The lamp has a size: percentage-closer soft shadow. Each place has its own lamp values.
- Light through the wall uses the light on its other side, dimmed by thickness and pigment.
- Growth lines get their slope from the pattern coordinate and not from neighbouring
  pixels, which gave dotted lines.
- Uncut, back faces are culled. That halves the cost; the mirror pass flips the side.

## Form
- Spines are curved horns standing on the surface, not displaced vertices, so they are
  round and thin. They are left out where a later whorl covers them.
- The lip is a rounded edge rebuilt for any age, so growth is a prefix of the index.
- Sawing discards one side of a plane; a visible back face means the inside of the wall.
- A shell is tipped until its centre of mass is over its support. A snail or crab carries
  it upright instead.

## Places and lodgers
- Drawer (21 presets as neighbours, click to pick one), velvet, beach, sea floor, X-ray film.
- Animals are signed distance fields meshed once, modelled by eye. Legs reach the ground.
- Jokes stay on the labels and in the caption. Facts stay in the text below.

## Speed
- One frame request at a time: a render must never clear the "already asked" flag, or the
  number of renders doubles every frame.
- Resolution falls while moving, never rises during a drag, and is full at rest.

## Guessed
- When and where lip cells divide, septa and sutures, all animals, wear, label data.
