# MCDA and ELECTRE I — design

Date: 2026-12-21

One standalone page, `mcda-electre/index.html`, that demonstrates multi-criteria decision analysis
(MCDA). The owner had an old ELECTRE I prototype and said "just dive in", so everything below is my
call.

## Intent

A visitor brings (or picks) a decision with several options and several criteria that pull in
different directions, sets how much each criterion matters, and sees how four standard methods turn
that into an answer, and where they disagree. ELECTRE I is the centrepiece and is shown step by step,
because it is the least obvious of the four and it does something different: it shortlists instead of
ranking.

## Goals

- Editable decision table: option names, criterion names, direction (more is better / less is
  better), weights (sliders, shown as shares of 100 %), values. Add and remove options and criteria.
- Presets, all fictional and labelled as such: renting a flat, buying a laptop, siting a wind farm,
  and a small 3 × 4 worked example whose numbers can be checked by hand.
- Four methods side by side, live:
  - Weighted sum, on min–max scaled values.
  - TOPSIS (Hwang & Yoon 1981): vector normalisation, distance to the ideal and the anti-ideal.
  - PROMETHEE II (Brans 1982) with the "usual" preference function: net outranking flow.
  - ELECTRE I in the Hwang & Yoon form: vector-normalised weighted matrix, concordance index (sum of
    weights where a is at least as good as b), discordance index (largest weighted shortfall over
    largest weighted difference), thresholds defaulting to the averages, a outranks b when
    concordance ≥ c̄ and discordance ≤ d̄. Output is the kernel of the outranking graph; cycles are
    merged into one class first and the page says so.
- ELECTRE walkthrough: each intermediate matrix as a heat-map table, threshold sliders, the outranking
  graph drawn with arrows and the kernel highlighted, and a click on a matrix cell that explains that
  number in words.
- Sensitivity strip: sweep one criterion's weight from 0 to 100 % (the others keep their proportions)
  and show each method's winner along the sweep.
- Engine in a `shared-code` block with tests (`test.mjs`), including the 3 × 4 example checked
  against an independent hand computation.

## Non-goals / anti-goals

- No claim that any method gives "the right answer". The page shows that the answer depends on the
  method and the weights.
- No AHP pairwise weighting, no ELECTRE II–IV, no PROMETHEE preference functions beyond "usual".
- No real products, places or companies in the presets.

## Approaches considered

1. ELECTRE I only, step by step: faithful to the starting point, but a visitor never sees why one
   would bother with outranking instead of a weighted sum.
2. Four methods with ELECTRE I in depth (chosen): the comparison is what makes MCDA interesting.
3. A broad tour of ten methods: shallow, and most would be one-line formulas with no visual payoff.

## Builder's calls

- Folder name `mcda-electre`, since the step-by-step ELECTRE I is what sets the page apart.
- The old prototype kept outranking links where discordance was high; the textbook rule keeps them
  where it is low. The page uses the textbook rule.
- Dark theme and layout follow `cartpole-q-learning/`.
