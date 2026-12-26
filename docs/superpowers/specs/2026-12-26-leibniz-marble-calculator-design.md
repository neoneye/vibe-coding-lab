# Leibniz's marble calculator: design

**Intent.** `leibniz-marble-calculator/index.html`: the binary calculating machine with
marbles that Leibniz described on 15 March 1679 and, as far as is known, never built. The
page builds it and lets it multiply, add and subtract. Nothing but the marbles works out the
answer: it is read from where they lie. Not a game.

**Mechanism.** A box with eight holes (open 1, shut 0) slides over twelve or sixteen sloping
channels. A rocking comb lets one marble go from each open hole. At the foot of each channel
is a gate: a seat above a hole, and a bent catch on a pin. The finger of the catch points
straight at the resting marble, so its weight cannot turn the catch. A second marble rolls
over the first, treads on the paddle and turns the finger away. The first falls through the
hole, the second rolls into the next channel, and a weight closes the catch. The fallen
marbles roll over a lower board into a drawer with a ruler: one marble for each carry.

**Physics** (`shared-code`, classes `Board` and `Machine`, no browser). Discs of 12 mm on a
board of 10 degrees, 2000 steps a second, pushed apart by impulses. 5/7 of the acceleration,
because they roll. The magazines, the lower board and the drawer are simpler. No randomness:
the same start gives the same run.

**What the simulation says.** The order of the rows makes no difference. Haste does: each
carry holds the catch open for about 0.15 s, and a third marble in that time falls through.
Of 20 long multiplications all were right at 9 to 20 degrees of slope and up to 1 degree of
side lean; at 2 degrees of lean 5 (right) and 8 (left) were right, at 8 degrees of slope 12.
With the marbles let go up to 0.5 mm off centre, one row in 1199 went wrong.

**Sources and guesses.** Sourced: the box, the holes, the shift, the channels, "two leave
together, one stays", 93 x 14, the five numbers, the dots for carries, complements on paper.
Read through Serra (2010), Computerwoche (1979) and Stein and Kopp (2006); the Latin was not
seen. Worked out here: the gate, the comb, the drawer that counts, all sizes, subtracting
with marbles, the room. The second marble freeing the first is also how Mackensen's model of
1971 works. His text may mean carrying as a separate movement; here it happens while the rows
fall. No division with marbles, because the sources describe the machine for multiplying.

**Picture.** Three.js, drawn only while something moves. `V` shows the same machine as a flat
drawing, which is also what appears when three.js cannot be loaded.

**Traps.**
- The gate was tuned by hand. A lighter catch, a wider channel or a lower step brings back
  third marbles that fall through, or a second marble that balances on the first. Change
  `SHAPE` only with the tests running.
- Count the drawer when all is at rest. The marbles on the lower board once jammed two abreast
  while the total was still right.
- A new `Machine` must place its marbles itself. It is drawn before its first step.
- In "Follow a carry" the eye goes with one run of carries. The latest carry anywhere is often
  another one.
