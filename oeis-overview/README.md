# oeis-overview

An overview of the thirteen OEIS investigation pages in this repository (`oeis-a112088` … `oeis-a347342`) and the
related explainer [`josephus-problem`](../josephus-problem/). Open [`index.html`](index.html).

## What is on the page

- **The star chart.** One constellation for each page, with its name and a short sentence. Its stars are the terms of the
  sequence, or the nodes of its tree, placed by the rule of the page: strings as long as the terms of A117590, the
  windows of a drum for A347342, the walk of A340867. Pointing at a constellation shows a card with the picture of the
  page, its first terms and its relations; one click opens the page. The names are ordinary links, so the Tab key
  reaches every page, and on a phone the constellations stand in two columns. The lines between the constellations are
  the 22 relations of the family map: whole lines are proved, dashed ones computed, dotted ones stated without a label.
- **The family map.** A canvas with the thirteen sequences and the Josephus page as boxes, five other OEIS entries
  that link two pages (A381677, A061418, A005428, A062742, A008347) as dashed boxes, and the prime gap as a circle.
  22 numbered lines are the relations the pages state: 19 labelled proved, 1 computed, 2 stated on a page without a
  label. Hovering a box or a number gives a tooltip; a click on a box opens its page (on a touch screen the first tap
  shows the tooltip, the second opens). The map does not move by itself. Below 900 px of canvas width a stacked drawing with
  numbers only is used. The same relations follow as a text list.
- **Four families**, one card per page: growing trees and the number 3/2 (A112088, A117590, A123015, with the
  Josephus explainer beside them); prime gaps in disguise (A340649, A347112, A340646, A345366, A347342); sums of
  primes (A340867, A336236, A338530); rotations read through integer floors (A338227, A344348). Each card has the
  definition, the first twelve terms, the sibling's `screenshot1.jpg`, and two or three findings with the status tags
  of the sibling page.
- **A closing table**: name, year, family, what the sequence is in one phrase, and the main open question.

Nothing on the overview is new: every statement and every label is taken from a sibling page. A338227 is the oldest
page and has no status tags; its labels follow its wording ("Lean proof", "proof sketch, not machine-checked",
"not proved").

## Working the chart

The buttons show one family, fly to a page, tour all fourteen, count every sequence up from its first term, or play one
of thirteen scenes (printed on old paper, seen from the side, the pictures of the pages in place of the stars, ...).
Drag to tilt; `+` and `-` come closer. `F` fills the window, `S` opens the settings, `V` changes to the plain page and
back. *Save picture* makes a clean PNG in five sizes, *Copy link* a link to the same picture. In the address,
`?look=plain` opens the plain page, which also appears by itself where WebGL 2 is missing (`?nogl` tries that out).

The pictures of the pages are the `screenshot1.jpg` files of the neighbouring folders, loaded when they are wanted. A
card without its picture still has the words and the link.

Coloured stars, and the threads between them, are data. The frame of the harp, sand, mountains, wall, rock and paper,
the Milky Way, the small white stars, the circles and the compass rose are drawing only. The settings panel says how
many terms each constellation shows and where a logarithm or a shift is used.

## Test

```
node test.mjs
```

About a second. It loads the `shared-code` block of `index.html` and checks, against the sibling folders:

- every linked folder exists with `index.html`, `README.md`, `screenshot1.jpg` and `test.mjs`; A-numbers, names and
  years agree with the sibling pages;
- the first twelve terms of each sequence, recomputed here from the definition with separate code, equal the terms
  on the card and stand in the sibling page;
- each of the 22 relations numerically (primes below 3·10^6, n ≤ 20000 where a sequence is involved; the tree of
  A112088 is built node by node, the Josephus circle is simulated), and that the source page contains the sentence
  and labels it as the overview does;
- each finding on a card: its key sentence stands on the sibling page, followed there by the same status tag;
- the two drawings of the map at six widths: every box inside the canvas, no two boxes or numbers overlapping, no
  line through a box that is not its end;
- the meta description (at most 160 characters), and the rendering script against a stub DOM (cards, links,
  table rows, tooltips, a click);
- the star chart: every star at a quarter, one and four times the listed number of terms (95,034 in all) against the
  definitions, computed again with separate code; the branches of the trees and the threads of the walk; 61 layouts of
  the chart (no constellation or name on another, all inside, the heading free);
- checksums of the page's words, data, script and plain style. Change them only together with a deliberate change of
  the text or the data.

When a sibling page is reworded the test may fail on a quoted sentence; update the quote (`q`, `tagq`, `m` in the
data) from the new text.

## Screenshot

`screenshot1.jpg` is the page as it opens in a window of 1600 × 1000. `?shot` opens the plain page without its opening
paragraphs, so that the title and the map fit into 1400 × 800.
