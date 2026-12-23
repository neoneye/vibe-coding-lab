# Shell generator

A standalone page that generates sea shells, snail shells and horns in 3D, with
a pattern grown at the lip, and puts them in a collector's drawer, on velvet, on a
beach at sunset or on the sea floor. Open `index.html` in a browser. The 3D view
loads three.js from cdn.jsdelivr.net; everything else is in the one file.

## Form

David Raup's coiling model: a generating curve (the outline of the aperture) is
swept round a coiling axis while it grows by a constant factor per turn.

- **W**, whorl expansion: the size ratio of the curve after one full turn.
- **D**, distance from the axis: inner margin / outer margin of the curve.
- **T**, translation: movement along the axis per unit of movement away from it.
- **S**, the shape of the curve: here a superellipse with aspect, squareness,
  egg and tilt.

Ribs, cords, knobs, lip flare, frill, siphon canal and wall thickness are
displacements added on top. Spines, barnacles and worm tubes are separate meshes
set on the surface. None of these is part of Raup's model.

Chambers (septa with a dish, wavy sutures and a siphuncle) show when the shell is
sawn in half or X-rayed.

## Pattern

Pigment is laid down only at the growing lip, so the pattern is a space-time
diagram: columns are cells along the lip, rows are time steps (Meinhardt). The
texture is built exactly that way by one of three engines:

- **Cellular automaton**: any elementary rule 0-255, with first-row, noise and
  asynchronous-update controls. Rule 30 gives the textile cone.
- **Activator-inhibitor**: Meinhardt's reaction with saturation. Recipes for
  stripes, rings, chevrons and tents.
- **Bands and flames**: drawn, not grown.

**New cells** lets cells divide as the lip gets longer, for the first two engines.
At 0 the number of cells stays the same and marks widen with the shell.

Finishing controls (drift, mirror, smoothing, threshold, contrast, late onset,
mottle), a spiral band mask, and colour, gloss, nacre and wear apply to all.

## Lit and plain

The lit view needs WebGL2 with float render targets and falls back to the plain one.

- **Light**: 128 directions of sky light are baked per vertex of both sides of the
  wall whenever the shape or the lamp changes; the lamp has a size and a soft shadow.
  Light passes through the wall by thickness and pigment.
- **Nacre**: interference in one film, whose thickness is a slider.
- **How it lies**: the shell is tipped until its centre of mass is over its support.
- **Saw**: a plane, with the wall drawn where the back of a surface shows.
- **X-ray**: wall thickness added up along each line of sight.
- **Lodgers**: a snail, a hermit crab, a nautilus or a shut door, placed at the
  aperture of whatever shell there is.
- **Materials**: shell, opalised fossil, pyrite, stone, bronze, china.

While the picture moves it is drawn with fewer points if the machine needs it. When
nothing moves, nothing is drawn.

## Other things on the page

Presets, seed, random form / random pattern, "Surprise me", a cross with another
preset, growth played from the first cell, a morphospace plot (click to set W and T),
the pattern unrolled as a strip, and a share link. Export: PNG of the shell (square,
optional transparent background), PNG of the pattern, and STL and OBJ in millimetres.

Keys: `V` plain or lit, `G` grow, `C` saw in half, `X` X-ray, `R` surprise, `T`
turntable, `F` front view, `H` hide the panel.

URL parameters: `?preset=Nautilus`, `?look=plain`, `?bare` (3D view only), `?still`
(show the first frame as an image, for tools that cannot capture a WebGL canvas).
Any setting can go in the hash, as the share link does:
`#preset=Nautilus&set=beach&inside=cut`.

## Tests

    node test.mjs

The engine is in the `shared-code` script block. The tests check Raup's
definitions of W, D and T against the mesh, the mesh's normals and winding,
Rule 30 and Rule 90 against known rows, and that every preset builds. They also cover
the spines, the chambers, the growing row of cells, the resting pose, the cross
between two shells, and the STL and OBJ files.
