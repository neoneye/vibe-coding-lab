# MOS 6502

A standalone HTML page that simulates the MOS 6502 one clock cycle at a time,
on a KIM-1-style single-board computer. Every cycle is a bus access, and the
page shows each one: a logic analyser strip (φ2, SYNC, R/W, address, data,
IRQ, NMI), what that cycle is for, and which part of the chip it came from.
No dependencies, no network, no MOS or Commodore ROMs.

Open `index.html` in a browser. That is the whole thing.

Silicon Observatory No. 009. The instruction-level sibling is `mos-6510/`
(the Commodore 64's version of the chip); this page is about what happens
inside each instruction.

## The picture

The page opens on a lit 3D picture of the machine: an opened chip on its board,
drawn with WebGL 2 and no library. Address, data and register bits glow for the
cycle that is being shown. Below about six cycles a second every cycle is
shown; above that the picture shows a sample, and the caption says so. *Follow
the light* steps the machine and goes along with one cycle, from the register
to the memory chip and back. The keys on the drawn keypad work.

- All instruments of the plain page open in a drawer from the row of buttons.
  `V` shows the plain page, `?plain` opens it.
- Keys: `V` plain page or picture, `F` follow, `L` labels, `P` picture
  settings, `+` and `-` distance.
- The die is a sketch. The order of its blocks follows sources; what is inside
  them, and the copper on the board, is made up. *Picture > What is true here*
  lists it.
- Without WebGL 2 the page falls back to the plain look.

The code is in blocks of its own at the end of `index.html`: `chip-facts` (one
table: package, pins, die blocks, board, places), `chip-geometry` (shapes from
that table), `chip-shaders`, `chip-view` (picture and controls), `chip-link`
(the only block that knows this emulator), `chip-start` (puts it on the page),
and the style block `chip-style`. The functions that `chip-link` has to offer
are listed at the top of `chip-view`.

## What is simulated

- The 6502 at cycle level. Every documented opcode and the stable
  undocumented ones are built from their real bus sequences: the dummy read
  at PC, the unindexed zero-page read, the wrong-page read before an index
  carry is fixed, the read before every indexed store, the double write of
  read-modify-write, JSR fetching its high byte after the push, and the
  `JMP ($xxFF)` page wrap. Cycle counts come out of those sequences, not a
  table.
- Reset, IRQ, NMI and BRK as one seven-cycle sequence. Reset reads the stack
  instead of writing it. Interrupts are polled at the end of an instruction's
  second-to-last cycle (so CLI, SEI and a taken in-page branch delay them the
  way the chip does), NMI is edge-triggered, and an NMI arriving during BRK or
  IRQ takes over the vector.
- The board: 1 KB of RAM, two 6530 RRIOTs (ports, direction registers, the
  interval timer wired to IRQ, 64 bytes of RAM each), six multiplexed LED
  digits through a 74145 decoder, the 23-key keypad with ST (NMI), RS (RES)
  and the SST single-step switch, and eight LEDs on the application port.
  Only A0–A12 are decoded, so the vectors at `$FFFA` are read from `$1FFA`,
  and unfitted addresses return the last byte on the data bus.
- A monitor in ROM, written for this page. It follows the KIM-1's conventions
  (keys, zero-page layout, RAM vectors at `$17FA`–`$17FF`), but none of its
  code is the KIM-1's, which is MOS Technology's copyright.
- Back undoes up to 4,096 cycles, RIOTs and RAM included.

Not simulated: half-cycles (φ1/φ2 are drawn for reference), RDY and SO, the
cassette and teletype interfaces, and the unstable undocumented opcodes. Those
are fetched, and then the machine stops rather than invent a value. The
"Model & limitations" panel on the page lists the rest.

## Demos

1. Every cycle is a bus cycle: fetch, operand, read-modify-write on a port
2. Reset, the stack, a subroutine: the reset sequence, JSR and RTS
3. Crossing a page costs a cycle: indexed reads and stores
4. The JMP ($xxFF) bug
5. One digit at a time: the display wiring
6. Six digits from one port: multiplexing
7. Hundredths by interrupt: timer IRQ and decimal mode
8. The monitor and the keypad: GO, ST, single step

## Tests

```bash
node test.mjs
```

The CPU, board, monitor, assembler and demos live in the `<script
id="shared-code">` block of `index.html`. `test.mjs` pulls that block out and
runs the suite under Node. The suite covers the cycle count of every opcode, with and
without a page crossing, bus sequences, interrupt timing, decimal mode, the
6530 timer, undo, the monitor driven through the keypad, and each demo's
"what to watch" claim. It then runs the cycle core in lockstep against the
separate instruction-level core in `../mos-6510/` on random programs,
comparing registers, memory and cycle counts. One known difference is
excluded: a JSR whose operand sits where it pushes, where the cycle core
behaves like the real chip. Last, it
builds the drawn chip and board from their table of facts and checks that the
blocks lie on the die, the buses are wired and every number is finite.
