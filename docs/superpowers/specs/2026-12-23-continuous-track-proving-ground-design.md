# Continuous track: the proving ground

Goal: a tracked vehicle that looks as heavy as it is, on ground that takes its mark,
with the calculation and every readout left alone.

## Two looks, one simulation
- `field` is the default and `plain` the simple drawing. `V`, a button and `?look=plain`
  switch. Both read the same state `S`; neither writes to it.
- The six original lanes are bit-identical in the physics. Logs, seesaw and parked cars
  are three more lanes at z = 42, 54 and 66, in the shared code, with tests.
- Weight arrows are on in the plain look and an option in the other.

## Ground
- Links on the ground are stamped as quads into two half-float maps that wrap round:
  40 m fine, 160 m coarse. Channels: depth, print, slip, cover. Depth comes from the
  calculated sinkage. The slider scales depth when drawing, so it works afterwards too.
- A 26 m patch with 8 cm cells follows the vehicle and is displaced in the vertex shader;
  the rest of the yard is a coarser mesh with the same shading.
- Every size of noise lies at its own angle, or its repeats show from above.
- Puddles sit in the low parts of the noise and in ruts, and show a mirrored picture.

## Vehicles
- Built in code from a few part makers (box, prism, lathe, tube, weld, bolts). Each vertex
  carries wear and material number, so one shader does paint, rust, mud, snow and camouflage.
- Links hang between their pins at the pitch the calculation uses; sprocket teeth meet them.
- Bodies follow types, not models. No emblems, no people: the observers are cardboard.

## Cars
- Physics: 19 x 22 roof heights per car, a cell yields above about 35 kPa, rising as it folds.
- Picture: sheet metal split to 17 cm triangles, scaled by the height left, with a fixed
  random fold per vertex. One car is reshaped per frame.

## Speed
- Resolution goes down when frames take over 20 ms, and up again only when nobody is dragging.
- At rest: about 30 pictures a second for sky and grass, none when paused.
- Static shadows are drawn once per change of light.

## Guessed
Car strength, seesaw damping, all mud, dust, water and smoke amounts, interior layout.
