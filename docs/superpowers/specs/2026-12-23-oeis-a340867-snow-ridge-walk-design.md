# OEIS A340867: the walk as a path along a snow ridge

**Goal.** Show at a glance what the sequence is: a term is a direction, and the terms in order are a walk. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** The pen of the chart "As a walk" goes one step for every term, in the direction a(n)/m of a full turn. Here its two coordinates are sideways and up, and n runs forward along an alpine ridge. The crest of the snow goes through the footprints, so left, right, up and down can be seen in the mountain itself. A walker sets a boot on every footprint and says the term with its sum.

**Why a ridge.** Modulo 4 the odd n move only sideways and the even n only up and down. From above one strand remains, from the side the other. From the front n vanishes: the ridge folds up and the chart itself stands in the sky.

**What is data and what is scenery.** Data: the place, colour and number of every footprint, the line between them, the flag at the last term, the walks by lot. Scenery: peaks, rock, clouds, wind, light, the walker. The settings panel says so. With many terms the steps are drawn smaller and the boots skip footprints; the panel says that too.

**Walks by lot.** The same rule, with the class of each prime drawn: the class before it is kept with the share counted among the terms shown, or every class is equally likely. This is a simple model, not a statement about primes.

**Drawing.** Height, slope, shadow and shade of the two mountain meshes are baked on the graphics card when the walk, the light or the massif changes. Clouds are a height field that rays step through. The walker is a distance field with legs that bend to reach the footprints. Steps are instanced ribbons and points with their places in a float texture. The scene is multisampled, then gets a glow and a tone curve. The resolution drops when frames come late.

**Hours.** Alpenglow is the start; afterglow, blue hour, full moon, dawn and an approaching storm are the others.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2). Reduced motion holds wind, clouds and walker still.

**Blocks.** `sq-math` (terms, walk, strands, stretches, walks by lot, crest), `sq-core` (canvas, camera, glow, picking, posters), `sq-figures` (lit charts), `sq-panel` (controls, saved settings, links), `sq-scene` (mountain, path, walker), `sq-start` (controls and scenes of this page).

**Tests.** Checksums of the words, style and scripts of the sections. Footprints looked up in the fourth chart's own tooltip for moduli 3, 4, 5, 6, 8 and 12. Terms against the unrolled alternating sum, colours, strands, stretches by brute force, the snow under the path, and the step law of the walks by lot.
