# Inmos T414: messages as light, processes as balloons

The T414 page gets the lit picture of the Silicon Observatory series (see the
note on mos-6502), with several chips, their links and their processes.

## Decisions

- **Opening view.** A desk in Bristol after sunset, with four transputers on a
  mother board running the prime sieve. It starts after the first ten primes, at
  20 us a second and four times slower still, so that single bits can be seen.
- **Only what the emulator runs is a chip.** A program with one processor has one
  chip and three empty sockets. A custom program may have five; the fifth stands
  on a tile of its own.
- **Links as light.** Two fibres for each link, one each way. A train of light is
  the packet in `wire.history` at the shown moment: two ones, eight bits, a zero,
  or the two bits of an answer. The page says that the links were copper, and
  that a bit is in truth about 20 m long. *Links: copper* shows wires.
- **Processes as balloons.** `ChipMany.processes` reads queues, channel words,
  timer lists and link engines. A tracker keeps one balloon for one process, by
  the address of its workspace, also when `gajw` moves it.
- **Slow motion** divides the clock further than the toolbar can. Choosing a speed
  or a program by hand ends it.
- **The emulator is not changed.** The link wraps `step`, notes one instruction for
  each chip and picture, and the last one when the machine stops. The page's frame
  loop gives the picture its share of time; on the plain page it runs as before.
- **The picture sleeps** when nothing moves and wakes when the page has something
  new to show (its `render`).
- **Seven places**: flat, dawn, rain, office, cider house, exhibition hall, and a
  microscope.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. In short: the numbered
pinout (reference manual, 1987), shared address and data legs, the arrangement of
the die (labelled photograph and die map of close relatives) and the size of the
microcode ROM are sourced. The die's size is worked out from a comparison with the
T800, not found. Insides of blocks, the board's layout, balloons, fibres and rooms
are ours. No transistor count is given, as the sources disagree.

## Checks

`node inmos-t414/test.mjs`: the 47 emulator tests unchanged, plus the facts table,
the shapes, and processes, packets and memory accesses against the emulator while
all nine programs run.
