# A345366: (p·q + 1) mod (p + q) for consecutive primes

OEIS: https://oeis.org/A345366

Status: done (2026-12-08). The page is [`index.html`](index.html); `node test.mjs` recomputes its numbers
(primes below 10^8, about five seconds; `--full` goes to 10^9). The rest of this file is the original brief.

## Findings

- A345366 is A212769 (p·q mod (p + q), same primes) plus one, folded mod p + q: a(n) = A212769(n) + 1 except at
  the twin primes, where A212769 = p + q − 1 and a(n) = 0. Also a(n) = (1 − p²) mod (p + q). Proved.
- Closed form for n ≥ 2, g = q − p: 0 if g = 2; p + 1 − (g/2)(g/2 − 1) if 4 | g; 2p + 2 − (g/2 − 1)² otherwise.
  Valid whenever (g/2)² ≤ p, so for all p < 2^64 (largest gap below 2^64 is 1550). Beyond, it needs g ≤ 2√p
  (Andrica is enough). Robert Israel put the same formula on A212769 in January 2022; his second condition is
  stronger than needed.
- The brief's hypothesis was right but the midpoint parity is not a second variable: c = p + g/2 is odd exactly
  when 4 | g. So the plot is one line per gap size, and the branch is gap mod 4, i.e. whether p ≡ q (mod 4):
  A098059 (middle) and A098058. Dirichlet does not apply to pairs. Middle share 44.5 % for p in [10^7, 10^8),
  45.0 % in [10^8, 10^9); a Hardy–Littlewood gap model with no fitted parameter is within 0.0052 from 10^4 on.
  Heuristically the share tends to 1/2 slowly.
- Values: all even; top branch divisible by 4 (proved). 0 exactly at twins (proved below 2^64). Every other value
  finitely often, at most once per gap size (proved below 2^64, conditional beyond). Below 10^6 only 46,677 of
  the 499,999 positive even numbers occur (9.3 %, falling). Max multiplicity 5; smallest value per multiplicity
  2, 78, 348, 14628, 251472 (not in the OEIS).
- Section 07 of the page lists proposed FORMULA/COMMENT/CROSSREF lines for A345366 and one for A212769.
- Checked in Chromium and in Firefox (headless).

## Added 2026-12-08 (second pass)

- No term is ≡ 1 (mod 3): a(n) is divisible by 3 unless 6 divides the gap, and then it is ≡ 0 or 2 depending
  on the branch and on p mod 3. So every term is ≡ 0 or 2 (mod 6) (top branch: 0 or 8 mod 12), and a third of
  the even numbers can never occur. Proved for primes below 2^64. The value grid has 102 columns so that the
  excluded class shows as empty columns.
- The gap can be read back from p and a(n) (0 → 2; above p + 1 → top branch; else middle branch).
- Correction: the OEIS entry does cross-reference A212769 and A029707; what it lacks is the relation and the
  closed form.

## Definition

`a(n) = (p·q + 1) mod (p + q)`, where `p = prime(n)` and `q = prime(n+1)`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`oeis-a338227/`](../oeis-a338227/). That page showed that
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
  that recomputes every number quoted on the page. Follow the repository's `AGENTS.md` (meta description,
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

The page opens with four pictures of the same terms: the OEIS plot by branch, a(n)/(p + q), a mosaic of the branches in order, and each term against the next.

Every plot has a hover tooltip: a ring on the nearest point, cell or bar and a box with the term and what it is made of.

The picture at the top shows every prime gap as a neon tube in a sign maker's workshop, up to 200,000 terms and 62 tubes. Each bright knot is one term, at its prime and its value; the distance from the wall is the gap. Drag to look round, click a knot or a name for its numbers, `F` fills the window, `S` opens the settings, `V` switches to the plain page of charts. The page needs WebGL 2 for the picture and opens as the plain page without it (`?nogl` and `?look=plain` show that).

`node test.mjs` also checks that the text and arithmetic of the sections are unchanged, and that every knot stands where the charts put its term.
