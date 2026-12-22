# Larva Procession: design note

A 3D page about the processions of dark-winged fungus gnat larvae (Sciaridae): snakeworm, armyworm, Heerwurm. Folder `larva-procession/`, one HTML file, three.js from the CDN.

## Goal

Show the thing as strange as it is, and let a visitor find out how it moves: by following one larva, dyeing a slice, cutting the column, and changing how the larvae behave.

## Model

- Units are millimetres and seconds of larva time. A fixed step of 0.15 s; frames in between are interpolated. The page's time-lapse only changes how many steps a second of watching takes.
- A larva is a chain of nine nodes, 9 mm long and 1 mm thick, with one speed along its own body.
- **Speed** comes from a grip balance over all contacts: a larva crawls at c over what is under it, is carried along by it, pushes it backwards, and is dragged a little by those beside it. Six Gauss-Seidel sweeps a step, starting from the last answer. In an ideal stack this gives 1c, 2c, 3c, ... by layer.
- **c** falls with the number of layers on top (`squash`) and when nobody is ahead (`hesitate`). Without the slowing, the uncovered larvae at the rear would have no way to catch up.
- **Steering:** the head turns the way the neighbours within 5.6 mm walk, leaning towards the middle of them. Heads with nobody ahead follow the route instead. A larva by itself follows the slime trail.
- **Climbing:** a head that runs into a body goes up. Only unsupported parts of a body sink fast.
- Bodies are kept apart, at length and above the ground by position corrections (node against the nearest point of the other body). Grip takes up most of a sideways push. Without it, the pile melts into a single layer.

## Numbers

- Sources are listed on the page. The best one is the data deposit of Kastberger, Winder and Gepp (2026): net advance 0.30, 0.08 and 0.07 mm/s in three marches, head path about 2.3 mm/s, head swing about 0.96 Hz.
- The crawl speed of a single larva was not found anywhere. 0.25 mm/s puts the column at 0.30 mm/s with the default settings, 1.2 times a lone larva (three seeds, 8 simulated minutes each). With `squash` 0 it is 1.4 times, with `squash` 1 it is 0.7 times.
- The deposit found no consistent sign for the speed difference between the layers. The page says so, next to the older field reports that the top is faster.

## Drawing

- One instanced tube. The nodes are in a float texture and the vertex shader bends the tube along them, so a larva costs one row of nine texels a frame. The shadow pass uses the same shader code.
- The glassy look is faked: dark gut where one looks through the middle of the body, pale skin at the rim, a clear coat for the wet shine. Covered nodes are darkened by what lies above them.
- The soil height is a sum of sines that the simulation and the shader share.

## Not modelled

- Bursts and pauses of the whole column, which the tracking study describes.
- The head swing is only drawn. It does not push anybody.
- Drying out, predators, pupation.

## Testing

- `node larva-procession/test.mjs`, about 15 seconds.
- `?run=<seconds>&still` opens the page after that much larva time, paused. `cam`, `ground`, `route`, `colour`, `count`, `seed` and `lone` can be set in the address too.
