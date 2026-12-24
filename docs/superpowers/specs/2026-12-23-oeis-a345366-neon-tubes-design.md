# OEIS A345366: one neon tube per prime gap

**Goal.** Show the main idea of the page, that the plot is one straight line for every size of prime gap, in one picture made of the terms themselves. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** A sign maker's workshop at night. The terms with the same gap sit in one glass tube, each as a bright knot at its prime (right) and its value (up). The tubes hang off the wall in the order of their gaps, so that lines which lie on top of each other in the plot can be told apart. Pushed back to the wall they are the OEIS plot. The colour family is the branch: gold to red for gaps 6, 10, 14, blue for 4, 8, 12, green for the twin primes, whose tube lies on the floor because their value is 0.

**Other views.** Distance below the top line of the branch, the share of p + q, each term against the next, and one bulb per term in order. The knots move from one view to the next. Colour can also say the remainder modulo 3 or how frequent a gap is.

**What is data and what is scenery.** Position, colour, tubes, the counts on the chalkboard and the rule on the enamel plate are data. The room, the furniture, the cables and the glow are scenery. Knots that crowd together share their light, or a frequent gap would burn out to white. The slider that moves the lines apart changes the heights, and the caption says so.

**Light.** Up to sixteen line lights stand for the tubes. Their light on the floor and walls is drawn into a small sheet, with soft shadows of the furniture, only when a light changes. The floor is a second, mirrored drawing of the room. High dynamic range, a glow in steps, no flicker. The resolution drops when frames come late, and nothing is drawn out of sight.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-core`, `sq-figures` and `sq-panel` are general and shared with the other sequence pages. `sq-math` places the terms, `sq-props` builds the furniture, `sq-scene` draws, `sq-start` holds this page's controls and scenes.

**Tests.** Checksums of the words, the style and the scripts of the sections; every knot in every view against the marks that the page's own charts draw, from 63 to 200,000 terms; every term inside its tube; a colour of its own for every gap.
