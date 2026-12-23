# Straight up the Hormuz

Minesweeper × Battleship × oil economy. Clear an enemy fleet out of the Strait
of Hormuz before your oil reserves run dry — every shot costs oil, deduction
numbers point the way, and the Captain's Log narrates your competence level.

Open `index.html`. Click to shoot (1 oil), right-click / long-press to flag.
Recon Flight (3 oil) counts contacts in a 3×3 zone; Bombing Run (5 oil) rakes
a 3-tile line. Sink all 5 ships before the oil gauge hits zero.

## What is on the page

- A lit sea in WebGL 2: opened squares turn clear down to the bed, mines have
  eyes and opinions, and a sunk ship goes down by the bow. The oil gauge is a
  drum with a sight glass. `V` switches to a plain chart, which is also what a
  browser without WebGL 2 gets.
- Seas of 8, 10, 12 and 14 squares. The stores grow with the sea; 10 × 10 has the
  numbers printed on the buttons.
- Board codes and a board of the day. `?seed=BAF-GOK&level=normal&size=10` and
  `?daily` or `?daily=2027-01-01` open one (`level`: `easy`, `normal`, `straightUp`).
- Ten postings (hour, weather, water and film together) and options for light,
  view, numbers, colour-blind colours, explosions, shaking, flashes, memos and sound.
- Help, both off at first: a first shot that never finds a mine, and a staff
  officer's pencil that marks what the numbers prove.
- Medals, memos from Fuel Accountability and a discharge form to save as a picture.
  An unfinished round can be resumed.

Keys: arrows and Enter aim and shoot, `F` flag, `R` recon, `B` bombing run,
`O` row or column, `Esc` stand down, `V` plain chart, `M` sound.

## Tests

`node test.mjs` runs the paperwork (seeds, sizes, pencil, medals, links, settings)
and then the rules in `test/run_tests.mjs`.

Specs, in `docs/superpowers/specs/` of this folder and of the repository:
`2026-07-15-straight-up-the-hormuz-design.md` and
`2026-12-23-game-straight-up-the-hormuz-lit-sea-design.md`.
