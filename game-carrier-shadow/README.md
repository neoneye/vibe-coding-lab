# Carrier Shadow

Minesweeper on the sea, Battleship with moving vessels, and an air layer where
one wrong radar echo can start a regional war. Escort 4 tankers through the
Strait of Hormuz, played on a lit plotting table in an operations room.

Open `index.html`. It is turn-based, and one mission takes 15–30 minutes. The
start card has the rules in short; Training walks through them in 11 steps.

- **Missions:** four charts (the strait, narrows, islands, approaches), six
  presets, and sliders for what is hidden and what the carrier has. A seed or a
  link brings the same mission back. The strait with the standard preset is the
  scenario of the design document.
- **Picture:** nine looks, and sliders for time of day, sea, haze, relief, labels
  and more, in Options.
- **Plain:** a flat chart that plays the same game. The page uses it by itself
  where WebGL 2 with half-float targets is missing.
- **After a mission:** a review shows what was hidden.

| Key | |
|---|---|
| Tab | SEA / AIR |
| Space | end the turn |
| N, arrows, Enter | next ship, move the cursor, use the cell |
| M, right click | mark a cell |
| R | repeat the headings of the last turn |
| 1–4 | cameras: table, above, convoy, low |
| V, O, H, P | plain chart, options, hide the panels, save a picture |
| Esc | cancel |

Tests of the rules, the seeds and the training: `node test.mjs`.

Design: [the game](../docs/superpowers/specs/2026-07-15-carrier-shadow-design.md)
(its "Scope deltas" are still open) and
[the plotting table](../docs/superpowers/specs/2026-12-23-game-carrier-shadow-plotting-table-design.md).
