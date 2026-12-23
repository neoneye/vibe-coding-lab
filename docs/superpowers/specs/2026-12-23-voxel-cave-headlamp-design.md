# Voxel Cave: a cave by headlamp

Seven kinds of cave on a density grid that can be walked through, dug, filled and blown up.
The first picture is a still; "Walk in" hands over the headlamp.

## The rock

- Grid of 193 x 89 x 193 numbers, 40 cm apart (above zero is rock). "Bare noise" keeps its own
  grid of 49 x 33 x 49 at 1 m and its own formula: four octaves of value noise against a bowl.
- Halls, passages and a shaft are unions of distance-like shapes, roughened by noise. Beds of
  harder and softer rock stand out or are eaten back.
- Dripstone grows from drip points under the cracks of the roof: stalactite, stalagmite under it,
  one column when they meet. Thick ones are part of the grid, thin ones are drawn as instances
  and can be knocked off.
- Surface Nets in chunks of 24 cells. Vertices on a chunk edge are computed the same on both
  sides, so the surface is closed (tested).
- Digging changes the grid, remeshes the chunks it touches and repairs the distance field in a
  margin of 4 m. A flood fill with a size limit finds rock that no longer hangs on to anything.
- This runs in a worker made from the shared-code block, or in the page if that fails.

## Light

- Lamp and sun have shadow maps. Up to five lanterns march through the distance field instead.
- Everything else (sky, crystals, mushrooms, glow-worms, lava, lanterns further off) is put into
  a coarser grid and passed from cell to cell until it settles. The sky hole and the sunlit patch
  also reach every cell that sees them directly, or a big hall would be black.
- Water mirrors the cave from a camera under the surface. Lava and ice use the same pass with
  other surfaces. Mist and sunbeam are marched at half resolution.
- The alpha channel of the main picture is the distance to the eye, in place of a depth texture.
- Dripstone, stones, mushrooms and crystals outside the view and the lamp's cone are not sent to
  the graphics card, and those that look small go in a simpler shape.

## Look and controls

- "Plain" (`V`) is matte rock with a torch and a few coloured lamps. It is what a machine without
  WebGL2 or float targets gets.
- The camera glides over 40 ms. Resolution drops when frames come late and is raised only at rest.
- Mouse capture is one of two ways to look; dragging works without it, and touch has a stick.
- Settings live in the address and in local storage. Only what differs from the default is written.

## Sourced and invented

Sourced: growth of dripstone (0.13 mm a year as an average), glow-worm light at 487 nm, the size and
heat of the selenite beams at Naica, blue fluorescence of dripstone. Invented: crystals and giant
mushrooms that shine by themselves, layout, colours, brightness, and that any roof holds.

## Tests

`node voxel-cave/test.mjs`: closed surfaces for every kind, the bare noise formula, repeatable
seeds, digging and filling, local against full distances, loose rock, light, addresses, and the
worker's messages.
