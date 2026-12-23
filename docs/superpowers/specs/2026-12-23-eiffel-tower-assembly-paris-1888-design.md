# Eiffel Tower Assembly: Paris 1888

`eiffel-tower-assembly/index.html` draws the building of the tower in two looks that share
one timeline, one camera and one WebGL renderer. "Paris 1888" is the default. "Plain
model" (V) is the bare model on a lawn, and is also what a browser gets when the Paris
look can't start. The controls that only one look understands are hidden in the other.

## The iron

- `Iron` in the shared-code block builds 18 038 pieces, the number of different parts in the
  drawings. They are not the same pieces. Each has a height, and `Eiffel.stateAt` decides
  when it is in place. One instanced draw call; lacing, rivets, flight to its place, pulling
  apart, months and sway all happen in the shaders.
- `siteAt` says what stands in the yard on a date: pits, caissons, timber, cranes, stone
  bases, exhibition halls. `diaryAt` gives the line under the date.

## The place

- +z points north-west to the Seine and the Trocadéro. The sun follows the latitude of
  Paris, the date and the hour (solar time).
- Two shadow maps (yard and city), a mirrored pass for the river, height haze with a low mist
  layer, light shafts at quarter size, bloom, depth of field.
- People, horses, houses and trees are typical, not a record.

## Pace

The picture is drawn coarser when frames come late (45 to 100 %). It gets finer again only
while the camera rests. While the camera moves, nothing depends on earlier frames: the
same angle gives the same picture. With life switched off a still page draws nothing.

## Facts

Sourced and guessed parts are listed on the page. Sources disagree about the one death,
Angelo Scagliotti on 24 May 1889, after the tower was finished; the page says so. The
dates of the arches and the halls, the paint shades and the fireworks are our choice.

## Tests

`node eiffel-tower-assembly/test.mjs` covers the schedule, the piece count, the calendar,
the sun, the yard and the repair of broken settings.
