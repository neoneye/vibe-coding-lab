# Lossless compression: the pressing room

The page runs ten real coders. The pressing room turns their output into goods on a table: a byte is a block, and its height is the number of bits the chosen coder spends on it.

## What is shown

- **Press.** The input lies on the table as lettered blocks, 8 bits tall. A roller passes and leaves each block at its real cost. The output collects in a glass case; the brass frame round it is the size of the input, so a coder that makes things worse overflows. One line of text is pressed letter by letter.
- **Machine.** One scene per method. Huffman: the merges grow a tree from the twigs to the trunk, equal leaves trade places for the canonical codes, then light runs to each letter and its code lands on a ribbon. Arithmetic coding: rows that open from the chosen slice. LZ77, LZSS, DEFLATE style: arcs of light back to every copy. LZ78 and LZW: the dictionary as a tree seen from above. RLE: runs that fold into a count and a byte. BWT: rotations that sort themselves, the last column, move-to-front.
- **Shelf.** All ten outputs and the browser's zlib to scale, split into tables, literals, lengths and pointers, with H₀ and H₁ as lines of light.
- **Mix data** makes input with chosen habits. **Break a bit** flips one bit of every output and decodes it.

## How it works

- The codec block (`shared-code`) is left alone, because the preset "This page's JS" compresses it. `LCKit` (`kit-code`) reads what the codecs return: bits per byte, parts of the output, merges, trees, phrases, damage. The parts and the costs add up to the size of the stream, and the tests check it.
- `test.mjs` also holds recorded sizes and hashes of every codec for every preset.
- `Room` is a small WebGL 2 renderer: instanced rounded blocks, rollers, camera-facing tubes, printed labels, one shadow map, a mirrored pass for the table, bloom and depth of field. A scene writes its pieces for a moment in time; nothing is drawn while nothing moves.
- Text that repeats itself exactly has equal rotations. The walk that finds the byte of a sorted row then closes early, so `textPositions` takes one row of each group per round.
- A damaged DEFLATE stream may never meet its end code. It is decoded by a tolerant copy of the decoder that stops at the end of the stream.
- Without WebGL 2 or float targets the page is the plain lab, which is also the `V` choice.

## Simplified

Bits of a token are shared equally among its bytes. Arithmetic coding is shown by the model's −log₂ p. Long inputs show a part of the bytes, and long blocks sort only their first 36 bytes in the BWT scene; the captions say so.

## Address

`?data=` a preset, `mix=` a mixture, `codec=`, `view=press|machine|shelf`, `at=0..1`, `room=`, `goods=`, `palette=`, `?plain`.
