# Floor Plan Generator: the model on the architect's desk

A second way to draw the 3D views in `floor-plan/`: the building is a 1:100 model on an architect's desk at night,
standing on its own drawing. The 2D plan and the plain 3D look stay. `V`, a button in the toolbar and the "Look"
setting switch.

## Decisions

- **Look, not mode.** `look3d: "desk" | "plain"` is a parameter like the others, so it travels in share links. The desk
  look reads the same geometry description (`FP.build3D`) as the plain look and never changes the plan. When only the look
  changes, the crowd and a running mission carry on.
- **Separate and optional.** It lives in its own `<script id="desk-look">`. If it cannot be made, the page warns in the
  console and draws the plain look.
- **The Humour slider rules the jokes.** At 0 it is a sober model with a mug and a pencil. With more of it come the
  architect's skull, a cat, sticky notes, chalk outlines, rats, ghosts and skeletons who are still waiting for their turn.
  The notes count things in the plan (rooms, toilets, pissoirs, fire exits).
- **Same people.** The figures get faces, clothes and hands but are posed by the code that poses the plain ones.
- **Nothing turns by itself.** The cat follows a rat with its eyes, or you when you walk.

## How it is drawn

- **Paper.** The page's own SVG, recoloured as a blueprint, lies under the model at the same scale.
- **Finishes.** A small texture on the plan's grid says which style every place has; the floor and wall shaders draw tiles,
  planks, carpet, brick, panelling and wallpaper from it. Which style goes with which kind of room is a table of guesses.
- **Light.** One desk lamp with real shadows. The lamps in the rooms are baked for each building into a map of 5 texels per
  metre: rays from every lamp stop at the walls, and a blur that does not cross walls stands in for bounced light. The map
  is flat, so furniture casts no shadow from the room lamps.
- **Furniture.** All of it is merged into one mesh with a material number per vertex. The number must be passed flat: when
  it was interpolated, the seam between two materials went through all the numbers between them.
- **Finish.** Ambient occlusion, a tilt-shift blur overhead, bloom and grain. Labels and markers are drawn afterwards, sharp.
- **Speed.** The picture is drawn at up to 2.9 million pixels and at fewer when frames are slow. A change of plan takes
  0.1 to 0.5 s for a normal building and 1 to 2 s for the largest.

## Fixed on the way, in both looks

- Chairs in rows had their backs toward the screen, and those at an interrogation table faced the wall. `turnChairs` runs
  after furnishing.
- A column could stand on the throne.
- The "you are here" marker lacked its arrow.

## The same seed in every browser

The layout used to sort with a random number inside the comparison, for the main entrance and for the hidden rooms. How
often a browser calls the comparison is its own business, so one seed gave different buildings in Chrome and Firefox. Now
every item gets its random number once, before the sort. A test generates each building type with two different sorting
methods and compares the results. The correction changed the building behind existing links, once.

A cubicle with its door against a wall is no longer used by the little people, who entered it from the room behind.
