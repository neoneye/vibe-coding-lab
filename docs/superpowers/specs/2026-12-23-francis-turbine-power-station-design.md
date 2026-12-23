# Francis turbine: the power station

The turbine is shown where it works: in a power station that is cut open, with the machine hall above it, the dam and the lake to the right and the river to the left. The flow calculation, the evolution and their results are the page's own and are not touched by the picture.

## Picture
- three.js with standard and physical materials that can be clipped by a plane. Closed parts show their inside as a painted face, like a museum model. The shaft, the rotor and (as a choice) the runner stay whole.
- The cut through concrete, rock and brick is a flat quad. Its shader asks analytic distances (spiral casing, pipe, draft tube, hall, dam, lakes) what is solid, so the hole always fits the steel. The same formulas tell the water pass where there is water.
- Water: 14 steps along each line of sight at half resolution, with absorption and light threads that follow the calculated spin and speed. Up to 9,000 ribbons follow the calculated paths, moved on the graphics card.
- The vortex rope appears from the calculated swirl below the runner and turns at 0.28 of its speed. Its shape is drawn. Bubbles sit where the calculated pressure on the blades is lowest.
- Ambient occlusion, bloom, optional depth blur, tone mapping partly on the brightest channel. Shadows are renewed every eighth picture. The number of pixels falls when frames are late and rises again only while the view is at rest. Nothing is drawn when paused or off the screen.
- Water is laid over the picture per surface. A pixel on an outline holds two surfaces but only one depth, so it is split by colour and each part gets the water of its own distance. The outline of a painted cut face ends at whole pixels; the run of its steps tells how to share those pixels out. Ambient occlusion reads the depth at texel centres, or flat floors and water get stripes.
- Surfaces that meet exactly need a rule for which goes first: the cut face before the solids that end in it, a blade's edge before the glass, a vane's foot a hair above the ring. Rooms in the distance field overlap a little where they open into each other. Otherwise dotted lines appear.
- Only a back side seen through a cut is painted as a cut face, so every face of a blade has to turn outwards. The six faces of a blade are built to turn alike, and the sign of the volume they enclose tells whether that is outwards. A single triangle is not a safe test on a blade this bent.
- Plain picture: button or `V`. It is also the fallback without WebGL 2 or half-float targets.

## Running the station
`Plant` in the shared code steps speed, guide vanes and water: the page's own runner calculation at the momentary speed and opening, a rigid water column in the pipe, a regulator, brakes, and an intake gate for stuck guide vanes. It is quasi-steady. Rotor weight, water in the pipe and closing times are typical values from general knowledge and can be moved.

## Honest labels
The page lists what is calculated, simplified and made up. High dams are compressed. The hall, generator, valley, dam and light in the water are invented; people are to scale.

## Address
`look=plain|station`, `mood=`, `view=` (also `draft`, `hall`, `station`), `z-<setting>=`, `design=`, `drawer`, and the older `shape`, `H Q load Hs Ld gap`, `sweep`, `energy`, `seed`, `shot`.

## Sound
Off until asked for. Noise for the water, 100 Hz and its overtones for the generator, clicks for bubbles, a slow throb for the rope; all levels follow the calculation.
