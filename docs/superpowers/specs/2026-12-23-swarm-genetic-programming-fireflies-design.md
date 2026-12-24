# Swarm Genetic Programming: fireflies in a lit maze

## Goal
A visitor sees at once that a swarm is moving through a maze, that every member runs the
same small program, and that the program was bred. The language and the engine in `rust/`
are fixed: they decide what a program does.

## Two engines
- `rust/` -> `swarm_wasm.js`: the engine of the ten courses. It also gives the second
  opinion on every program that enters the library for those courses.
- `arena/` -> `swarm_arena_wasm.js`: compiles the same source files and replaces only the
  course table, the interpreter's outer loop (to record a trace) and the breeder's settings.
  It adds nine arenas, one the visitor draws, six goals, a trace of every instruction, the
  family tree and exams. `test.mjs` compares both engines tick for tick on the ten courses.

Breeding runs in a worker. Without a worker the page breeds in 12 ms slices.

## Picture
- Raw WebGL2. The creatures are the main light: a light map in the plane of the maze with
  soft shadows from a distance field of the walls, plus moon, mist, bloom and trails.
- Four places share one renderer: garden, reef, tomb, circuit board.
- A creature moves one cell per tick. It is drawn on a curve through the middles of its
  steps, about one tick late; paused, it stands exactly on its cell.
- The strip under the maze shows the watched creature's program; a line lights up when it is
  executed, taken from the trace.
- `V` shows the plain grid. It is also what remains without WebGL2 or half-float targets.
- The resolution follows the frame rate (0.5 to 1). A paused page stops drawing.

## Rules
- Choosing an arena runs the library's best program for it, else the hand-written one, and
  says which.
- Changing a built-in arena makes a copy, "Your arena". The link holds map, program and look.
- A saved library that cannot be read is kept under `swarm-gp-library-unreadable`.

## Sourced, simplified, guessed
- Exact: programs, moves, marks, messages, fitness, family tree.
- Measured: the notes on how far evolution gets, from three seeds of up to 25 s in the arenas
  after the tenth.
- Scenery: the animals and their light, which no creature can sense.
