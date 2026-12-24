# NCM: a tower of levels

Date: 2026-12-23. Folder: `ncm/`. The model, its Rust code, `ncm.wasm` and
`pretrained.bin` are described in `2026-11-10-ncm-design.md` and are not touched here.

## Idea

The method writes a text in rounds, coarse to fine. The page shows that as a stepped
tower of glass: one storey per level, one piece of glass per code, colour = which code.
A piece stands over the letters it describes. Under each storey are the letters the
decoder reads at that depth, on the plinth the text so far.

## What is real

- Codes and letters come from `ncm.wasm`, or from the page's own arithmetic in
  `NcmCore` (decoder and generator forward pass, read from the same weights file).
  `test.mjs` compares the two: same windows for the same seeds, same letters.
- `NcmCore.Engine` exists for what the wasm does not export: swap one code and decode
  again, keep the first k levels and choose the rest again, and the chance the generator
  gave every code. It runs in a second worker, so it answers while training runs.
- Encoding stays with the wasm: near ties between codebook entries can fall the other
  way with different rounding.
- Brightness, places, mist and aurora are decoration and say nothing about the model,
  except "Brighter where the generator was surer".

## Page

- Dock with five tabs: Write, Read, Continue, Train, Look. The Generate and Continue
  panels are the same elements in both looks; `place()` moves them between dock and page.
- `V` switches to the flat page. Without WebGL 2 the page stays flat.
- Eleven windows recorded from the wasm (eight written, three read) stand in the tower
  until the model has loaded, and are all there is when the page is opened from disk.
  There the visitor can choose the four files of the folder to load the model.
- A storey that has not been written yet is clear glass: no colour, no number.
- While the tokenizer trains, the tower shows the passage of the Read tab, because an
  untrained generator writes nonsense. After Reset it shows what the fresh model reads,
  never a window of the model before.

## Picture

Raw WebGL 2, no library: instanced rounded bars bent in the vertex shader, sheets of
light between storeys, one texture with the colour of every column and storey that
lights ledges, wall, ground and mist, a mirrored pass for the ground, halo, tone curve.
At rest only the sky moves, at 30 pictures a second; with "Sky and air move" off nothing
is drawn until something changes. In motion the resolution drops, to 55 % at the least, when pictures come late.
