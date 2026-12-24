# Camera motion heatmap: ways of showing the motion

The page measures what changed in each pixel over the last N frames (see
2026-12-19-camera-motion-heatmap-design.md). This note is about how the measurement is shown.

## Two layers
- **Measurement:** the frame ring, seven maps, nine channels, scaling, probe. `selfTest()` compares the shader with the
  CPU reference. Nothing in the display layer feeds back into it.
- **Display:** starts from the raw value of one map (up to 1920 px across), turned into 0..1 by the same scale rule, then
  kept in a history texture that fades, spreads, swirls and drifts. Two blurred copies give glow, height and shade.

## Looks
Heat (eight palettes), Light, Metal, Ink, Smoke, Bulbs, and Plain, which is the map alone. `V` switches to Plain and back.
Stage: flat, a landscape lifted by the motion, or the N frames as glass plates with the finished map in front. Side by
side: picture | motion, plain map | look, four looks. Nothing turns by itself.

## Drawn scenes
Moths, koi, puppets, street, room and the test card. Each is a function of time only, made of triangles in shared code
(tested in Node), over a backdrop painted once. They go through a small lens pass (shake, water, sensor noise) into the frame
ring like any video. The page opens on the koi and never asks for the camera by itself.

## Decisions
- Starting points use a fixed gain and a threshold: with small movers, Auto lifts the sensor noise to full scale.
- Half-float textures cannot hold a very small fade per frame, so the fade is saved up until it is worth 1.5 %.
- Changing the measurement runs a drawn scene once more over its last 100 frames, spread over some turns of the loop.
- Drawn scenes run at 60 frames a second on every screen. Paused, only the small Blink map is redrawn.
- Late frames lower the canvas resolution (to half at most); every few seconds it tries upwards again.
- Without float render targets there is only Plain. Without WebGL2 there is a notice.
- Settings travel in `#s=…`. `?frames=40&map=speed&ch=hue` stays a review link on the plain test card;
  `?recipe=`, `?look=`, `?scene=`, `?stage=` pick a start.

## Limits
Memory, spread, swirl, drift, glow, sparks, haze are drawing, not physics, and the page says so. Paths and speeds in the
scenes are made up. The page shows where something changed; it does not recognise or alter anybody.
