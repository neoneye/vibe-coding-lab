# Turgo wheel: a machine in the rainforest

The simulated wheel hangs over a forest pool, in light, with a machine round it that can be run.

## Picture

- Three places, built in code: a rainforest with a waterfall (default), a brick test house of 1920 and a dark studio. The axle stands upright here. The calculation leaves gravity out, so it is the same for a level axle, which the plain picture has.
- The liquid is the simulated parcels, joined on the screen into one surface that bends and colours what is behind it. Each parcel remembers where in the jet it started and when, so dye, foam and streaks travel with the water. Fine drops, mist, foam, rain and the waterfall are drawn on top and take no part in any figure.
- Dye: drops of colour, two halves (hub side and rim side) or a rainbow from hub to rim. With blades of glass it shows how the jet becomes a sheet and where each part of it leaves.
- The pool mirrors the machine through a second camera below the surface. The rest of the reflection comes from an all-round picture.
- Passes: scene (4x MSAA, half float), corner shadows, liquid, shutter smear round the axle, lens blur, drops, air (beams, mist), bloom, tone curve. Shadows are redrawn every second frame. Resolution drops to at least half when frames get slow. Nothing is drawn while paused, out of sight or in a background tab.
- `V` or the button swaps to the plain picture. It is also the fallback when the forest picture cannot start.
- Sloth and frog are distances to soft shapes, turned into a net of small faces when the place opens. The sloth has its true size, so a small wheel shows only its claws and a large one makes it tiny.

## Running the machine

`Rill` in the shared code: needle (a ring that opens fast at first), deflector, water hammer limited by what a pressure wave can carry, and a wheel whose torque at every speed comes from the simulated curve. Needle, deflector and speed act on the jet in the picture. The headline figures and evolution stay at full load. On an orderly stop the generator is let go only when the needle is nearly shut, or the wheel would run away.

Usual values: 4 m/s in the pipe, 1,200 m/s for the pressure wave. Guesses: weight of the generator's rotor, how the needle opens the ring.

## Settings

Place, machine, water, light and camera, eleven moods, a random button, a link and a PNG. They are kept in the browser (`turgo-look`) and in the address (`z-<name>`, `mood`, `look`). The strobe does not flash: the simulation creeps forward one blade at a time.

## Invented

People, signs, sloth, frog and buildings. The housing is left off and the free jet is drawn a little longer than in the calculation, so that both can be seen.
