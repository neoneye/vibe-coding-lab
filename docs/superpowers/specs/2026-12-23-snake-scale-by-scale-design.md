# Snake: scale by scale

Snakes seen from close enough to count the scales, in the places where people least want one:
a temple by night, a desert at sunset, a branch in the rain, a hotel bathroom. "Plain" shows
the same animals as simple shapes on flat ground; `V` toggles. The model of how a snake moves
is the same in both looks.

## Parts

- **SnakeCore** (`shared-code`): anatomy, the friction solver, five gaits and a resting pose on
  a branch, the raised neck, the meal on its way, the moult, species, and settings in a link.
- **NightForest**: the picture engine shared with `centipede/` and `spider/`.
- **Skin**: the body is one tube placed by the graphics card. Scales, keels, bare skin between
  them and the belly shields are drawn per pixel, one texture pixel per scale for the pattern.
- **Head**: a shape per family. Shields and relief are baked into a texture, coarse at first and
  then row by row between frames, so that a slider can be dragged. Jaws, fangs and tongue move.
- **Sets**: temple, bathroom, desert, branch. Moss and autumn leaves come from NightForest.

## Decisions

- Indoors a snake is steered in rounds. A soft limit let it leave through the wall.
- Free camera keeps watching what the camera before it watched: the head, or the whole body.
- An open mouth lifts the neck a little, or the lower jaw would go into the ground.
- A search for the sliding speed that runs away (over three times the speed of the wave) is
  thrown out, and the last answer kept.
- Old models are thrown away after the next picture, so that their shaders can be reused.
- If frames are slow, fewer pixels are drawn, down to half. A paused picture is not redrawn.
  Without half-float textures, or if a shader fails: Plain.

## Sourced, simplified and guessed

- Sourced: the friction model (Hu, Nirody, Scott and Shelley, PNAS 2009).
- Typical values from general knowledge, not checked one by one: scale rows, sizes, colours.
- Simplified: one clear layer for the sheen, head shields by family and not by species.
- Guessed: everything about how heat looks to a snake. The mouse's helmet is not standard.
- Friction backwards has almost no effect in these gaits, because no part of a gripping body
  slides backwards along its own length. The label says so.

## Checks

`node snake/test.mjs` runs the core tests, about a minute. `?selftest` presses every control
and tries every species in every mode.
