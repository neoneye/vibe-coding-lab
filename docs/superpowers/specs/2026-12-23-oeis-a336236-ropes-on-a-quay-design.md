# OEIS A336236: two strands as ropes on a quay

**Goal.** Show at a glance what the sequence is: two terms two apart sum to a prime, so the terms weave round half the prime in four threads. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** Four ropes, one per n mod 4, leave one bollard and lie along a wet quay under sodium lamps, beside a ship called Half the Prime. n runs along the quay; the distance from the painted line is a(n) − prime(n−2)/2. A rod from term n − 2 to term n names the prime they sum to and can step from n to n + 1.

**Why ropes.** The vector (a(n) − prime(n−2)/2, a(n−1) − prime(n−2)/2) makes a quarter turn at each step, so the four threads are the corners of a square that turns and grows. With the second number as height, the ropes twist round one line. Laid on the ground, the higher rope lies on top where two cross: the crossings are data as well.

**Views.** Threads laid down, ropes lifted, the terms themselves, above or below (one stone per term), the pen's walk (one long rope piled on itself), and a window of 24 terms with the prepared examples of section 06 and a green or red rod for each check.

**What is data and what is scenery.** Terms, deviations, crossings, beads, rods and stones are data, up to a million terms. A rope is a smoothed line. Where terms lie closer than it is thick it follows their mean, never more than 1.35 of its own widths from a term at normal thickness. Beads and rods stand on the exact terms. The stretch from the first term to the bollard, the lay of the rope, the height of the pen's pile, quay, ship, town, lamps, mist and rain are scenery. The settings panel says so.

**Drawing.** Raw WebGL 2. A rope is one tube segment repeated along samples in a float texture; three strands and their yarns are cut in the shader and fade before they become smaller than a pixel. Four samples a pixel, one height map from the near lamp for shadows, a half-size mirror image for the puddles, painted numbers in a texture. The resolution drops when frames come late. Nothing is drawn while the picture is out of sight, and reduced motion holds water and mist still.

**Charts.** Each chart draws itself into its own canvas as before; a second canvas over it shows the same pixels as inlay in dark glass with a lamp that follows the pointer. Charts with numbers on coloured fields glow less.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, pen, ropes, examples; no browser needed), `sq-core`, `sq-figures`, `sq-panel` (know nothing about this sequence), `sq-scene` (quay and ropes), `sq-start` (this page's controls and scenes).

**Tests.** Checksums of words, style and scripts of the sections; 200,000 terms, deviations and pen places against the page; beads against the independent recount; the distance of the ropes from their terms; stones against the mosaic's own tooltips; received terms and failing checks of nine examples at three windows against section 06.
