# Dag Visual

An editor for pictures made of stacked blocks. Each block does one thing: load a photo, blur it, mix two
pictures, bend one with noise. Drag a slider in any block and every step below it changes while you drag.

It is one self-contained `index.html`: the editor, the engine as WebAssembly, the shaders, the sample
pictures and the examples. It opens straight from disk and nothing is uploaded. It is made for a desktop
computer with a big screen and a mouse; there is no layout for phones or tablets.

## Wiring by layout

There are no wires. A block takes its inputs from the blocks in the row right above it that it touches, from
left to right. Several blocks can read the same one. A layout like this can't contain a loop.

- **Pass** hands a picture down one row.
- **Outlet** and **Inlet** with the same link name carry a picture to anywhere else. A loop made this way is
  reported on the block.
- **Select** picks one of the blocks above it.
- **Number**, **Calculate**, **Remap** and the other blocks under Numbers hold values. A slider can follow
  one, so that one Number moves sliders in many blocks.

Clicking a block in the list on the left puts it under the selected one and moves the rest down. Deleting a
block closes the gap when that leaves the wiring of all other blocks as it was.

## What is on the screen

- **The grid** with the blocks. Each shows a small version of its result and how long it took.
- **The settings** of the selected block. Changed ones are orange; a double-click on a slider resets it.
- **The viewer**, which can show another block than the selected one, compare two steps with a wipe, show
  transparency and save a PNG.
- **The results.** Large documents often make several pictures that don't depend on each other. The arrows above
  the picture step through them.
- **The strip** at the bottom: every step from the selected block down to the viewed one, updated live.

- **The examples**: 374 documents in fourteen groups, with a search that also finds them by the blocks they use.
  An address such as `#example=Neon sign` opens one directly.

Documents are kept in the browser (IndexedDB) and saved as JSON with their pictures inside. Pictures and
`.box1` documents can be opened as well.

## The engine

`rust/` holds the blocks, one file each in `src/blocks/`, without dependencies. Pictures have 8 bits per
channel with straight alpha, at most 4096 pixels on a side. Vector shapes and meshes are other kinds of
result, with blocks of their own.

The engine runs in a worker (`src/worker.js`). A result is stored under a key made of the block's kind, its
settings and the keys of its inputs. Moving a slider therefore only recomputes what lies below it, and undo is
instant. The oldest results go first when 900 MB are in use. A new slider position replaces the job being
worked on: the viewer comes first, then the strip, then the grid.

### Shaders

38 of the slowest blocks also exist as WebGL2 shaders. `src/gpu.js` runs them, `src/shaders.js` has the ones
that need noise, several passes or two pictures:

- textures: Bricks, Cells, Clouds, Cracks, Crumpled Paper, Fire, Flow, Marble, Perlin, Quaternion, Reaction, Wood
- print and paint: Halftone, Oil Paint, Pencil, Watercolor
- light: Bloom, BumpMap, Flare, Neon, Radial, Tube TV, Vignette
- blur and sharpen: Blur, Blur Map, Local Contrast, Motion Blur, Shadows Highlights
- the rest: Droste, From Polar, Globe, HSV Adjust, Kaleido, RGB Leak, Thinning, Tilt, To Polar, Twirl

The result is read back, because the next block may be a Rust one. Most take 2 to 30 ms for a megapixel where
the processor needs 30 to 550 ms (medians on an Apple silicon Mac). Oil Paint takes about 45 ms, and Reaction
about 130 ms for 3000 steps. Rust is used for small pictures, for more than 4.5 megapixels, for a wide Blur, for
Oil Paint on a picture with see-through parts, when WebGL2 is missing and when the Graphics card button is off.

Compared with random settings in Chrome and Firefox, the two mostly differ by at most one step of 255. A few
pixels are further off where a colour jumps: up to 0.1 % of them, and up to 0.7 % in Oil Paint, where rounding
can decide whether a stroke is painted. The patterns of Reaction that never come to rest stay on the processor,
since there the smallest rounding grows into another picture.

## What is simplified

- Colours are mixed as the numbers in the file, not as light. A blur between red and green gets a bit dark.
- Light shades a relief with one lamp and a highlight. Nothing casts a shadow on anything else.
- Color Blind is an approximation of how a picture looks to a colour-blind person, not a test.
- Text is drawn by the browser, so a document can look different on a computer with other fonts. A missing
  font is replaced by a similar one. Lines are placed as on a Mac, without pair kerning.
- The chaos blocks jump between points, and rounding decides where the dots land. Each dot can differ between
  engines, while the figure they form stays the same.
- Water is a height that spreads as waves over a flat bottom, without splashes. Fire is heat that rises and cools,
  not a flow of gas. Both start again from nothing when a slider moves.
- Oil Paint, Watercolor, Pencil and Engraving imitate the look from the outlines and the brightness of the picture. No
  paint flows or dries. Wood, marble, clouds and cracks are noise with a fitting shape, not grown or folded.
- Tube TV and Video Tape draw the typical faults by eye. They don't simulate a signal.
- Droplets and Textured Glass shift the picture by the slope of the surface; light isn't traced through the glass.
- Without a graphics card, Oil Paint, Crumpled Paper and Watercolor need about half a second for a megapixel, and
  their sliders lag. Stipple has no shader and takes a third of a second.
- Firefox finds an installed font a moment after it is first asked for. The first text in a font waits for that.
- Daltonize moves lost differences to other colours by a fixed rule. How much it helps varies from person to person.
- Film Look imitates ten kinds of film by eye. The colours aren't measured from real film.
- Smoke is a flow without viscosity on a coarse grid, with the swirls strengthened to make up for it. Erosion lets
  drops run down a height map one by one; the soil has no layers. Caustics follow light through a wavy surface to a
  flat floor. Snowflake is Reiter's growth rule on a grid of hexagons, which gives lifelike shapes without
  knowing about temperature.
- Chrome and Glass Shape look up a picture by the slope of the surface; nothing is mirrored twice.
- 3D Glasses shifts the picture by its depth and stretches what comes out from behind something. Without a depth
  picture the depth is guessed: lower is closer.
- Green Screen, Magic Wand and Main Colors compare colours and don't recognise things. Dehaze takes the haze to be
  thickest where no colour is dark, which is wrong for white objects.
- The dots of Circle Packing can look like a test for colour vision. They aren't one.
- QR Code writes every text as bytes, the longest being 2953. 77 codes of all four repair levels and all three looks
  were read back with the QR reader of macOS.
- The sample pictures are computer renders from other pages of this lab.

## Build and test

```
./build.sh          # compiles the engine and puts everything into index.html (needs Rust with wasm32-unknown-unknown)
./build.sh page     # the same without compiling the engine
node test.mjs       # the tests; run them after either build
```

Edit the files in `src/`, not `index.html`: the build overwrites the parts it fills in. `src/examples.json` has
one example per line; the build compresses the documents and leaves names, texts and thumbnails readable.

`test.mjs` checks the wiring rule, insertion and removal, links, numbers and files. It also runs every block
with three settings against `fingerprints.json` (6 × 6 averages of the results) and with everything at its
lowest and highest. When a block is meant to change, `node test.mjs --write` stores new fingerprints. The
shaders need a browser and aren't covered by it.

A new block needs a file in `rust/src/blocks/`, a line in `rust/src/blocks/mod.rs`, an entry in
`src/catalog.json` with its settings, and a place in `CATEGORIES` in `src/core.js`.
