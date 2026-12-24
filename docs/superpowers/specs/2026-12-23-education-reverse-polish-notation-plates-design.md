# Reverse Polish notation: the desk machine

The page teaches RPN in eight levels with exercises. A desk calculator without an equals key stands at the top, and the same objects appear in the figures of the lessons.

## What is shown

- **The stack is a pile of plates** in a spring-loaded dispenser, as in a canteen. The spring gives way by one plate per plate, so the top stays within reach. Small figures on the frame light up with the depth.
- **Every plate has its syntax tree**, hanging from a rail. An operator lifts its plates off, they become one, and its disc takes their trees as branches. Colours are the same everywhere: blue numbers, violet variables, orange operators.
- **The jar** collects the parentheses that ordinary notation needs for what is on the stack.
- **The walk** round a tree passes each operator three times. Written down on the first pass it is prefix, on the second infix, on the third postfix.

## What can be done

Press keys or type, step, play, type RPN or infix, set variables, drag a number disc or click it, ask for the order with the fewest plates, a random formula, a walk. `swap`, `dup`, `drop` and ENTER without a number rewrite the row of tokens, so the row is always plain RPN. Every example and exercise has "On the machine".

## How it works

- `RPN` in the shared code is the calculator. `RPNDesk` beside it holds keys, layout, walk, fewest plates and random formulas, and gets every value from `RPN`.
- `test.mjs` runs both test sets and compares hashes of 44 682 steps of answers and of all lesson texts with recorded ones. A change to either on purpose needs new hashes there.
- `DeskGL` is a small WebGL 2 renderer: rounded boxes, discs, bent wire and a coil, all instanced. In motion the lamp is nine points with a shadow map each, and the sky sixteen directions; at rest up to 56 samples are averaged and drawing stops. Shadows are cast by coarser meshes. The resolution follows the frame rate.
- `DeskRig` places things for wide, tall and figure shapes. The lessons share a second renderer whose pictures are copied into 2D canvases, one at a time and only when visible.
- Without WebGL 2 or float targets, and with `V`, the page shows flat cards and trees.

## Made up or simplified

The machine and its name are inventions. Spring bounce, sway and pace are for the eye; the trees are drawn, not balanced. The page says so under the machine.

## Address

`?rpn=` tokens, `vars=`, `step=`, `look=key:value,…`, `?plain`, `#1`…`#8`, `#play`.
