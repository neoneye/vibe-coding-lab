# MOAT: the living moat

The game is about a thing you cannot see properly. The picture shows the place,
the people and the animals, and stays as uncertain as the census.

## Rules

- The contract decides, the picture follows. Position, swimming, guests and light
  are made up from the state (basking, patrolling, submerged, hidden, activity,
  weather, hour) with a random source of their own. The contract's generator is
  never touched, so a seed and the same decisions give the same contract in every look.
- Nothing unnoticed is shown. Photographs are staged from lines already in the log.
- A paused game draws one sharp frame and then nothing.

## The picture

- WebGL2 without a library, in one page: 16-bit float target with multisampling,
  one shadow map, half-size ambient occlusion, a water pass, bloom and depth of
  field, tone curve.
- The model is cut at the front: water behind glass, masonry, soil, and what earlier
  managers left in it.
- Water: refraction, absorption that follows filtration, a planar mirror, and
  ripples from a wave equation on a 512 x 512 grid.
- Crocodiles are one mesh bent in the vertex shader, drawn as instances. The largest
  on screen get the detailed mesh; the others, shadows and reflections a light one.
- Six sites, each with a house, ground, sky and jokes of its own. Everything is
  generated; there are no image files.
- Resolution drops when frames come late and comes back later.
- Without WebGL2 or float targets the page is the plain drawing.

## The game around it

- Records: one small chart per measure, a shared pointer, events in a lane with
  shapes as well as colours, and a table.
- Own contracts: thirteen terms and three switches, cleaned on reading, so a broken
  link gives a playable contract. They stay out of the campaign.
- The feed roster is off by default. Without it the feed interval is only a plan.
- Resume keeps money, staff and satisfaction. Water let out for a search is
  refilled over the following days.

## Sourced and invented

- Appetite: FAO, *The management of crocodiles in captivity* (T0226E): much reduced
  below 25 C and gone below 20 C, from work mainly on caimans and alligators; 15.6 C
  for young Nile crocodiles. Heat and mouth gaping: Wikipedia, "Crocodile".
- Body, gait and livelier hours: general knowledge.
- Activity, deterrence, all rates and the clients: invented. Animals are drawn 45%
  too long and the water about a third too deep, so that they can be seen.
