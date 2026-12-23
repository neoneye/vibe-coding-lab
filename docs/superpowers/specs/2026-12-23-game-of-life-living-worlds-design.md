# Game of Life: living worlds

`game-of-life/` draws its cellular automata as seven lit worlds: jewels, night city, embers, reef, bricks, gilded and
nebula. The plain looks Cells and Fluid stay as they are, on the `V` key and as the fallback.

## The automata

- Lattices: cubes, Kuhn tetrahedra, tetrahedra with octahedra, A15, and `time`: a flat 8-neighbour rule on an N×N torus
  whose last N generations are stacked, the newest on top (`TimeStack`, which poses as a world of cubes).
- A world has an age per cell, a room (cells outside it stay dead), seeds with the lattice's own symmetries, and
  mutation: the chance per cell and generation that the rule is misread. Small mutation keeps settling rules alive.
- `mutateRule` makes near relatives of a rule. The strip editor shows the present neighbour counts behind the rule.

## The picture

- Every cell has a drawn life on the CPU: `grow` (birth and death in seconds), `tone` (stage of life, 0..1) and `flash`
  (just born). They go to a float texture; one instanced draw per lattice shape reads it.
- Shapes are cut from the lattice polyhedra (`cutPoly`: gap and bevel, with bounding planes, so the jewel shader can
  trace rays inside each stone).
- Two 3D textures hold the world: colour and solidity per voxel, and a 32³ grid of light blurred at three widths. They
  give corner shade, light on neighbours, rough reflections and haze. While things move, one width is done per picture.
- Surroundings are painted once into a cube map per look and lamp. A shadow map, a mirrored half-size pass for the
  floor, lens blur, bloom and film follow. Haze is worked out once per pixel at the end.
- Cells with full voxels on all six sides are left out. Very many cells get simpler shapes. While moving the picture
  has 40–75 % of the pixels per side, by speed; at rest it has all of them, and then nothing is drawn.
- Wrap-around view repeats the world: it is a torus, so this is what light would show. Cells close to the lens shrink.

## Choices

- Scenes are picked by eye after hundreds of generations, and a test runs each for 1,200. A world that dies or stops is
  sown again, unless somebody has painted in it or the box is off.
- The view does not turn by itself. `rotate=1` and the checkbox turn it.
- Settings live in one table (`GOL_WORLDS.SETTINGS`) that makes the panel, the link text and the tests.
- URL parameters: `scene`, `look`, `lattice`, `r`, `n`, `preset`, `rule`, `seed`, `gen`, `density`, `fill`, `room`,
  `sym`, `noise`, `slice`, `speed`, `set`, `plain`, `cam`, `again`, `play`, `rotate`, `ui`, `worlds=0` (plain only).

## Real and made up

Rules, lattices and neighbour counts are exact. Jewels follow Snell and Fresnel inside each stone; what lies behind is a
sketch. Ember colours follow Planck's law, their cooling speed is invented. The other looks are pictures, not models.
