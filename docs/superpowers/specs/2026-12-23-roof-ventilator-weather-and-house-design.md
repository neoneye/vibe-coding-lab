# Roof ventilator: weather, a cut-open house and a pigeon

A humble object as the hero: a spun aluminium dome on a tiled roof above a small town, in
any weather, with the house below it that it is supposed to keep dry.

## The picture

- One three.js scene. A shared shader patch adds sky light, haze, wet surfaces, snow, room
  lamps and the cut plane to every material.
- The dome mirrors a live cube picture of its surroundings, one side a frame. The mirror is
  smeared across the grooves left by spinning the sheet; dents and rolled edges bend it.
- The blur of the turning head is made afterwards: each point of the head is followed round
  the axle for as long as the shutter is open. That keeps the picture sharp where nothing turns.
- The sky, sun, moon and season follow the time of day (height of the sun for a place at
  50 degrees north).
- Nine places to stand. "Cut open", "House", "Attic" and "Bearing" cut away the front half.
- Ribbons and puffs ride on the same paths as the plain picture (`Home.paths`), stored in a
  texture and moved in the vertex shader. Warm air in the rooms is a small 2D flow on the GPU.
- Resolution goes down when frames are late, and up again only while the view stands still.
- `V` or the button switches to the plain picture, which is also the fallback without WebGL 2
  or float targets. Only the picture in use is made and drawn.

## The calculation

- `W` and the evolution are untouched, apart from an optional drag factor for a dry bearing
  that nothing but the picture and the day in the house uses.
- `Home` (shared code, tested) adds: the paths, gusts, the dome's lag behind the wind, a day of
  damp in the house, the sun, and the figures of the data sheet used by the leaflet.
- Water given off per person, shower, meal and wash: BS 5250:2011, table D.6. The timetable,
  roof temperature, leakage and mould curve are guesses and are named as such on the page.

## Choices

- The headline figures keep the steady wind; the live gust figures stand in the picture.
- Bearings are drawn larger than real ones, or nobody would see the balls.
- Dents, rust, snow and pigeons do not change the figures. The page says so.
- Humour stays dry and beside the facts: a made-up leaflet next to the calculated numbers,
  whose first claim is quoted from a real data sheet.

## Checks

`node roof-ventilator/test.mjs`. In the page `__rv.lit.play(seconds)` steps the picture by hand,
and `?nolit` shows the fallback.
