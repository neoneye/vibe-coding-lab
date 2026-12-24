# The Danish optical telegraph: a relief in changing weather

## Goal
A living picture at the top shows the main idea at a glance: masts on hills, each
within sight of the next, and weather that decides whether the line works. The
texts, code tables, numbers and sources below it are the substance of the page.

## The picture
- Three.js r170, one scene, two dressings: the relief and a plain map (`V`).
- Coast distance and sketched heights (30 summits plus noise) are computed in the
  shared code and stored in one texture. Heights are capped under every sight line,
  so no hill hides a mast. One shader draws land and sea in four materials.
- Ray-marched clouds at a third of the resolution; fog, rain front and snow in the
  final pass. Low fog has a top, so masts and spires stand out of it.
- Sun and moon follow the page's clock, unless a light is chosen. The crews always
  keep the hours of the clock.
- Seven views: postcard, with the message, whole line, above, mast, inside, telescope.
- The telescope is a shader of its own: the mast in metres, seen at its true angular
  size, contrast exp(-3.912 d / visibility).

## The simulation
The relay has options for visibility, crew times, misreadings (random or forced),
and the check of the repeat. With the defaults it gives the same times as the
closed formula.

## Named as reconstruction on the page
Relief, landscape, ships, Kronborg's outline, telescope power, rain front, misreading
rate, crew, house, and the margin notes in the log.

## Decisions
- Hills ten times too high and masts 60 times too large, both on sliders. The hills
  are broad and low, as in Denmark: from no station does the skyline rise more than
  3 degrees. From far above only their shading is stronger.
- One message is sent by itself after a moment, unless the visitor acts first or
  prefers reduced motion.
- The picture never turns by itself. "With the message" travels because it is chosen.
- Resolution adapts between 0.55 and 1 and tries upwards again on a timer. A resize
  empties the canvas, so it happens before the drawing in the same frame.

## Fallback
Without float render targets, or if building the relief fails, the plain map is shown
and the relief's controls are hidden.
