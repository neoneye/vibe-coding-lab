# Camera Maze Horror: the night

The maze by moonlight and lamplight, with mist, weather, five places and a film look. `V` switches to the plain picture.

## What stays fixed

Rules, difficulty and level logic. One monster at a time. Nothing is asked of the camera before a click, and no effect alters the player's face. No gore: the fear comes from lamps that fail, a shed skin on a wall, notices, and crickets that stop.

## Light

- Lamps and machines are baked on a plan of the maze from above (`NightCore.patch`): light, direction and distance per spot, with straight-line occlusion. Two half-float textures serve every surface and the mist, so the number of lamps costs nothing per pixel.
- One lamp's part can be taken out of the sum, which is how lamps flicker and fail near the monster.
- Sun or moon: one directional light with a shadow map. Torch, candle and rose: worked out in the shader, without shadows.
- The code hooks into three.js through its shader chunks, behind the define `NIGHT`, so the plain picture is untouched.

## Picture

World with distance per pixel, mist in a small buffer (18 steps, dither, depth-aware blur and upsampling), depth of field, bloom, tone curve, film. Sharpness follows the frame rate between 50 and 100 %. Without half-float colour buffers the page falls back to the plain picture.

## Places and settings

Hedge, maize, hotel, drains, stone and grid. The four places with a nightmare (hedge, maize, hotel, drains) swap their walls after the scare. `NightCore` holds the settings, 13 presets, "Surprise me" and the link format; it has tests.

## Monster

Third leg joint and knobs, long and short back plates by turns, furrows, mouthparts with teeth, a searching head, eye glow, wet and coloured skins. The cast skins on the walls use the same anatomy.

## Sound

Wind, crickets, owl, rain, drips, hum, thunder and a low drone, made from noise and tones. Only while playing, after a click.

## Guessed

Colours and strengths of all lights, mist density, the moon's size (drawn larger than it is), eye glow, and the sounds. Lamplight does not cast shadows of the monster.
