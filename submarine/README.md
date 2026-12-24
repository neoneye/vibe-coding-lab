# Submarine

How a submarine dives, holds its depth and surfaces. Open `index.html` in a
browser. The side view is a slab of sea behind glass with the boat cut open: tanks,
valves, engine, bunks and crew. The 3D map is the same sea from the captain's seat.
three.js comes from a CDN; without a network the plain side view still works.

## What to try

- **Dive.** On the surface, open both vents (V). A boat trimmed to be neutral
  only sinks to its deck: go ahead (W) and put the planes on dive (↓).
- **Watch Boyle's law.** Blow the tanks at depth (B) and watch the air in the
  cutaway grow as the boat rises. A short blow at 100 m ends as a fast ascent.
- **The thermocline.** Go below the layer and watch Net buoyancy: the colder,
  denser water makes the boat lighter. The chart "net buoyancy at each depth"
  shows the step, and how the hull's compression makes a deep boat heavier.
- **Hover.** Stop the engine and hold depth with the compensating tank alone.
  The planes do nothing without speed.
- **The 3D map** is murky on purpose: find the next ring on the sonar, steer
  for the bearing on the compass, and level off by the depth gauge. The
  channel has a cross-current, the arch has rock overhead, the sill comes up
  steeply. Come up to periscope depth to use the periscope (Z).
- **Look inside.** The "Look at" buttons go to the control room, the engine, a
  ballast tank, the bow and the stern. Drag to turn, wheel to zoom. The dots in a
  ballast tank stand for the mass of its air, the room they fill for its volume.
- **Scenes.** Evening, tropical noon, a storm, ice, a glowing night, the abyss, a
  murky fjord and a red tide. "Surprise me" draws a new one. "Copy link" keeps it.
- **Sonar as light (F).** The ping is slowed from 1500 m/s to a speed you can watch,
  and leaves contour lines where it touches.
- **Ice.** The ice slider puts a real ceiling over the sea. Surface in an open lead.
- **Other boats.** The WWII boat dives fast on its negative tank, the Holland
  boat has a test depth of 23 m, the submersible sinks on drop weights and the
  bathyscaphe on a float of gasoline that gets heavier as it is squeezed.

## Controls

Ballast board and levers at the bottom of the screen; the Keys card lists the
keyboard. `W S` telegraph, `↑ ↓` planes, `A D` rudder, `V` vents, `B` blow,
`E` emergency blow, `G H` compensating tank, `T Y` trim pumps, `Z` periscope,
`O` outside view, `F` sonar ping, `Q` lit sea or plain drawing, `[ ]` time warp, `R` reset to the start of the task.

## The model

- The hull is a rigid body of revolution in 14 stations, each with buoyancy
  (circle-segment immersion near the surface), cross-flow drag and seabed
  contact. Rigid-body equations with added mass and a Munk moment.
- Main ballast tanks are open at the bottom; the air in each obeys Boyle's
  law and the water finds its level at once. Vents follow an orifice law on
  the air column's head; blows draw choked flow from a finite air bank.
- Planes, fins, rudder and sail are wings with lift proportional to speed
  squared and a simple stall.
- Sea water density from a linear equation of state (temperature, salinity,
  pressure) with a smooth thermocline.

- The ice is a ceiling for the contact model, thicker under its ridges, with leads at
  the start, at the end and in between. At thickness 0 nothing changes.

The light, the water colours, the animals, the wrecks and the rooms of the boats are
drawn, not measured; none of them acts on the boat.

The page's "What is simplified" card lists what is left out. Preset figures
are approximate.

## Review hooks

URL parameters: any parameter name (`?tcDepth=60`), `map=2d|3d`,
`preset=ssn|ww2|holland|dsv|scaphe`, `task=N` (1-based), `t=seconds`
simulated before the first frame, `ctl=telegraph:0.4,stern:-0.3,vent:1`,
`cam=captain|periscope|outside`, `zoom=`, `pause=1`, `bare=1`.
For the picture: `look=lit|plain`, `scene=evening|tropic|storm|ice|night|abyss|fjord|bloom`,
`at=` a scene's name to put the boat where that scene shows best,
`spot=control|engine|tank|bow|stern`, `turn=yaw,pitch` in degrees, and any look
parameter (`hour`, `weather`, `water`, `cut`, `paint`, ...).
`__sub.step(seconds)` advances the simulation from the console.

## Tests

`node test.mjs` runs the checks of the physics, the ice, the daylight, the scenes and
the sonar in the page's shared-code block.
