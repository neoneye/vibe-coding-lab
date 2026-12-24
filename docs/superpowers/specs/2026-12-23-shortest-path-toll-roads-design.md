# Shortest path: toll roads on a land that sinks

The page runs the algorithm of Bernstein, Nanongkai and Wulff-Nilsen (2022) and shows each step as a landscape.

## The picture is the mathematics

- A town's height is its potential φ. A road from u to v with toll w is content when it climbs by no more than its toll, φ(v) − φ(u) ≤ w. What is left over is the reduced weight. A road that pays (w < 0) glows red until it has its drop.
- **Counties.** The clusters of the decomposition colour the ground. Cut roads break into dashes and their barriers come down.
- **The ground moves.** Each round's φ is a new ground; the land slides from one to the next.
- **Water.** Dijkstra's clock runs the water: it needs the reduced weight + 1 for a road, so towns are reached in settle order. A stream that comes second dries up.
- **Negative cycle.** A red stair in the air follows the loop at the heights its roads ask for, three laps, each lower than the last. A cart drives round and earns.

## What can be done

Tap a town: route, cart, new spring. Tap a road: new toll. Shape the land by hand in whole toll units. Compare Dijkstra on the raw tolls, Bellman–Ford and BNW on the same map, with counted work. Graph, dice, water, cart, land, hour, weather and lens have controls; links and the browser keep them.

## How it works

- `BNW` in `shared-code` is the algorithm. `LAND`, in the same block, only reads its results: layout by seeded hill climbing, bent roads, shares of every town in the height of every ground point, the water clock, links, the two reference algorithms. `test.mjs` holds recorded hashes of 48 complete traces (graph, distances, parents, rounds, cuts, counts).
- `Land3D` is a small WebGL 2 renderer. The ground is a grid of 361 × 255 points; two height textures and one mixing number move it, and everything that stands on it reads the same textures. Roads, water and lamps are first painted from above into a light map, which lights the ground, trees and houses. One shadow map, bloom, 4× antialiasing.
- Numbers are placed on the processor, nearest in importance first, so that no two overlap; more appear when the camera comes closer.
- With nothing but water moving, about 30 pictures a second are drawn.
- The plain picture (`V`) is the flat graph, laid out by D3, which is fetched only then. Without WebGL 2 it is the whole page.

## Simplified

Heights are stretched to one scale per map. In the water step a reduced weight of −1 counts as content, because the shift of +1 covers it. The ball radius of the cutting is capped at d/4.

## Address

`?seed= n= deg= spread= noise= cycle=1 len= src= dice= tolls=edge.toll_…`, `step=`, any name from the Look panel (`land=`, `hour=` …), `plain`, `pane=map|look|compare|guide`.
