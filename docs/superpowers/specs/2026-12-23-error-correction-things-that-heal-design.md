# Error correction: damaged things that heal

`error-correction/index.html`: an explainer in seven parts. Its texts and its coders (the `EC` block: GF(256),
Reed–Solomon, Hamming(7,4), QR versions 1 to 6) are the substance. The pictures are drawn from their results.

## The three objects at the top
One picture of 160 × 100 pixels (48,000 bytes), or a QR notice, that the visitor damages.
- **Scratched disc.** The picture is coded in blocks of 255 bytes, dealt out over 84 turns of a spiral of constant
  density. Scratches, ink and holes are stamped into a 1024² map; a byte whose middle lies under one is wrong. Repaired
  bytes glow green, lost ones red. The lesson shows itself: a scratch from hub to edge is repaired, one along
  the track is not, until the interleaving is deep enough.
- **Torn code.** The same state as part 5, on a notice (or tiles, brass, chocolate, lamps).
- **Picture from space.** Bit flips from distance, speed and power (two-phase signal in noise, one chosen constant),
  plus bursts.

`MEDIA` in the shared-code block holds pictures, blocks, spiral, damage, noise and the four-code comparison; it only
calls `EC`. Blocks no byte of which was hit are not decoded again. Decoding takes at most 7 ms per frame.

## Light
- Four WebGL 2 canvases: top object, QR of part 5, circles of part 2, wire and beads of part 3. In parts 3 and 5 the
  2D canvas stays on top, transparent, and keeps the pointer handling; it also carries the numbers of part 3.
- Disc colours: grating equation, 1.6 µm, eight lamps, three orders, spectrum from a CIE fit. The same sum colours
  the light the disc throws on the table.
- The probe is ray-marched once into a texture; only the beam is drawn again.
- Nothing is drawn while nothing changes. Moving scenes lower their resolution when frames get slow.
- `V`, the button and `?look=plain` give the flat figures; so does a browser without WebGL 2. After a reset of the
  graphics card the page falls back to them and returns when its canvases are restored.

## Rules
- The QR picture must show what the reader reads: on every material the darkest light square is brighter than the
  lightest dark one.
- `test.mjs` holds a fingerprint of the coders' answers to a fixed set of questions. It must not change.
- Links: `?view=plain|parts|blocks`, `?demo=1`, `?scene=disc|code|space`, `?picture=…`, `?look=plain`, `?still=1`.
