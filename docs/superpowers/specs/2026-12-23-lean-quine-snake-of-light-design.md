# A quine in Lean: the program as a snake of light

**Idea.** The old picture of self-reference is a snake that holds its own tail. Here the snake is the program: one character on each scale, `def` behind the head, the last newline at the tip of the tail. A run writes the output as light onto the same scales. If everything matches, the snake holds its tail; at the first difference the letters turn red and the ring opens.

**What the picture shows.** `LeanTrace` (in the shared-code block) evaluates the same slice of Lean as the interpreter, but every character remembers the place it was copied from and the expression that printed it. Each printed character is one thread: place of origin, expression, place in the output. In the two-line quine 72 characters copy themselves, 90 lead to such a character in one or two steps, and 6 are made by functions.

**What can be played with.** Run, step, scrub; the three quines; the breaks and Repair; change one letter; run what was printed; follow one character home; show one piece only; four cameras; 20 settings, eight ready-made looks; picture and link. Below, in the text: shells for the regress, tiles for `String.quote` with your own text, and the snake again beside the editor.

**What stays.** The text, the interpreter and its answers. `test.mjs` compares the answers for 4000 programs with a recorded digest, and `LeanTrace` with `LeanQuine` for 3000 changed programs (output, pieces, errors). `V` shows the plain text page; it is also the fallback without WebGL 2.

**Drawing.** WebGL 2, no library. The path of the body is a 1024 x 2 float texture; body, letters, threads and flying letters read their places from it, so they stay joined when the ring opens or crawls. Letters are distance fields drawn once from the system's monospace font. One lamp with a shadow map, a mirrored half-size pass for the wet floor, a small top view that carries the letters' light onto floor and scales. The clock is the only state of a run, so any moment can be drawn again. Nothing is drawn while nothing moves.

**Simplified.** The order of the lights is the order of the output; Lean builds the whole string before printing it. The snake shows the first 480 characters of a program. Skins, floors and lamp measure nothing.
