# Kaplan turbine: the river plant

The turbine is shown where it works: in a low river plant that is cut open, on a misty morning, with a weir, a fish ladder and a village beyond it. The point of this turbine is that guide vanes and blades turn together, so the mechanism for it is in view. The flow calculation, the evolution and their results are the page's own and are not touched by the picture.

## Picture
- three.js with standard materials that can be clipped by a plane. Closed parts show their inside as a painted face. The cut through concrete and rock is one flat quad; its shader asks analytic distances (intake, concrete spiral, draft tube, rooms, river beds) what is solid. The same formulas tell the water pass where there is water.
- The hub is cut separately: an oil piston moves a crosshead, and a link and a lever turn it into the angle of each blade. Blades are bent again from the calculated shape whenever their angle changes.
- Water is marched at half resolution with absorption and light, mist likewise with a jitter and a depth-aware blur. Up to 9,000 ribbons follow the calculated paths.
- Ambient occlusion reads the depth at texel centres. Reading between them gives faint horizontal stripes on water seen at a low angle.
- Water and mist are laid over the picture per surface. A pixel on an outline holds two surfaces, a blade and the water behind it, but only one depth; it is split by colour and each part gets the water of its own distance. Without this the rims of the blades look like a saw. Every half-size pixel stands for one certain full-size pixel, the same in all passes.
- The number of pixels falls when frames are late and rises again only while the view is at rest. Nothing is drawn when paused or off the screen.
- The outline of a painted cut face ends at whole pixels; the run of its steps tells how to share those pixels out. The cut face is drawn before the solids that end in it, and rooms in the distance field overlap a little where they open into each other. Otherwise dotted lines appear.
- Plain picture: button or `V`. It is also the fallback without WebGL 2 or half-float targets; the panels that need the plant are hidden then.

## The river
`River` in the shared code turns water in the river, leaves, ice, water kept for the ladder and a rise setting into levels, loss at the rack, flow through the turbine and flow over the weir, and then calls the page's own calculation at the fall that is left. An ordinary river gives exactly the result of the page. The share of fish that meet a blade follows von Raben's estimate of 1957.

## Running the turbine
`Plant` steps speed, guide vanes, blades and water. The blade angle for each vane opening (the cam) is found beforehand with the page's own search. The blades follow more slowly than the vanes. It is quasi-steady: far too fast and nearly shut the calculation finds no flow, and a small leak is assumed there so that the pressure does not jump. Without the grid the runner speeds up by 25 to 80 %, with stuck vanes to about 2.3 times its speed; the intake gate then stops it.

## Honest labels
The page lists what is calculated, simplified and made up. Rotor weight, amount of water in the passage and closing times are typical values that can be moved. The rack loss and the rise of the lower water are short formulas. High falls are compressed; fish, herons and signs are larger than life. River, village, bones and gnomes are invented.

## Address
`look=plain`, `mood=`, `view=` (`whole`, `inside`, `hub`, `below`, `ride`, `draft`, `ladder`, `plant`), `z-<setting>=`, `r-<river setting>=`, `design=`, and the older `shape`, `H Q load Hs Ld gap`, `adj`, `sweep`, `energy`, `seed`, `shot`.

## Sound
Off until asked for. Noise for the water, a hum for the generator, clicks for bubbles and a slow throb for the vortex; all levels follow the calculation.
