# OEIS A347112: the prime gaps as beds in a rock face

**Goal.** Show at a glance what the sequence is: gap · 10^d + n with prime(n) taken away as many times as it fits. The sections below keep their words, tables, proofs, charts and arithmetic.

**Picture.** A block of ochre stone in a quarry at dusk, seen from the side. Every term is a crystal in the sawn face at (n, a(n)), and the crest of the rock is prime(n). Every pair (gap, wraps) in a block of n is a bed: the level lines are level beds, the wrapped ones fall. The level beds go through the stone and come out at the sawn end.

**The fold.** Height is a(n) + (1 − fold) · wraps · prime(n). At 0 the beds lie level, one for each gap, cut by the multiples of prime(n); at 1 they are the terms. "Fold the beds" plays it, and the camera follows the height of the rock. Four more layouts use the same crystals: unfolded, equal blocks, rolled up (a drill core), a spiral (a sawn disc).

**What is data and what is scenery.** Places, colours, beds, knots and rings are data. Thickness follows the share of terms on a bed. Beds with fewer than three terms or more than forty wraps are not drawn as beds. Before the fold the heights have a smaller scale, and terms above five times prime(n) are not on the wall; the caption counts them. Depth, grain, cracks, floor, blocks, lamps and sky are scenery. The settings panel says so.

**Colours.** Earth colours in the opening picture. The colours of the page's charts and a set that is easy to tell apart are settings.

**Base.** One setting for the picture and for the charts below; either selector moves the other.

**Two looks.** The lit page, and the plain page (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, beds, knots, places: no browser needed), `sq-core` (canvas, camera, glow, picking, posters), `sq-figures` (lit charts), `sq-panel` (controls, saved settings, links), `sq-scene` (rock, beds, crystals, light), `sq-start` (this page's controls, scenes, words). They sit beside the page's own scripts, which are untouched.

**Tests.** Checksums of the words, the style and the scripts of the sections. In all five bases: every term, gap, wrap and height against the collector; every crystal and its colour against the marks that the four charts draw; every bed against its terms, its stretch and the start of its level line; zeros, p − 1, repeats and knots.
