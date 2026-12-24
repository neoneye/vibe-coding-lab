# MOS 6502: the lit chip

The page shows every bus cycle as text and lines. The picture shows where that
cycle happens: an opened 6502 on a KIM-1-style board, lit like a photograph.
It is also the pattern for the other chip pages of the series.

## Decisions

- One picture, ten views, from the whole board to between the registers. The
  same shapes serve all of them, so the camera can go along with a cycle.
- Light is information. A wave runs along the 16 address lines in the first
  half of a cycle and along the 8 data lines in the second. Bits that are one
  stay lit. Lamps, digits and register cells come from the emulator.
- At a slow clock every cycle is shown. At 1 MHz the picture is a stroboscope
  and says which share of the cycles it shows.
- The die is a sketch and says so. The order of the blocks follows Shirriff
  and the Visual6502 notes; the inside of the blocks comes from random numbers.
- The page's panels are not copied. They are moved into a drawer over the
  picture and moved back, so every control exists once.
- The plain page is the page as it was, on `V`.

## Parts

| Block | What it does |
| --- | --- |
| `chip-facts` | One table per chip: pins, package, die blocks, board, places, presets, sources |
| `chip-geometry` | Turns the table into triangles; every light has a number |
| `chip-shaders` | Materials, area lights, shadow map, haze, lens |
| `chip-view` | Camera, lights in time, controls, saving |
| `chip-link` | Reads this page's emulator; the only block that knows it |
| `chip-start` | Puts the picture on the page and takes it away |

## Drawing

WebGL 2 without a library. Multisampled half-float colour, distance in alpha.
A 512-entry texture holds each light's colour, time window and value, so a new
cycle changes one small texture and no geometry. Resolution drops when frames
take too long and rises again. Nothing is drawn while the page is idle.

## Known limits

- The die is drawn at twice its size, with far too few and too thick lines.
- The copper on the board connects the right chips by a made-up route.
- The parts of the board were placed by eye.
