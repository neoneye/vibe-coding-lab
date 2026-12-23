# Eyeball Puzzle: the operating theatre

The ball is an eyeball. It rolls through a maze of stone slabs hung in an anatomy theatre,
watched by 728 other eyes. The player tilts the maze; the goal is a pair of golden eyelids.

## Rules
- Physics runs in fixed ticks of 1/60 s, so the game is equally fast on every screen: tilt
  0.02 rad a tick up to 0.40, easing back 8 % a tick, friction 0.98, cushions return 60 %.
- Eight levels. The first has pistons and gears; the others add reflex hammers (they knock,
  they do not kill), slippery tears, moving stones, a press, burning glasses and height.
- Each level carries a route (`way`). The "house eye" follows it. The tests use it to prove
  that every level can be finished, mirrored too, and with arrow keys alone.
- Times are only recorded under the house rules (`isHouse`). A best run is kept as a packed
  track in localStorage and can roll along as a ghost.

## Picture
- three.js r128 with patched standard materials. The room is captured once into a cube map,
  which lights the maze and shows in the polished stone. Ball, rails, gears and goal are
  reflected analytically, not from the screen.
- Half-float target, depth of field with the focus kept in alpha, glow, tone mapping.
- The camera stays steady and the maze turns around the ball. What stands between camera and
  ball turns to gauze. Nothing turns by itself.
- Resolution follows the frame time, between 45 and 100 %.
- `V` shows the plain look: flat boxes in a dark blue void. It is also the fallback without
  WebGL 2 or half-float targets, and then the theatre's options are hidden.

## Real, simplified, guessed
- Real: gravity along a tilted floor as the sine of the angle, and hexapod legs that get the
  length the maze's position asks for.
- Simplified: the ball is a point with a radius, pulled by half of gravity, and it turns twice
  as fast as true rolling would. Hammers swing without tiring. The eye is painted.
- Guessed: friction, bounce and jump are chosen for play. The room is invented, after
  the stacked oval galleries of old anatomy theatres.

## Traps met
- `dFdx` inside a branch that depends on the pixel is undefined and flickers: take the
  derivative first, then branch. Same for a global that is not set on every path.
- Shadow edges at polished angles need a wide filter; the eye itself receives no shadows.
- A lost graphics context freezes the page, so a notice offers to reload.

## Tests
`node game-ball-puzzle/test.mjs`: pinned path on level 1, every trap, all levels, ghosts.
