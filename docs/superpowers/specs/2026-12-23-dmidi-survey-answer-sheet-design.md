# DMIDI survey battery: the answer sheet

Fifteen published questionnaires to answer in the browser, scored on the spot.

## Fixed

Items, their order, keys and scoring functions are the instruments. `test.mjs` holds that
whole block with a SHA-256, compares both export formats with fingerprints for an empty and
a full set of answers, and checks 858 pieces of page text one by one. The storage key and
the `#view` addresses are fixed too.

## The idea

The subject has its own picture: the machine-read answer sheet. Every question is a row of
ovals, all 349 on one page, painted once on a 2D canvas and then only copied. A light bar
reads it once on opening; after that nothing is drawn. Rows can be pointed at and clicked.
Marks are coloured by the oval chosen, by what the answer does to the score (reverse-scored
items turned), or left in pencil. The same ovals are the answer buttons, the progress strip
and the marks in the charts.

## Working through it

List or one question at a time, a strip with one small oval per question, unanswered only,
next unanswered, keys (the printed digit, A/B, T/F, Y/N/S, J/K, U, Backspace). Single answers
and whole surveys can be cleared. On a phone only the two end words stand under the numbers.

## Results

One line per scale from its lowest to its highest possible score, with thin lines where the
Low / Moderate / High labels change, a dot per question over the answer it got, the weights
of the outcomes that counted, small charts for the A-DMC tasks. No norms, no ranking.

Subscales that are means (GDMS, DOSPERT) are reported on the range of one item, on the page
and in the exported files, as the scoring notes state it. The test takes that one change back
and compares everything else with the recorded fingerprints.

An example with made-up answers of nobody (seeded, never stored, marked as such) shows sheet
and results before anything is answered.

## Files and options

JSON, Markdown, CSV, the sheet as PNG, and paper (results, results with answers, empty forms
without scoring hints). An exported JSON file can be opened again or laid beside the current
answers; every value is checked against its question first. Nothing on the page sends data.
Options have their own storage key, apart from the answers. `V` switches to a plain look.
