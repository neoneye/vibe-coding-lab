# Syntax Temple

A top-down puzzle game where the rules of each room are word tiles lying in the room. Push the words into new statements and the room's program changes while it runs.

Open `index.html` in a browser. Everything is in that one file.

## The language

Statements read left to right or top to bottom.

| Form | Example | Meaning |
|---|---|---|
| Declaration | `WALL IS STOP` | holds while the line stays intact |
| `AND` | `KEY IS PUSH AND OPEN` | several things or properties in one line |
| `NOT` | `NOT HERO IS STOP` | every kind of thing except the hero |
| Assignment | `SKULL = GEM` | every skull becomes a gem; several assignments run in listing order |
| Conditional | `IF HERO ON FIRE THEN GEM IS WIN` | the statement after `THEN` holds only while the test is true |

Things: `HERO` `WALL` `KEY` `DOOR` `SKULL` `FIRE` `GEM` `CRATE` `WATER`.
Properties: `YOU` `WIN` `STOP` `PUSH` `DEATH` `SINK` `OPEN` `SHUT`.
Tests: `A ON B`, `A NEAR B`, `NO A`.

A line that does not parse does nothing. Breaking an `IF` line can leave its tail running unconditionally.

## Rooms

Twelve temples stand on a fog-covered map, and solving one lifts the fog over the next. Under every solved temple is a crypt: a second, harder room that uses only what the temples have taught so far. Crypts are optional and do not hold up the map.

A room that has you stuck can be helped along: a written hint, the next move, or a demonstration of the whole solution, which does not count as solving. The next move follows a recorded solution. Away from it a breadth-first search looks for a way on, or finds that there is none and offers to go back to a place that can still be solved.

## Controls

| Input | Action |
|---|---|
| Arrows, WASD, swipe, on-screen pad | move |
| Click or tap | walk to that place, if nothing has to be pushed |
| Z, R | undo, restart. Both rewind visibly, and a restart can be undone |
| H, N | hint, next move |
| Enter, Esc | go into a temple, return to the map |
| V, M | sculpted or plain picture, sound (off until switched on) |

Progress, settings and the workshop's draft are kept in the browser.

## The picture

The sculpted picture is drawn with WebGL 2 and shows the program at work: running words glow and are clamped together, walls sink when they are no longer STOP, and signs on the floor mark YOU, WIN, DEATH and SINK. Eight places, the light, the stone, the camera and reading aids are set under LOOK.INI. Without WebGL 2 the page shows the plain picture and hides the settings that do not apply.

## Workshop

Game > Workshop draws rooms of up to 20 by 13 tiles, plays them, checks with the solver whether they can be solved, and puts the whole room in a link: `#level=1.<width>.<place>.<name>.<tiles>`, where a number before a tile repeats it.

## Tests

```bash
node test.mjs
```

The suite takes about a minute, because several tests search a room's whole state space. The engine and the solver live in the `shared-code` script block of `index.html`. The tests cover the parser, every property, the turn order and the map's unlock graph, replay a recorded solution for each of the 24 rooms, compare the solver's compact engine with the game's own turn by turn, and send rooms through links and back.

Review hooks: `?room=N` opens room N (13 to 24 are the crypts), `?room=N&moves=RRUL` also plays moves, `?solved=0,1,2` previews a map state without touching saved progress, `?look=plain` or `?look=sculpted` chooses the picture, `?gl=0` acts as a browser without WebGL 2.

## Credit

The idea of pushing rule words around a room comes from Arvi Teikari's Baba Is You. The rooms, language extensions and art are this game's own.
