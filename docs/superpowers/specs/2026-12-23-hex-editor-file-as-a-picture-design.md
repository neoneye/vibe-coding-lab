# Hex Editor: a file as a picture

`hex-editor/index.html` shows any local file three ways at once: as a table of hex digits and characters, as a picture
with a dot for every byte (or stretch of bytes), and as a tree of named parts. It edits, searches and saves a copy.

## Rules
- A wrong byte in a saved file is the worst possible fault. The opened file is never written to and never uploaded.
- It is a tool: no scene, no animation loop. Nothing is drawn while nothing changes.

## How the bytes are kept
- `Doc` is an immutable list of pieces, each pointing into the opened file or into an append-only buffer of new bytes.
  An edit replaces pieces; an undo step keeps only the pieces that differ. Replace all is one step.
- `Reader` reads the document at any offset; short reads are errors, never zeros.
- `buildCopy` keeps untouched stretches of 64 KiB and more as references to the opened file. It then reads the copy back
  and compares length, both ends and the surroundings of every change (at most 2,000 places) before the download starts.
- Modes: overwrite (default, size fixed), insert (size may change), read only.

## Long work
Picture, statistics, structure, search and checksums are jobs that take a `Reader`. They run in a worker made from the
shared code, or on the page when workers are refused. Files over 32 MiB are sampled for the picture and the statistics
(2,048 or so spots of up to 16 KiB); search, checksums and saving always read every byte.

## The picture
Row by row, along a Hilbert curve, or one dot per byte around the table. The row length is a power of two that lets the
whole file fit with one byte per dot; it can be set by hand to straighten an unpacked picture. Colours are shared with
the table. The curve beside it is the entropy in windows of at least 256 bytes.

## Samples
Made by the page, the same every time: a stored ZIP whose bitmap starts at a multiple of 256 so that the planet is
visible in the picture, a PNG with one wrong byte, a 65-byte WebAssembly module, all 256 values, an empty file.

## Tests
`node hex-editor/test.mjs`: 300 random edits on each of twelve file sizes against an independent model that patches 64 KiB
blocks, mixed inserts and deletions against a plain array, search against trying every offset, checksums against Node's,
damaged files through every structure reader.

## Known limits
Lengths and offsets stored inside a format are not adjusted when bytes are inserted. A selection can be changed up to
64 MiB at a time, the clipboard takes 2 MiB, a search lists at most 100,000 matches.
