# Von Neumann's self-reproducing automaton: design

**Intent.** `self-reproducing-automaton/index.html`: a machine that builds a copy of itself,
with its description, in the unmodified 29-state rule von Neumann left unfinished. The page
opens in the middle of a construction. Two more tabs teach the rule in six small benches, and
build whatever the visitor draws. Not a game.

**What was reached.** Self-reproduction in full: the child has the same 2,801 cells and the
same 2,155 bits as its parent had at birth, the parent can be taken away, and grandchild and
great-grandchild come out in the same state, moving pulses included. It is a loop with its
description on board. It is not a universal constructor, and the page says so.

**The machine** (`shared-code`, `VN.tape`, `VN.body`). A closed ordinary wire as long, in
steps, as the tape (2,155), tapped by one confluent cell. A distributor feeds twelve bands,
six rows high, each with an ordinary and a special arm. All arms get the same bits.

- A special cell written by the ordinary arm dies at its own next pulse, and the other way
  round. So one stream can steer both arms. `joint()` plans it.
- Four bumps in the ordinary wire make it lag by eight steps. Without them pulses leak through
  the confluent cells at the far end.
- The special arms cut the distributor. From then on a single wire winds through all bands,
  and that wire is the child's loop. Commands travel along it to its tip, and the train
  behind them fills it. Copying needs no mechanism of its own.
- The cut leaves 24 holes, so every machine has one child. The colony is a line.

**The drawing arm** (`VN.compile`). Two wires, two trains. The table `ARM` holds one train per
kind of cell. Rows are filled from the far end, from the top down.

**How the trains were found.** An A* search that ran the rule in a small window, with goals
that allow no stray pulse. The 319 bits for the far end (`FAN`) were found the same way and then
shortened by deleting pauses while the result stayed right.

**Tests.** The fast step against a second, slow version of the rule written from the words;
birth codes, kills, delays, addresses; 60 random drawings built cell for cell; replication
over four machines with the first one removed; inherited bits; the stage times shown on the
page. A few seconds in all.

**Sources and guesses.** Rule: Wikipedia, Rule Table Repository, Golly's `jvnalgo.cpp` for the
awkward cases. History: Burks's edition and his 1969 report, Pesavento 1995, the Hixon lecture
page. The table of other machines is Wikipedia's. The machine and the arm are new. The survey
of all 2,155 single-bit errors was run once, outside the page; two of its cases are tests.

**Picture.** One WebGL2 pass over a texture with the states, one for the glow from mip levels.
Ordinary wire is copper, special wire a pair of plum rails, confluent cells cut stones, unborn
cells buds that show the bits they have received. Up to 60 steps a second the pulses glide
between cells, which the rule does not do; the page says so. `V` shows flat states with arrows.

**Traps.**
- Damage and flipped bits are a list of (step, cell, state) and are replayed, so going back in
  time, undoing and sharing a link all work. A checkpoint is always taken before the edits.
- A machine is judged two steps after its birth is due, against the plan, not when it looks done.
- After a failed birth the views stay with the last good parent.
