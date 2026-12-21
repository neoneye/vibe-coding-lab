# Knapsack genetic algorithm — design

Date: 2026-12-21

One standalone page, `knapsack-genetic-algorithm/index.html`. The goal is a genetic algorithm for the
0/1 knapsack problem that you can watch work, next to the exact answer, so a visitor sees both how a
GA searches and how good its answer really is.

## What the visitor sees

- **The bag.** Every item is a rectangle: width is its weight, height is its value per kilo, so its
  area is its value. The bag is a frame as wide as the capacity; packed items stand in it sorted by
  value per kilo, the rest lie in the pile below. When the best answer changes, items fly between
  the pile and the bag. Switch the bag between the GA's best, the exact optimum and the greedy
  answer. Items the optimum packs but the shown answer does not get a dashed gold outline.
- **The swarm.** Every individual of the population is a dot at (weight, value), with the capacity
  as a wall and the overweight side shaded. The optimum is a star. Faint trails show the last few
  generations, so the population visibly runs up against the wall and climbs it.
- **Progress.** Best value per generation against the optimum and the greedy value, mean value, and
  a diversity strip underneath (how much the population still disagrees per item).
- **Genomes.** The population as rows of bits, sorted best first, columns sorted by value per kilo,
  with the optimum's items marked above. Convergence shows as columns turning solid.
- **Thirty runs.** Run the current settings with 30 seeds and show how often the GA reaches the
  optimum, and how close the others get.

## Problems (presets)

Camping trip (22 named items), museum heist (22), greedy's trap (3 items where taking the best value
per kilo first loses), 100 random boxes, strongly correlated (50 items whose value is weight + 10,
known to be hard). A capacity slider changes the problem live.

## GA settings

Population size; selection (two best parents, tournament of 3, roulette); crossover (one-point,
two-point, uniform); mutation as expected flips per child; elitism; and what to do with overweight
answers (worth nothing, penalty, repair by dropping the least valuable per kilo). Speed and seed.

## Exact and greedy answers

Dynamic programming over integer weights gives the optimum (pseudo-polynomial, fine at these sizes).
Greedy by value per kilo is shown as the obvious heuristic and its failure case.

## Non-goals

- No multi-dimensional knapsack, no fractional knapsack.
- No game elements: no score, no "beat the GA" mode.

## Approaches considered

1. Minimal port: one GA and a number per generation. Faithful but nothing to see.
2. Interactive explainer with the bag, swarm, genomes and exact comparison (chosen): it shows what the
   GA does and how good it is, which a GA demo usually hides.
3. 3D packing of real boxes: looks good, but 3D packing is a different problem.

## Builder's calls

- Defaults: population 60, tournament, uniform crossover, two flips per child, elitism 2, repair.
  Picked by running every preset with 30 seeds: they reach the optimum in 30/30 runs on the camping
  trip and the correlated crates and 20/30 on the 100 boxes (roulette does better on the boxes but
  much worse on the crates).
- The heist bag carries 26 kg, a capacity where greedy misses the optimum (96 %).
- Initial genes are on with probability capacity ÷ total weight (clamped), so the first generation
  starts near the wall instead of far over it.
- Penalty is value − 2 × (highest value per kilo) × overweight, so overweight never pays.
- Tests: DP against brute force, greedy's trap, crossover offsets, repair always feasible, GA
  determinism and reaching the optimum on the camping trip.
