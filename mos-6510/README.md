# MOS 6510

A standalone HTML page that emulates the CPU inside the Commodore 64. Write
6502/6510 assembly, step it one instruction at a time, and watch the registers,
memory and screen change. No dependencies, no network, no Commodore ROMs.

Open `index.html` in a browser. That is the whole thing.

## The picture

The page opens on a lit 3D picture: an opened 6510 on the board of a home
computer in an attic, on the hottest evening of July 1983, drawn with WebGL 2 and
no library. The tube shows the page's own screen, raster bars and all. Addresses,
data, register bits and the six port wires glow for the memory access that is
being shown. The emulator completes an instruction in one go; the picture notes
its memory accesses on the way and plays them one after another. At a fast clock
it shows a sample, and the caption says so. *Follow the light* steps the machine
and goes along with one access at a time.

- All instruments of the plain page open in a drawer from the row of buttons.
  `V` shows the plain page, `?plain` opens it.
- Keys: `V` plain page or picture, `F` follow, `L` labels, `P` picture settings,
  `+` and `-` distance. The drawn keyboard can be clicked: Space, S, B and R do
  what they do on the page. The keys 1 to 8 start a program, and so do f1 to f7,
  with SHIFT LOCK for the even ones.
- **The cassette recorder** loads the eight programs at true speed: ten seconds of
  whistle, everything twice, about 54 useful bytes a second. Click PLAY, or use
  *Picture > Cassette*, which also winds to a counter number, hurries the tape,
  turns the azimuth screw and can make the tape audible (off until you tick it).
  The recorder stands beside the emulator and changes nothing in it: when a load
  is done, the page starts that program. Its motor also follows bit 5 of `$01`.
- *Calm flashing* (in the picture settings, on at the start) keeps areas of the
  screen from flashing more than three times a second, on the tube and in the
  small screen panel. Without the picture it is always on.
- Beside the picture the emulator gets about 9 ms of each frame. If a device
  does not reach the chosen clock that way, the caption tells the speed reached.
- The die is a sketch laid out after a photograph. What is inside its blocks, and
  the copper on the board, is made up. *Picture > What is true here* lists it,
  with the sources.
- Without WebGL 2 the page falls back to the plain look.

The code is in blocks of its own at the end of `index.html`: `chip-geometry`
(shapes), `chip-facts` (one table: package, pins, die, board, tube, recorder,
places), `chip-tape` (the cassette), `chip-room` (things and pictures in the
rooms), `chip-shaders`, `chip-view` (picture and controls), `chip-calm` (limits
flashing), `chip-link` (the only block that knows this emulator), `chip-start`
(puts it on the page), and the style block `chip-style`.

## What is emulated

- All 151 documented opcodes plus the stable undocumented ones (`SLO RLA SRE
  RRA SAX LAX DCP ISC ANC ALR ARR SBX LAS`, the undocumented `NOP`s and
  `SBC $EB`). `JAM` halts, as it should.
- Cycle counts including page-cross and branch penalties, the `JMP ($xxFF)`
  page-wrap bug, zero-page index wrap, and decimal-mode `ADC`/`SBC`.
- The 6510's own I/O port at `$00`/`$01`, including the banking rules: write
  `$30` there and the VIC registers really do disappear behind RAM.
- A VIC-II subset: screen RAM, colour RAM, `$D011`/`$D012` raster on PAL
  timing, `$D018` screen base, and `$D020`/`$D021` latched per raster line so
  mid-frame colour writes draw real bars.

Not emulated: SID, the CIAs, interrupts, sprites, bitmap modes, and the
unstable undocumented opcodes, which decode and then stop the machine rather
than invent a value. There is no KERNAL, BASIC, or character ROM — the 8x8
font is original artwork, and there is nothing to `JSR $FFD2` into.

## Assembler

Standard 6502 syntax. `$hex`, `%binary`, decimal, `'c'`; labels ending in `:`;
`NAME = expr` constants; `*=` / `.org`; `.byte`, `.word`, `.fill`, `.text`
(raw ASCII) and `.screen` (converted to screen codes); `<`/`>` for the low and
high byte of an address. Forward references assemble as absolute.

## Tests

```bash
node test.mjs
```

The emulator, assembler and disassembler live in the `<script id="shared-code">`
block of `index.html`; `test.mjs` pulls that block out and runs the suite under
Node. The tests cover flag behaviour, decimal mode, every addressing mode,
cycle penalties, the stable undocumented opcodes, the bus and banking rules,
undo, the assembler, and an end-to-end run of each of the eight demo programs. It
then checks the picture's table and shapes, the limit on flashing, and how long
the cassette takes.
