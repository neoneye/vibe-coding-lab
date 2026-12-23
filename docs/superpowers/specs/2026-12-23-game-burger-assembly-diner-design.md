# Burger Assembly: the diner

A catching game in 320 x 200 pixels and 16 colours. Ingredients fall; the plate catches
them in the order on the ticket.

## Rules

- A step is 1/60 s whatever the screen's refresh rate is.
- **Arcade:** three complaints. A right catch is worth 10 x combo, a finished burger
  100 + 50 x level. Level 1 wants three burgers, level n wants 3 + n. Deliveries and
  falling speed rise with the level.
- **Working week:** seven days with patience, tips and one surprise a day: inspector
  (Tuesday, Friday), power cut, coach party, fan, critic. Dropped food attracts Gerald the
  rat, who also cleans the floor. The bell hides him from the inspector.
- **Night shift:** no complaints and no clock.
- Kitchen presets set the difficulty; "Cook" is the standard game. The high score counts
  only for Cook, Head chef and Friday night. Tables note the kitchen.
- The device used last moves the plate. A pointer move that follows a key tap within the
  same step waits for the next one.

## Picture

- Everything is painted by code into a 352 x 220 buffer of colour numbers (320 x 200 plus
  the border). A material is a walk through the 16 colours; shade picks the place on it
  and an ordered dither mixes neighbours. No pixel can leave the palette.
- Lamp, daylight, neon and fire are light maps. The background is repainted only when
  their rounded levels change.
- The television is a WebGL2 pass: colour bleed, glow, curve, scan lines, mask, noise.
  Without WebGL2 the same art is drawn as bare pixels and the television's controls hide.
- If frames stay slower than about 49 per second, the television uses fewer pixels.
- `V` switches to a plain drawing of the same game.

The palettes and the television are made by eye, not measured from a machine. It is in the
style of the C64, not a program that would run on one: the hardware's limits on sprites
and on colours per character cell are ignored.

## Code

`shared-code` holds rules, settings, tables, texts, palettes and a robot cook; `art-code`
paints without a browser. `test.mjs` runs both. The page takes `?mode=arcade|week|zen`,
`&day=N`, `?demo`, `?look=plain` and `?notube`.
