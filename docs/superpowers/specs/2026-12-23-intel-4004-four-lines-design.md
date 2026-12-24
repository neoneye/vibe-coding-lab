# Intel 4004: four lines and a printing calculator

**Idea.** The page opens on a desk of 1971 and glides down to one chip on the main board of
a printing calculator, its lid off. Only four of its sixteen legs carry numbers, so the
picture is about turns: A1 A2 A3 M1 M2 X1 X2 X3.

**Parts of the page.** The emulator, its programs, texts and panels are the page; the picture
borrows one panel at a time into a drawer. `V` or "Plain page" puts everything back. Without
WebGL 2 and half-float colour the plain page is all there is.

**Script blocks**, shared in kind with `mos-6502`: `chip-facts` (table of facts, places, views,
rooms), `chip-things` (calculator and desk), `chip-geometry`, `chip-shaders`, `chip-view`,
`chip-link` (reads the emulator), `chip-start`.

**Turns.** The emulator works an instruction at a time. `ChipLink.plan()` splits one into eight
slots, or sixteen for a two-cycle instruction, after the MCS-40 data sheet: which nibble, which
way, which chip answers, which blocks work, when each register changes. The strip under the
picture shows them, and a click holds one.

**Count.** 2,308 parts are drawn on the die: 1,807 transistors, 427 loads, 66 capacitors,
8 protectors, as found in the published masks. "Count them" lights them one by one. Only the
memory cells (192 + 144) have a known share per block; the rest is divided by area.

**Calculator.** Keys 1 to 4 are the input bits of ROM port 0, the three lamps are output bits
0 to 2, and every WMP prints a line on the tape. No badge.

**Sources and guesses** are listed on the page under "What is true here". Block and pad places
were measured by eye in the mask drawing; which pad is which pin follows from the pin order.
No artwork of the masks is copied.

**Tests.** `node intel-4004/test.mjs` checks the instruction reference, the shapes, the count
and the slots of every opcode from random states: address, opcode and second byte must be on
the lines, and every register that changes must have a moment at which it does.
