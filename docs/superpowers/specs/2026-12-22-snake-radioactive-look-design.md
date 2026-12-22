# Snake: the radioactive look

Goal: snakes that look and move like snakes, with a dark comedy streak. They eat
radioactive waste barrels.

## Decisions

- The game stays as it is. The view only gets game states and adds the time between them.
- Plain WebGL2 in one script block (`toxic-view`), so the page still opens from disk and offline.
- Seen from above at a slant of 0.42 rad: enough to see the side of a barrel and into a
  mouth, while walls (0.40 cells high) never hide a cell.
- The flat sprites stay as a second look and as the fallback without WebGL2.
- No sound was added.

## How it works

- **Track** (`trackSync`, `trackPoint` in `shared-code`, tested). Every cell the head has
  been in, in order. The head and tail are drawn at fractional positions on it that chase
  the real ones. Undo is the same track run backwards. The next cell is blended in from
  straight ahead, so a turn starts without a jump.
- **Spine.** Sampled about 13 times per cell on the CPU, put in a float texture, and turned
  into a tube by the vertex shader. A sideways wave tied to the track position gives the slither.
- **Scales.** A staggered diamond grid. Each scale takes the pattern colour at its own centre.
- **Light.** One lamp with a shadow map, the barrel as a point light, and a blurred picture of
  the board from straight above that gives both the contact shadows and the green spill.
  What glows takes little of its own spill, or the pattern washes out.
- **Eating.** The barrel stays until the drawn head reaches it. The next one drops only then.
- **Mutations** follow from the number of barrels eaten alone, never from stored state.
- **Deaths.** The body rolls belly-up while the head stays half turned, so that the crossed-out
  eyes can be seen. Running out of barrels is a win and is not drawn as a death.
- The view draws fewer pixels when frames stay slow.
