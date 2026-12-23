# Straight up the Hormuz: a lit sea, sulking mines and paperwork

Goal: the first thing seen is a place and a character, and every event of the rules
can be watched: a square clearing, a mine waking, a ship going down.

## Rules
- `hormuz-logic` holds the rules. A 10 × 10 sea has the stores printed on the buttons.
- Other sizes scale mines and oil fields with the area and the fuel with area^0.8.
  A simple bot then wins about as often on every size (400 games each: easy 91–100 %,
  normal 46–53 %, straightUp 7–10 %).
- `shared-code` holds all that needs no browser: seeds, day board, pencil, the Admiral's
  patience, memos, medals, form, record, links, settings. Patience has no effect on play.
- The pencil uses only what the player can see. A test checks it never marks wrongly.
- Courtesy and pencil change the difficulty, so both start off.

## Picture
- Raw WebGL 2, no library. The board is always 10 units wide. The rules decide, the scene
  only shows: `sync()` compares the state with what is visible and plays the difference.
- The sea refracts what is below it. A mask texture says which squares are clear.
- The net of light on the bed is computed: a grid is refracted through the small waves
  and brightness is the ratio of areas. Swell, smoke and depth are drawn for legibility.
- Consoles, dials and drum are drawn in the same scene, placed on DOM boxes marked
  `data-hud`. Text stays DOM, so it is sharp and can be read aloud.
- In the grey films the numbers are white and the pools darker, or they vanish.
- Resolution follows the median frame time, from 100 down to 50 % (60 % on a phone).
- Without WebGL 2, or with `?nogl`, or with `V`: the plain chart, and the options that only
  concern the sea are hidden.

## Traps
- Creating a texture binds it to the active unit. After making render targets, name every
  texture again, or the first frame (and every saved picture) lacks one.
- Wave height for foam must be divided by the sum of all amplitudes, or the sea is white.
- A result card shown by a timer must check that its round is still the current one.

## Sourced and made up
- Oil through the strait and share of world use: EIA. Width, lanes and depth are given as
  approximate. Fleets, prices, forms and the Admiral are invented; the page says so.
