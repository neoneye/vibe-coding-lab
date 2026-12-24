# riemann-stab: a landscape lit by the primes

**Idea.** The page says that the Fourier transform of the zeros is the prime numbers. The opening
picture shows it: zeta as a landscape whose wells are its zeros, and columns of light, computed
from primes without looking at a zero, that stand on those wells.

**What is computed**
- Ground: zeta(s) on 256 x 3,600 points by the page's Euler-Maclaurin formula, summed for a whole
  rectangle at once in a worker (directly near the pole, through 48 Chebyshev nodes elsewhere).
  zeta and zeta' go to the graphics card, so slopes, phase lines and well mouths are exact per pixel.
- Light: half of the right-hand side of Lab C (pole + gamma - primes) at 1,800 centres. An isolated
  zero gives a bump of height 1. X cuts the primes off; single primes can be taken out.
- Imagined pair: zeta times (s-r1)(s-r2)/((s-ra)(s-rb)). Two neighbours meet, then leave the line
  as mirror images. It is always labelled as imagined, and the light stays where the real zeros are.
- Chord: prime power n sounds 110 Hz x log n / log 2. Off until it is asked for.

**What is drawn.** Ground material, water, sky and hour are scenery. Heights are bent flat at the far
ends; sigma and t have different scales. Water is flat at a chosen |zeta|, so it means something.

**Decisions**
- Ten places open the main ideas; the way along the line and the number of primes stay in view.
- The six drawings of the labs keep their data and get a lit version with a readout by pointer.
  `V` or the button gives the plain page. Without WebGL 2 the landscape is left out.
- No library, no network, no turning by itself. At rest the picture is drawn at most 30 times a second.
- The words of the page, `core.js`, the checkers and the certificates are not touched.
  `test.mjs` compares them and the printed results of the labs with `dev/labs.golden.json`.

**Files.** `dev/template.html`, `style.css`, `look.css`, `core.js`, `landscape-math.js`, `figures.js`,
`ui.js` and `landscape.js` are joined into `index.html` by `node dev/build.js`; run `build_gallery.py`
after it.

**Repaired on the way.** The zoom buttons of Lab A did nothing (the number boxes overruled them); on a
high-density screen a figure doubled its height at every redraw; the names in the plain ladder were
cut off; on a phone the page was wider than the window.
