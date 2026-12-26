# Dag Visual: design

2026-12-26. A picture editor made of building blocks, for a desktop computer with a big screen.

## Goal

Change a picture with blocks, and while a slider moves, see what the change does further down. Quality of the
result and quick sliders come first; the size of the page doesn't matter much. No layout for phones or tablets.

## Decisions

- **Wiring by touching.** A block reads the blocks in the row right above that it touches, left to right.
  There are no wires to draw and no loops. Pass, Inlet/Outlet and Select cover the rest.
- **Selected and viewed are two things.** One block is changed while another is looked at. The strip at the
  bottom shows every step between them live, which is the point of the tool.
- **Insert and delete keep the wiring.** A click in the list puts a block under the selected one and adds Pass
  blocks where the row below would lose an input. Deleting undoes that, but only if every other block keeps
  its inputs.
- **Rust for all blocks, shaders for the slow ones.** The Rust version is the definition of a block. A shader
  has to agree with it and is only worth writing when the block is slow and each pixel can be computed by
  itself, in one or several passes. Oil Paint decides where to paint before each layer, not before each
  stroke, so that the strokes don't depend on each other.
  Results are read back from the graphics card after each shader: a few milliseconds, and any two blocks can
  follow each other.
- **8 bits per channel, straight alpha.** Small and quick, and the look of the blocks depends on it. The price
  is banding after strong changes and blurs that aren't linear in light; the help says so.
- **Opaque by default.** Many blocks leave alpha at 0. The viewer shows colours as solid unless Alpha is on.
- **Content keys.** A result is stored under its block kind, settings and inputs, not under the block. Undo,
  copies and layout changes cost nothing.
- **One job at a time.** A new slider position replaces the current job between two blocks. The viewer is
  served first, then the strip, then the small pictures in the grid.
- **Numbers.** A slider can follow a Number block: the whole range of one maps to the whole range of the other.
- **Examples are documents.** There are 374, from one block to more than four hundred. They are packed
  (deflate, about a fifth of the size) and unpacked at the start; the thumbnails are the larger part. Company
  logos and pictures by others are left out, and photos are the lab's own.

## Parts

| Part | File |
|---|---|
| Blocks and rasteriser | `dag-visual/rust/` |
| Block list and settings | `dag-visual/src/catalog.json` |
| Wiring, keys, insertion, files | `dag-visual/src/core.js` (tested in node) |
| Worker, cache, jobs | `dag-visual/src/worker.js` |
| Shaders | `dag-visual/src/gpu.js`, `shaders.js` |
| Editor | `dag-visual/src/app.js`, `page.htm`, `style.css` |

## Blocks that make or change whole scenes

Fire, Water, Voxel Land, Random Cells and DLA run a small simulation from the start each time, up to the moment
set by a slider. That keeps a block a plain function of its settings, so results can be stored and Undo works;
the price is that a late moment takes longer than an early one. DLA has a limit on the work and says when it
stops early.

Newer blocks compute with premultiplied colours, so edges next to transparent parts stay clean. A picture with
alpha 0 everywhere but different colours (Perlin makes these) is taken as opaque by them.

## Left for later

- Chains of shader blocks could stay on the graphics card and skip reading back.
- Stipple and Low Poly are the slowest blocks without a shader: each step of them needs the one before.
- 16 bits per channel, and mixing in linear light as an option.
