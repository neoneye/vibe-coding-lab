# A347342: prime(n) mod floor(prime(n)/n)

OEIS: https://oeis.org/A347342

Status: not started. This file is the brief for the investigation.

## Definition

`a(n) = prime(n) mod floor(prime(n) / n)`.

Related entry by the same author: A350493, `floor(sqrt(prime(n)))² mod n`.

## Background

Simon Strandgaard submitted this sequence to the OEIS in 2020–2021 as an experiment, without knowing what
structure it had. The goal is to find out what the sequence actually is, and to say so plainly.

A finished example of this kind of investigation is [`math-a338227/`](../math-a338227/). That page showed that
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
  that recomputes every number quoted on the page. Follow the repository's `CLAUDE.md` (meta description,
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
