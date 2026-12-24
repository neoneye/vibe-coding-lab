# Marble

A standalone page that generates stone, with a slider for every feature, and
shows it in seven places: a sphere in a hall with an inlaid floor, a block under
a saw, a bathroom, a kitchen worktop, a bar with onyx lit from behind, a quarry
and a broken hand specimen. The flat tile the stone comes from stands beside
every place with its maps and the export, and `V` opens it large. Open `index.html` in a browser; nothing is
loaded from the network. It needs WebGL2, and the places also need float or
half-float render targets. Without those the page shows the tile only.

## The tile

Everything is laid out in a flow frame: coordinates across and along the
direction the rock flowed, after the tile has been bent by a smooth noise
(bend, turbulence) and optionally folded into waves.

- Ground: two colours mixed by cloudy noise, streaks stretched along the
  flow, and an optional patina.
- Main veins: one slot per band across the flow, some empty. Each vein has its
  own position, width, wander and pinch-and-swell along its length, a cloudy
  streaked halo, dark edge lines (or one sharp and one feathered side), parallel
  strands and fibres.
- Vein network, hairline cracks and accent veins: the borders of stretched,
  wriggled Voronoi cells, of which only a share is filled, so veins branch and
  end in T junctions. Coverage noise gathers them into zones.
- Breccia: Voronoi clasts with rough outlines in a matrix that widens towards
  the middle of a broken zone until the clasts become islands; finer cracks
  inside the clasts.
- Pores (stretched along the layers, in clusters), crystal grain and specks.
- Bands: level sheets, rings round scattered centres, or both (onyx, agate,
  malachite).
- Terrazzo chips in cement, fossils (ammonites, cones, sea-lily discs), and
  cracks mended with gold.
- Tiles: a grid cut from the block as continuous, random cuts, bookmatched
  pairs or one cut turned, with joints, bevels and tone differences.

Pass 1 writes colour and gloss, and height and a vein mask. Pass 2 lights the
height map (normal, crevice shadow, highlight, optional window reflection) or
shows one of the maps.

With Seamless on, frequencies are whole numbers per tile and the veins run
level or upright, so the tile wraps. A slanted flow could only wrap with a
whole-number direction such as (2,1), and noise read in that frame repeats
|a|² times inside the tile, so slanted flows are left non-repeating.

## The rock behind the tile

The same shader is compiled a second time with `#define SOLID`. Noise and cells
then get a third coordinate, and their layer at depth zero is the flat tile, so
the front of a block shows the tile and the veins go on inwards as sheets.
"Vein dip" leans them. Clasts, chips and fossils just behind the front can reach
through it; compared point by point, 0 to 6 in 100 points of a preset differ
clearly. The tile grid ("Tiles and slabs") exists only on flat pieces. Floors,
tiled walls and book-matched slabs are cut from the flat tile.

## The places

- `buildPlace` describes a place as charts (flat faces, sphere, column, lump),
  lamps and small distance functions. Each chart has a rectangle in an atlas of
  stone and one in a light map.
- The atlas is filled in patches, coarse first. The light map is path traced
  with three bounces and settles in a few seconds. A blur, wider in red than in
  blue, stands for light that spreads inside the stone.
- The picture is ray cast. While something moves, one sharp frame without random
  numbers is drawn, at a lower resolution if needed. At rest 96 frames are
  averaged for soft reflections and lens blur, and then drawing stops.

Beside a place, under the stones, is a small tile. It shows the chosen map (lit,
colour, height, normal, vein mask), one tile or 2x2, with the size and "Save PNG" next
to it. The height map of polished stone is almost one grey, so the small one is drawn
with more contrast and says how much; the file keeps the true heights. "Light on the
tile" is there only for maps it changes: all of it for the lit tile, the relief for the
normal map. None of these touch the stone in the place.

## Controls

147 parameters of the stone, 33 of the places, and eighteen presets (Calacatta,
Statuario, Carrara, Paonazzo, Verde, Green wall, Nero, Perla, Ivory, Travertine,
Rosa, Mended, Honey onyx, Agate, Malachite, Terrazzo, Orthoceras, Ammonite red).
Seed, randomise, surprise me, 1x1 / 2x2 view, share link, a PNG of the place, and
PNG export (1024 to 4096) of whichever map of the tile is showing: lit, colour,
height, normal or vein mask.

Drag to look round, wheel or pinch to move closer, Shift-drag to shift the view,
double-click to go back. Arrow keys work when the picture has the focus. `H`
hides the controls.

URL parameters: `?place=hall` (`block`, `bath`, `kitchen`, `bar`, `quarry`,
`lump`), `?plain` (the tile), `?preset=Verde`, `?bare` (texture only),
`?view=normal`, `?tile=2`, `?still` (show the first frame as an image, for tools
that cannot capture a WebGL canvas), `?noroom` (the page as it is without the
places). Settings can also go in the hash, as the share link does:
`#preset=Calacatta&seamless=1&angle=0`. With `place=` in the hash the link opens
the place, without it the tile.

## Tests

`node test.mjs` checks the parameter tables, that every shader uniform is a
parameter and the other way round, the flow frame and seamless snapping, that
presets and place settings survive sanitising, the geometry of every place, the
packing of the atlases, the plane of the saw and the path of the sun.
