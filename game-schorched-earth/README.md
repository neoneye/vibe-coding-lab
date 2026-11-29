# Scorched Earth

A standalone turn-based artillery game in the spirit of the 1991 classic.
Pure HTML + JS + CSS — no backend, no build step, no dependencies, no assets.

## Run

Open `index.html` in any modern browser. That's it.

## Play

- **2–4 tanks** per battle, each slot **Human or AI** — so 0, 1, or 2+ human
  players. Humans share the keyboard (hotseat). Presets: *1P vs AI*,
  *2P Hotseat*, *AI Battle* (watch the CPUs fight).
- Pick a **country** per tank (Iran, Ukraine, Russia, USA, …) — the flag is
  painted on the hull. Cosmetic only; everyone fights fair.
- Matches run 1, 3, or 5 rounds; last tank alive wins the round.

## Controls

| Key | Action |
|---|---|
| ← / → | Aim left / right (hold to sweep, Shift for fine) |
| ↑ / ↓ | Power up / down |
| Tab / Shift+Tab | Cycle weapon |
| Space | Fire |
| A / D | Move instead of firing: pick a spot to the left / right |
| V | Start or cancel a move |
| M | Toggle sound |
| F | Fullscreen |
| Esc | Leave fullscreen, else quit to menu |

The HUD buttons mirror everything for mouse play.

## Moving

A tank can spend the turn on driving sideways instead of firing. A or D (or
the MOVE button) shows how far the tank gets both ways; pick a spot with A/D or
← / → and drive there with Space. V or CANCEL goes back to aiming, and the turn
is not spent until the tank drives off.

Each move has the same fuel, and climbing uses more of it. The tank cannot climb
a steep wall (a nuke crater or a dirt pile holds it), drive through another tank
or leave the map. Driving off a cliff costs fall damage.

The AI moves under the same rules, for two reasons: no shot from where it stands
gets near its target, or an enemy shell landed close. How often it dodges depends
on its difficulty, and it does not dodge two turns in a row.

## Weapons

Baby Missile (unlimited) · Missile ×10 · Big Nuke ×2 · Dirt Bomb ×3 (piles
dirt instead of damage) · Roller ×5 (rolls downhill before detonating) ·
MIRV ×2 (splits into 5 warheads at apex) ·
Fire Bomb ×3 (throws burning fuel over a wide stretch of ground, which runs
downhill and pools; it digs no crater, but a tank in a hollow rarely survives). Ammo replenishes every round.

Wind changes each turn and bends every shot. Terrain is fully destructible;
tanks undermined by a blast fall and take fall damage.

## Development

The fire is drawn by `js/firegl.js`, a port of the GPU combustion simulation in
[t2-fire](../t2-fire/) with the terrain solid to the gas. Without WebGL2 the game
falls back to plain flames. What the fire hurts is decided in `js/fire.js`.

Core math (terrain, ballistics, AI, fire) is pure functions — sanity-check with:

```bash
node check.js
```
