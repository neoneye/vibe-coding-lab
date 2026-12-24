# predict-next-bit-v1: the model as a machine of lamps

Goal: show what the Forward-Forward network does while it predicts one letter, with something to
touch, and leave training, sampling and every text as they are.

## Picture

A bench in a tower at night, in the spirit of the training text (Frankenstein).

- **Lamps** are units, one panel per layer. Brightness follows the squared activation, because
  goodness is the sum of squared activations. It is compressed (log), since units differ a
  thousandfold. A dial per panel compares the layer's goodness with θ.
- **Tubes** are the outputs, filled one pass at a time. A red ring marks the truth.
- **Letter case**: low four bits = column, high four bits = row. Light = the sampler's chance.
- **Book and tape**: the text being read, and truth above guess.

Raw WebGL2, one shader with material ids, instancing, a data texture for all live values, a
shadow map, a half-size reflection and bloom. The resolution follows the frame rate, but only
frames drawn at full pace are measured; a resting picture draws about 30 times a second.

## Rules

- The model script is the last bare `<script>`; `test.mjs` and `benchmark.mjs` cut it out.
- The picture calls `forward` through generators (`guidedStep`) in `shared-code`. Tests compare
  them with `step` and `sampleSequence` value by value in nine set-ups.
- `withNet` and `withBroken` swap or dim the network for one call and always restore it, so
  unscrewed lamps and held tubes never reach training.
- Six ready-made models (6,000 updates, int8 weights) are embedded so that the machine does
  something sensible at once. "Use as mine" loads one through the normal import.
- While the picture is on screen, training takes 8 ms of each frame instead of 16. The order of
  the updates does not depend on it.
- `V` shows the plain page. Without WebGL2 the plain page is all there is.

## Simplified

- With a pace of Letters or Fast the lamps show the average over all passes.
- In the "4 counts + 4 even bits" mode the letter case is approximate until the last pass.
- The room, glass, glow and afterglow are scenery.
