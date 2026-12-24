# The Josephus problem: the circle as a stage

Goal: the circle at the top of the page becomes a stage with people, and the mathematics below keeps every proof,
number, preset and address. Dry humour about being counted out; nobody is hurt, everybody is "elsewhere".

## Decisions

- The stage shows the page's own simulation (`DEMO`). `STAGE.sync()` runs after every change and compares: one
  removal more is an exit, anything else is a jump. The stage never decides who goes.
- The plain circle stays: small beside the controls with its tips, large with `V`. Without WebGL 2 it is the page.
- The mathematics is staged where a movement explains it: gaps that close (laps for k = 2, the renumbering of
  section 03), the leading 1 that walks to the end, safe places as light, J(n, k)/n as a landscape.
- The history section and the ship puzzle keep their sober wording. No joke refers to the siege, to a people or to a
  religion. The skins are clay colours. No weapon is turned on anybody; the cannon is a circus cannon.
- Lines come from bags that empty before they refill, so that no joke comes back soon. The seed gives names, jobs,
  hats, tempers and exits, so a link shows the same evening.
- Nothing moves without a button, except a wave of two seconds at the opening (not with reduced motion). The camera
  does not turn by itself.

## Technique

- Figures: signed distances with soft joints, surface nets, signed distances per colour for sharp colour edges,
  bones in the vertex shader. Meshes in a worker made from the shared code; coarse ones stand in, and also serve the
  shadow and the mirror.
- One lamp, 2048 shadow map, mirrored floor at half size, haze through the shadow map at a quarter, focus, glow.
- Drawn on demand; the resolution follows the frame time. The crowd (up to 3,000) uses coarser meshes.

## Simplified or invented

Cast, lines and exits are invented. "Who can count" is a share of the people, drawn from the seed. The landscape stops
at n = 56 and k = 33 so that a column stays wide enough to click.
