# Colosseum Dash: the sculpted look

A second look for the game: a lit 3D cutaway of a sand pit below the Colosseum, with a dark comedy streak.
Rules, levels, timing, sound and controls are the same as in the pixel look. V switches, and the choice is
remembered.

## Decisions

- **The game knows nothing about looks.** The engine ticks as before. After each tick the look reads `type`,
  `moves` and `events`. It follows every stone, coin pile and beast through `moves`, then compares with `type`,
  so the picture can't drift away from the game. Jokes never change the state.
- **Straight-on camera.** The whole field is always visible and cells stay square, since the game is about
  reading the grid. Depth comes from 40-unit-deep tunnels, one low sun and a slight lean towards the player.
- **Real sand.** Each cell of sand has its own patch of surface, meshed with `surfaceNets` from a distance
  function that rounds off edges next to open cells. Digging rebuilds nine patches. Brick and stone count as
  filled, so sand lies flush against them.
- **Beasts stand on the wall they follow** (`beastTurn`). Lions keep it on their left and elephants on their
  right, so the pose tells the player which way they will turn.
- **Lives are people:** three gladiators in niches on the left. The judges sit in the niches on the right.
- **Figures larger than their cell,** and slightly in front of the cut, so they stay readable.
- **Fallback:** without three.js or WebGL the page uses the pixel look, so the game still runs offline.
- **Speed:** at most 2.6 million pixels, shadows redrawn on every second picture, crowd cut to the width of the
  window, and fewer pixels if frames take too long.

## The jokes

A gingham napkin, a bank on legs, "Safety first, gladiators second", graffiti by people who were not careful,
risk assessments, scorecards, urns, a ghost with a harp, epitaphs, vultures, and an emperor who falls asleep when
nobody digs. `HERALD` holds the herald's lines, dealt from shuffled decks. News can interrupt a remark, not the
other way round.

## Limits

The pit is a stage set and not a reconstruction: lettering, clothes and architecture mix periods freely. There
are no touch controls, so on a phone the page can be looked at but not played.
