# Linn Rekursiv: a warehouse of numbered crates

The page opens as a lit 3D picture of Objekt on its board, with a model warehouse
behind it. The emulator, its programs, panels and texts are untouched.

## Idea

- The Rekursiv has no addresses, only object numbers, and was built by a turntable
  maker to run its factory. So an object is a crate with a number.
- One bay = one slot of the pager table (number mod slots). One crate = the object in
  that slot. Colour = class; lamp = new, changed or on disk; height = size.
- New objects come from a bench, faults come up from the cellar (disk), collisions send
  a crate down, the collector fills a skip. A crane goes to the slot in use.
- Two strips of light on the floor are the two halves of DRAM.

## Parts

- `chip-facts`: pins, die, board, warehouse, views, places, ready-made settings, what is
  true, sources. `chip-crates`: shelves, crates, crane, and `Store`, which follows the
  pager tables. `chip-room`: things in the rooms. `chip-link`: the only block that
  touches the page's machine. Geometry, shaders and view are those of the series.
- 384 crates are one mesh. Their place, colour, label and lamp are in a small float
  texture that is written each frame.

## Decisions

- Opens with COPYTREE at 30 microwords a second: new crates appear at once, and the
  shelves stay filled.
- P stays the page's power switch, so the settings of the picture are on O.
- 16, 64 and 256 slots have shelves of their own size. 65,536 slots show one aisle of
  256.
- Calm at speed: a bay changes at most every 1.4 s (1.8 s with 16 bays), a crate sets
  off at most every 0.6 s, the crane stands still for 1.8 s between bays, and the light
  on a crate stays at least 0.45 s. Without these limits, crates and the posts of the
  crane crossing a close view flashed up to 6 times a second.

## Sourced and guessed

- From BYTE, November 1988: the units, 299 pins, 1.5 micron CMOS gate array, 10 MHz, and
  the places and colours of the large parts of the board, measured in the photograph.
- Guessed, and said so on the page: the die's size and layout, the pins' jobs, the small
  parts, which board is which memory, the turntable and all rooms.

## Tests

`test.mjs` runs the 26 emulator tests, holds emulator and panels to fingerprints, and
compares the crates with the pager tables for all programs and all four table sizes.
