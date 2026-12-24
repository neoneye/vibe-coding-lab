# Rusty metal: forty years outdoors

## Goal
Show rust as a landscape and on objects with a story, in real light, and keep the
texture tile with its 89 settings, maps and export.

## What there is
- Six places: ship's bow on a beach, macro bench, pickup in a meadow, door and drums
  in the rain, weathering-steel sculpture, test rack by the sea. Five moments each.
- One year slider, 0 to 40, with a time-lapse. The air is an ISO 9223 class.
- 30 world settings: time, decay, weather, light, lens. The tile's rust settings act too.
- Bench tools: grinder with sparks, magnet, water, salt, one salt drop, new sheet.
- A chart of metal lost for steel, weathering steel, zinc and stainless.
- A Texture box beside every place: presets, seed, tile, five maps, 1x1 / 2x2, export.
- Marks and plates on the objects; the bench sheet carries the whole recipe.
- `V` shows the plain tile. The same white plastic chair stands in most places and
  never ages; the page says that it is flattered.

## Decisions
- Bake the noise once, sweep age as a uniform: the time-lapse costs no more than a view.
- `rustClock` turns years and air into the tile's age through the power law for metal
  loss. One clock for all steel; thickness is not modelled.
- Triplanar projection, so no object needs a texture layout. Head starts come from the
  geometry: edges, sky visibility, distance to the ground, seams, listed drip points.
- Raw WebGL2, no library. A moving picture is one pass with multisampling; a still one
  averages 48 with shifted lens and lamp, then stops.
- The bench sheet is a displaced grid that gathers its points where the camera looks.
- Settings with no visible effect in a place are hidden there (`hide`, `dead`), decided
  by a sweep that compares pictures at both ends of each slider.

- Age and years are the same clock, so a preset has a year and a year has a tile.
- Marks, scratches and seam runs are baked in the frame of a panel on each object, only
  when one is on. A place without them draws exactly what it draws otherwise.
- The bench lamp follows the tile's light, and is not drawn when it blocks the view.

## Sourced, simplified, guessed
- Sourced: ISO 9223 first-year classes, exponents 0.49 and 0.73, magnetite and magnets,
  Evans' drop, staining under weathering steel, tea staining, exposure racks.
- Simplified: one clock, stainless loses nothing, weather is only drawn.
- Guessed: zinc and weathering-steel curves, timing of holes, flakes and blisters.

## Traps
- An index buffer bound while another vertex array is active replaces that array's own.
- A mesh with inward normals still shades correctly when normals are flipped to the eye,
  but its loose flakes and sky visibility end up inside.
- The ground groove must stay above the slab under the sheet, whatever the pattern size.
- A baked map lies upside down to the pass that reads it. Draw runs and rust in two flat
  colours to see that every run hangs from rust; the finished picture hides the fault.
- Rain and wind keep the page drawing; everything else rests.
