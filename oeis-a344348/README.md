# A344348: floor(frac(e·n)·n)

OEIS: https://oeis.org/A344348

Status: done (2026-12-08). The page is [`index.html`](index.html); `node test.mjs` recomputes its numbers
(terms to 10^6 in about six seconds; `--limit=3000000` goes further). The rest of this file is the original brief.

## Findings

- a(n) = floor(e·n²) mod n = A293412(n) mod n, and a(n)/n = {e·n} − {e·n²}/n: the rotation by e, each point moved
  back by less than one step. Proved. It has the same shape as A338227 but no norm form behind it.
- Terms are computed exactly (e to 60 digits, BigInt). Floating point, including the Ruby program on the entry,
  first fails at n = 265,534. The b-file (1001 terms) is right.
- Hypothesis 2: the nearest neighbour of every point of the rotation is n ± q for a convergent denominator q of
  e. Proved: d(q)² = q² + 2n(n+q)(1 − cos 2π‖qe‖) is monotone in q and ‖qe‖. But the denominators do not
  take over in turn with ever longer reigns. Only those before a large partial quotient last: 7 (radius 6–213,
  factor 36), 71 (718–43,451, factor 60), 1001 (143,880–14.4 million, factor 100), 18,089 (from 46.8 million).
  32, 39, 465, 536, 8544 and 9545 each pass within a factor of about 2. The measured nearest-neighbour shares on
  the actual terms match (100 % at the middle of the 7, 71 and 1001 reigns).
- Evenness, as nearest-neighbour distance over √(2πR): the rotation dips to 0.65, 0.53, 0.47 and 0.43 at the
  7, 71, 1001 and 18,089 arms, each at R = q/(2π‖qe‖). Each dip is below √(2.1/a), with a the next partial quotient
  (proved), so there is no positive floor. √2 stays above 0.84, the golden ratio above 0.94; π falls to 0.08 at
  113. The measured terms follow the formula within 0.01 from radius 1000 on.
- Rounding displacement: an arc of 2π{e·n²}, mean π (Weyl), against a spacing of √(2πR). It changes the
  nearest-neighbour offset only near the centre and at reign changes.
- Values: a(q) = 0 at the convergents below e, q − 1 above; a(jq) = floor(j²qδ) while jδ < 1. Every value occurs
  infinitely often (proved through the convergents 7, 1001, 398959, … before the large partial quotients). Zeros
  to 10^6: 1, 2, 3, 7, 14, 39, 465, 1001, 2002, 3003, 9545, 190435, 398959, 797918; all but n = 2 are j·q with
  j²qδ < 1 (computed). Neither the zeros nor the n with a(n) = n − 1 are in the OEIS. Prime values fall evenly
  into the four odd classes mod 8. Nothing from A338227's norm form carries over.
- A342730(n) = prime(n+1) + floor({e·n}·prime(n+1)): the same rotation, radius prime(n+1), jittered by the prime
  gaps. It adds nothing.
- Section 08 of the page lists the A338227 comparison and proposed lines for A344348 and A342730.
- Checked in Chromium and in Firefox (headless), and at phone width.

## Added 2026-12-08 (second pass)

- The zeros and the maxima are completely classified (proved, with Fatou's theorem): for n ≥ 2, a(n) = 0 exactly
  at n = 2 and n = j·q with p/q a convergent below e and j²·q·(q·e − p) < 1; a(n) = n − 1 exactly at the same
  multiples for the convergents above e. Both lists can be written down from the continued fraction (29 zeros
  and 27 maxima below 10^15). Neither list is in the OEIS.
- The dips of the evenness follow √(2/(a + 1)): below 0.25 only near radius 10^44, below 0.1 near 10^435.
- An error model for the floating-point formula expects the first wrong term at n = 264,558 (it is at 265,534)
  and 54 wrong terms up to 10^6 (there are 51); the count grows like N³.

## Definition

`a(n) = floor(frac(e·n) · n)`, where `frac(x) = x − floor(x)` and e = 2.71828…

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`oeis-a338227/`](../oeis-a338227/). That page showed that
A338227, `floor(n²/2) mod floor(√x)`, is a rotation by √2 rounded to integers, with a closed form through the
norm form `2n² − h²`. Read its "In short" paragraph and section 07 before starting; reuse its approach, not its
conclusions.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A344348&fmt=json` gives the name, data, comments,
  formulas and cross-references. Check your own implementation against the listed terms before anything else.
- Search the OEIS for the derived sequences you find (differences, quotients, the positions of special values).
  For A338227 the "new" golden counterpart turned out to be an existing bare entry, A005752.
- Label every statement as proved, computed (say up to which n) or heuristic. Do not write a positive sales
  pitch: if the sequence is a known object in disguise, say that first.
- When there is something worth showing, build one self-contained `index.html` in this folder with a `test.mjs`
  that recomputes every number quoted on the page. Follow the repository's `AGENTS.md` (meta description,
  `screenshot1.*`, `gallery-tags.yaml` with the `math` tag, README line, `python3 build_gallery.py`, browser
  check before committing).
- Numbers above 2^53 need BigInt.

## Why it looks interesting

It is the same idea as A338227 with e in place of √2, and more direct: `a(n)/n` is the fractional part of `e·n`
up to an error below `1/n`. So it should be a rotation by e, rounded to integers.

## Hypotheses (not checked)

1. Plotted as (n, a(n)) it is a lattice; plotted as a spiral (radius n, angle a(n)/n of a turn) it shows arms.
2. The arm counts are the denominators of the continued-fraction convergents of e: 1, 3, 4, 7, 32, 39, 71, 465, …
   The continued fraction of e is [2; 1, 2, 1, 1, 4, 1, 1, 6, 1, 1, 8, …]. Its terms grow, so each arm family
   should last longer than the previous one. That would place it between √2 (no family lasts) and 2π (44 arms,
   then 710 rays dominate).
3. Unlike √2, e is not a quadratic irrational. There is no Pell equation, no norm form and no unit group, so
   the closed form, the repeating values and the "which primes occur" rule of A338227 should have no counterpart.
   Check whether that is really so: does any value repeat systematically? Is any residue class of primes missing?

## Questions to answer

- Is hypothesis 2 right, and at what n does each arm family take over from the last?
- How evenly are the points spread, using the nearest-neighbour measure from `oeis-a338227` (spacing divided by
  the spacing of a square grid of the same local density)? Expect it to be worse than √2 and to get worse as
  the large continued-fraction terms arrive.
- How large is the rounding displacement compared with the point spacing, near the centre and further out?
- Does floating-point `frac(e·n)` stay exact enough? For large n use a rational or high-precision e and say
  up to which n the terms are certain.
- The related entry A342730, `floor((frac(e·n) + 1) · prime(n+1))`, uses the same rotation with primes as the
  scale. Decide whether it adds anything or is the same picture stretched.

## Done when

A short statement of what the sequence is, the arm table with measured turn and drift per step, the evenness
figures, and a clear list of which A338227 results do and do not carry over.

The page opens with four spirals of floor({α·n}·n) for α = e, √2, the golden ratio and π, with selectors for the number of points, the radius (n or √n) and the colouring.

Every plot has a hover tooltip: a ring on the nearest point, cell or bar and a box with the term and what it is made of.

The picture at the top shows the terms as a galaxy: one star for every n, at angle a(n)/n of a turn, up to a million of them. The haze follows the arms and the dust lies in the gaps between them, both computed from the convergents. With radius ln n the 7, 71 and 1001 arms are in sight together; with radius n or √n it is the spiral of the charts. Drag to look round, click a star for its number, `F` fills the window, `S` opens the settings, `V` switches to the plain page of charts. The picture needs WebGL 2, and without it the page opens as the plain page (`?nogl` and `?look=plain` show that).

`node test.mjs` also checks that the text, style and arithmetic of the sections are unchanged, and that the stars, arms, haze, dust lanes and colours agree with the page's own functions.
