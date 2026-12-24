# OEIS A344348: the arms of a galaxy

**Goal.** Show the main result of the page as one picture: the terms are a rotation by e, and only the 7, 71 and 1001 arms last, because e lies so close to 19/7, 193/71 and 2721/1001. The sections below keep their words, tables, proofs, charts and arithmetic.

**Picture.** One star per whole number, at angle a(n)/n of a turn, in a tilted disc in deep space. The opening view has 40,000 stars and radius ln n, which brings all three sets of arms into sight at once. Radius n and √n give the spirals of the charts. Three more galaxies use √2, the golden ratio and π, and a fourth any number the visitor chooses. With ln n the arms change at smaller n than in section 03 (the 1001 arms begin near n = 14,600); the settings panel says so.

**Arms, haze and dust.** Star n and star n + q are neighbours on an arm when p/q is the convergent that rules at that radius. An arm is where q · angle − n · (q · e − p) is a whole number. A table with 2048 radii holds q, phase, slope and contrast; the shader reads haze and dust lanes from it. The contrast comes from the evenness measure of section 04, so where the stars are spread like a grid there is no dust. The haze layer and the scatter in height stay thinner than the gap between two arms, or a thousand arms blur into one.

**What is data and what is scenery.** Position, colour, threads, circles, haze and dust lanes carry data. The light of the centre, red clouds, streaks, twinkling, the thickness of the disc, and everything outside the rim are scenery. The settings panel says so, and that a real galaxy has arms for other reasons.

**Movement.** Counting up lights the stars in order. Winding turns the angle per step from a fraction, with straight spokes, to the number itself. A comet goes from n to n + 1 or along an arm. The rounding can be faded out. The galaxy does not turn by itself; a turntable is in the settings. Reduced motion holds everything still.

**Terms.** e is split into a 30-bit part and a remainder, which gives exact terms to a million within milliseconds; the test compares each one with the BigInt terms. √2, the golden ratio and π use the floating formula of the charts.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, convergents, arms, lanes, colours), `sq-core`, `sq-figures` and `sq-panel` (canvas and camera, lit charts, controls; they know nothing about this sequence), `sq-scene` (stars, haze, sky), `sq-start` (this page's controls and scenes).

**Tests.** Checksums of the words, style and scripts of the sections; all million terms; places under three radius laws; the arms against section 03 and against a brute-force nearest star; haze phases and arm numbers; colours, primes, zeros, maxima and evenness against the page.
