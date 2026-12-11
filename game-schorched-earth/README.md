# Scorched Earth

A standalone turn-based artillery game in the spirit of the 1991 classic.
Pure HTML + JS + CSS — no backend, no build step, no dependencies; the only
asset is the soundtrack.

## Run

Open `index.html` in any modern browser. That's it.

## Play

- **2–4 tanks** per battle, each slot **Human or AI** — so 0, 1, or 2+ human
  players. Humans share the keyboard (hotseat). Presets: *1P vs AI*,
  *2P Hotseat*, *AI Battle* (watch the CPUs fight).
- Pick a **country** per tank (Iran, Ukraine, Russia, USA, …) — the flag is
  painted on the hull. Cosmetic only; everyone fights fair.
- Matches run 1, 3, or 5 rounds; last tank alive wins the round.
- Give each player a **name** (up to 12 letters); an empty box plays under the
  country's name. The setup (names, players, countries, difficulty, rounds)
  and sound on/off are kept in the browser's local storage for next time.

## Controls

| Key | Action |
|---|---|
| ← / → | Aim left / right (hold to sweep, Shift for fine) |
| ↑ / ↓ | Power up / down |
| W | List of weapons (or click the weapon's name) |
| Tab / Shift+Tab | Cycle weapon |
| Space | Fire |
| A / D | Move instead of firing: pick a spot to the left / right |
| V | Start or cancel a move |
| M | Toggle sound and music |
| F | Fullscreen |
| Esc | Leave fullscreen, else quit to menu |

### On a phone or tablet

The game is played with the phone on its side. Held upright (or with the screen
rotation locked) the page turns itself a quarter, so it always fills the screen
in landscape. Touch controls sit beside the map:

- drag on the map to aim (in move mode: to pick the spot to drive to)
- left: quit, sound, weapon list, MOVE, and ◀ ▶ to nudge the angle one degree (hold to keep turning)
- right: the power slider with + and − for one step, and FIRE

Android and iPad have a "Full screen" button on the title screen. An iPhone has
no such thing for web pages: use Share → Add to Home Screen, and the game opens
from there without the browser bars.

The HUD buttons cover weapons, FIRE and MOVE for mouse play. To aim with a
mouse or finger, drag on the map: the cannon points at the pointer. The bar at the bottom shows the power from weak to strong, for
players who don't read numbers yet; tap or drag along it to set the power. A dashed line from the active tank's cannon
shows which way the shot leaves.

## Moving

A tank can spend the turn on driving sideways instead of firing. A or D (or
the MOVE button) shows how far the tank gets both ways; pick a spot with A/D,
← / → or by dragging on the map, and drive there with Space (or DRIVE). V or CANCEL goes back to aiming, and the turn
is not spent until the tank drives off.

Each move has the same fuel, and climbing uses more of it. The tank cannot climb
a steep wall (a nuke crater or a dirt pile holds it), drive through another tank
or leave the map. Driving off a cliff costs fall damage.

The AI moves under the same rules, for two reasons: no shot from where it stands
gets near its target, or an enemy shell landed close. How often it dodges depends
on its difficulty, and it does not dodge two turns in a row.

## Weapons

| Weapon | Ammo | What it does |
|---|---|---|
| Baby Missile | unlimited | small blast |
| Missile | 10 | blast |
| Big Nuke | 2 | big blast |
| Dirt Bomb | 3 | piles up dirt instead of damage |
| Roller | 5 | rolls downhill before it goes off |
| MIRV | 2 | splits into 5 warheads at its highest point |
| Fire Bomb | 3 | throws burning fuel over a wide stretch of ground, which runs downhill and pools; no crater, but a tank in a hollow rarely survives |
| Mole | 3 | drills through the ground and bends towards the nearest tank it feels; reaches behind hills |
| Storm | 2 | a cloud gathers, drifts with the wind and strikes the highest points below it; a tank counts as higher than it is |
| Quake | 2 | a wave runs out through the ground, levels peaks and hurts every tank within reach, hilltops most |
| Twister | 2 | travels with the wind, picks tanks up and drops them somewhere else |
| Black Hole | 1 | drags tanks and ground in, then collapses |
| Frost | 2 | tanks it reaches miss their next turn (never two turns running) and slide downhill on the ice |
| Flood | 2 | water that runs downhill, sweeps tanks along and drowns them where it is deep |
| Volcano | 1 | raises a cone that throws lava bombs and spills burning lava |
| Swarm | 2 | drones that fly over obstacles and dive on the tanks in reach |
| Sunbeam | 2 | a beam from the sky sweeps past the mark and cuts a trench; hills are no cover |

The old weapons turn the tank into their machine while one is chosen: a cannon on
its carriage, a catapult, a trebuchet, a ballista or a rack of bows.

| Old weapon | Ammo | What it does |
|---|---|---|
| Cannonball | 8 | solid shot that skips along the ground and through tanks |
| Grapeshot | 4 | 16 small balls; worst close up |
| Catapult | 5 | a boulder that rolls on and crushes what it meets |
| Trebuchet | 2 | a huge stone that the wind hardly moves |
| Ballista | 5 | a fast, flat bolt that goes through tanks and thin ground |
| Arrows | 4 | a volley of 24 that comes down over an area |
| Greek Fire | 3 | a clay pot of burning fuel, smaller than the Fire Bomb |
| Powder Keg | 3 | bounces and rolls until its fuse is done |

Ammo replenishes every round. Storm, Quake, Twister, Black Hole, Frost, Flood,
Volcano, Sunbeam, fire and the Powder Keg do not spare the tank that fired them. The AI tries every weapon it has on a copy
of the battlefield and takes the one that is worth most.

Wind changes each turn and bends every shot. While a turn is aimed it gusts
(up to 3 either side of the turn's wind), and it holds still from the moment of
firing, so a shot flies in the wind shown when it left. The clouds in the sky
drift with it: the faster they move, the stronger the wind, and they turn when
it does.

Terrain is fully destructible; tanks undermined by a blast fall and take fall
damage. The ground has three layers:

- **Top soil**: digs as it always has.
- **The darker middle layer**, which follows the hills, is harder: blasts and
  diggers (twister, black hole, sunbeam) take it at half the rate.
- **Magma** near the bottom is liquid and does not dig: a crater that reaches
  it ends in a glowing pool. A tank sitting in magma loses 15 HP at the start
  of each of its turns, so drive out (the AI does, when the slope lets it).

## Music

The soundtrack, `music.mp3`, is the owner's own song. It starts with the first click
or key press (browsers don't allow sound before then) and loops. To change it, replace the file; without it the game runs without
music. The sound effects are synthesised.

## Development

The fire is drawn by `js/firegl.js`, a port of the GPU combustion simulation in
[t2-fire](../t2-fire/) with the terrain solid to the gas. Without WebGL2 the game
falls back to plain flames. What the fire hurts is decided in `js/fire.js`.

The old shots are in `js/arsenal.js`, their machines in `js/machines.js`.

The rules of the longer-lasting weapons are in `js/hazards.js` and
`js/elements.js` (pure, seeded, so the AI can try them); `js/spectacle.js`
(WebGL2), `js/fx.js` and `js/elements-fx.js` (canvas) draw them.

Core math (terrain, ballistics, AI, fire, hazards) is pure functions — sanity-check with:

```bash
node check.js
```
