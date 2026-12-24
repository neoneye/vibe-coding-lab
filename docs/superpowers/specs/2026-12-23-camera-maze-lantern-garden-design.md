# Camera Maze: the garden at night

A maze walked with the head, the keyboard or by a demo. The first window shows the whole maze from above at the
blue hour: hedges with real leaves, lanterns, a house with some windows lit, a large moon, and a figure in a red
cloak who is already walking. The camera is asked for only when "Use the camera" is pressed.

## What is where
- **Always visible:** Camera / Mouse and keys / Demo, Centre, Pause, Full screen.
- **Maze:** place, size, number, scenes, extra ways, hedge height, statues, trail.
- **Light:** season, rain or snow, hour, clouds, moon, wind, fireflies, mist, lamps, lantern, picture.
- **Steer:** head look, turning, lean to walk. Opens by itself when the camera is chosen.
- **Lens:** normal or fisheye, and where you look from. **Show:** overlays, map, detail, saving, keys.

## Decisions
- `V` switches between the full light and a plain renderer with fixed light. Both draw the same maze.
- The statues move only when no part of them can be seen, one place at a time, beside the way and never in it, so
  they cannot shut anybody in. Seen from above they stand still.
- 6 % extra ways gives the usual maze of a number, so a number means the same maze in every place.
- A copied link leaves out what is as usual, and opening one starts from the usual, not from stored settings.

## How the picture is made
- Logic without a browser is `GardenCore` in the shared block: sight through the maze, wall panels, light on the
  ground plan, sun and moon, statues, and the carving of figures and clipped bushes from distance functions.
- Lantern light is computed once per maze on a plan with walls as obstacles. The carried lantern uses 720 rays.
- Leaves are instanced panels. Distant panels keep fewer, larger leaves. Each side of the fisheye's cube draws
  only the panels it can see, nearest first; this cut the triangles per frame from about 7 to 1.2 million.
- Light in the mist is marched at a quarter of the size, then bloom, then one tone curve at the end.
- Figures are carved in two workers. Without workers the page carves them itself, one at a time.
- Resolution follows the speed, in both directions, down to half on a dense screen.

## Not measured
Sun and moon follow simple curves, the moon is always full and drawn far too large, colours of the light are chosen
by eye, and lantern light does not pass over the hedges.

## Tests
`node camera-maze/test.mjs`: the maze, steering and lens, and the garden: sight, panels against walls, lamps that
do not shine through hedges, a day without jumps in the light, statues that never move in view or block the way,
closed figures.
