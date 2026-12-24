# Cylinder Tetris: a magic lantern

Two players stack blocks on two rings, one inside the other, on one keyboard.

**The idea of the picture.** A lamp hangs in the middle of the rings and the blocks are its coloured glass. `lampAt(P)` follows the ray from the lamp to any point P, crosses the inner and the outer ring and reads two small textures (one texel per cell) that hold the present game. Floor, columns, trees, rain, snow and haze all ask that one function, so the light in the room is the game: a falling piece sweeps its patch, a full row lets a flood through.

**Passes.** (1) half-size mirror picture for the floor, (2) the scene without the front half of the outer ring, (3) haze at a third of the size, 26 steps, 4x4 ordered start and 4x4 blur, (4) the front half of the outer ring, which refracts and tints 2 and 3 so the inner player stays visible, (5) glow and tone. Distance to the camera travels in alpha, so no depth texture is needed. The scale of the picture drops from 1 to 0.5 when frames are late and is tried upwards again.

**Rules.** `TC` in the shared-code block. The classic game (pieces, kicks, points, levels, falling speed, 0.5 s flash) is checked in `test.mjs` against a second, compact version of the rules over long games. Options that are not the default: rubble, race, clock, three speeds, start levels, 16 to 32 blocks round, every shape in turn, same pieces for both, up to three pieces ahead.

**Input.** Each press goes into a queue per player and is carried out in the next step of 1/60 s. The page repeats held keys itself, per player: a keyboard only repeats the last key pressed, which would stop the other player. A held drop key drops one piece.

**Computer.** Tries all turns and segments, scores rows, covered gaps, height and steps, then presses the same keys as a person. Skill sets the pace and the noise in its judgement.

**Camera.** Still by default for two players, following the piece when one person plays; also split (a camera for each half) and turntable. Flat maps show each ring cut open, with the middle facing the camera.

**Simplified.** Blocks tint but do not bend the light on its way out, no light bounces between blocks, the empty tube counts as smoked glass so the colours win.

**Plain look.** `V`, also used when half-float targets are missing: translucent blocks and wireframes.
