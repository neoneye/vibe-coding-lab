# ASCII control characters: the teleprinter at the top

The page explains the 33 codes that print nothing. They were made to move a machine, so the machine
stands at the top, in 3D, and does what each code asks: prints, rings, returns, feeds, punches, reads.
Below it come the texts, the table, the cards and the eight labs.

## Decisions

- One model of the teleprinter (`class Teleprinter` in the shared block) holds paper, carriage, tape and
  queue. The flat paper and tape of Lab 1 and the 3D machine both draw that one state.
- One WebGL 2 canvas. It moves between the top of the page and Lab 1, whichever is more in view.
- Everything happens inside one character's time: code bars shift, the wheel turns and rises, the hammer
  strikes at the middle, the carriage steps, the punch goes down. "Follow" stretches that to 9.5 seconds
  and moves the camera from part to part.
- The opening shows a printed sheet and an operator who goes on typing. He stops at the first touch.
  With reduced motion the text is there at once.
- No sound before a click or key. Then the bell only; motor and hammer are a choice.
- `V` or "Plain page" gives the page without the machine. The same page appears without WebGL 2.
- Nothing is drawn while nothing moves. While moving, the resolution goes between 0.5 and 1 by itself.

## Where the machine comes from

Teletype Bulletin 310B, volume 1 (September 1974): the wheel with 16 rows of 4 characters, its steering by
bits 1 to 5 and 7, the hammer, ten code bars, dashpot, distributor with eleven pulses, answer-back drum with
21 rows, eight reader pins, motor speed, box for the chads. Size, 72 columns, ten letters to the inch.

Our own drawing: shapes and places of the parts, the lettering, the number of levers, which bar belongs to
which bit, timing within a character, the rooms. The inside is emptier than the real one. The page says so
in the settings panel.

## Picture

Geometry is built in script, in inches. Spot lamp and window or ceiling light with shadow maps, a picture of
the room for reflections, light in the haze, ambient occlusion, depth of field, glow. Ink is a texture with
one cell per character, so overstrikes add up. Holes in the tape are cut out in the shader from the bytes.

## Tests

`node ascii-control-characters/test.mjs`: codes on tape and wire, wheel selection against the manual's
figure, the paper of every example, reader and punch, lettering, settings and address.
