# A347342: prime(n) mod floor(prime(n)/n)

OEIS: https://oeis.org/A347342

Status: done (2026-12-08). The page is [`index.html`](index.html); `node test.mjs` recomputes its numbers
(primes below 10^9, about 15 seconds; `--full` goes to 10^10). The rest of this file is the original brief.

The page opens with the terms as a lit drum: one ring per modulus, one window per value, open where the value
occurs (design note: `docs/superpowers/specs/2026-12-23-oeis-a347342-drum-of-light-design.md`). V shows the plain
page. `test.mjs` also holds checksums of the text, tables and scripts, and compares every mark of the picture with
the page's own functions; `--limit=1e7` is the quick run.

## Findings

- A347342 is the primes read modulo `m(n) = floor(prime(n)/n)` = A038605(n), a modulus that grows like
  `ln n + ln ln n − 1` and has reached 26 at the primes below 10^12. Also
  `a(n) = A004648(n) mod A038605(n)`. Proved.
- The stretches of constant modulus are already in the OEIS: first index A062742 (= A038606, A038624), last
  index A102281, length A072916. The modulus moves by ±1 (proved, with Dusart's gap bound), takes every
  value, and does step back down (first at n = 70 after n = 2). Each step up to k at index n gives Golomb's
  solution `j = n − 1` of `j = π(k·j)`; the other solutions (A038627 counts them) are near misses.
  Hypothesis 3 of the brief was wrong as stated: n never divides prime(n) for n > 1.
- `a(n) ≥ 1` for n ≥ 5 and `gcd(a(n), m(n)) = 1` for n ≥ 2. Proved. Residues sharing a factor with the modulus
  are absent, not rare.
- Inside a stretch the φ(k) allowed classes are equally common, with χ² far below its degrees of freedom
  (computed for every stretch up to modulus 24). That is the known sub-Poisson variance of primes in
  progressions, not a property of this sequence. Chebyshev's bias is present with about the predicted size.
- The sequence's own feature: while the modulus stays k, `a(n+1) − a(n) ≡ prime gap (mod k)`, and the mean
  gap in stretch k is about k + 1.65. So repeats `a(n+1) = a(n)` need a gap divisible by k and occur at a
  quarter to a third of the rate of equal classes for odd k, a half to two thirds for even k. A
  Hardy–Littlewood gap model with no fitted parameter reproduces the shares. Heuristically this does not fade.
- Each value has density zero (Brun–Titchmarsh). The first n with a(n) = v, 5, 13, 31, 75, 190, 445, 1063,
  2701, 6480, 15929, ..., is not in the OEIS.
- A072916(23) and A072916(24): the OEIS lists 1,932,223,170 and 5,038,580,446. The counts here are
  1,932,223,276 and 5,038,580,340 (106 more, 106 fewer); first and last index agree with the OEIS. The
  listed pair counts the 106 indices where the quotient falls back below 24 as modulus 24. Not reported to
  the OEIS yet.
- Added in a second pass: the 1.65 is 1/(e − 1) + 1 + 1/ln n (within 0.006 from modulus 12 on); the step is
  the same wrapped gap as A340649, which equals n times the step when the gap is below the modulus; and the
  first indices for moduli 28 to 34 were recomputed in windows (Dusart's bound, π by the Lucy_Hedgehog
  recurrence, a sieve). The b-file of A062742 has 2,636,913,002,890 at k = 31, which is A038626(31); the
  first index found is 2,636,913,002,908. Not reported to the OEIS yet.
- A350493 is a sawtooth: `s² − q·n` with `s = floor(√prime(n))`, falling by q (= m(n) or m(n) − 1) per step
  and jumping when prime(n) passes a square; run lengths are A014085. A paragraph on the page, no page of
  its own.
- The offline table on the page (rows marked †) comes from a C sieve over all primes below 10^12, checked
  against π(10^k), against the OEIS and against the page's own JavaScript in the range they share.
- Checked in Chromium and in Firefox (headless).
- Section 08 of the page has edits that could be proposed to the OEIS.

## Definition

`a(n) = prime(n) mod floor(prime(n) / n)`.

Related entry by the same author: A350493, `floor(sqrt(prime(n)))² mod n`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`oeis-a338227/`](../oeis-a338227/). That page showed that
A338227, `floor(n²/2) mod floor(√x)`, is a rotation by √2 rounded to integers, with a closed form through the
norm form `2n² − h²`. Read its "In short" paragraph and section 07 before starting; reuse its approach, not its
conclusions.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A347342&fmt=json` gives the name, data, comments,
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

It has the same shape as A338227: a number reduced modulo a slowly growing floor of itself. Here the modulus
`m(n) = floor(prime(n)/n)` is about `ln n`, so it is tiny compared with prime(n) and increases very rarely.

## Hypotheses (not checked)

1. Between two increases of m(n), the sequence is just `prime(n) mod m` for a fixed small m. So it is the
   primes read in a sequence of small moduli 1, 2, 3, 4, …, each held over a longer and longer stretch.
2. Within a stretch with modulus m, the values should be the residues coprime to m, in equal proportions
   (Dirichlet), apart from the primes dividing m. So residues sharing a factor with m should be almost absent.
3. The places where m(n) increases are where `prime(n)/n` passes an integer. These are tied to the solutions of
   "n divides prime(n)" and to "π(x) divides x" (Golomb showed π(x) divides x for infinitely many x). Search the
   OEIS for the sequence of n with prime(n) divisible by n, and for the first n with floor(prime(n)/n) = k.

## Questions to answer

- Confirm hypothesis 1 and list the stretches: for each m, the first and last n with floor(prime(n)/n) = m.
  Can m(n) ever decrease? prime(n)/n is not monotonic, so check.
- Within each stretch, are the residues distributed as Dirichlet's theorem predicts? Is there a visible bias of
  the Chebyshev kind (more primes in non-residue classes)?
- The stretches grow roughly by a factor of e each time, since prime(n)/n ≈ ln n. Is that what the data shows?
- Is there anything in the sequence beyond "primes modulo a slowly changing small number"?
- For A350493, the modulus is n and the reduced number is the largest square below prime(n). Decide whether it
  is worth a separate investigation or only a paragraph here.

## Done when

The stretch table, the residue counts per stretch against the prediction, the link to the known "n divides
prime(n)" sequences, and a plain verdict on how much structure is the sequence's own.

The page opens with four pictures: the terms coloured by modulus, a dial with one ring of residues per modulus, a heat map of the step from one term to the next for a chosen modulus, and a mosaic of the terms in order.

Section 07 also draws A350493 wrapped around a circle: n at angle a(n)/n of a turn, which joins the teeth of the plot into one spiral, one turn for each value of q (radius ln n, √n or n).
A checkbox, "Show the slices", colours each tooth of the plot and its turn of the spiral by q and draws the cut at angle 0.
Every plot has a hover tooltip (a ring on the point and a box with n, prime(n), the modulus and the term, or the counts behind a cell or bar).
