# Wind turbine: landscapes, weather and a working day

Date: 2026-12-23. Page: `wind-turbine/index.html`. Sister of `ship-propeller`.

## Goal

Show the wind, which nobody can see, and a turbine as a machine that works in weather. The blade
model and the evolution stay as they are. All numbers beside the picture come from them.

## Decisions

- **Two pictures.** The landscape opens. `V` or "Plain picture" shows a plain drawing with the same
  numbers. Without WebGL 2 and half-float targets the plain one is all there is.
- **Four places** from height formulas: sea, green hills, a snow ridge, the plain of La Mancha. The
  same formula draws the ground and puts things on it. The sea has 16 wave trains for the wind.
- **The wind is drawn from the model.** A table of the air's place, width, spin and energy for 32
  rings feeds the threads, the spirals and the tube in "The limit".
- **The limit by hand.** An ideal rotor with one slider. It changes no design.
- **A day at work** (`Air.Machine`): torque from a table of 47 winds, inertia scaled from the NREL
  5 MW design, 8 degrees a second for the blades, stop above 25 m/s. Gusts, shear and yaw count only here.
- **Farm** by the Jensen wake model, 0.04 at sea and 0.075 on land. **Year** by a Rayleigh spread.
- **Gears** 97:1 as in the 5 MW design: 21/36/93, 22/35/92 and 69/20 teeth, or a ring generator.
- **Company.** Cattle line up in the tower's shadow, seals on a rock, Don Quixote with his back to
  the visitor, two people having lunch on the roof.
- Turntable, sound and fog in the wakes are off until asked for. No flashes with reduced motion.

## Links and storage

`z-*` landscape, `r-*` the day, `f-*` the farm, `slow` the limit, `design`, `shape`, `view`, `mood`,
`look=plain`, `energy`. Settings are kept under `wind-turbine-air`.

## Guessed or simplified

Break-up of the spirals, fog, forces while the blades turn away, noise, size of the rooms, number of
teeth, waves on shallow water, blinking of the lights.

## Tests

`node wind-turbine/test.mjs`: the blade model, evolution, the working day, the farm and the year.
