# The self-similar matrix of text — design

Date: 2026-12-21

One standalone page, `self-similar-text-matrix/index.html`. The goal is a letter-statistics picture
of a text that "really pops": something to explore, not a static image.

## Idea

Cut a text at every position. Put the letters just before the cut on one axis and the letters just
after it on the other, nearest letter most significant. At depth 1 that is the 27 × 27 matrix of
letter pairs (a–z plus one symbol for everything else). Each cell opens into a 27 × 27 block: the
letter before the left letter, the letter after the right letter. Depth 3 is a 19,683 × 19,683 matrix
of six-letter windows. Because every cell splits into the same alphabet grid, and because language
mostly depends on the nearest letters, the blocks look like smaller copies of the whole: the matrix
is self-similar.

## Goals

- Deep zoom through depths 1–3 with wheel, drag, pinch and double-click; blocks dissolve smoothly into
  their sub-blocks. Letter labels appear when cells are big enough; hover shows the window ("…th|e…"),
  its count and the chance of what comes next.
- Glowing colour map on a near-black ground. Four colour modes:
  - How often (log count per depth).
  - What comes next (count divided by its row total).
  - Surprise: observed against what letter pairs alone predict (a first-order Markov chain), which
    lights up real words and syllables; at depth 1, against independent letters.
  - Compare with a second text: blue where text A uses a window more, orange where B does.
- Letter orders: alphabet, by frequency, vowels then consonants.
- Texts: Alice in Wonderland embedded (works from file://), plus Frankenstein, The War of the Worlds,
  On the Origin of Species, Relativity and A Discourse on Method as files (Project Gutenberg, licence
  intact, boilerplate skipped when counting). Drop or paste your own text.
- A guided tour that flies to interesting cells with captions (q|u, t|h → th|e, the space row).
- A babbler: generate text from the same counts with a chosen memory (1–5 letters).
- Save PNG of the current view from a clean off-screen render.
- Engine in `shared-code` with tests (`test.mjs`).

## Non-goals / anti-goals

- No word-level or byte-level matrices and no frequency tables for download.
- No 3D: the zoom is the show.

## Approaches considered

1. Static gallery of the matrices for many texts: simple, but nothing to explore.
2. Deep-zoom matrix with colour modes (chosen): the nesting is the interesting part, and zooming
   makes it tangible.
3. WebGL with a 3D height field: more spectacle, less legible, and labels get hard.

## Builder's calls

- Symbols: a–z, everything else one "space" symbol; runs of non-letters collapse to one space.
- Axis order puts the nearest letter most significant, so zooming in means looking further away in
  both directions. Mixing the order (nearest letter first on one axis, furthest on the other)
  breaks the nesting.
- Depth 1 and 2 are pre-rendered images (27² and 729²); depth 3 is drawn as cached 27 × 27 tiles for
  visible depth-2 cells only.
