# Graveyard Orbit: a manga role-playing game in one page

`game-scifi-rpg/index.html` is a side-view role-playing game with turn-based fights. A maintenance worker sleeps
through an evacuation and has to cross five decks to the bridge. Everything is drawn by code: no image files.

## How the picture is made

- **Figures** are vector puppets on a small 2D canvas each (`art-*` sections): two-bone limbs, blended poses, a gait
  cycle, 21 expressions, hair locks on a damped spring. `Pen.cel()` draws ink, flat colour and a hard-edged shadow.
- **The stage** is WebGL 2 (`Stage`, `Scene`): painted sky, far layer and wall that pass at different speeds, a
  reflecting floor, light shafts, motes, 18 kinds of effect in one shader, glow, and a last pass for screentone,
  black-and-white or red printing and the one-frame impact picture. The alpha channel of the main target says which
  pixels belong to figures.
- **Text and menus** are HTML over the canvas. Dialogue portraits use the same puppets, larger.
- Figures are redrawn 24 times a second and take turns, so that a frame rarely has to wait for two of them. If
  frames still take too long, the stage gets fewer pixels.
- The stick-figure look is an 800 x 450 canvas driven by the same state. `V` switches. It is also what a browser
  without WebGL 2 shows.

## Rules

`RULES` in the shared-code block holds levels, opponents, spells, items and `Battle`. `plan...()` rolls the dice and
returns an event; `event.apply()` makes it happen, so that the picture decides when the blow lands. Fights run on a
queue in game time, never on timers of the browser.

| Shift | Damage taken | Rest between chapters and before the Commander | After a defeat |
| --- | --- | --- | --- |
| Gentle | x 0.6 | full | chapter again |
| Night shift (default) | x 1 | full | chapter again |
| No breaks | x 1 | none | from the start |
| Double shift | x 1.1, stuns cost a turn | full | chapter again |

A simulated careful player gets through in one go in about 87 % of the games on Night shift, 70 % on Double shift and
0.5 % on No breaks. That is why resting is the default. The test prints these numbers.

## Decisions

- The game is saved at the start of a chapter. Hero, settings and sound are saved separately. `?hero=` carries a
  whole hero, `?look=` and `?mode=` choose the picture.
- Values from storage and links pass through `clean`, `cleanHero` and `cleanSave`.
- Reduced motion switches off shake and flashes until the player chooses otherwise.
- The cast page shows everybody with any face and pose; a practice fight there changes nothing in the game.
- Invented: the station, its people and its software. Real: a graveyard orbit, some 300 km above the
  geostationary one (general knowledge, not looked up).

## Tests

`node game-scifi-rpg/test.mjs` checks rules, levels, story references, settings, links and saves, and plays 1,600 games.
`window.__go` has `step(n, dt)`, `press`, `hold`, `set` and `go` for turning the clock by hand.
