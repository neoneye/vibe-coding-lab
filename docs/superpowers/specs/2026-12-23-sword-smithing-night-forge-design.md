# Sword Smithing: a forge at night

One bar of metal, one model, two ways to see it: a smithy at night (the default) and a plain
drawing (`V`, `?look=plain`). The model is the same for both.

## Picture
- three.js r170, one renderer, two scenes. The bar's mesh is shared. The night scene moves it per
  station with an offset, so hearth, anvil, trough, oven, vice and stand can stand like in a room.
- One surface shader for wood, brick, stone, iron and so on (3D noise, no image files). It adds
  the light of the hot bar, a line that takes its colour from the temperatures along the bar, and
  the glow of fire and lantern in the smoke.
- The blade reads temperature, scale, martensite, layers, clay and cracks per cell from two float
  textures. Hamon, pattern steel, scale and hammer marks finer than a cell are drawn in the shader.
- Half-float light, glow, heat shimmer, blur away from the work, tone map mostly on the brightest
  channel. The resolution goes down to 0.5 (0.6 on a phone) when frames come too slowly.
- Without half-float render targets, or if a shader fails, the page stays plain (`?nonight` tests it).

## The smith
- A planner in the shared code forges any of the six swords from stock: weld and fold, draw out,
  bevel, cut, file, normalise, quench, temper, finish. It works in the same fire as the visitor.
- Its blow is abridged: a set of blows on both faces and both edges that brings the columns under the
  hammer nearer to the drawing. It keeps the volume; cold and burning steel fail under it too.
- The page opens with the smith at work on a bar that has had its first heats. A click on the bar
  takes the hammer from him. Addresses with a sword or a stage, and reduced motion, open without him.

## Settings
- Light: lantern, fire, exposure, smoke, glare, sparks, shimmer, ring as light, blur, lens, hour,
  weather, place, heat camera. Work: clock, hammer weight, length and heat of the fire, layers.
  Finish: polish, etch, pattern, lamp angle, hilt, turntable (off). Clay: six lines and a drawn one.
- Remembered in `localStorage`; the link carries sword, metal, stage, seed and changed settings.
  A blade forged by hand is not in the link.

## Real and not
- From the model: temperatures, colours, hardness, crack odds, the hamon's line, the curve.
- Typical values, not measured here: steels, quench severity, crack risk.
- Drawn only: flames, smoke, sparks, room, hilts, and twisted, laddered and dented patterns.
