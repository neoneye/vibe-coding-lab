# Atlas of Computational Building Blocks: a city at night

**Goal.** Show at first glance that 263 ideas form one connected place, and let every idea show itself working.
The cards, their numbers, texts and sources are the substance and are not touched.

## The picture

- One building per card, one island per group of the chosen order (category, era or maturity). No filler buildings.
- The shape is the kind of idea, the colour the category, the height the number of links to other cards. Height and colour
  can show other fields of the card instead.
- A cube of screens near the top plays the moving picture, a neon sign carries the symbol.
- Scaffold, crane and red lamps: research or speculative. Shaft of light: landmark.
- Filtered out: lights off. Outside the view, or not yet invented in the chosen year: only the foundation.
- Arcs of light run from a prerequisite to what builds on it.

## Moving pictures

- `run(random)` computes the whole run first and returns frames; `draw(g, frame)` paints one of them in 100 x 100 units.
  The same code paints the screen in the city (128 pixels) and the card (full size), and runs in Node without a canvas.
- `ok` compares the result with a second, independent way (library sort, brute force, closed formula).
- An idea gets no picture when the small version would only pretend to be it.

## Rendering

- WebGL 2 without a library: eight instanced shapes, a mirrored half-size pass for the water, a map of the light on the
  ground seen from above, bloom by down- and upsampling, 4 x multisampling in half floats.
- The pictures share one 2048 x 2176 texture. A few tiles are repainted per frame, within a time budget; near ones first.
- Resolution follows the measured frame time and climbs again. Untouched for 45 seconds, the city is drawn 30 times a
  second; paused, only when something changes. With reduced motion it starts paused.

## Decisions

- The board's controls are moved into the panel, not copied, so city and board cannot disagree.
- In the city a card stands beside the picture and is not modal; on the board it is the modal dialog.
- Default order is the learning path over the full atlas, as on the board. The camera does not turn by itself.
- Without WebGL 2 or half-float targets, or when the context is lost, the page is the board.
