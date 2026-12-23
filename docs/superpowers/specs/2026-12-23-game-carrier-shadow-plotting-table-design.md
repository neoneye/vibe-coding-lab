# Carrier Shadow: the plotting table

Date: 2026-12-23. Page: `game-carrier-shadow/index.html`.

## Idea

The strait is a block of water and rock on a table in a dark operations room. SEA is
the lit model; AIR is the same table as a radar picture. Everything needed to play is
readable from the default camera: labels, numbers, reach and exit. The mood is serious
and the humour is paperwork: vessel names and memos from the shore office. No nation
is named beyond the geography, and memos never joke about a loss.

## Rules

- The rules, the grade and the standard mission are those of the 2026-07-15 design. Digests in the tests
  hold recorded results of seven standard seeds, so that a change to the rules shows.
- Charts, mission sliders and presets change only the starting position and stock.
- The "Scope deltas" of `2026-07-15-carrier-shadow-design.md` stay open; nothing here
  decides them.

## Picture (WebGL 2, no libraries)

- Relief: noise plus simulated rain erosion, on the CPU, once per chart.
- Sea: a tiling sum of 48 waves with mip levels that keep the slope variance, so that
  glitter is steady at a distance; a wake texture (Kelvin's sum); a small ripple grid.
- One shadow map, a fog pass, blur levels shared by bloom and depth of field, and one
  tone-mapping pass that also does the phosphor and infrared screens.
- Labels, numbers and lines are drawn last at full resolution. Labels that would cover
  each other climb until each has room, eased so that they do not hop.
- Half-float 4x multisampled target. The resolution adapts, never under half of the
  base scale. The page stops drawing after 90 seconds without input.
- Time of day follows the turn number. The camera never moves by itself, except between
  the four named views.

## Fallback

The flat chart on a 2D canvas (`V`). It also runs when the lit table cannot start, or
when the graphics context is lost.

## Tests

`node test.mjs` covers the rules, seed digests, charts, share links, saved games,
memos, the after-action report and a full pass through the training.
`window.__cs` exposes the scene and settings for browser checks.
