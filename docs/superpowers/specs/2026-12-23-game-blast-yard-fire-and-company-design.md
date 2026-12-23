# Blast Yard: fire, places and company

A bomb arena for one to four players, seen from straight above with perspective and a slight fish eye. This note
describes how the page is put together and which choices hold it.

## Rules
- `BY` in the `shared-code` block is a deterministic engine at 60 ticks a second. With every option at its default it is
  the two-player match of the house rules: 13 x 11 cells, fuse 2.3 s, reach 2, first to three, the yard closes in after 1:40.
- Everything else is an option of `BY.createGame(seed, options)`: yard size, pillars, crates, pickups, fuse, speed, end of
  the round, teams, empty seats and six extra pickups (vest, piercing fire, remote, barrel, swap, skull). All start switched off.
- Computer players have four strengths. They see the same yard as a person, press the same keys and work out which cells
  will burn and when. They differ in how often they look, how often they slip, and whether they understand chains and traps.
- Over the network only key presses are sent. The host's options travel with the start message.

## Picture
- Raw WebGL2, no library. Every length goes through one lens formula that both pictures share, so cells line up exactly.
- The block heights are a small grid. Lamps and fire light a four-layer volume around it and are stopped by the blocks, so
  a blast throws shadows round corners.
- Fire and smoke are a two-dimensional flow with pressure, 32 cells of colour to a cell of the yard, seen through a short
  march from above. Heat dies quickly outside burning cells: what looks deadly is deadly, and the rest is smoke.
- Scorch marks saturate and fade in about half a minute, so that the ground keeps the colour of its place and black
  bombs stay visible late in a round.
- Five places: scrap yard, ice shelf, volcano, office, garden. Four figures: foreman, diver, sweeper, skipper.
- What never moves keeps its shadow map; the resolution follows the frame rate and never falls below half.
- `V` shows the plain drawing. It is also the fallback without WebGL2 float targets or after a lost context.

## Page
- The start card stands beside the yard, not on it, while four computers play a demonstration. It holds still with
  reduced motion and while the network panel is open.
- Match settings count from the next match, picture settings at once. All are remembered and can be copied as a link.
- Screen shake is a setting, and off with reduced motion. Signs over the figures replace colour for those who need it.

## Known limits
- Two tabs of one Firefox do not always connect to each other, because the second finds no network address. The panel
  says so. Two browsers do connect.
- Gamepads follow the standard layout, in the order in which they are plugged in.
