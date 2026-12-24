# Ship propeller: the deep

The page calculates a propeller with blade elements, evolves it, and checks it against tank tests.
This design adds a place around the numbers: green water under a stern, a dry dock, the sea from
the air, and a ship that can be given orders.

## Decisions

- **The calculation is untouched.** `W` got one new entry, `W.at(g, u, n)`: the same rings at a given
  speed of turning. Efficiency, evolution, limits and the KP505 check are as before.
- **`Sea` (shared code)** sits on top: weight, resistance, governor, cargo, growth, waves, ice, rope,
  noise. `Sea.Voyage.step(dt)` runs the blade calculation when the propeller works ahead. Dragged,
  braked or reversed, a curve through typical values takes over. In calm water a loaded ship keeps
  exactly the page's speed.
- **The engine waits.** A direct diesel cannot reverse while water drives the propeller, so full
  astern starts with minutes of nothing. That is the most instructive part, and it is in the log.
- **The picture follows the numbers.** Threads, tip ropes and bubbles read one texture of paths baked
  from the ring results (`flow.js`). Boiling per radius comes from the calculation. "At least"
  sliders only add to the picture, and the page says so.
- **Three kinds of ship** by diameter: over 5 m container ship, over 0.9 m tug, else an outboard.
- **Whales** sleep upright and are drawn nearer (and, by small boats, smaller) than they would be.
- **Plain picture** (`V`) is the simple 3D drawing. It is also the fallback without WebGL 2 or
  half-float targets.

## Rendering

three.js, half-float MSAA target, own tone map, bloom, half-resolution light shafts, a caustic
texture, and materials patched in `wet()` for depth colour, caustics, rust, tarnish and pits. The
wake is Kelvin's pattern by stationary phase, one wave train from the bow and one from the stern.
People, the gull, the whales and the outboard are skins round distance functions (`Skin.nets`).
The loop draws nothing when paused or off screen, and lowers the resolution only when it must.

## Sourced and guessed

Sourced on the page: stopping distance, ship noise, NOAA's 120 dB level, sleeping sperm whales.
Estimates: ship weight, losses from growth, waves, ice and rope, thrust near the surface, the noise
rule, astern thrust. Drawn only: rope thickness, pits, foam, wave height, ice.

## Traps

- Steady state is found by running the voyage with a light ship. The step must shrink with the
  diameter, or a 35 cm propeller blows up.
- Normals of closed lofts need welding at the seam (`Parts.closed`).
- Noise octaves need a rotation between them, or rust shows a grid.
