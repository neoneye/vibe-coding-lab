# Ludgate's Analytical Machine: design

**Intent.** `ludgate-analytical-machine/index.html`: a working reconstruction of the
programmable computer that Percy Ludgate, a clerk in Dublin, published in 1909 and never
built. The visitor sees one idea first: 8 × 9 is two lengths, 3 and 14, laid end to end,
and they land on the blade for 72.

**The mechanism is the computation** (`shared-code`, object `LAM`, no browser). A digit is
a rod that stands out 1 to 10 units. It stops a slide by a stair with ten risers, so the
slide runs as far as the index number. The index moves as far as the multiplier's number.
The division where the slide lands picks a blade, the blade is up for as many units of time
as the units figure, then as the tens figure, and the wheels turn meanwhile. A carry waits
one unit and is passed on in the next, while the adding goes on. Nothing multiplies behind
the scenes. The check line under the controls uses ordinary arithmetic, and only compares.

**Four tabs.** Multiply (his own example is the default). Divide by his series, with the
number of right figures after each term. Formula-paper: a row of 34 places with four
addresses, punched by clicking. The index table: two rulers, all pairs of digits, sliders
for a table of one's own, a slide rule and Napier's rods for comparison. "Break something"
bends a slide, takes out a blade or loses a carry.

**Sourced.** The paper of 1909 (read in full), *Engineering* of 20 August 1909 with the only
known drawing, his article of 1914, the Dictionary of Irish Biography, David McQuillan on
feasibility, Andries de Man on later tables. The Trinity College Dublin collection did not
answer, and the review in *Nature* was not read.

**Guessed.** Every shape and position. The stairs (Ludgate gives the "ordinals" but not the
mechanism; they are the ranks of the index numbers, which is what a stair needs). The bars to
the mill, 44 wheels, nines' complements, the way of carrying, which hole means what, and
winding back to a marked row. The page does the decimal point by plain arithmetic. The split
into 64 and 128 shuttles and binary addresses follow McQuillan. The room is imagined.

**A result nobody put in.** Ludgate believed his numbers the smallest possible. Trying every
table shows that the digits 1 to 9 fit in 0 to 28 (his go to 33), and in nothing smaller. The
page and `test.mjs` both run that search, 232 million placings. With zero counted, the longest
run can be 41 instead of 50; that search was done once in a C program and is not in the tests,
which only check that the table of 41 works.

**Division is slower than he says.** At his own speeds the straightforward series takes
longer than his 1½ minutes. The page says so.

**Picture.** Three.js. One unit is ⅛ inch, after *Engineering*, and the layout goes into his
26 × 24 × 20 inches. Metal and wood are formulas, no image files. The room is a scene of its
own, drawn small and blurred behind the machine. The plain view (`V`) is a canvas drawing
after the diagram of 1909.

**Traps.**
- The last tick of a run takes no time, so going to the end must tick until it is done, or
  the last number is not printed.
- `instanceColor` is null until a colour is set.
- The brushed-metal noise must be much finer than the parts, or brass looks like wood.
- The test suite takes about 30 seconds of processor time, nearly all in the search.
