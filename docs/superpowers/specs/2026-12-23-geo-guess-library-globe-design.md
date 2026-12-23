# geo-guess: a globe worth touching

A country-guessing game on a globe. The page is one file that opens from disk.

## Globes
- **Library** (first view): a varnished paper globe in a brass meridian ring, on a desk by a green lamp.
- **Living Earth**: relief, sea depth, clouds, air, sun and night side with city lights.
- **Night shift**: city lights, neon coasts, polar lights.
- **Enamel**: coloured enamel between gold wires.
- **Plain**: flat green on blue, painted on a 2D canvas. `V` switches to it and back. It is also the fallback
  when WebGL2 or half-float targets are missing or a shader fails.

## Drawing
- Raw WebGL2, no library. A ray through each pixel meets one sphere in perspective.
- World maps are baked at load: country ids, height, normals, climate, clouds, lamps, engraving.
  Borders, rivers and the flight arc are instanced line quads, so they stay sharp at any zoom.
- The room is rendered once and reused; the ring and its shadow are traced live.
- Resolution drops while the globe moves if frames are late, never rises during a drag, and is full again at rest.
  Nothing is drawn when nothing moves; wind and polar lights stop after about 20 idle seconds.

## Game
- The quiz engine is in the shared code and seeded, so a link repeats a round question by question.
- First settings: name or flag, three hearts, a click counts within 150 km of the border.
- Questions: name, flag, capital, outline, neighbours, which one is lit, order by people, continent, mixed.
- Rounds: hearts, one mistake, against the clock, a number of questions, just looking.
- No place is asked twice before all have been asked.
- Places that fly the same flag all count for a flag question.
- Distance is measured to the border line, not to the nearest corner of the polygon.

## Data
- Borders: Natural Earth 1:50m, public domain, de facto view. The page says so and takes no side.
- People and capitals: Wikipedia's lists, rounded. Areas and neighbours: worked out from the borders.
- Remarks on countries: general knowledge, not checked one by one.
- Sketched by hand and filled in by noise: mountains, sea floor, lakes, rivers, climate, Antarctica's coast,
  and the brightness of each country at night. Clouds are invented.
- 144 flags are drawn from simple shapes; the rest use the system's emoji. Without flag emoji
  (Chrome on Windows) only drawn flags are asked.

## Checks
`node geo-guess/test.mjs` covers geometry, quiz rules, seeding, sun position, map colouring and the projection.
