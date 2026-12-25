# Early diving: design

**Intent.** `early-diving/index.html`: a diving simulator with the earliest equipment, from
a stone on a rope to the Carmagnolle suit of 1882. The visitor is the diver and also gives
the signals to the men above. Not a game: no score, no lives. The wrong thing to do is
allowed, because the consequence is the lesson.

**Eight outfits, one body.** Stone (antiquity), cauldron (4th century BC), Guglielmo's bell
(1535), Halley's bell (1691), Lethbridge's engine (1715), Deane's open helmet (1829),
Siebe's closed dress (1840), Carmagnolle (1882, the page opens with it). The outfits differ
only in numbers and in how they hold air: `lungs`, `bell`, `pump` or `sealed`. Any outfit
can be sent to any place and depth, so they can be compared.

**Physics** (`shared-code`, class `Dive`, no browser). Pressure at the chest. Gas as
amounts of oxygen, nitrogen and carbon dioxide, so Boyle's and Dalton's laws follow. Oxygen
use by effort and cold. Lungs of a breath-hold diver, with the drop in oxygen on the way up.
Ears, squeeze, lungs bursting on an ascent, five nitrogen tissues, core temperature, arms
under pressure, leak through joints as an orifice, weight in water, rope and winch.

**Calibration.** Reported numbers go in (sizes, weights, depths, times), guessed ones are
declared on the page. `test.mjs` tries the reported dives: Halley's five men for 90 minutes
at 9 to 10 fathoms, Lethbridge's 34 minutes at 10 fathoms and his trouble at 12, the burst
pipe of 1841, a leak that grows with depth. Two results nobody put in: Lethbridge's "30
gallons" does not fit the size he gives, which comes to about 545 litres, and under
pressure a candle is a poor warning of bad air.

**Halley is lowered in stages.** "Lower away" holds about every twelve feet until the
barrels have pushed the water out. "Lower faster" ignores that, and the men get wet.

**Picture.** Three.js. The scene is drawn with a depth buffer, and a second pass lays the
water over it: each colour absorbed at its own rate, light scattered in, shafts marched
through the wave pattern, and the view through round windows with the water line of a leaking
suit. Bodies are rounded cones melted together, meshed once and bent by a skeleton. Metal,
wood and cloth are formulas, no image files. The Carmagnolle suit was modelled after a
photograph of the original, which is not in the repository.

**Traps.**
- "See inside" drops the fragments that face the camera, so a lathe profile must run
  from the bottom to the top. The other way round nothing is cut.
- From inside Lethbridge's barrel the near plane is moved out, or his own nose is in view.
- A flame goes by the share of oxygen, a man by its pressure.

**Said on the page.** What is worked out, reported and guessed, with links. What the diver
and the men above say is invented.
