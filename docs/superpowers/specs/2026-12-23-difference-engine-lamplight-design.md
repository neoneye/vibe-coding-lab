# Difference engine: rooms, light and the carry you can follow

One page, four tabs: the method on paper, the 1832 fragment, Engine No. 2 and an imagined
No. 3. The page opens on the fragment; `?v=1` to `?v=4` choose a tab.

## Two pictures
- **Lit** (default): the machines stand in Clement's workshop, Babbage's drawing-room, the
  recess of the 1862 exhibition or a museum hall. **Plain** (`V`, `?look=plain`): a dark studio,
  and tab 1 as a flat drawing. Without half-float render targets the page is plain and hides the
  controls that need the rooms.
- A room is modelled once, photographed into a cube map, put out of focus, and drawn on a box at
  its true distance. The same cube gives the reflections. Bench, props and floor are real geometry.
- Drawn in full range, then bloom, tone curve and vignette (`POST`). At rest the path tracer takes
  over with the same lamps, room, candles and a thin lens.
- Nothing is drawn while nothing changes, so candles and dust move only with the machine.

## The carry as light
- `WAVE` (tested) knows when each wheel is reached: `light`, `longest`, `front`, `warp`, `ahead`.
- *Follow a carry* looks up to 40 turns ahead, makes those turns, then plays the turn with the
  longest carry on a clock that slows down while the carry climbs. The camera follows smoothly.
- *Take out* removes one carry part (`eng.fault`); a line under the columns compares the table
  with f(x). *Hold at* stops a turn anywhere.

## Metal, paper, ink
- `weather()` in the metal shader: tarnish, verdigris on copper alloys or rust on steel, oil, dust.
  The drawn and the traced picture share the code. At the plain values it does nothing.
- The printer: type wheels with reversed figures, inking roller, paper roll, paper copy, plaster
  tray. All read the lines the engine printed. Ink dries line by line.

## Settings
- `LOOK.SPEC` (tested) lists every setting with default and range. Saved in the browser, packed
  into `?look=`, and used by the scenes and *Surprise me*.

## Sourced and guessed
- From *Passages from the Life of a Philosopher*: the drawing-room and the Silver Lady, the size
  and surroundings of the recess of 1862, about £17,000, the 1831 specimen in coloured inks.
- Guessed: how the rooms look, everything on the benches, the shapes and drive of the printer.
  The Silver Lady stood in the next room. No. 2 would not fit the recess, which is made larger.
  The glow is an aid to the eye.
