# Sculpture: light, stone and accidents

Six ancient statues made stage by stage. The page opens on a finished moai at sunset, holds it for
six seconds, then runs back to the bare rock and shows the work.

## Statues
- Each is a list of blended shapes (`SculptCore.STATUES`), baked in web workers into a distance grid,
  with a finer grid for the head. A page that cannot start workers bakes on the main thread.
- A part may be skipped in a coarse cell only if it is out of reach of every later blend too. Using its
  own blend width alone leaves stair-shaped cracks.
- Helpers and passers-by are distance shapes too, turned into meshes.

## Full look
- One shader for each kind of place: room, island, desert, cliff. A coarse pass finds empty space; a
  depth map from the lamp gives shadows and light shafts.
- In motion: one quick picture at a resolution that follows the frame rate. At rest: 72 pictures are
  averaged, each with its own point on the lamp, the sky and the lens. Then drawing stops.
- A picture that takes too long is drawn in strips over several frames, so the page stays responsive.
  Saved images wait for each strip; a long queue makes some graphics drivers give up.
- Tool furrows cut into the stone. Rays to the lamp and the sky must see the same furrows, or a smooth
  stand-in as low as their bottoms: with a higher one they start inside the stone and return pure black.
- Weathering reads blurred versions of the grid, eats soft layers and adds pits. Breakage is up to six
  spheres per statue, with a rough edge and a note on what is known.
- The camera of the guided tour depends on the time only, so scrubbing and playing agree.

## Settings
`LOOK` in the shared code is the single list: sliders, links, limits, tests. A slider with nothing to
work on (clouds indoors, paint on bare marble) is greyed out and its tooltip says why. `MOMENTS` are
thirteen ready-made scenes.

## Plain look
A single pass with one sun. Key `V` switches. It is used by itself where float render targets are
missing (`?nolight` shows it), and the settings of the full look are hidden then. It has its own views.

## Known and guessed
Dates, sizes and tools follow standard references. Shapes are modelled from memory, not from scans.
Crews, workshops and clothes are plausible inventions. Imagined damage is labelled as such.

## Limits
- No Christian or modern statues, and one soldier.
- Fine detail ends at the grid: about 1.5 cm on David's body, finer on the head.
- The light inside marble is an estimate from the thickness towards the lamp.
