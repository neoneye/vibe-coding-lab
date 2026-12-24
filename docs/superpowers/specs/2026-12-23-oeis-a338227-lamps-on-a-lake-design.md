# OEIS A338227: six spirals as lamps on a lake

**Goal.** Show the main idea of the page, that these spirals are rotations and that the primes play no part in their shape, as one picture made of the numbers themselves. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** One lamp per whole number, on six round pools side by side: A338227, silver, Sacks, Archimedean, sunflower, golden integer. A seventh pool takes any turn the visitor chooses. Radius and angle come from the formulas of section 01. The lamps are points on the graphics card with four numbers each (radius and turn, now and as a target), so a spiral can unroll into the flat plot, change into another spiral or change its radius law while a million lamps stay in motion. Six pools at once hold at most 200,000 lamps each.

**What is data and what is scenery.** Position, colour, rings, threads and height carry data, and the caption says which. Water, sky, mist, glow and bobbing are scenery; so is the distance between the pools. The settings panel says so.

**Light.** High dynamic range, a glow in seven steps, a tone curve that keeps hues, and the lamps drawn once more upside down for the reflection, read through the slopes of the waves. The resolution drops when frames come late. A picture in which only the scenery moves is drawn thirty times a second, and nothing is drawn while it is out of sight. Reduced motion holds the water still.

**Charts.** Each chart draws itself into its own canvas as before. A second canvas over it shows the same pixels as inlay in dark glass with a lamp that follows the pointer.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `shared-code` (places of the lamps, primes, gaps, curves), `sq-core` (canvas, camera, glow, picking, posters), `sq-figures` (lit charts), `sq-panel` (controls, saved settings, links), `sq-scene` (lake and lamps), `sq-start` (this page's controls and scenes). The core, figures and panel blocks know nothing about this sequence and suit the pages of other sequences.

**Tests.** Checksums of the words, the style and the script of the sections; every lamp of every spiral against the charts' own functions under three radius laws; primes, gaps, curves and nearest steps against the page.
