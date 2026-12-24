# MIT SCHEME-79

A standalone HTML page that simulates the SCHEME-79 chip, the single-chip Lisp
processor that Jack Holloway, Guy Steele, Gerald Sussman and Alan Bell designed
at MIT in 1979. Write Scheme, watch it become typed list structure in memory,
then step the chip one clock cycle at a time: the single 32-bit bus, the ten
registers, the MICRO and NANO sequencers, the memory pads and the garbage
collector. No dependencies and no network.

Open `index.html` in a browser. That is the whole thing.

Silicon Observatory No. 005, after `intel-4004/`, `mos-6510/`, `zilog-z80a/`
and `acorn-arm1/`.

## The picture

The page opens as a lit 3D scene: the laboratory on the night of 9 January 1980,
when the chips came back. `V` or *Plain page* shows the page without it.

- **The bead tray** is the memory. One cup is one pair: a large bead for the CAR,
  a small one for the CDR, coloured by type. Cords go to the pairs they point at.
  With more than 1,024 pairs a cup stands for several.
- **The rack** holds what the registers EXP, VAL, ARGS, DISPLAY and STACK point
  at, as strings: down is CDR, to the side is CAR. The last hook is for a pair
  that you click.
- **The night cleaner** is the garbage collector. He goes where DISPLAY, EXP and
  NEWCELL point while the microcode marks, sweeps and relocates. *Next
  collection* runs ahead to his next round; *Grey garbage* shows what nothing
  points at any more. Above 4 kHz he makes one round in three seconds instead.
- **The chip, die, board, host and keyboard** show each clock cycle: which
  register drives the bus, which takes the word, which half of memory answers.
  2, 20 and 200 Hz are there to watch single words.

The real chip has no tray, no rack and nobody with a broom. The memo gives the
size of the die, the registers, the two PLAs and the names of the 44 signals. The
package, the order of its legs, the places of the blocks and the board are
guesses. *Picture > What is true here* lists all of it.

The picture reads the emulator and never changes it. Without WebGL 2 the page
shows the plain view.

## What is the memo's

Everything the chip does comes from *The SCHEME-79 Chip*, MIT AI Memo 559
(January 1980):

- the 32-bit word (1 mark bit, 7 type bits, 24 data bits) and the octal type codes;
- the ten registers and what each one can do (to-type, to-address, the EXP
  decrementer, the NEWCELL incrementer, the sense lines);
- the pads and their read and write cycles, including FREEZE for slow memory;
- the complete microcode from the appendix, transcribed as printed. That
  covers the evaluator, the storage allocator, the Deutsch–Schorr–Waite
  marker, the two-finger compacting sweep and the broken-heart relocation.

## What is this page's

- **The compilation.** The memo describes how its micro-LISP became vertical
  MICRO words and horizontal NANO words and prints a few of them, but not the
  PLA contents. This page compiles the listing the same way: 343 micro-words in
  the chip's 9-bit state space, with even/odd branch pairs and copied
  micro-words. Cycle counts are close to the real chip's, not equal to them.
- **The FRAME/DISPLACEMENT split** of a lexical address (12 + 12 bits).
- **The host** that loads memory, supplies interrupt vectors and turns
  GC-NEEDED into an interrupt. The real chip had an MIT Lisp Machine and
  Howard Cannon's interface board for this.
- **The Scheme-to-S-code translator.** The memo does not publish one.
- **The console**: two I/O nodes at the top of node space.

## How close it gets

The memo timed `(fib 20)` with Peano addition, 32K cells and a 1595 ns clock:
6765 in about a minute. This page takes 28.7 million cycles, which is 46
seconds of chip time, and garbage-collects 38 times.

## Tests

```bash
node test.mjs
```

The engine lives in the `<script id="shared-code">` block of `index.html`, and
`test.mjs` runs its suite under Node. The central test runs a second machine
that interprets the micro-LISP listing directly, statement by statement, and
requires the compiled chip to match it at every dispatch: the same registers,
and the same memory writes in the same order. The suite also covers:

- the compiler's state assignment;
- the pad sequences;
- every S-code form;
- lexical addressing;
- the collector's invariants: compaction, marks cleared, no broken hearts
  left reachable, symbols that never move;
- MEMTOP interrupts and user interrupts;
- the translator's output against the memo's Figure 2;
- undo;
- an end-to-end run of each demo, checking what its note claims.

It then checks the picture without a browser: that the `shared-code` block is the
one the picture was made for, byte for byte; how a list is hung up; that the pairs
counted as reachable at the start of eight collections are exactly those the chip
marks; that the tray shows every pair in use; and the facts table and its shapes.
