# OEIS A340649: searchlights under a cloud at prime(n)

**Goal.** Show at a glance what the sequence is: n times the prime gap, with prime(n) taken away until it fits. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** One light per term. All terms with the same gap g and no wrap lie on the straight line a = g·n, drawn as a white searchlight beam. Wrapped terms lie on bent blue beams. The underside of a cloud is the curve prime(n), so nothing can stand above it; a beam that reaches it goes on faintly, and its terms start again from the ground. "Take prime(n) away" runs from not at all to fully and folds the fan down.

**Arrangements.** The page's four charts (a(n), a(n)/n, n·gap, the spiral), a(n)/prime(n) against log n, and A340128 as orange beams beside the white ones. A light travels in a straight line from one arrangement to the next.

**What is data and what is scenery.** Length and height, colour, rings and the underside of the cloud carry data. The lamps, their row in depth, the billows, mist, stars, moon, ground and dust are scenery. Depth carries a number only when the wrapped terms are set farther back. The settings panel says so.

**Light.** High dynamic range with glow. The cloud is a stack of thin sheets, drawn into a smaller picture and laid over the sky, because it is soft and covers much of the window. The resolution drops when frames come late. Reduced motion holds the air still, and nothing is drawn while the picture is out of sight.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, wraps and places; no browser needed), `sq-scene` (sky, lamps, beams, cloud), `sq-start` (controls, scenes, words). `sq-core`, `sq-figures` and `sq-panel` are the general blocks shared with the A338227 page.

**Tests.** Checksums of the words, the style and the scripts of the sections. Every light of the first 200,000 terms, in every arrangement, against the height and angle formulas read out of the page's own drawing code. Rings against A343496 and A062742. In the browser, picking at a computed place must find that term, which ties the shader to the arithmetic.
