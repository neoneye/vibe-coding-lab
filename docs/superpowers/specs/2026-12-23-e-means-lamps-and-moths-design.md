# e-means: lamps and moths

Goal: show at first sight what a clustering run does. Two ponds at night, the compared method on
the left and e-means on the right. A centroid is a floating lamp, a data point is a moth.

## What is exact
- `EM` in the shared-code block holds the algorithms. `EMX.Run` steps a method and writes down
  every update (position, mass, points per cluster, step size, loss). It changes no result;
  `test.mjs` compares whole runs with written-down results for fixed seeds.
- Insects never move their data point. Colour of insect and ground is the nearest lamp, worked out
  in the shader from the shown lamp positions. "Territories" at 0 % mixes the lights instead.
- The ring is the moving-average mass, white insects are the current batch, the light line is the
  way a lamp came. The view from above keeps all proportions.
- One clock in epochs of data read. Looking back picks a recorded update; it computes nothing again.

## What is decoration
Water, snow, slate, lamp shapes, flutter. Lamps glide with a time constant of 85 ms.

## Things to do
Pull a lamp before the first step (new shared start, "where you put the lamps") or during a run
(only that method; the verdict says so). Paint a swarm. Lost insects, data seed, own revival
threshold, five more data sets. Loss chart as a time slider. Many starts: a click loads a start.
"How far back a lamp remembers": the share of each past batch in one centroid, as a density over
the data read, from the recorded step sizes and counts. The test rebuilds centroids from it.

## Rendering
WebGL2 without libraries: lamp positions in a small float texture; mirrored lamps and insects at
half size for reflections; ground by ray and plane; instanced lamps, threads, insects, trails; 4x
multisampling, soft halo, tone mapping on the brightest channel. The resolution follows the frame
time (0.55 to 1). No WebGL2 or half-float target: flat panels, also on `V`.

## Flashing
A batch that is more than a twelfth of all points lights up softly and at most twice a second.
Lamps glide, so a territory does not jump between colours.
