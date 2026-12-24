# OEIS A338530: record gaps as canyons in red rock

**Goal.** Show the main result of the page at a glance: the sequence is the primes minus an offset, and the offset jumps only when a record prime gap reaches it. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** A plateau cut open along the number line. Each record gap is a canyon as deep as the gap is long. A seam of gold lies at the depth of the offset. Both use one scale, so "the gap reaches the offset" is something to see: the canyon touches the gold, and the gold falls by the prime. Sparks above the rim are the terms a(n) in the four colours of the charts, standing stones are the primes.

**Views.** Logarithmic from 2 to 10^8 (opening) or to 2^64, with an odd or an even start; the plain number line round one of the 85 record gaps, with every prime in sight found by a Miller–Rabin test; and the double logarithmic axis of section 04 with the canyon of 1,357,324 that Cramér's model puts near 10^506, marked as a guess.

**What is data and what is scenery.** Place and depth of every canyon, the levels of the gold, stones and sparks are data. On the logarithmic axes a far gap is thinner than a hair, so canyons are drawn wider there, but not past their neighbours. The two gaps 118 and 132 nearly touch and share one canyon. Bends behind the cut face, benches in the walls, buttes, sky, dust and clouds are scenery. The settings panel says so.

**Drawing.** The cut face is a list of 8192 heights. From it and a fixed layer of noise the graphics card makes a height map, the share of open sky, and the shadows of the sun. They are made again only when the ground or the sun changes. The gold lights the walls of the canyons that hold it. Smooth edges, a glow, a tone curve that keeps hues. The resolution drops when frames come late, and nothing is drawn out of sight. Reduced motion holds everything still.

**Count.** The front runs along the axis, canyons open, and the gold sinks after each of the four steps while the caption names the term.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (places as plain numbers, no browser needed), `sq-core`, `sq-figures`, `sq-panel` (shared with the pages of other sequences), `sq-scene` (rock, gold, light), `sq-start` (controls, scenes, words). They come after the page's own scripts and read its table of maximal gaps, its rule and its sieve.

**Tests.** Checksums of words, style, charts and arithmetic; canyons against the gaps the page's sieve meets and its table; steps and gold against the tracks of both starts; the double logarithmic view against the tooltips of the chart in section 04; sparks against the definition; stones against two sieves.
