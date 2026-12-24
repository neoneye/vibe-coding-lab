# Forward-Forward Readout: the lamp cabinet

A language model trained with Hinton's Forward-Forward rule, shown as a cabinet of glass
lamps in a library at night. The page trains it live and lets a visitor read, meddle and
write with it.

## What the picture means

- Two rows, one network. The upper row reads text, the lower row reads noise (bytes picked
  at random from the same text). Each board is a layer, each lamp a unit.
- A layer's light as a whole is its verdict `p = σ(g − θ)`; the lamps share it by their
  squares. The raw goodness can be shown instead. The tube beside a board is the goodness,
  with a mark at the threshold.
- The paper tape holds the context as punched bits. Threads are the largest single
  contributions, weight × input, to the brightest lamps.
- The NEXT LETTER board shows the readout's eight bits and the likeliest bytes. A
  typewriter prints what the model writes while it trains; fresh ink glows.
- Cabinet, books and paper are decoration, and the page says so.

## Decisions

- The opening lesson repeats one sentence, because all layers separate on it within
  seconds. On real prose the first layer does most of the telling. The page says both.
- "Nothing to learn" trains on random letters: the rows must stay alike.
- Looking must not change the training. Readings, exams and generated text use random
  numbers of their own; a test compares weights and generator with the bare trainer loop.
- Training runs in a worker made from the page's shared code, so it also works from disk.
  Without workers it runs on the page.
- Nothing is drawn when nothing changes.
- On a phone the typewriter stands in front of the cabinet, below the lower tape.
- `V` shows a plain page with the same controls; it is also the fallback without WebGL2.

## Code

- `shared-code`: corpora, network, optimizers, readout, `Desk` (readings, lamps taken out,
  exam, byte distribution), `DeskService` (the worker's side) and tests.
- Drawing is raw WebGL2: HDR target, shadow map, the two rows as area lights, instanced
  lamps and threads, bloom, a glyph atlas for all lettering in the room.
- Addresses: `?plain`, `?still` (don't start), `?nogl`, `#s=` (settings and look).

## Tests

`node forward-forward-readout/test.mjs`: the shared tests, a hash of the training code, and
recorded goodness, weights and text for Muon, Adam and SGD with one, two and three bytes.
