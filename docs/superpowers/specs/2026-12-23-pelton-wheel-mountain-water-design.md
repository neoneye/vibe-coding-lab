# Pelton wheel: water from a mountain

The simulated wheel stands in a place, in light, with a machine round it that can be run.

## Picture

- Four places, built in code: an open mountain (default), a wooden mine hall of 1880, a rock cavern of today and a dark studio. The mountain is raymarched once per light into an all-round picture. One unit is the fall of the water, so more pressure gives a higher mountain with the dam on top.
- Sun and moon follow the hour of a day in early spring at 46 degrees north. In the hall and the cavern a picture held in front of the light makes the shafts.
- The liquid is the simulated parcels, joined on the screen into one surface that bends, mirrors and colours what is behind it. Each parcel remembers where in the jet it started and when, so foam and streaks travel with the water. Fine drops, mist and foam are drawn on top and take no part in any figure.
- The rainbow comes from the refractive index of water: first bow near 42 degrees from the point opposite the sun, second near 51, colours reversed. It is only in the picture where that angle is right.
- Passes: scene (4x MSAA, half float), corner shadows, liquid, shutter smear round the axle, lens blur, drops, air (beams, mist, bow), bloom, tone curve. Resolution drops to at least half when frames get slow. Nothing is drawn while paused, out of sight or in a background tab.
- `V` or the button swaps to the plain picture. It is also the fallback when WebGL 2 with float targets is missing.

- People, marmot and canary are distances to soft shapes, turned into a net of small faces when the place is opened, one creature per frame. The marmot's fur is 16 shells over the skin with strands cut out of them, combed along the body and moved by the wind; the skin, the fur and its shadow bend in the same vertex code. It turns its head, sniffs and blinks, and stands up with its mouth open when the wheel runs too fast. Posture, coat and teeth follow photographs of alpine marmots.

## Running the machine

`Alp` in the shared code: needle (a ring that opens fast at first), deflector, water hammer limited by what a pressure wave can carry, and a wheel whose torque at every speed comes from the simulated curve. Needle, deflector and speed act on the simulated jet in the picture. The headline figures and evolution stay at full load. Efficiency at part load is the same simulation with a thinner jet.

Usual values: 4 m/s in the pipe, 1,200 m/s for the pressure wave. Guesses: weight of the generator's rotor, how the needle opens the ring.

## Settings

22 for place, wheel, water, light and camera, nine moods, a random button, a link and a PNG. They are kept in the browser (`pelton-look`) and in the address (`z-<name>`, `mood`, `look`). The strobe does not flash: the simulation creeps forward one spoon at a time.

## Invented

People, signs, marmot, canary and buildings. The casing is left off and the pipe on the slope is drawn far too thick, so that both can be seen.
