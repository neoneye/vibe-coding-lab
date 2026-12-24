# Acorn ARM1: the afternoon the first chips came back

The ARM1 page gets the lit picture of the Silicon Observatory series (see the
notes on mos-6502, zilog-z80a and mos-6510), with its own place, chip and board,
and a barrel shifter that can be seen to turn.

## Decisions

- **Opening view.** A bench in Cambridge, 26 April 1985, about three o'clock: the
  chip in its clamp, a monitor on a beige host, a meter, a cask, bottles on ice in
  the waste-paper bin. It opens with *Timer interrupt*, which paints the screen
  row by row and never makes it flash.
- **The cask.** Every shift is a turn of the word by some places, with some bits
  then replaced. So one cask of 32 staves can show LSL, LSR, ASR, ROR and RRX.
  Colour tells what a bit is: moved, come round, or a copy of the sign. It follows
  the program, or is set by hand from the lamps, the box, the bar or the settings.
- **The crossbar beside it.** The cask is a model, and the page says so. The die
  view shows the real thing: a 32 by 32 grid where one or two slanted rows close.
- **`ChipCask` is plain arithmetic** without a picture, so the tests can compare it
  with the emulator's `shifter()`.
- **32-bit values in the light texture** are kept as two halves of 16 bits, since a
  32-bit number does not fit a half float.
- **Instructions, not cycles.** The link wraps `step`, `conditionHolds` and the four
  read and write functions of the one processor and bus, and notes each access. The
  real chip overlaps three instructions, and the page says that this is missing.
- **The meter.** The leakage story is told as Hermann Hauser tells it, with source,
  and with the remark that accounts differ. The red lead is only a picture: the
  emulator knows nothing of it.
- **Settings from a link** are checked before use. A broken link opens the page as
  usual.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. In short: pins, blocks,
floor plan, size and register count follow Acorn's manual of 1986 and the articles
of Ken Shirriff. Block interiors, the board, the lettering and the rooms are ours.

**FIQ has R10 to R14 of its own**, in the emulator, the texts, program 8 and the
picture. The manual counts 25 registers, and Dave Mugridge's article on the register
bank names these five. The ARM2 and ARM3 gave FIQ R8 to R14.

## Checks

`node acorn-arm1/test.mjs`: the emulator suite, plus the facts table, the order of
the 84 pads, the shapes, the keys, the 25 registers in every mode, the cask and the
flash limit. A hash proves that apart from the bank of FIQ the emulator is as it was.
