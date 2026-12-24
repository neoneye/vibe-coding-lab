# OEIS A112088: the growing tree in an orchard at first light

**Goal.** Show what the sequence counts, at a glance and as a real tree: every step grows as many shoots as the tree had leaves. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** One large tree (step 1 to 24, up to 47,424 branches), a row of the first steps in front with the leaf count under each, and behind them a field with one small tree for every n. Every edge is a branch, every node without a child a leaf, the one node with one child an apple, the shoots of the last step gold. In the field an apple hangs where T(n−1) is even, the hidden bit of section 05.

**Forms.** Round crown, poplar and weeping willow are grown: each branch forks into two. Espalier and wheel place the nodes where the page's two drawings put them (section 02 and the first chart).

**What is data and what is scenery.** Number, parentage, level and step of every branch, the leaves, the apple and the counts are data. Lengths, thickness, bends, heights, leaf sizes, grass, sky, light and wind are scenery; the settings panel says so. The branch below the root is a trunk and no edge.

**Growth.** A step first counts the leaves (a light runs over them), then as many shoots come, level by level from the left.

**Drawing.** Branches are bent tubes, drawn as instances with 18 numbers each, in four grades of detail. Leaves let light through, a shadow map serves branches, leaves and the rays in the mist, and the edges are smoothed four times. The resolution drops when frames come late. Nothing is drawn while the picture is out of sight, and reduced motion holds the air still.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (steps, nodes, places), `sq-core` (canvas, camera, glow, picking, posters), `sq-figures` (lit charts), `sq-panel` (controls, saved settings, links), `sq-scene` (the orchard), `sq-start` (this page's controls and scenes). Core, figures and panel know nothing about this sequence.

**Tests.** Checksums of the words, the style and the scripts of the sections; steps, parents, levels and children against `buildTree` for both ways to count; the numbers sent to the graphics card; espalier and wheel against the dots `drawTree` draws; the apples of the field against T.
