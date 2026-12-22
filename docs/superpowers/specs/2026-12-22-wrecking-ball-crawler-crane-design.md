# Wrecking Ball: a toy crane and a crawler crane with weight

**Date:** 2026-12-22
**Directory:** `wrecking-ball/`

## Purpose

Two kinds of crane to pick from in the panel:

- **Toy**, the default, because it is the funnier one: boxes and lines, no weight, glides through walls, never tips. Only its ball is solid.
- **Crawler, 50 t**: looks like a real machine and behaves like one. It runs on tracks, stops at buildings, climbs over a few stones, and tips over.

`CRANES` in the page lists the kinds: label, rig class, look, luff range and a line of text. Both rigs answer the same calls (`place`, `pose`, `tip`, `hanger`, `drive`, `remove`), so ball, chain, cameras, sound and network do not care which one it is. The toy's rig (`Wreck.ToyRig`) is two kinematic bodies without colliders: where it stands, and the hook, which follows the boom tip with a little lag.

Changing kind keeps the place, heading and ball settings. A toy can stand inside a wall; the crawler then starts on the nearest clear ground.

The rest of this note is about the crawler.

## The machine

- One dynamic Rapier body of about 50 t: two track pods (convex hulls of the belt outline), carbody, house, cab, counterweight and boom. Slew and luff move the upper colliders on the body, and Rapier works out the new centre of mass.
- The chain is a rope joint from the boom tip to the ball, so every swing pulls on the machine.
- Everything about it is in the shared code: `Wreck.crane` (sizes, belt outline, load moment, grip) and `Wreck.Rig`, which takes the Rapier module as an argument and so also runs in Node.

## Tracks

- A pod has no friction in the solver. Before each step the rig reads the pressed contacts of the last step and adds the friction itself: the belt surface runs along the pod, and at each contact the slip between belt and ground or stone is reduced by an impulse limited by grip times normal impulse. The stone gets the opposite push.
- Grip depends on the slope of what is touched: 0.9 on flat ground, up to 1.3 over an edge (the bars of the shoes hook on), none on an upright wall. A point query above the contact tells an edge from a joint in a wall.
- What the last step added to the velocity (gravity on a slope, the pull of the ball) is expected again and held against, so a parked machine does not creep.
- Two cut-outs stop the tracks: the boom leans on something in the direction of travel, or the machine is steeper than 24 degrees uphill.

## Buildings

- The machine's push never cracks masonry. Only a part that comes down faster than 3.6 m/s, when the machine topples, counts as a blow. A loose stone it leans on does not break the wall behind it either.
- Boom, house and counterweight are tested against standing masonry before each slew or luff step, and the step is refused if they would end up inside it.

## Tipping

- Nothing is scripted: the machine goes over when the moment of the ball beats that of its own weight. The panel shows that ratio as the load moment, for the worst of the four edges it stands on.
- It counts as tipped over at more than 38 degrees, or when it is up on one edge with the load or the boom keeping it there. The controls are then cut. R or a button sets it upright on the nearest clear ground.

## Simplified

- Masses are round figures, not those of one make. The tracks are stiff, without suspension or slack. The boom and the chain never break. A ball passes its own boom, and a ball held by hand passes all machines.

## Two players

- The report carries the full pose of both machines, the run of the belts, the load and whether a machine is over (version 3 of the format). Each player picks their own kind: the guest names it in its input messages, the host changes the machine and reports the kind of both.

## Testing

- `node wrecking-ball/test.mjs` covers the belt outline, boom geometry, load moment and grip.
- The rig was tuned in Node against Rapier, then the page was driven with random keys on all four targets: the machine never ended up inside standing masonry.
