# A344348: floor(frac(e·n)·n)

OEIS: https://oeis.org/A344348

Status: not started. This file is the brief for the investigation.

## Definition

`a(n) = floor(frac(e·n) · n)`, where `frac(x) = x − floor(x)` and e = 2.71828…

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`math-a338227/`](../math-a338227/). That page showed that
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
  that recomputes every number quoted on the page. Follow the repository's `CLAUDE.md` (meta description,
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
- How evenly are the points spread, using the nearest-neighbour measure from `math-a338227` (spacing divided by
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
