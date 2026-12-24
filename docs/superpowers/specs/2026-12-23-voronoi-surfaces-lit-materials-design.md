# Voronoi surfaces: the diagram drawn by light

One surface stands over every site; the lowest one wins, and the creases lie over the Voronoi
edges. The page shows this as an object on a table, so that a visitor sees at once which way is
up and how creases and edges belong together.

## What must stay

- The mathematics is the page. Heights, cells, creases and isolines are evaluated per pixel from
  the formula, by GLSL that mirrors `makeSurf` and `rankAt` in the shared code.
- Nothing turns by itself. The opening view grows once from the sites and then rests; a resting
  page draws nothing.
- `V` switches to the plain drawing, which keeps its own box, colours and lines. Without float
  targets (`?nolit` forces it) the plain drawing is all there is.
- The short address parameters (`metric`, `prof`, `poly`, `n`, `seed`, `weight`, `surfaces`,
  `magenta`, `view`) still work. `look` and `situation` pick a material or a preset; `s` holds a
  whole state. A seed always gives the same positions.

## How the picture is made

- Two bakes of 1024 x 1024 follow every change: height with a smoothed distance to the nearest
  edge, and the light of the flat diagram with mip levels. Shadows, reflections, beams, blur and
  grooves read these; lines and cells never do.
- Glass is a height field, so four fixed triangle orders paint it back to front from any side.
- The coloured beams take the light straight from the cell. Real curved glass would bend it; the
  page says so.
- Paper is a stack of flat sheets, cut where the height passes a level.
- The model lying on the table shows the diagram from its back, hence mirrored.

## Choices

- Karlsruhe, Kullback-Leibler and Itakura-Saito do not carry the same surface to every site. The
  page says so where they are chosen.
- Speeds divide the distance before h is applied, so increasing profiles still keep the cells.
- Neighbour threads come from the 96 x 96 count, so a very short shared edge can be missed.
- Controls that would do nothing in the present state are hidden.
- Mud, giraffe, honey, veins and snow are decoration on top of the numbers.

## Traps

- March a shadow ray exactly to the rim of the box. The rim is often the highest point, and
  stepping over it gives saw teeth.
- `fwidth` of the gap between two surfaces breaks crease lines into dashes. Divide by the
  difference of the gradients instead.
- Auto-fit height cancels a constant term, so that slider moves only the numbers.
