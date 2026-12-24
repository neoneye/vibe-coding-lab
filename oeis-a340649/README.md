# A340649: (n·prime(n+1)) mod prime(n)

OEIS: https://oeis.org/A340649

Status: done (2026-12-08). The page is [`index.html`](index.html); `node test.mjs` recomputes its numbers
(primes below 10^8, about 20 seconds; `--full` goes to 10^9). The rest of this file is the original brief.

## Findings

- a(n) = (n·g) mod p with p = prime(n) and g the gap after it, i.e. A141042(n) mod prime(n). Since n < p, the
  gap is always recoverable: g = a(n)·n⁻¹ mod p. Proved.
- With k = floor(n·g/p) wraps, a(n) = n·g − k·p. The straight lines are the rays a = g·n (k = 0), 59.7 % of the
  terms below 10^7 and 58.7 % below 10^8; wrapped pieces bend. The rule g/(k + 1) < p/n < g/k fixes k. Proved.
- A343496(m) is the first n with gap 2m and 2m·n < prime(n), so it is never before A062742(2m) (proved). The
  waits after A062742 are 4, 0, 13, 9, 1, 7, 14, 31, 4, 89, 22, 14 for m = 1..12. It is not the first occurrence
  of the gap (A000230).
- An offline segmented sieve in C over every prime below 2^41 (80,316,571,436 primes; π(2^40), π(2^41) and
  π(10^k) for k ≤ 12 all match the OEIS) reproduces the 11 listed terms of A343496 and adds
  a(12) = 3,140,421,730 and a(13) = 21,338,685,489. A343496(14) > 80,316,571,436. The run was stopped at 2^41.
- A second offline computation reaches past 2^41 without sieving everything: Dusart's bound keeps prime(n)/n
  below k up to 0.11 to 0.16 % short of the boundary, π there comes from the Lucy_Hedgehog recurrence, and the
  window is sieved. It gives a(14) = 145,935,689,412, a(15) = 1,003,652,347,426,
  a(16) = 6,935,812,012,600 and a(17) = 48,133,044,020,862, and A062742(28), (30), (32), (34) without taking them from the OEIS. `test.mjs`
  re-sieves the neighbourhood of each term. The helper program was a scratch file and is not in the repository.
- A repeated term is a run of equal gaps with one wrap: along equal gaps g with the same k the terms change by
  g·(1 − k) (proved). Every repeat a(n+1) = a(n) for 2 ≤ n < 5·10^7 is of that kind (computed, not proved), so
  runs of r equal terms are r + 1 consecutive primes in arithmetic progression (first runs of 3, 4, 5 at the
  primes 251, 9,843,019, 121,174,811).
- The waits after A062742 are compared with a gap-model expectation (sum 834 against 408; m = 15 waits 326
  because the quotient falls back below 30).
- A347342 wraps the same gap by floor(p/n): a(n) = n·(g − k·m) − k·(p mod n), and a(n) = n times the A347342
  step when g < m.
- A340128 is the mirror: a + b = q + k·g when both wrap alike (a + b = q on the rays), k·g otherwise.
- a(n)/prime(n) piles up on a comb at frac(g·n/p) that a Hardy–Littlewood gap model reproduces (total variation
  distance 0.019 against 0.266 for an exponential gap model, primes below 10^8).
- Section 07 of the page lists proposed lines for A340649, A343496 and A340128.
- Checked in Chromium and in Firefox (headless).

## Definition

`a(n) = (n · prime(n+1)) mod prime(n)`.

Related entries by the same author: A343496 ("First point of the straight lines in A340649", with Jamie Morken)
and A340128, `(n · prime(n)) mod prime(n+1)`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`oeis-a338227/`](../oeis-a338227/). That page showed that
A338227, `floor(n²/2) mod floor(√x)`, is a rotation by √2 rounded to integers, with a closed form through the
norm form `2n² − h²`. Read its "In short" paragraph and section 07 before starting; reuse its approach, not its
conclusions.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A340649&fmt=json` gives the name, data, comments,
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

`prime(n+1) = prime(n) + g(n)` with g the prime gap, so `a(n) = (n · g(n)) mod prime(n)`. The average gap is
about `prime(n)/n`, so `n · g(n)` is of the same size as the modulus. The plot has the OEIS "look" keyword and
breaks into straight lines.

## Hypotheses (not checked)

1. Each visible line is one pair (g, k): `a(n) = n·g − k·prime(n)` with a fixed gap g and a fixed number of
   wraps k. Locally prime(n) is close to linear in n, which is why the pieces look straight.
2. The sequence is therefore the prime gaps in disguise: given n and a(n), the gap can be recovered, at least
   when few (g, k) pairs are possible.
3. A340128 is the mirror image: `n·prime(n) ≡ −n·g(n) (mod prime(n+1))`.
4. A343496 lists where each line starts, so it should be expressible through the first occurrence of each gap
   size and the points where `n·g` crosses a multiple of prime(n).

## Questions to answer

- Confirm or correct hypothesis 1, and give the exact rule for which (g, k) lines exist in a given range of n.
- Can g(n) always be recovered from (n, a(n))? If not, when is it ambiguous?
- What is the distribution of `a(n)/prime(n)`? It is `frac(n·g(n)/prime(n))`; compare it with what the known
  distribution of normalised prime gaps predicts.
- Does A343496 follow from known sequences (first occurrences of prime gaps, maximal gaps)? Search the OEIS.
- Is there anything here that is not a restatement of prime-gap statistics? Say so plainly if there is not.

## Done when

A statement of the line structure with its rule, a plot coloured by gap size that makes the rule visible, the
relation to A340128 and A343496 written out, and an honest verdict on whether the sequence carries information
beyond the gaps.

The page opens with four pictures of the same terms: the OEIS plot, a(n)/n (the rays become level rows at the gap sizes), n·gap before the fold with the curves prime(n), 2·prime(n), 3·prime(n), and a spiral with angle a(n)/prime(n).

Every plot has a hover tooltip: a ring on the nearest point, cell or bar and a box with the term and what it is made of.

The picture at the top shows the terms as searchlights at night: one light for each term, up to a million, on a straight white beam where a(n) = n·gap and on a bent blue one where prime(n) has been taken away, under a cloud that hangs at prime(n). It can be unfolded to n·gap, divided by n or by prime(n), wound into the spiral, and joined by the mirror image A340128. Drag to look round, click a light for its term and the gap read back from it, `F` fills the window, `S` opens the settings, `V` switches to the plain page of charts. The picture needs WebGL 2; without it the page opens as the plain page (`?nogl` and `?look=plain` show that).

`node test.mjs` also checks that the text and arithmetic of the sections are unchanged and that every light stands where the charts put its term.
