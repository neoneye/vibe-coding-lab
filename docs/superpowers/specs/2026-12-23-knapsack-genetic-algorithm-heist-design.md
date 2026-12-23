# Knapsack by evolution: the staircase

Goal: make the knapsack problem and a genetic algorithm something you can stand in, without
changing the algorithm, its defaults or its numbers.

## The picture is the chart

- A staircase in one of five places. Across is weight, up is value; a red line marks the limit.
  One person per packing list. `KS.elbowRoom` pushes people apart, so positions are close to
  the exact values, not equal to them. The page says so.
- The window is the genome matrix: one row per list, one column per item, best value per kg on
  the left. It is a texture, and the light it throws on the stairs is a projection of it.
- The big rucksack holds the chosen answer (or a clicked person's list). Items left behind stand
  on tagged plinths. The optimum is a gold set in a glass case, greedy a silver figure.
- Bag colour is the family, inherited from the first parent, so takeover by one ancestor shows.
- `KS.casting` decides which body plays which new list: survivors stay, the rest go through a
  trapdoor and return at their parent.
- "Show one birth" replays one real child from the trace kept by `GA` (`mixed`, `packed`, `g`).

## The algorithm

New options, all neutral by default: tournament size, crossover chance, newcomers, first fill, no
twins, penalty strength, raid, own random problem. With the defaults no extra random numbers are
drawn; histories were compared by hash with the earlier version for 20 settings.

## Rendering

Raw WebGL2: half-float 4x MSAA, one shadow map, mirrored floor, half-size ambient occlusion,
quarter-size light shafts, bloom. Every object is built in code. Items have three levels of detail;
the farthest is made by merging points in a grid. The inner resolution follows a running mean of
the frame time (0.5 to 1) and never rises while the camera is being moved. The page draws at
about 30 fps when nothing happens and stops after 45 seconds.

Without WebGL2 or half-float targets the page shows the charts only, the same as `V`.

## Invented

Weights and values of the named items; sizes, pile and bursting seam of the bag. The pile is
packed by a soft-sphere simulation that has no influence on the result.
