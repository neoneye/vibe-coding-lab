# Marble: stone with depth, in seven places

A tile generator shows a surface. The point of the places is that marble is a solid: veins are sheets, light goes in, polish reflects, and acid takes the polish away. Each place shows one of these.

## Places
- Hall: a polished sphere, columns and an inlaid floor in late sun. Opening view.
- Saw shed: a block cut at any angle. The veins on the cut face meet those on the other faces.
- Bathroom: a tub from one block, a book-matched wall, a backlit panel, a duck from the offcuts.
- Kitchen: wine rings and lemons. The marks show in the reflection of the window, since only the polish is gone.
- Onyx bar: thin slabs lit from behind.
- Quarry: benches, drill marks, water stains and a wire saw.
- Hand specimen: one sawn face, the rest broken, with crystals that flash in a low lamp.

## The tile beside a place
The generator is also a tool for making textures, so its output must be at hand while a place is showing. Under the stones stands a small tile with the choice of map, 2 x 2, size, Save PNG and Copy link. They are the same buttons as in the large tile view and move between the two. The corner picture shows the same map. The tile's light has no part in a place, so its sliders stand under the small tile and only for the maps they change. Choosing a map or a light does not work out the stone again. The small height map is stretched to fill the greys and names its factor, because polished stone is flat to within a level or two.

## One rock
The tile's shader is compiled again with a third coordinate. Its layer at depth zero uses the same random numbers as the tile, so the front of a block is the tile. Cells that lie just behind the front can still be the nearest ones there; that is the remaining difference and the page says so. The tile's own output is unchanged for the presets without bands, chips, fossils or gold, to within one level in a few pixels.

## Light
Rooms stand still and the light is mostly diffuse, so it is gathered once into a light map and kept. Turning the camera costs one ray-cast frame. Subsurface light is a blur of the light map, wider in red. It is exaggerated on purpose and labelled. Random numbers start from the sample count, so the same settings always give the same picture.

## Speed
- Detailed shapes have plain stand-ins while light is gathered.
- The shaft of a column is solved in a few steps instead of being marched.
- The broken stone is a distance function with much noise. It is worked out once on a grid in a 3D texture and is then a lookup.
- While a stone setting moves, one coarse patch of the atlas is redone per frame. Changes that arrive meanwhile wait for the next round, so that every patch gets its turn. Of the cut face only the part inside the block is redone.
- At most two frames are under way at a time. Otherwise a busy graphics card lets them pile up and the page freezes.
- A second mirror bounce is drawn only at rest.
- Resolution falls while frames are late. It rises again when nobody is dragging: at once with a fast display, after a run of good frames at 60 Hz.

## Addresses
Links without `place=` open the flat tile, as do `?preset`, `?view`, `?tile`, `?bare` and `?still`. A place adds `place=` and only the settings that differ from its own start values.

## Honest labels
Checked against sources: onyx marble and agate, acid marks, speed of wire saws. Guessed: the colour of light through a slab, the size of the light spread, the path of the sun, all rooms and animals. Nothing models how the rock was formed.
