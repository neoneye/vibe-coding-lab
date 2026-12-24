# Zilog Z80A: a home computer in a bedroom of 1984

The Z80A page gets the lit picture of the Silicon Observatory series (see the
note on mos-6502), with its own place, chip and board, and a tube screen.

## Decisions

- **Opening view.** A low, wide lens at the front edge of the board: the opened
  chip large in front, coloured keys behind it, the glowing tube on the horizon.
  It opens with *Hardware scroll* at 800 kHz, because it moves all the time.
- **The tube is the page's screen.** The pixel array the page already fills is
  uploaded when it was redrawn, blended into a slowly fading texture, and drawn
  with picture lines, phosphor dots and glow. A tiny, slower copy lights the
  desk. Smooth surfaces mirror the picture. Settings: brightness, light in the
  room, lines, dots, colours astray, glow, size, beam, afterglow, and four kinds
  of phosphor. Green uses the machine's own 1-3-9 weights for blue, red, green.
- **Calm flashing.** *Raster split* at full speed made areas of saturated red
  flash about 13 times a second. `ScreenCalm` watches the screen in 24 x 16 cells
  and some larger areas; where the fourth swing of brightness, red or blue comes
  within a second, it shows that part averaged over time. The rest passes byte for
  byte. The tube, its light and its mirror images use the result, and a canvas over
  the page's small screen shows it there. The page's own canvas keeps the true
  picture. The switch is on at the start, is stored apart from the other settings,
  and no preset, link or *Start over* changes it. The preset *Chasing the beam*
  runs the program at 80 kHz, slow enough to pass unchanged.
- **Instructions become machine cycles.** The emulator is not changed. The link
  wraps `step`, `fetch`, `incR`, `read`, `write`, `in` and `out` of the one
  processor and bus object, notes the accesses, and builds one record for each:
  fetch, refresh, operand, read, write, port, interrupt acknowledge.
- **Honest speed.** The emulator gets about 9 ms of each frame beside the
  picture. The caption tells the reached speed when it falls short.
- **The die sits half a turn round** in its package, as on the real chip.
- **Keys.** The drawn keyboard uses the page's own shortcuts; blue 1 to 9 start
  programs. Other keys only go down.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. In short: pins, die
layout in the large, die size, part numbers, monitor size, prices and main key
colours are sourced; block interiors, gate array pins, copper, places of the
parts, small chips and the rooms are ours. The address multiplexers and the
video's own reads are not lit.

## Checks

`node zilog-z80a/test.mjs`: the emulator suite unchanged, plus the facts table,
the shapes, the 74 keys, the 34 cm of glass and the flash limit.
