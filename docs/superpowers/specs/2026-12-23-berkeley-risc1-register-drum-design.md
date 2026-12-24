# Berkeley RISC I: register windows as a drum

The RISC I page gets the lit picture of the Silicon Observatory series (see the
note on mos-6502), with its own place, chip and board, and a drum of registers.

## Decisions

- **Opening view.** The drum, the opened chip on its board and the terminal, in a
  university laboratory in late sun. It runs *Parameters in registers* at two
  instructions a second, because its calls turn the drum within seconds.
- **The drum.** One row of 32 bulbs for each physical window register, in their
  order; a fixed frame carries the names. The turn is `-CWP x frame size`, so a
  call rolls it up by one window. `ChipDrum.layout` is plain arithmetic, and the
  test compares it with the emulator's `mapRegister` for both register files. The
  globals sit on a desk plate in front, as they never move. Bulbs are coloured by
  LOW, LOCAL and HIGH, by window, or by value.
- **It is said to be an idea**: in the caption, on a plate of the drum, and first
  in *What is true here*. *Columns* shows the same bits on the die.
- **The emulator is not changed.** The link wraps `step` of the one processor and
  notes the registers before and after. At a fast clock it takes samples.
- **One set of legs.** Address and data share 32 legs. *Step* and *Follow the
  light* show both in turn. Running by itself, the light passes once for each
  instruction: twice was 4.5 flashes a second over 7 % of the picture.
- **The terminal** has one colour, so the settings for a colour tube are left out.
- **Seven places**: laboratory, layout room at night, the day of the wafers, the
  yellow room, a lecture hall, a museum, and a microscope.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. In short: size and place of
the main blocks, 78 columns, 84 legs, shared address and data legs and the boxes
of the board are sourced (Sequin and Patterson 1982, Peek 1983, the published
photograph). Block interiors, the pad of each signal, a few small blocks, the
board's layout and the rooms are ours.

## Checks

`node berkeley-risc1/test.mjs`: the 45 emulator tests unchanged, plus the facts
table, the shapes, the drum's mapping and the direction of a call.
