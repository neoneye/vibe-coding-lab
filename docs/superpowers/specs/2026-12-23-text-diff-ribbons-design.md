# Text diff: design

A tool first: two texts above, the result below, all in one window, compared while typing.

## Comparison
- Line-level Myers (1986), greedy, with the usual choice between equally short answers. `test.mjs` holds a plain
  reference comparison and its two tables; the page must give exactly the same differences, counts, rows and
  character marks (1 500 random text pairs, 1 500 random line pairs, long texts, this page).
- Memory: every 256th round is kept and the rounds between are worked out again on the way back.
- Up to 4 million steps run at once; longer comparisons go to a worker made from the `shared-code` block, with a
  count of the differences so far and a Stop button.
- Further choices, off by default: "unique lines first" (patience, with Myers in the gaps), ignore spacing or capitals.
- Moved lines are found afterwards among removed and added lines, and never change the comparison.
- Word marks use the same method on words. An insertion slides so that a new phrase stays in one piece. A pair of
  lines with less than 18 % of its letters in common is marked as whole lines (a guess that reads well).

## Drawing
- Rows are kept in blocks of 40. Up to 3 000 rows are all in the page (browser search works); longer results hold the
  blocks near the screen, and the page has its own search.
- Ribbons are one SVG inside the scrolling content, so they move with the text without redrawing. Moved lines cross
  over in their own colour. The map is a canvas drawn once per result.
- `contain: strict` on the text fields: without it Chrome repaints 50 000 lines of text field on each scroll step.

## Views
- Side by side, unified, inline (old words struck out in one text); marks by word, character or line.
- Plain (`V`): a bare table with character marks, no ribbons, no map, no moved lines.
- Reject and Accept copy the chosen place from one text to the other, with undo.
- Patches in unified format: copy, save, apply.

## Privacy
Texts are never stored or sent; only the options are kept in `localStorage`.
