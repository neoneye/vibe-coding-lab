# Rusty metal generator

Forty years of rust on six things that stand outdoors, and the texture tile the
rust is made from. Open `index.html` in a browser; nothing is loaded from the
network. It needs WebGL2. The places also need float render targets; without
them the page shows only the tile.

## The places

- **The beach**: the bow of a ship waiting to be broken up, with chain, anchor
  and tide pools that mirror it.
- **The bench**: a steel sheet in raking light. Zoom in until pits are valleys.
  Tools: grinder, magnet, water, salt, one salt drop (Evans' experiment), new
  sheet.
- **The meadow**: a pickup with a birch where the engine was.
- **The yard**: a riveted door, five drums and a sign in the rain, at night.
- **The museum**: a weathering-steel sculpture and what it does to the paving.
- **The test rack**: plain, painted, scratched, thin, weathering, galvanised and
  stainless plates by the sea.

A year slider runs from 0 to 40 with a time-lapse. The air follows the
corrosivity classes of ISO 9223. 30 settings cover time, decay, weather, light
and lens, and the rust settings of the tile act on the objects too. Settings
that would do nothing in a place are hidden there; on the bench all of them work.

### Texture, marks and plates

Every place has a **Texture** box near the top: the presets, the seed, the recipe
of the steel as a tile that repeats, the five maps, 1x1 / 2x2, the size and Save
PNG. The tile's age and the years are one clock, so moving either moves the other.

**Marks and plates** puts a stencil (your own text, hazard stripes, trefoil,
arrow, ring), scratches, seams and rivets on the object: all of it on the bench
sheet, the mark in every place, scratches everywhere but the museum, plates and
rivets on the ship and the steel door too. The presets "Hazard mark", "Riveted
plates" and "Scratched door" open on the bench. The sheet and the tile share the
recipe, not the exact patches.

Keys: `V` switches between the places and the plain tile, `H` hides the
controls, `Space` plays. Drag turns, wheel or pinch zooms, Shift-drag or two
fingers move the view, a double click returns.

Links: `#place=truck&w.years=12&warp=0.9` (world settings start with `w.`, rust
settings do not). `?place=yard` opens a place, `?noplay` skips the opening
time-lapse, `?noplaces` shows only the tile.

### How a place is drawn

The tile's noise is baked into three wrapping textures: when each point starts
to rust, relief, chips, blisters, runs, salt, zinc crystals. Age is then one
number, so the time-lapse is smooth. The textures are projected on the objects
from three sides; edges, sheltered corners, seams and low places get a head
start. One shadow map, a sky baked into a cube, sky visibility per vertex, a
mirror picture for pools, and flakes, drops and grass as instances. A mark,
scratches and the runs under seams are baked into a fourth texture, only when one
of them is switched on; plates are computed in the shader, and on the bench they
are real relief that casts shadows. When nothing
moves, 48 pictures with a shifted lens and lamp are averaged and the page stops
drawing.

## The tile

One field, the onset, says when each point of the sheet starts to rust. It is a
fractal noise with head starts added at pinpoint specks, along seams, round
rivets and in scratches, and a delay under intact paint. The age slider sweeps
through it: `x = age - onset`. Coverage is a soft step of `x`; maturity (how
long a point has been rusting) picks the colour, from young orange at the
spreading edge through red-brown to dark old oxide. Runs are the coverage
smeared downwards and broken into trickles.

Pass 1 writes colour and gloss, and height and the rust mask. Pass 2 lights the
height map (normal, crevice shadow, highlight, wetness) or shows one of the
maps. All noise is periodic, so the tile wraps.

## Controls

Corrosion, rust colour, rust relief, bare metal, paint, runs and stains, plates
and rivets, scratches, stencil, light and grade: 89 parameters. Presets, seed,
randomise, 1x1 / 2x2 view, share link, and PNG export (1024 to 4096) of
whichever map is showing: lit, colour, height, normal or rust mask.

The tile's URL parameters, for screenshots: `?preset=Ship%20hull`, `?bare` (texture only),
`?view=normal`, `?tile=2`, `?still` (show the first frame as an image, for tools
that cannot capture a WebGL canvas).

## Tests

    node test.mjs

The parameter table, presets and shader sources are in the `shared-code` script
block. The tests check the table, that every shader uniform is a real parameter
and every parameter reaches a shader, and the presets. For the places they check
the settings, that the tile's age and the years agree, the lamp's position, the
metal-loss curves against the ISO classes, that links survive
a round trip, and the geometry helpers. The shaders themselves are checked in the
browser.
