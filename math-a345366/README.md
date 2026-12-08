# A345366: (p·q + 1) mod (p + q) for consecutive primes

OEIS: https://oeis.org/A345366

Status: not started. This file is the brief for the investigation.

## Definition

`a(n) = (p·q + 1) mod (p + q)`, where `p = prime(n)` and `q = prime(n+1)`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`math-a338227/`](../math-a338227/). That page showed that
A338227, `floor(n²/2) mod floor(√x)`, is a rotation by √2 rounded to integers, with a closed form through the
norm form `2n² − h²`. Read its "In short" paragraph and section 07 before starting; reuse its approach, not its
conclusions.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A345366&fmt=json` gives the name, data, comments,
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

A short calculation suggests it has a closed form that depends only on the prime gap, in the way A338227 turned
out to depend only on `2n² − floor(n√2)²`.

## Hypothesis (algebra done by hand, not checked against the terms)

For n ≥ 2 both primes are odd. Write the gap as `q − p = 2k` and the midpoint as `c = p + k`. Then

    p·q + 1 = c² − k² + 1,      p + q = 2c,      c² mod 2c = 0 if c is even, c if c is odd.

So `a(n) = (r − k² + 1) mod 2c`, with r = 0 when the midpoint c is even and r = c when it is odd. If that is
right, the value depends only on the gap and on the parity of the midpoint; for small gaps it is `1 − k²` or
`c + 1 − k²` taken modulo 2c.

## Questions to answer

- Verify the formula against the OEIS terms, including n = 1 (p = 2, q = 3), which the derivation does not cover.
- Describe the plot in these terms: which curves appear, one per gap size and midpoint parity?
- The midpoint parity is the residue of p + k modulo 2, which depends on p modulo 4 and on k. How are the two
  cases split among the primes? Dirichlet's theorem predicts an even split; check it.
- Does any value never occur? Which values occur infinitely often, assuming standard conjectures on prime gaps?
- The entry has two comments and a formula already. Read them and say what is and is not already recorded.

## Done when

The closed form is confirmed or corrected and stated with its exceptions, the plot is explained by it, and there
is a proposed FORMULA or COMMENT line suitable for the OEIS entry if the result is not already there.
