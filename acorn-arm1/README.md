# Acorn ARM1

A standalone HTML page that emulates the ARM1 — Acorn's 1985 32-bit processor,
about 25,000 transistors, designed by Sophie Wilson and Steve Furber. Write ARM
assembly, step it one instruction at a time, and watch the registers, memory and
framebuffer change. No dependencies, no network, no Acorn ROMs.

Open `index.html` in a browser. That is the whole thing.

The point of the page is what is missing. A 32-bit processor with no multiplier,
no coprocessor interface, no MMU and no microcode, in a quarter of the
transistors a 68000 needed.

## The picture

The page opens on a lit 3D picture: a laboratory in Cambridge on 26 April 1985,
the afternoon the first chips came back. The ARM1 lies open in its clamp on a
development board, drawn with WebGL 2 and no library. The monitor shows the
page's own framebuffer. Addresses, data and register bits glow for the
instruction that is being shown. The emulator completes an instruction in one go;
the picture notes its memory accesses on the way and plays the fetch, the work
inside and each transfer one after another. At a fast clock it shows a sample,
and the caption says so. *Follow the light* steps the machine and goes along.

- All instruments of the plain page open in a drawer from the row of buttons.
  `V` shows the plain page, `?plain` opens it.
- Keys: `V` plain page or picture, `F` follow, `L` labels, `P` picture settings,
  `+` and `-` distance. The drawn keyboard can be clicked: Space, S, B and R do
  what they do on the page, and 1 to 9 or f1 to f9 start a program.
- **The cask** is a barrel shifter that turns. It has 32 staves with a lamp each,
  inside a ring that shows the word as it came. It turns for every shift the
  program asks for, or by hand: click the lamps, the keys of the box in front of
  it, or the bar under the picture (LSL, LSR, ASR, ROR, RRX, 0 to 32 places).
  Amber bits have moved, blue ones came round, pink ones are copies of the sign.
- **The crossbar** view shows what the chip does instead: 32 by 32 switches, of
  which one slanted row closes, or two for a rotation. Nothing moves.
- **The meter** reads zero until its red lead is plugged in, after the story that
  the chip ran on what leaked in through its other pins. The page names the
  source, and says that accounts differ.
- *Calm flashing* (in the picture settings, on at the start) keeps areas of the
  screen from flashing more than three times a second, on the monitor and in the
  small framebuffer panel. Without the picture it is always on.
- Beside the picture the emulator gets about 9 ms of each frame. If a device
  does not reach the chosen speed that way, the caption tells the speed reached.
- The die is laid out after the floor plan in Acorn's manual of 1986. What is
  inside its blocks, and the whole board, is made up. *Picture > What is true
  here* lists it, with the sources.
- Without WebGL 2 the page falls back to the plain look.

The code is in blocks of its own at the end of `index.html`: `chip-geometry`
(shapes), `chip-facts` (one table: package, pins, die, board, monitor, places),
`chip-cask` (the arithmetic of the cask), `chip-room` (things and pictures in the
rooms), `chip-shaders`, `chip-view` (picture and controls), `chip-calm` (limits
flashing), `chip-link` (the only block that knows this emulator), `chip-start`
(puts it on the page), and the style block `chip-style`.

## What is emulated

- ARMv1 exactly, which is what the 1985 silicon ran: the sixteen
  data-processing operations, `B` and `BL`, `LDR` and `STR`, `LDM` and `STM`,
  and `SWI`. That is the entire instruction set. No `MUL` — multiply arrived
  with ARM2 — no `SWP`, no coprocessor instructions, no `MRS`/`MSR`, no MMU.
- A 4-bit condition on every instruction, all sixteen codes including `NV`.
- The barrel shifter on operand 2, including the `LSR #0`, `ASR #0` and `RRX`
  forms, shift amounts given in a register, and the shifter's carry-out.
- R15 as program counter and status register in one word: flags in bits 31-28,
  the interrupt disables in 27-26, a 24-bit word address in 25-2, and the mode
  in 1-0. Reading it gives the instruction's address plus 8, or plus 12 for the
  shifted register when a register supplies the shift amount; storing it gives
  plus 12.
- Banked registers for all four modes, 25 in all as in Acorn's manual of 1986: FIQ
  has R10 to R14 of its own, IRQ and SVC have R13 and R14. (The ARM2 and ARM3 gave
  FIQ R8 to R14.)
- Exceptions with the documented return addresses, and a real address exception
  past 26 bits — genuine ARM1 behaviour that disappeared after ARM2.

## The invented parts

The ARM1 had no display hardware. It was a prototype on a board that plugged
into a BBC Micro, and it was ARM2 that reached the Archimedes. So the
framebuffer at `&100000` — 320 by 200, one byte per pixel as 3-3-2 RGB, no
palette and no interleaving — and the timer at `&200000` are this page's own
inventions, and the page says so wherever they appear.

## Assembler

ARM syntax with Acorn conventions. `&8000` hex, `%1010` binary, decimal, `'A'`;
`.` is the current address. Condition and `S` suffixes on every mnemonic,
register lists like `{R0-R3, PC}`, and `LDR R0, =value` with a literal pool.
That last one earns its place: an ARM immediate is an 8-bit value rotated right
by an even amount, so when a constant cannot be encoded the assembler says
exactly that and points at `LDR =`.

Directives: `ORG`, `EQU`, `DCB`, `DCW`, `DCD`, `FILL`, `ALIGN`, `POOL`.

## Tests

```bash
node test.mjs
```

The emulator, assembler and disassembler live in the `<script id="shared-code">`
block of `index.html`; `test.mjs` pulls that block out and runs the suite under
Node. It covers the barrel shifter in every form, immediate encoding both ways,
all sixteen condition codes, each data-processing operation and its flags, R15's
pipeline offsets, branches, every transfer and block-transfer addressing mode,
mode banking, each exception, the timer, the assembler and its literal pool,
undo, and an end-to-end run of each of the nine demo programs.

It then checks the picture's table and shapes, the limit on flashing, and that
the cask and the crossbar agree with the emulator's own shifter in some 27,000
shifts. `banks` fills all 25 registers and reads them back from every mode.
`onlyTheBank` puts back the passages about the bank of FIQ and compares the rest
of the shared code with a hash. Change that hash when you change the emulator.
