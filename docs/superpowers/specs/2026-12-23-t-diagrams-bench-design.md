# T-diagrams: the bench

The page explains T-diagrams with pieces that really run. The bench turns the diagram into something to handle: enamel pieces with brass edges on a lit table, which snap together when their languages match.

## What is shown

- The outline of a piece carries a key for the language it is written in: a round knob for Wee, a square for JS, a dovetail for Wasm, two teeth for BF. The matching slot is cut into the top of an interpreter or a machine and into the right side of every piece, where the left arm of a compiler goes in. Pieces that do not match stay apart and glow red. The keys are this page's own addition, and the page says so.
- A run is replayed in light. The letters that travel are bytes of the real source, module and output, sampled at even distances. A compiled piece starts as an empty brass outline and fills with enamel. Order and pace are for the eye; the measured time is in the result.
- Pieces can be dragged from the tray and the table, pulled out of a tower, or exchanged from a card. The menus do the same and stay beside the picture.

## How it works

- `TDKit` in the shared code holds everything without a browser: outlines, distance fields, layout, drop places, links, routes, exercises and the source of the borrowed compiler. `test.mjs` covers it.
- `Bench` is one fragment shader in WebGL 2. Each piece is a slab whose outline is a distance field in a texture layer, with its painted face in another. Shadows, rounded edges and wires come from the same field. At rest 28 samples are averaged and drawing stops. While something moves there is one sample without offset, at a resolution that follows the frame rate.
- Each run has a worker of its own, so it can be stopped. Without workers it runs on the page.
- Without WebGL 2 or float targets the page shows the flat drawings, which are also the `V` choice.

## Step 9, Trust

The borrowed compiler is `weec.wee` plus a few functions and a copy of its own text. Given `weec.wee` it compiles that text instead, so its bytes reproduce themselves. Its only other habit is to change "Wee" to "Ken" in one greeting. The independent route through `weei.js` gives different bytes, which is the check that Wheeler named diverse double-compiling.

## Address

`?step=1..9`, `&run`, `?d=` a diagram, `in=` its input, `look=` the look, `?plain` the flat drawings.
