# matrix-3way-multiplication: three matrices as glass and light

## Idea

The page asks whether A·B·C is cheaper as one three-way product. The picture at the top
answers it with a bench: a lamp, glass panes for A, B and C, a pane for T = A·B where the
schedule stores it, and a screen D. Every scalar product is one ray. A pane multiplies the
ray by its entry; the screen adds what lands on a cell. The counters in the corner count
multiplications, words written to memory and registers held, with the write model of
section 4, so the picture and the article count the same thing.

## Schedules

- Two products: (A·B)·C. Each entry of A·B is summed in a register and written to T;
  T is read back and multiplied by C. 2N³ multiplications, 2N² writes, 1 register.
- Fused, row in registers: one row of A·B is kept in registers (N of them, plus one for the running sum) and used at once
  against C; T never touches memory. 2N³ multiplications, N² writes, N + 1 registers.
  It is the mirror image of section 4's fused column.
- Fused triple sum: every (i,j,k,l) is one ray through A, B and C: N⁴ rays, 2N⁴
  multiplications, N² writes, 1 register.

The schedule logic is in the shared-code block (`M3Light.plan`) with its own tests; the
counts are checked against section 4's formulas and its instrumented machine.

## Picture

Raw WebGL2: instanced rounded glass boxes, additive ribbon rays, bead and flare sprites,
a mirror pass in the bench top, half-float buffers, bloom and a tonemap that keeps hue.
Names and numbers are drawn on a 2D canvas over it. Brightness is the square root of the
size of the number, scaled per stage; sign is colour (amber/blue, or two other pairs).
The lamp, bench, room and blackboard are decoration and the page says so. The
blackboard only repeats the article's own facts.

## Controls

Schedule, N (2–4), values (integers, reals, nonnegative, sparse, two distinct values),
new matrices, play/step/all rays, speed, repeat, eight ready-made settings, surprise me,
save picture, copy link, plain page. "Light and camera": glow, haze, glass tint, ray
width, mirror, room light, colours, five cameras, zoom, numbers, names, turntable (off).
Hover a cell of D to read its sum, click to pin it and follow its rays. V toggles the
plain page; a button brings the lit picture back.

## Figures

The flat figures of the article (flattenings, grids, ridge and cache charts) are drawn
lit in the same palette and get hover read-outs of the number under the pointer. They
show the same data; the plain look draws them as before.

## Simplified

Light does not multiply and there is no negative light: the rays are a drawing of the
arithmetic, not optics. Registers and memory are the counting model of section 4, not a
real cache. Without WebGL2 or half-float buffers the page opens in the plain look.
