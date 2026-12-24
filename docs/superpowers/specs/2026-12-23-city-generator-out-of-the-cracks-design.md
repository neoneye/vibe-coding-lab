# City Generator: a city out of the cracks

Agents walk straight over a 640 × 640 grid and leave streets. The page builds a city on
what they leave and shows it growing.

## Decisions

- **The plan is the authority.** `CityEngine` draws it. `TracedCity` extends it and only
  takes notes (when each cell was drawn, which path it belongs to), without touching the
  random numbers. A test compares the two cell by cell.
- **Plain plan** (`V`) is the black-on-paper drawing. It is also the fallback without
  WebGL 2 or half-float targets.
- **From plan to city**, all in `shared-code` and run in a worker: river, blocks (flood
  fill, then cut into convex pieces along the streets), roles (landmark, square, park,
  port, stadium, mill, field), lots, buildings, bridges, roundabouts at dead ends. Towers
  stand where the streets are densest.
- **One timeline.** Each corner carries the moment its building starts and how fast it
  rises. The vertex shader does the growing, so time can be dragged both ways for free.
- **The same city in every browser.** Each block throws its own dice, coordinates are
  rounded to 1/1024 and `Math.hypot` is avoided, because its last digits differ.
- **Tile** repeats the plan to the horizon. Without it: farmland, or a slice on a table.
- **Styles** (six) decide shapes and materials; **Drawn as** decides the rendering: the
  city itself, card model, engraving, blueprint, colours by age.
- No turning by itself: the turntable is a check box, off.

## Rendering

Raw WebGL 2. A shadow map of the whole repeating plan plus a sharper one near the point of
interest, a blurred height map for ambient shade, a map of street light seen from above, a
mirrored low-detail pass for water and wet streets, light shafts, glow. 64 squares with two
levels of detail. When pictures come late the resolution drops to half at most, and after
that the view gets shorter.

## Sourced, simplified, guessed

- The growth rule is that of Jared Tarbell's *Substrate* (June 2003), checked on his page.
- The sun follows latitude 46° and the season. Colours of sky and haze are painted to look
  right, not computed.
- Everything on top of the plan is made up: buildings, years, residents (60 m² each),
  metres per cell (4 to 7), names and notices.

## Checks

`node city-generator/test.mjs` covers the engine, the tracing, the timeline, the seam of
the river, houses clear of streets and water in all six styles, and odd plans.
