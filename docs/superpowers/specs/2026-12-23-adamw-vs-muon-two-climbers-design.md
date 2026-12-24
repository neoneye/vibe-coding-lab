# AdamW vs Muon: two climbers on one landscape

The explainer gets a lit picture in which both networks walk down the same
mountain, and a loom that weaves their weight matrices. Training is untouched.

## Decisions

- **The ground is measured, not invented.** Three points fix a flat sheet through
  weight space: the common start, the AdamW network and the Muon network. The loss
  is computed at 54 x 36 spots of it (at normal detail), in workers, and its logarithm is the
  height. Other sheets: the trails' two main directions, and random directions
  scaled per neuron around one network (both after Li et al. 2018, one run there,
  two here).
- **Turned and cut open.** The sheet has no natural front. It is turned so that the
  start lies behind and high, AdamW on the left, and cut just in front of the two
  networks; the far wall of their valleys would hide them otherwise. The cut face
  carries the loss scale. A checkbox, the map and the far side show the whole sheet.
- **One height for every sheet.** The range from lowest to highest loss is stretched
  to the same height, and the page says so. Colour follows height and steepness only.
- **Trails are projected.** They do not lie in the sheet, so the ground under a
  trail is not the loss on the way. The page says so and points to the loss chart.
- **The opening run is recorded.** Seed 1 trains for 420 steps by itself. Its ground
  (72 x 48) is embedded, so the mountain stands still while the two walk. A test
  measures five of its spots again.
- **A trail of stored weights** gives looking back and replay without retraining.
  It is thinned when it gets long. A test trains with the trail against recorded
  losses, to show that watching changes nothing.
- **Cloth.** One crossing per matrix element, red positive, blue negative. Sorting
  the threads and keeping only the first singular directions shows why AdamW's
  update is a plaid and Muon's looks like noise.
- **Newton-Schulz by hand.** Beads on the curve are the momentum's own singular
  values. A pebble with three of them as half-axes is polished towards a ball.
- **Experiments** are settings with a sentence of measured numbers (seed 1). They
  include runs in which Muon does badly or gains little.
- **Drawing.** Raw WebGL2. Clouds and ground read one baked noise texture instead of
  computing noise per pixel, which took the turning view from 17 to 60 fps in
  Chrome. Resolution drops by itself when frames are slow. Nothing is drawn while
  nothing changes. While training, the engine takes most of each frame.
- **V** switches to the plain page, which is also what a browser without WebGL 2 gets.

## Measured, simplified, guessed

Measured: ground heights, positions, losses, maps, cloth, beads, pebble axes.
Simplified: the ground uses a sample of large data sets, and is smoothed between the
measured spots (the curve passes through every one of them).
Decoration: walkers, trees, snow, rock, layers of earth, clouds, far mountains, light, the hut's looks (its place is
the lowest measured spot) and the skeleton with the learning rate of 0.0001.
