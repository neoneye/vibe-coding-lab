# BASEMENT — Sublevel K, Tape #7

A first-person horror game on a worn videotape, in a single HTML file without a
build step. Every wall, body, picture and sound effect is made in code while the
page loads; the only asset is the soundtrack in `assets/music.mp3`. Works
straight from `file://`.

**Play:** open `index.html` in a browser, click to insert the tape.

## Premise

You are a servant in the sub-basement of the Dictator's bunker, seen through
a battered VHS security camera. You come to in the filthy staff restroom — the
figure in the grimy mirror wears a gas mask, so you never see your own face. The
deeper you push north, the richer it gets: Backrooms-yellow servant quarters →
concrete utility tunnels → brick guard barracks → marble residence wing → the
gold throne hall. They live in marble. You live in the mold. Tonight you take
the pipe and go upstairs.

## Controls

| Input | Action |
|---|---|
| Click | capture mouse (pointer lock) |
| WASD / arrows | move (left and right arrows turn) |
| Mouse | look |
| LMB / Space | attack |
| E | open doors |
| 1 / 2 / 3 | fists / lead pipe / slingshot |
| Shift | sneak (guards spot you later, aim worse) |
| Tab (hold) | map |
| L | lamp on the camera |
| V | lit or plain picture |
| O | options (also the button on the title and pause screens) |
| F | fullscreen (Esc leaves) |
| M | music on/off (title, pause, dead, win screens) |
| R | rewind to the title, while paused |

On a phone: the left thumb walks, the right thumb looks, and there are buttons
for the rest.

## Progression

Pipe (servant hall) → slingshot + bolts (tunnel store room) → brass key
(guarded, tunnel dead end) → steel door to the barracks → gold key (residence
wing side chamber) → the throne hall.

## Options

- **Rules:** four difficulties (Standard is the game as designed; Tourist cannot
  be hurt), captions for speech or for speech and sounds, mouse speed, sound and
  music level.
- **Comfort:** head movement, shaking, calm flicker, no blood, glinting items,
  crosshair.
- **Camera and building:** field of view, exposure, camera lamp, lamps, bad
  wiring, bounced light, torches, damp air, dust, water, reflections, grime.
- **Tape:** eight ready-made tapes (live feed, tenth copy, night sight, state
  television, heat camera …) and nine sliders and choices of their own.

Settings are kept in `localStorage`. The rules never read the picture's options,
so a run is the same game in every look.

## Tech notes

- **Rules** (`<script id="shared-code">`): map, doors, guards, waste, speech and
  combat without any browser call. `node test.mjs` checks them and lets a bot
  play the whole tape at three difficulties (about 15 seconds).
- **Lit look:** raw WebGL 2. Surfaces go to a G-buffer; up to twenty lamps shade
  it, each with its own shadow map that is redrawn only when something near the
  lamp moved. Bounced light is a small 2D field spread over the floor plan, so it
  goes round corners and through open doors, not through walls. On top: ambient
  occlusion, reflections in wet floors and marble, lit damp air, a real mirror
  in the restroom, bloom, then the tape.
- **People** are written as distance fields, meshed at load in web workers (in
  the page itself where workers are not allowed), and posed with sixteen bones
  and two-bone reach. Their steps follow the distance walked.
- **Plain look:** a 320 × 200 grid raycaster with billboard sprites and painted
  light, put on tape by one shader pass, or by the 2D canvas where there is no
  WebGL 2.
- The lit look lowers its resolution when frames take too long (Detail:
  Automatic).
- The title/pause/dead/win screens play a looped soundtrack made with Suno
  (<https://suno.com/s/FiVEPSfE1Fn9ixyW>) through a plain `<audio>` element
  so it works from `file://`; gameplay itself stays music-free.
- URL params: `?auto` skips the title screen; `?look=plain` or `?look=lit`;
  `?shot=0…4` holds one title camera; `?nogl` tries the fallback; `?debug`
  exposes `window.__dbg` (player/enemies/doors/tick) for scripted testing.
