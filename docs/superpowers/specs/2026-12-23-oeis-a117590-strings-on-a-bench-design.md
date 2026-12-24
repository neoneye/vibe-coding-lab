# OEIS A117590: powers of 3/2 as strings on a bench

**Goal.** Show at a glance what A117590 is: every string half as long again as the one before, cut to the next whole number. The sections below keep their words, tables, proofs, charts and arithmetic.

**Picture.** An instrument maker's bench at night, wood and brass. Six instruments, each a statement of the page:

| view | what is drawn | section |
|---|---|---|
| The terms | a harp; string n is a(n) long, a coral bead at the exact value, a coral piece for the rounding | 01, 05 |
| The fractions | equal strings, each divided by a bead at a fractional part or rounding error; sorted on demand | 02, 04 |
| One step on | a thread from the value at n to the value at n + 1, 2, 3 or 4 | 02, 04 |
| Four constants | seven sequences divided by (3/2)ⁿ, settling at 2/3, K, 4/3 and c | 02 |
| Mahler's starts | a string as long as the start lasts before 3 (mod 4) | 03 |
| Waring's rod | strings hanging toward a rod that none may reach | 04 |

**Threads that cross.** After k steps a fraction x becomes (3/2)ᵏ·x + c with only a few values of c. With the second rail upside down, all threads with the same c meet in one point, at 1/(1 + (3/2)ᵏ) of the way. For (3/2)ⁿ there are 4, 12 and 34 points for k = 1, 2, 3; for sequences rounded up at every step 2, 4 and 8.

**Sound.** Silent, without an audio context, until a button is pressed. Pitch goes with 1/length (equal strings, equal tension), so a step of 3/2 is a fifth down. Notes too low or too high are moved by whole octaves, and the card says so. The rounding is audible as the distance from a pure fifth, given in cents.

**What is data and what is scenery.** Lengths, beads, threads, crossings, ruler and numbers are data. Wood, brass, lamp, dust, violins, the look of a string and the width of its swing are scenery. The settings panel says so.

**Rendering.** WebGL 2 without a library: procedural wood and brass, one shadow map, a mirror pass for the bench, strings as flat ribbons shaded as round wires. A swinging string is drawn as the share of time a sine spends over each pixel. The picture is redrawn only when something changes; the dust is laid over it.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (numbers behind the picture, taken from the page's own functions), `sq-core`, `sq-figures`, `sq-panel` (general), `sq-scene` (the bench), `sq-start` (this page's controls, scenes, sound).

**Tests.** Checksums of the words, the style and the scripts of the sections. Every length, bead, thread, crossing, constant, start and threshold against whole numbers computed from the definitions, both in the numbers and in the marks the scene builds. Pitch, octaves and loudness of the samples.
