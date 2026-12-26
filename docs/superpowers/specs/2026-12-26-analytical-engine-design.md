# The Analytical Engine

Folder: `analytical-engine/`. Sister of `difference-engine/`.

## Intent

Babbage's general computer was never built. The page runs it wheel by wheel on the program
Ada Lovelace published in 1843, and lets a visitor follow a number from the store to the
mill and back. A second tab compares the anticipating carriage with a slow one. It is not
a game: nothing is scored.

## Mechanism

- A number is an array of figure wheels with a sign wheel on top. Reading a column empties
  it. The number goes back in the same turn unless the variable card says otherwise.
- One turn of the machine is one row of studs on the barrel. There are 37 rows and 35
  levers, in the table `AE.V`. The studs in 3D and in the plain drawing come from it, and a
  test compares them with what each turn did.
- A turn is 15 units, or 20 with carriage; a unit is 0.157 s. `AE.place` says where any wheel
  stands at any moment of a turn, so the picture can be held part-way.
- Multiplying: nine multiples by repeated addition, then one of them for each figure, with a
  step. Dividing: two leading figures are compared with those of the multiples, and the
  divisor is added back when the guess was one too large.
- Fixed point in the middle of the column. Results are cut off, not rounded.
- Beside the wheels the same operations are done with whole numbers and with fractions. They
  only check and label; they never feed the wheels.

## Results worth knowing

- Note G with operation 4 put right gives +1/30 on V24, as the table is printed. The number is
  −1/30. She says that signs are left out.
- With operation 4 as printed the result is −139/630. The −25621/630 found elsewhere could
  not be reproduced.
- With V11 set to 0 after operation 21, as its column shows, the result is −17/90.
- 9, 14 and 25 operation cards for n = 1, 2 and more, as she states. The upper indices agree
  with the table.

## Sourced and guessed

Sourced: plan of the axes (General Plan 25, read off by eye), sizes, length of a turn, order of
the steps, parts of the carriage (Bromley 1982); Lovelace's table (checked against the 1843
print); numbers of figures and columns, which differ between sources and are listed on the
page. Ours: numbering of rows and levers, holes in the cards, the three cards that turn the
chain, the framework, the control work, the place of the card chains, the hall.

## Picture

three.js with instancing. Every turning part gets its angle, shift and light from instance
attributes, so a frame changes numbers and no matrices. Blue is the first number, red the
second, gold the result. Drawn only when something changed. `V` shows the same state as flat
drawings: columns, unrolled barrel, cards, plan.

## Traps

- The figures beside the reading line are drawn faint. In full ink a column reads as 098.
- The light of the numbers grows with the distance of the camera (`FAR`), or it is lost in the
  brass in the whole view.
- The plates in the mill use a material without reflections. With them they turn pale blue.
- A missing short wire is often harmless, and a later wrong carriage can cancel it. The
  page names a cage where it shows.
- The panel shows a column as it stood before the turn while the wheels still move.
