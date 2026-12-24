# MIT SCHEME-79: lists as strings of beads, the collector as a night cleaner

The SCHEME-79 page gets the lit picture of the Silicon Observatory series (see the
note on mos-6502), with its own place, chip and board. Its special subject is what
the chip is about: list structure, and the garbage collector.

## Decisions

- **Opening view.** Bead tray, rack, cleaner and board in the laboratory on the
  night of 9 January 1980. It runs *Tail calls in constant space* at 1 kHz from
  cycle 6,500: the tray fills in six seconds, then it is swept, and so on.
- **The tray.** 32 x 32 cups, one for each pair. Marked beads glow, a moved pair
  leaves a broken heart. Above 1,024 pairs a cup stands for several.
- **The rack.** Down is CDR, right is CAR. `ChipBeads.layout` draws each pair once,
  so that rings and the reversed pointers of the marker end by themselves.
- **The cleaner** goes to the pair in DISPLAY (marking) or EXP (sweep, relocation);
  his cart stands at NEWCELL. He is a follower with a delay, so a fast scan makes
  him cross the tray instead of jumping. Above 4 kHz he makes a round of 3 s, and
  the rows behind him are read from memory as he passes.
- **Garbage** is worked out by following pointers from the registers. A test
  requires it to equal the marks that the real microcode sets.
- **One beat is one clock cycle**, read from the emulator's own trace of 64 cycles.
  Nothing is wrapped but the page's `render`, which wakes the sleeping picture.
- **Many small things** (beads, cords, tags) are drawn from one shape each, with
  their places in a texture. That part of the view is new to the pattern.
- **Flashing.** Tray and rack are sampled less than twice a second at a fast clock,
  with a cross-fade. The strongest measured was 2 flashes a second.

## Sourced, simplified, guessed

The page lists it under *Picture > What is true here*. Sourced: size of the die,
registers, PLAs, signals, microcode, dates (AI Memo 559). Guessed: the package with
48 legs and their order, the floor plan, the board, memory in chips of 8 bits. The
museum's specimen measures 41 x 25 mm, which does not match the drawn package.

## Checks

`node mit-scheme-79/test.mjs`: the 48 emulator tests unchanged, a checksum of the
emulator, the beads, the tray, the facts table and the shapes.
