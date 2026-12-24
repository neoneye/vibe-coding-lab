# Two-Parent Programs: living gardens

Date: 2026-12-23. Page: `two-parent-programs/index.html`.

## Goal

Two ways of mixing parents' genomes are compared in two worlds. The picture should show the
difference without a chart: under naive splicing genomes grow, so creatures drag long tails and
carry spare eyes and trunks; in life's way they stay compact.

## What is drawn from data

- Creature: size, leg length and fur from the body gene; a pair of eyes per eye gene and a trunk per
  nose gene (up to three of each), sized by range and coloured by key; ears for a flee rule, a crest
  for a mate rule, small when the lock finds no key; the coat by share of founder genes.
- Tail: one stitch per byte in the colour of its gene. Flowers and berries: food. Worn grass: where
  creatures walked. Headstones: deaths, with an epitaph from the creature's record.
- Birth: both parents and the child as woven ribbons with the bytes stitched in. Silk runs from each
  inherited stretch to its place in the child. Cords tie locks to keys, and a torn cord is a rule with
  nothing to bind to.
- Scenery only: land, trees, water, weather, light.

## Structure

- `shared-code`: the model, its settings (`FIELD`, `SITUATIONS`), link text, and the layout and
  descriptions the pictures use. Tested by `test.mjs`.
- `Lit`: shaders, meshes and a small WebGL 2 helper. `Garden`: both islands. `Loom`: births,
  portraits, faces. No library.
- The plain view (key V) is Canvas 2D and takes over without WebGL 2 or half-float targets.

## Decisions

- The same seed and settings give the same worlds: digests of six runs are pinned in the tests. The
  settings go through a per-world parameter object whose defaults are the plain rules.
- Feed, wall and clear act on the same spot in both gardens, so the comparison stays fair.
  Lightning strikes one creature. A run that was touched is no longer the seed's own run.
- Situation notes quote four runs of 3000 ticks each (seeds 1 to 4) and say so.
- Speed is in ticks per second and does not depend on the screen's refresh rate.
- The camera never moves by itself, except to follow a creature or births when asked.
- Resolution falls in five steps to half when frames take too long. A paused, settled garden
  is not redrawn.
