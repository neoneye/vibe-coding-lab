# Fresnel lens: light and places

One lens, seen seven ways: an exact side view, a bench in three dimensions, and five places where a
ring lens does its job. `V` switches to the plain ray diagram, which is also what a browser without
WebGL2 shows.

## The light

- The ray tracer in `shared-code` is the only source of light. 9,000 rays (40 wavelengths for white
  light) go through the lens and are added up as lines in a half-float texture: the side view.
- The same rays, weighted by ring area and stored by distance and radius, are the light in the air on
  the bench and in the solar cooker. The view ray is sampled in steps that are short near the axis;
  equal angles leave streaks at the focus.
- Consecutive rays differ in wavelength so that any few neighbours cover the spectrum. Otherwise a
  close-up shows coloured noise.

## The places

Each place is one shader text (`glsl-…`) plus one entry in `PLACES`: camera positions, controls,
readouts and text. The numbers come from `Places` in `shared-code`, which the tests cover.

| Place | From the model | Drawn |
| --- | --- | --- |
| Lighthouse | facet angles, reflecting outer rings, beam width, flash, range | sea, ship, mist |
| Solar cooker | spot, power, temperature limit, heat balance of the food | browning, smoke |
| Projector | lamp imaged into the head, transmission | room, dust, fringes on the wall |
| Car lamp | flute and prism angles, spread, braking distance | car, fog, rain, moose |
| VR headset | where each sight line meets the display, loss, colour error | streaks, smears, pixels |

The headset table is traced for an eye on the axis and looked up by position on the lens. A pupil
wider than a ring averages over many rings, which is why a phone camera sees rings and an eye does not.

## Limits

- The bench and the cooker show light along the axis only.
- Near things in the car lamp scene follow the inverse square law; far things are lifted, as an eye
  used to the dark would see them.

## Drawing in layers

- `STILL` (tower, car, room) is kept until the camera or a setting changes. It is drawn a few rows a
  frame, 16 rounds with a shift inside the pixel. While the camera moves, one smaller round a frame.
- `AIR` is small and holds the light gathered up to several distances along the ray, so a bar in
  front of a beam stays sharp. `BACK` is the sea, `SKY` the clouds, `LAST` adds them up.
- Resolution follows the frame time, down to 0.5 (0.6 on a phone). `Detail` overrides it.
- `atan(0, 0)` and `normalize(vec2(0))` are undefined. Use `ang` and `dir2`. Straight up is such a
  direction, and one NaN from there can blacken the whole sea. `safe4` keeps NaN out of stored layers.

`node fresnel-lens/test.mjs` runs the lens engine and the places.
