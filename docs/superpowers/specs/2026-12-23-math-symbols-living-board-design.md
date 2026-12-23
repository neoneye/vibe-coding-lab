# Math symbols: the living board

Goal: learn 292 maths symbols by heart. Clarity comes first; pictures are there to be remembered.

## Parts

- **The board** (`#board`) shows one thing at a time: a symbol as a large letter with its meaning as
  a moving scene, a question, the handwriting, a drawing box, a formula or the map.
- **Three materials**: blackboard, parchment and neon, in one WebGL 2 fragment shader. A 2D canvas
  holds the drawing; the shader turns it into chalk, ink or glass tube. The big letter is a distance
  field, so it can have relief, gold and a tube. Plain draws the same layer on a flat canvas. It is
  also what a browser without WebGL 2 gets. `V` switches.
- **Scenes** (`SCENES`): one function per symbol, `draw(pen, time)`, in a box of 160 x 100 units.
  They only use `Pen`, so the cards, the board and the tests share them. Most have one number the
  visitor can hold with a slider. A scene computes its picture from the real formula, or its caption
  says that it does not.
- **Handwriting** (`STROKES`): 120 symbols as strokes. The check compares point clouds, scaled to
  the same size. It ignores order and direction, and compares with all 120, so a well-drawn wrong
  symbol is refused.
- **Formulas**: 30, in a small subset of LaTeX that becomes MathML. `\p{k}{...}` marks a piece.
- **Map**: a layout by springs, then boxes pushed apart in pixels until no label covers another.
- **Today**: spaced repetition in seven boxes (0, 1, 3, 7, 16, 35 and 90 days). A miss comes back in
  two minutes. Answers given before the due time do not move a symbol up.

## Storage

`math-symbols.v1` holds the answers: `groups`, `nm`, `fd`, `ty`, plus `dr`, `srs` and `day`. A
history without boxes gets them from its streaks, at most box 3. `math-symbols.look.v1` holds the
settings. Addresses: `?look=neon#chart/nabla`, `#formulas/basel`.

## Sourced and not

First uses of symbols are from Jeff Miller's pages at MacTutor. Uses, readings, formulas and hooks
are general knowledge. There is no official stroke order. The waiting times are a common choice.

## Rules kept

- Nothing moves when paused, off screen or hidden; the map repaints only when something changes.
- Reduced motion starts paused. Speech only on request.
- Text that must be read is HTML or at least 12 px on the board (9.5 px on a phone).
- `node math-symbols/test.mjs` draws every scene at many moments and at both ends of its number.
