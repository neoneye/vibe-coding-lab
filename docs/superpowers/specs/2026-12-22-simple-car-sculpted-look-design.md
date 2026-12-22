# Simple Car: the sculpted look

A second look for the game: a lit 3D canyon with a delivery firm that should not be trusted with parcels.
Physics, levels, sliders, Auto, sound and controls are the same as in the flat look. V switches, and the choice
is remembered.

## Decisions

- **The look only reads the simulation.** It takes positions and angles after each step and never writes back, so
  a car that clears a level in one look clears it in the other.
- **The road stays a side view.** The camera looks almost straight on, with a slight tilt, so pits and bumps can
  be judged as before. The road has depth, but the car can't leave its lane.
- **What looks solid is solid.** Scenery stands behind the car's lane or far below it. The yellow girder is as
  thick as the yellow band in the flat look.
- **Blasts remove things.** Holes and craters are cut from the same shape the physics uses, and roadside things
  go with the road they stood on.
- **Sliders and Auto must stay quick.** Geometry is kept per part and size, so trying a car rebuilds only what
  changed. While Auto searches, the scenery stays put.
- **A mood per level:** seven light settings, with snow on the slippery one.
- **Endings last 3.4 seconds,** so the delivery note can be read.
- **Fallback:** if the 3D look can't start, the page uses the flat look. Both need three.js and WebGL 2.

## The jokes

Silly and not gory, since children play it. A crash-test dummy holds up a sign that fits the accident. Customers
are skeletons because delivery took a while. Vultures wait, lost parcels get gravestones, "THIS WAY UP" points
down, and the ice cargo has rubber ducks in it. `Dispatcher` deals its lines from shuffled decks, and news can
interrupt a remark, not the other way round.
