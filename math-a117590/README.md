# A117590: ceiling of (3/2)^(n−1)

OEIS: https://oeis.org/A117590

Status: done (2026-12-08). The page is [`index.html`](index.html); `node test.mjs` recomputes its numbers.
The rest of this file is the original brief.

## Findings

- The OEIS name does not match the listed terms. `x(1) = 1` gives 1, 2, 3, 4, 6, 8, 12, ...; the 40 listed
  terms are `ceiling(2·(3/2)^(n−1))`, i.e. `x(1) = 2`. The formula line is one index ahead.
- `A117590(n) = A147788(n−1) + 1 = 2·A002379(n−1) + 1 + h(n−1)` for n ≥ 3, where h is 1 when
  `frac((3/2)^(n−1)) ≥ 1/2`. So a(n) is odd exactly when that fractional part is below 1/2 (Mahler's 3/2
  problem). Proved; no closed form.
- A333588: the absolute values alternate `floor(3t/2)` and `ceiling(3t/2)`. `|a(n)| = floor(c·(3/2)^n + 2/5)`
  for even n and `+ 3/5` for odd n, with c = 1.41142268846460705752... defined by the sequence. It is the
  orbit of −1 under `x → floor(−3x/2)`. Not in the OEIS in another form (absolute values and differences
  searched).
- The difference `d(n) = |A333588(n)| − A117590(n)` is 0, 0, 0, 0, 0, 0, 1, 1, 2, 4, 6, 10, 15, 22, 34, ...
  It equals `(c − 4/3)·(3/2)^n + r(n)` with −8/5 < r(n) < 3/5. For 8 ≤ n ≤ 26 it is within 1 of
  A117590(n−7), which is a coincidence ((c − 4/3)·(3/2)^7 = 1.33423 ≈ 4/3), not a law. Not in the OEIS.
- [`lean/A117590.lean`](lean/A117590.lean) proves the identities, the parity statement, the step
  correction, the alternating recurrence of A333588 and a finite form of its bounds, in core Lean
  (`lean A117590.lean`, no Mathlib).
- Checked in Chromium and in Firefox (headless).
- The start 2, 3, 5, 7, 11 equals the first five primes because early primes grow by factors near 3/2.
  No sequence `ceiling(ξ·α^(n−1))` (nor floor, nor round) gives the first six primes, so five is the
  maximum; the ratio must lie between 5^(1/4) = 1.4953 and √(11/4) = 1.6583. A117590(n) is prime for
  n = 1, 2, 3, 4, 5, 7, 12, 26, 42, 63, 66, 91, 102, 116, 166, 538, 705, 750, 1099, 1459 (n ≤ 1500), about
  what 1/ln predicts (17.5). That index list is not in the OEIS; A070759 is the same for A002379.
- Sections 03 and 04 explain Mahler's 3/2 problem and the Waring condition in detail: a Z-number's
  integer parts must follow `g → ceiling(3g/2)` (A061419's map) and may never reach 3 (mod 4); the page
  has an orbit explorer and the record survivors (88528 lasts 56 steps for g ≤ 200,000).
- Section 08 of the page has edits that could be proposed to the OEIS.

## Definition

`a(n) = ceiling(x(n))`, where `x(n) = 3·x(n−1)/2` and `x(1) = 1`, so `x(n) = (3/2)^(n−1)`.

Related entry by the same author: A333588, `a(n) = floor(−(3/2)·a(n−1))`, `a(1) = −2`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`math-a338227/`](../math-a338227/). That page showed that
A338227, `floor(n²/2) mod floor(√x)`, is a rotation by √2 rounded to integers, with a closed form through the
norm form `2n² − h²`. Read its "In short" paragraph and section 07 before starting; reuse its approach, not its
conclusions.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A117590&fmt=json` gives the name, data, comments,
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

The fractional parts of powers of 3/2 are a classical hard topic. Mahler's 3/2 problem asks whether a number α
exists with `frac(α·(3/2)^n) < 1/2` for all n. The quantity `floor((3/2)^n)` appears in the formula for g(k) in
Waring's problem, whose validity for all k rests on an unproved bound for `frac((3/2)^k)`. So this sequence sits
next to open problems, and the investigation should mostly place it correctly rather than expect a closed form.

Note the difference between this entry and iterating the rounding: A117590 rounds the exact power, while a
recurrence such as `a(n) = ceiling(3·a(n−1)/2)` rounds at every step and gives a different sequence. A333588 is
of the second kind, with a negative multiplier. The second kind is connected to the Josephus problem and to the
constant K(3) of Odlyzko and Wilf; check the OEIS for A061419 and its relatives.

## Questions to answer

- Which existing OEIS entries are `floor((3/2)^n)`, `ceiling((3/2)^n)` and the iterated-rounding versions, and
  how is A117590 related to each (an index shift, plus one, or genuinely different)?
- Plot `frac((3/2)^n)`. It is conjectured to be equidistributed; what does the data up to a few thousand terms
  show? Use BigInt: `(3/2)^n` is `3^n / 2^n` exactly.
- What is A333588 in closed form, if anything? Does the sign alternation make it equivalent to a known
  iterated-rounding sequence, and is there a constant c with `a(n) ≈ c·(−3/2)^n`?
- Write a short, accurate account of what is proved, what is conjectured and what is open about `frac((3/2)^n)`,
  with references that a reader can check.

## Done when

The sequence is placed among its OEIS neighbours with exact relations, A333588 is identified, and the page
separates the proved facts from the open problems without suggesting progress on them.
