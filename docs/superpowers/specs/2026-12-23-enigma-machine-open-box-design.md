# Enigma: a machine one can open

The page shows the machine itself, an oak box on a desk at night, and lets the visitor see why a letter becomes another
letter: pawls turn the wheels, the current goes through plugs and wheels to the reflector and back, a lamp lights.

## Decisions
- The cipher code decides everything; the picture only draws it. `traceLetter` gives every station of the current,
  `wheelLog` the wheel positions at any letter. Both are tested against the cipher.
- One set of form elements serves both looks. With the 3D machine they sit in tabs beside it; "Plain page" (Shift + V,
  since V is a letter of the cipher) shows them as one page, which is also what a browser without WebGL 2 gets.
- The first key has ten cables in the board, because an empty board hides how the machine was used.
  "Restore defaults" empties it. A link with its own key or message is left alone.
- Seven views, each with the parts opened as it needs: machine, keys, wheels, plugboard, current, stepping, wheels apart.
- "Follow the current" stops at each station and names the letters and the wheel's own wire.
- Silent until sound is switched on. Nothing turns by itself; the turntable is a switch.
- The war is treated soberly: no army marks or emblems, no jokes; the notes say what the traffic carried.

## Drawing
- Raw WebGL 2, no library. Shapes are built in code, in centimetres. Two shadow maps, an analytic room for reflections,
  ambient occlusion, haze, bloom, depth of field and a film step. See-through parts are drawn in a second pass.
- A picture is drawn only when something changes. While pictures come too slowly the resolution drops, and one sharp
  picture follows when all is at rest.

## Sources
- Wiring, notches: Wikipedia, "Enigma rotor details". Pawls, notch position, plug switches, order of the current:
  D. Rijmenants, "Technical Details of the Enigma Machine". Layout, switch, lamps, battery: Crypto Museum (Enigma I, M4).
- Judged by eye: most sizes. Invented: wire colours, how wires lie, glass cover, the rooms.

## Tests
`node enigma-machine/test.mjs` runs `ref/test.cjs` (published messages, comparison with a Python version, the form) and
then checks the traced current, wheel log, notches, double step and number of keys.
