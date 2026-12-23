# Knitting Robot: the workshop

The page keeps its chain: chart, hands, fabric. In the workshop it is one picture from edge to
edge, with the chart on a pattern sheet at the left and the finished piece at the right.
`V` switches to the plain look (three columns, no lit room). `H` hides the panels.

## Model (shared code, tested in node)

- The stitch graph and its relaxation decide everything. New on top of it: `YarnPath` (one strand
  per colour through all loops, with floats and edges), `relief` (ribs, ridges, cable depth),
  `cableFlow` (a cable leans over three rows on each side of its crossing), `gauge`.
- Accidents: `step({drop})`, `step({wrong})`, `ladder`, `eat`, `mend`. A ladder stops at a decrease,
  a yarn over or the edge.
- Charts can be written in the address (`encodeChart`), words can become charts (`wordChart`).

## Picture

- three.js. Yarn is instanced tube pieces along control points kept in float textures. Plies, fibres
  and sheen are made in the shader; loose fibres are instanced ribbons that share the same textures.
- A direction across the strand is carried along each strand, so the twist does not jump.
- The cloth hangs from both needles as one surface. Finger joints are solved to reach grip points
  on the needles; the needle tip follows key frames per kind of stitch.
- The background is drawn at half size and blurred by depth, then the hands and cloth on top of it
  with multisampling. Metal brightness is limited before the samples are averaged, or thin rods
  break into dashes.
- The room's shadow map is redrawn every second frame. The piece at the right is redrawn only when
  the knitting changes.
- Resolution falls (to half at the lowest) when frames take longer than 19.5 ms, and climbs back.
- A minute after the last input, a paused or finished page stops drawing.
- Without WebGL 2 or float render targets the plain look is used and its button is hidden
  (`?norich` forces this).

## Decisions

- Opens on braided cables, 20 rows done, on a right-side row, so that the front is seen.
- The size of a stitch is a simple rule from needle and yarn, said so on the page. The cloth's hang
  and curl are shaped by eye.
- The hands let go during the turn. Real knitters do not.
- Moths take only wool and mohair. The page says that the larvae do the eating.
- The piece can go on a board, a teapot (two panels, as tea cosies are), a lamp post, a cactus or
  the robot, whose head is too large for it.
- Nothing turns by itself, and nothing is scored apart from the sign on the wall.
