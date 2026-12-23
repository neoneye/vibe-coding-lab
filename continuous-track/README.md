# Continuous Track

How a tracked vehicle works: drive one over a muddy proving ground in a quarry, a
snowfield or a desert, look under it and into it, and change almost everything
about it. Open `index.html` in a browser. It loads three.js from a
CDN, so it needs a network connection.

## What to try

- **The scenes**: mud season, night shift, blue hour on the piste, dust and heat,
  November 1917, free parking, hard frost, cut open. "Surprise me" makes up another.
- **Look back.** Every link presses its own print into the ground, and the prints
  stay. Wet ground fills them with water.
- **Cut the hull open** and take the near track off: engine, gearbox, final drives,
  tanks, torsion bars, and springs coloured by the load they carry.
- **Watch the orange link.** It is laid down at the front, lies still on the
  ground while the road wheels roll over it, and is picked up at the back.
- **Turn on the spot** on the open pad with "Arrows: traction and scrub" on. The
  front of each track is dragged sideways one way and the rear the other.
- **Change the steering gear.** Clutch-and-brake cannot turn on the spot, a
  controlled differential has one fixed turning radius, a double differential
  hands the inner track's power to the outer one.
- **Drive the nine lanes**: slope, step, trench, bumps, side slope, soft ground,
  logs, a seesaw, and a row of parked cars that fold up under the tracks. Raise the step or widen the trench until the vehicle fails.
- **Soft ground.** Put the tank and then the snow groomer on snow and compare
  the sinkage. The "Tracks or tyres?" table shows the same weight on tyres.
- **See-through hull** and the side view show the suspension working; try
  independent springs, bogie pairs on a rocker, and a rigid frame on the bumps.
- **Colour links by tension** and swap the sprocket between front and rear: with
  a front sprocket the whole top run is under drive tension.

Presets: tank, bulldozer, snow groomer, WWI rhomboid, tracked carrier, Christie
fast tank. 112 parameters.

## Controls

Two sticky levers on screen, one per track. Keys: `W S A D` or arrows, `Q Z`
left track, `E C` right track, `Space` brakes, `R` reset upright, `P` pause,
`V` plain picture and back, `H` hide the panels. Drag to look round. The camera can
also sit in the hatch, in the observers' hut, by the sprocket, or follow one link.

## The model

- The hull is one rigid body. Each road wheel has a spring and damper;
  sprocket, idler and the sloping front and rear runs of track are stiff
  contacts against a height-field ground.
- Each belt has its own speed. Thrust under each wheel station follows a
  shear-displacement law limited by c·A + N·tan φ; sideways scrub in a turn
  comes from the same law.
- Sinkage follows Bekker's pressure-sinkage law per wheel station, with
  compaction resistance.
- The engine is a power limit with an ideal transmission and a governor.

The page's "What is simplified" card lists what is left out: links are not
separate bodies, tension is estimated, soil numbers are textbook values typed
from memory, and step climbing is optimistic.

The seesaw is a plank on a damped hinge. The cars are grids of roof heights whose
cells give way above a set pressure. Ruts, puddles, thrown mud, dust, weather and the
things that fall over are a picture only: the vehicle does not feel them.

## The picture

One three.js renderer draws two looks. The full one has a sky that lights
everything, a moving shadow map for the vehicle and one for the place, a mirror image
for puddles, two print maps that travel with the vehicle, and depth of field, glow
and film tone at the end. It lowers its resolution when the machine cannot keep up.
Without floating-point render targets the page shows the plain look alone.

## Review hooks

URL parameters: any parameter name (`?stepH=1.2`), `preset=dozer`,
`goto=step`, `cmd=0.3`, `levers=0.5,-0.5`, `t=5` (seconds simulated before the
first frame), `cam=side`, `scene=night`, `look=plain`, `pause=1`. "Copy link" writes such an address.
Settings are kept in the browser between visits; an address with settings wins. `__ct.step(seconds)` advances the
simulation from the console.

## Tests

`node test.mjs` runs the physics checks in the page's shared-code block.
