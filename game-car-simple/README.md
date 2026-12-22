# Simple Car

A revival of an unfinished iOS car prototype from 2016 (SpriteKit), once called *Lithium* as a working title. Tune the car with
sliders, press Start, and watch it drive itself. Reach 10 with at least one cargo block still on the bed to clear the track. The idea comes from the
2016 concept deck: *it's addictive to tweak sliders over and over and see how the new vehicle behaves
and if it passes the track.*

- **Two looks:** the game opens in a 3D canyon, where the car belongs to a delivery firm called Questionable
  Freight. A crash-test dummy drives, a skull in a headset comments over the radio, and every run ends with a
  delivery note. V, or the "flat look" button in the garage, switches to the plain blue and yellow look and back,
  also during a run. The choice is remembered. Only the picture changes: the same car drives exactly the same way
  in both. If the 3D look can't start, the game uses the flat one.
- **Garage:** 12 sliders. Wheel sizes front and rear, wheel type (smooth, hex, gear, horse carriage, airless tire, continuous track,
  Reuleaux triangle), motor speed and torque, leg length,
  chassis width and height, suspension, cargo, cargo type, booster fuel.
- **Auto:** looks for slider settings that clear the chosen level, starting from the car you have. It tries one car
  after another without drawing the drive; the sliders and the car show which one, and each bar in the little chart
  is how far one car got. The search is CMA-ES. From the default car it takes 1 to 53 tries (three searches per
  level). It keeps your wheel type, cargo and booster, and only if no car works with them does it try other
  wheels, then fewer blocks. It does not use the booster or tilt, so the car it finds gets through by itself.
  "put my own car back" undoes it. With an airless tire or a continuous track one try takes about a second, so
  the search can take up to a minute.
- **Run:** Space starts; Enter or a click starts and stops. Hold Space for the booster and use ← → to tilt.
  On a touch screen, hold a finger anywhere on the picture for the booster, and use the two round buttons at the
  lower left to tilt; Stop is then a small button in the corner. A phone is played on its side: held upright
  (or with the screen rotation locked) the page turns itself a quarter, so it is always in landscape. Android and
  iPad have a "Full screen" button in the garage; an iPhone has no such thing for web pages, there Share → Add to
  Home Screen opens the game without the browser bars. In an upright desktop window the panel lies below the car
  instead of beside it.
  The Music switch at the top right turns the music on or off and leaves the other sounds. V changes the look. M mutes sound
  and music (the help line then shows "muted"), F goes fullscreen (Esc or F leaves it), R restarts a run (also during the brief game-over
  pause), 1–7 picks a level. Stop and R keep the best score reached so far. Sound is suspended
  while the tab is hidden. In the flat look the win flash is fast, like the 2016 prototype's; with the system setting
  "reduce motion" it is three slow flashes (200 ms each) instead.
- **Airless tire:** a hub, a tread and nothing but springy spokes between, as on a non-pneumatic tire. The tread
  flattens on the ground and folds round the bumps; the lower spokes buckle (they turn red) while the upper ones
  pull straight and hang the hub up (they turn cyan). The spokes are far softer than a real tire's, so that the
  squeeze is easy to see: a resting car sinks by about a third of the wheel radius. They are made to suit the
  weight of the car, so every car squeezes them about alike.
- **Continuous track:** one belt of links round both wheels, as on a tank. The wheels run on the belt and drive it
  by friction; they do not touch the ground. The belt has a little slack, so its upper run sags and its lower run
  lies on the ground between the wheels. It weighs one and a half times what the two wheels weigh.
- **Reuleaux triangle:** three arcs, each drawn from the opposite corner. It is as wide as a round wheel of the
  same size whichever way it is turned, but its middle is not at a fixed height: the axle is 1.15 radii up when
  the wheel stands on a corner and 0.85 when it rests on the middle of a side. So the car rises and falls three
  times per turn of a wheel, and the cargo is shaken. Unlike hex and gear, which are round to the physics, this
  shape is what touches the ground.
- **Cargo:** the car carries 1 to 6 blocks, and at least one must reach the finish on the bed. During a run the
  line under the score shows how many are still on board. A block counts while it is over the bed, between the
  chassis ends and at most 1.5 m above it. When the last block has been off the bed for 1 s the run ends with "no cargo"; a car that crosses the finish empty is out at 9.
- **Cargo type:** easy, TNT or ice, all in the same blocks.
  - *Easy* (green) only has to stay on the bed.
  - *TNT* (red) goes off when a block is knocked at more than 3 m/s against the bed, another block, a wheel or
    the ground; a drop of half a metre is enough. The blast pushes everything within 2.5 m and sets off the
    TNT blocks within 1.5 m a moment later. The default car on level 1 never knocks a block harder than 0.5 m/s.
    Nothing goes off in the garage.
    A blast does damage. To the car: the chassis snaps in two under a block that goes off on its bed, and within
    0.8 to 1.3 m of the block (more for a bigger block) a wheel comes off, a post is blown off, and the belt of a
    continuous track parts. A broken chassis has no booster and no tilt. To the level: the blast digs a crater
    into the yellow band, deeper for a bigger block and a block nearer the track; where it goes through the band
    there is a hole, which the car can fall into. One small block on the bed of the default car leaves a dent,
    four blocks a hole wider than the car. Planks of the rope bridge near a blast are gone. Seesaws and the end
    walls are not harmed. After a blast the wreck keeps moving while the result shows.
  - *Ice* (pale blue) melts while the car drives: every block loses 8 mm of width and of height per second, so
    the six blocks last 21, 46, 59, 34, 34 and 28 s. It is slippery too.
- **Levels:** Bumps, Steep places, Pitfalls, Rope bridge, Friction varies, Seesaws, Seesaws timed. Pick any. The list shows which
  are completed, which were tried but not yet cleared (with the best score), and which are not tried yet; this is
  remembered. A seesaw is a ramp up until the car has passed the post; then the board tips and is a ramp down.
  A timed seesaw is moved by a motor on a schedule instead. A red gate rises with its near end: the car waits there
  until it drops. The dial on the post shows the schedule: near end down (green), moving (yellow), far end down (red).
  Every level can be cleared with sliders alone; `test.mjs` checks one solution per level headless. Those solutions
  carry easy cargo. They also deliver ice on every level, but TNT only on levels 1 and 5. The other levels can be
  cleared with TNT too, with cars that Auto found.

The soundtrack, `music.mp3`, is the owner's own song. It starts with the first click or key press (browsers
don't allow sound before then) and loops. To change it, replace the file; without it the game runs without
music.

Built with three.js and planck.js (Box2D port: wheel joints with a
suspension spring and a motor).

## Tests

    node test.mjs                                  # pure logic
    PLANCK_PATH=/path/to/planck.mjs node test.mjs  # plus headless physics (planck 1.5.1 dist/planck.mjs)

## Screenshot

    index.html?shot=1&level=1&t=8   # starts a run on level 2 and advances 8 s synchronously
    index.html?look=flat            # or look=sculpted: opens in that look

## The 3D look

It lives in its own script, `sculpted-look`, and only reads the simulation. Everything that touches the car is
drawn where the physics has it: wheels, posts, cargo, holes, seesaws and gates. The rest is scenery and touches
nothing: the driver, the skeletons, the signs, the cactuses and the wrecks in the canyon. The canyon is a stage
set and not a real place. When the car falls, it hangs in the air for a second before it drops; the run is
already over by then.

The texts are in the shared code: `RADIO` (what dispatch says), `SLIP` (remarks on the delivery note) and
`BOARDS` (signs by the road).

## Known issues

- Booster fuel has no cost, so the maximum (5 s) is always best. The booster is strong: with good timing
  2 s of fuel carries even the default car across Pitfalls.
- Tilt (← →) turns the car about a quarter turn per second in the air, but on the ground it only shifts
  weight a little; it cannot pull a wheelie.
- A car that drops into a pit usually wedges against the far rim and ends as "stuck", not "fell".
- The help line and the stats box overlap in windows narrower than about 800 px.
- Booster sparks still in flight survive a restart or slider change.
- No render interpolation between the 60 Hz physics steps, so motion is slightly uneven on 120 Hz displays.
- The motor hum and booster hiss keep running (silently) while muted; Safari may need a second key press
  before sound starts.
- A `?shot=1` run that ends writes its level and slider values to the saved progress.
