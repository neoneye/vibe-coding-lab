# MOS 6510: the hottest evening of July 1983

The 6510 page gets the lit picture of the Silicon Observatory series (see the
notes on mos-6502 and zilog-z80a), with its own place, chip, board, tube and a
cassette recorder.

## Decisions

- **Opening view.** Low sun through the window of a pine attic, a fan, a lake with
  everybody else in it. In front the opened chip on its board, behind it a beige
  case with brown keys and a monitor. It opens with *Raster wash* at 200 kHz: the
  bars stand still at any speed, because the loop takes a third of a line.
- **The die follows a photograph.** Its pads were matched with the pins by going
  round in order. That also places the port: three columns beside the pads of P0
  to P5, marked as our reading. The rest of the core is laid out like a 6502.
- **Accesses, not cycles.** The link wraps `step`, `address`, `read`, `write`,
  `push` and `pull` of the one processor and bus object and notes each access. The
  emulator models no internal cycles, and the page says that they are missing.
- **A cassette that needs patience.** `ChipTape` works out leader, header, both
  copies and gaps from the published pulse lengths. PLAY finds the next program,
  and the page then loads it by its own means, so the emulator stays as it is. A
  ninth recording of 38,911 bytes takes over twelve minutes and always fails.
  Reels and counter turn with the tape. Hurry, azimuth and winding are settings.
- **Things that turn** (reels, counter, fan) are meshes of their own with one angle
  each. They stop with the machine or the tape, so an idle page draws nothing.
- **Calm flashing** is taken over from the Z80A page. The page's own programs do
  not need it; a program typed by a visitor may.
- **Sun near the die.** Strong light is dimmed when the camera comes close, or the
  metal washes out the register bits.
- **Rooms.** Attic, the same night, a snow day, living room, department store, copy
  party, flea market, microscope. Names other than those already on the page, and
  all logos, are left out.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. In short: pins, port bits,
die layout in the large, chip numbers, tape timing, sizes and price are sourced.
Size of the die (none found), block interiors, copper, places of the parts, pins of
the other chips (from memory), the recorder's inside and the rooms are ours.

## Checks

`node mos-6510/test.mjs`: the emulator suite unchanged, plus the facts table, the
order of the pads, the shapes, the 66 keys, the 33 cm of glass, the flash limit and
the timing of the cassette.
