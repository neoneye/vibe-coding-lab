# Turing machine: brass clockwork

One page, `turing-machine/index.html`. The engine (`TM`) runs any single-tape program and is
kept apart from everything that draws. `TMX` holds the additions that need no browser.

## The machine on the table

The mechanism is invented for the page, and the page says so. One turn of the main shaft is one
step. The phase `u` (0 to 1) gives every part its place through `TMX.pose()`; the engine takes
the step when the turn is complete, so the drawing never runs ahead of the numbers.

- Tape: wheels with one face per symbol and a snail cam whose step is the symbol.
- Read: a feeler drops on the snail; its depth sets the column carriage.
- Look up: row bar (state) and column (symbol) surround one plate, the rule. Three pin lengths
  go through three cables: orange for the symbol, green for the move, blue for the next state.
- Write: a rack wipes the wheel to blank and rolls it to the new symbol.
- Move: a claw goes out and back every turn and grips on one of the two ways.
- State: jaws take the row bar to the next state.

The four cam outlines are calculated from these motions. The tests check the contact and that
the parts keep out of each other's way.

Above 12 steps a second the machine shows samples of the run, and says so. The endless supply of
tape wheels is an assumption that cannot be built.

## Renderer

WebGL2 without a library: instanced meshes, 4x MSAA in half-float, one shadow map, a depth map
from above for soft occlusion, a mirrored pass for the table, bloom. The room is out of focus,
so it is drawn at a third of the size and only when the camera moves. Resolution follows the
frame time. Nothing is drawn at rest. Without WebGL2 the plain drawing is shown; it is also on `V`.

## Pictures of runs

`TMX.paint` is a generator, so 47 million steps do not block the page. Rows are spaced evenly,
closer at the start, or one per newly reached cell. The last one shows the shape of a busy beaver.

## Decisions

- Opens at one step a second with a counter that never halts, unless an address asks for a program.
- Silent until Sound is pressed. No turning by itself; the turntable is a switch.
- Six states: the record holder and Antihydra are in the list; BB(6) is unknown. Source: the
  bbchallenge wiki.
- Rule 90 and rule 110 are run by a zigzag machine, checked against a direct automaton.
