# A112088: a binary tree that grows by its own leaf count

OEIS: https://oeis.org/A112088

Status: done (2026-12-09). The page is [`index.html`](index.html). `node test.mjs` recomputes its numbers from
McRae's formula, builds the trees, checks the listed OEIS terms and three b-file terms, and runs the page against
a stub DOM (about 18 seconds; `--full` also tests primality for every n ≤ 5678, about 30 seconds). The original
brief is kept below under "The brief".

The picture at the top shows the growing tree as a real tree in an orchard at first light: a branch for every edge, a leaf on
every node without a child, an apple at the node with one child, gold for the shoots of the last step. In front stand the trees
of steps 1 to 8 with their leaf counts, in the field one small tree for every n, with an apple wherever T(n−1) is even. Drag to
look round, click a branch for its node and the way to the root, `G` grows the tree from the seed, `N` adds one step, `F` fills
the window, `S` opens the settings, `V` switches to the plain page of charts. The page needs WebGL 2 for the picture and opens as
the plain page without it (`?nogl` and `?look=plain` show that). `test.mjs` also checks that the text and arithmetic of the
sections are unchanged and that every branch, leaf and apple belongs to the node that the page's own `buildTree` and `drawTree`
give it.

## Findings

- **The "leaves" are the nodes with fewer than two children.** The author's drawings count a node with one child
  as a leaf (third drawing: 7 edges, four childless nodes, one node with one child, "5 leafs"). A level-filled
  tree with E edges has floor((E + 3)/2) such nodes, which is McRae's formula. Proved, and the trees are built
  edge by edge for steps 1 to 18 and counted. With the usual leaves (no child) the same rule gives
  2, 3, 4, 6, 9, 14, 21, … = A005428(n+1), the Josephus sequence.
- **Reduction.** T(n) = 5 + a(1) + … + a(n) satisfies T(n) = floor(3·T(n−1)/2), T(0) = 5, and
  a(n) = floor(T(n−1)/2) = T(n) − T(n−1). Proved. T is A381677 (2025), which already says "Cf. A112088 (first
  differences)"; A112088 has no cross-references. Also a(n+1) = floor(3·a(n)/2) + [T(n−1) ≡ 3 mod 4].
- **Constant.** c = 5/3 − (1/9)·Σ b(j)·(2/3)^j, b(j) = parity of T(j);
  c = 1.40863933479136394095533122643205293157904578702539743195602884849550032…; Kotesovec's 67 decimals
  confirmed. a(n) = round(c·(3/2)^n) with |a(n) − c·(3/2)^n| < 1/3, and T(n) = ceiling(3c·(3/2)^n). Proved.
  Neither c, 2c, 3c nor 3c/2 is in the OEIS.
- **Parity of T.** Decides the rounding, whether the tree has a node with one child, the sign of
  a(n) − c·(3/2)^n, and (two bits) a(n) mod 3. Runs of equal parity have length v2(T) or v2(T − 1), so both
  parities occur infinitely often. Proved. Frequency: 2821 odd among T(0..5677) (49.68 %, −0.48 σ), runs and
  3-bit blocks like a fair coin, longest run 12 (at n = 3042). Computed; nothing proved (Mahler's 3/2 problem;
  the orbit of 8 is Antihydra, A386792).
- **Orbits never merge.** x → floor(3x/2) is strictly increasing, hence injective; every integer ≥ 2 lies in
  exactly one orbit, and the orbits start at the numbers ≡ 2 (mod 3). Orbit of 2 = A061418, of 5 = A381677,
  of 8 = A386792; the orbits of 11, 14, 17, 20 are not in the OEIS.
- **Family.** A112088 equals |A333588| for n ≤ 12, A333589 for n ≤ 10, A117590 for n ≤ 6, A002379(n+1) for
  n ≤ 5. A333589 follows the orbit of 11 from n = 5 to n = 40.
- **Residues.** T(n) = 3·a(n) + b(n−1); a(n) mod 3 is 0, 1, 2 according to the last two parities; no term is
  ≡ 1 or 8 (mod 9). Proved.
- **Primes.** a(n) is a (probable) prime for n = 1, 2, 3, 4, 5, 15, 23, 52, 67, 83, 151, 428, 576, 1227, 1267,
  1309, 1701, 4169, 4378 (n ≤ 5678): 19, against Σ 1/ln a(k) = 20.7, or 15.5 after allowing for the factors
  2 and 3. T(n) is prime for 21 values of n ≤ 5678.

Added on 2026-12-09 after an outside review of the page (each item triaged by computation and proof):

- **Powers of 3 remember, powers of 2 predict.** T(m) mod 3^k is fixed, injectively, by the k parities before
  it, so T(m), m ≥ k, takes only 2^k of the 3^k classes (0, 1, 4, 6 mod 9). a(n) mod 3^k is fixed by the kinds
  (exact, up, down) of the k steps before it, via 2·a(n) = 3·a(n−1) + b(n−2) − b(n−1), and takes exactly
  2^(k+1) − 1 classes for n ≥ k + 1 (7 of 9, 15 of 27, 31 of 81). T(n) mod 2^k corresponds one to one to the
  next k parities. Proved; all allowed classes occur for k ≤ 6, every 9-bit string occurs, 1023 of the 10-bit
  ones. Picture: the classes modulo 3, 9, 27, 81 in 3-adic order.
- **First differences.** a(n+1) − a(n) = round((c/2)·(3/2)^n) for n ≥ 1, with the error in one of three bands
  according to the kind of step. Proved. False for second differences (n = 2).
- **Middle third and the edge.** The fractional part of c·(3/2)^n is never in [1/3, 2/3] for n ≥ 1. The gap
  1/3 − |a(n) − c·(3/2)^n| lies between (2/3)^L/9 and (2/3)^L/3, L the length of the run that starts at n.
  Proved. Smallest gap 0.00138 at n = 3042, the start of the longest run.
- **δ against a fair coin.** For coin bits δ follows the Bernoulli convolution with ratio 2/3 and the thirds
  get 1/4, 1/2, 1/4. Observed: 25.8 %, 49.4 %, 24.8 %; chi-square 68.1 on 60 bars. Heuristic.
- **The last level of the tree.** Its filled share is at most x for a share log2(1 + x) of the steps (Weyl),
  not uniform; at most half full: 3321 of 5678 steps, 58.49 % against log2(3/2) = 58.50 %. First digits follow
  Benford. Proved. The tree is complete after steps 1 and 6 only (n ≤ 5678).
- **Other arities.** With d children per node, E → ceiling((2d − 1)·E/d) + 1; a shift makes this a pure
  floor map only for d = 2. Proved.
- **Neighbours and powers.** gcd(x(n), x(n+1)) is x(n)/2 or 1 as x(n) is even or odd, for both T and a.
  Proved. The only perfect powers for n ≤ 5678 are a(6) = 16, a(8) = 36, a(10) = 81 and T(6) = 49.
- **κ near powers of 2.** 2^k − (2/3)^k < κ(2^k) < 2^k < κ(2^k + 1) < 2^k + (2/3)^k. Proved.
- Rejected from the review: that the last level is uniformly filled (the logarithm is); that d-ary trees give
  x → floor((2d − 1)x/d) (only the growth factor is right); that the error band of the first differences is
  (−1/9, 1/6); spikes of the δ histogram at 1/3 and 2/3 (none); the Josephus and base-3/2 guesses (not
  checked, not added). Longest repeated parity block among 5678 bits: 22 (coin: about 24); not added.

## Where the brief was wrong

- "a(n) is the number of leaves": only if a node with one child counts as a leaf.
- "x → floor(3x/2) is injective on evens but two starts can meet": it is injective everywhere; orbits are
  disjoint.
- T and the link to A112088 are already in the OEIS (A381677), though not on the A112088 entry.
- A117590 is not an iteration, so it does not differ from A112088 "only through the starting value and the
  rounding direction".

## Not verified

- Odlyzko and Wilf (1991) is cited from the OEIS entries; the paper itself could not be opened.
- Mahler (1968): the definition and section 1 were read from the scan linked on A061419.
- Indices of primes above n = 2000 are strong probable primes from an offline run (re-checked by `--full`).

## The brief

An investigation page for OEIS **A112088**, "Number of leaf nodes in a binary tree", the oldest of the author's
entries and a relative of [`oeis-a117590`](../oeis-a117590/) (ceiling of 2·(3/2)^(n−1)). This file is the brief.

### Definition

The entry's name is only "Number of leaf nodes in a binary tree." The rule is in the author's note linked from
the entry (`https://oeis.org/A112088/a112088.html`, 2006): grow a binary tree in steps, starting with a root that
has 2 leaves. **At each step add as many edges as there were leaves in the previous step**, filling the tree
level by level from the left, each node taking two children. a(n) is the number of leaves after step n.

Data: 2, 3, 5, 7, 11, 16, 24, 36, 54, 81, 122, 183, 274, 411, 617, 925, 1388, 2082, 3123, 4684, …

Formulas on the entry: `a(1) = 2; a(n) = floor((5 + Σ_{j<n} a(j))/2)` (Graeme McRae, 2006) and
`a(n) ~ c·(3/2)^n` with c = 1.40863933479136394… (Vaclav Kotesovec, 2023). There is a b-file to n = 5678 and a
Ruby and a PARI program. Keywords: easy, nonn.

### What a first computation shows

Put `T(0) = 5` and `T(n) = floor(3·T(n−1)/2)`: 5, 7, 10, 15, 22, 33, 49, 73, 109, 163, 244, … Then
`a(n) = floor(T(n−1)/2)` for the first 14 terms, and T(n) = 5 + a(1) + … + a(n). So the sequence is the
floor-3/2 iteration started at 5, halved. (Checked on 14 terms only; prove it from McRae's formula.)

The first five terms are the primes 2, 3, 5, 7, 11, like several of the author's other entries (A117590,
A333588, A333589, A123015, A334041).

### Hypotheses (not checked)

1. The tree rule and McRae's formula are the same thing: adding e edges to a level-filled binary tree changes
   the leaf count by ceil(e/2) or floor(e/2) depending on whether the last parent is half filled. Work out the
   exact rule and prove the formula from the tree.
2. T is an orbit of the map x → floor(3x/2), the same map as A061418 (start 2) and the Josephus-type sequences
   of Odlyzko and Wilf. The constant c is (1/3)·K(5)-like: a limit of T(n)·(2/3)^n. Identify T and c in the OEIS
   (search 5, 7, 10, 15, 22, 33, 49 and the digits of c and of 2c, 3c, 3c/2 …).
3. The parity of T(n) is the "bit in every term", as on the A117590 page. It decides the rounding at each step
   and looks random; nothing is proved about its frequency (this is the 3x/2 problem, related to Mahler's
   Z-numbers and to the distribution of (3/2)^n modulo 1).
4. a(n) differs from A117590(n) and from the other 3/2 sequences only through the starting value and the
   rounding direction; a table of who equals whom, and from which index they part, is worth making.
5. The run of primes at the start (2, 3, 5, 7, 11) is a coincidence of small numbers; count the primes among the
   first few thousand terms against the prime number theorem's expectation.

### Questions to answer

- Prove the reduction to T and state it as a formula line for the entry. Is T already an entry? Is the
  constant?
- Give the exact tree rule, and draw the tree: the first eight or so steps as real pictures, new edges
  highlighted, leaves marked. Check the leaf counts of the drawn trees against the sequence in `test.mjs`.
- Compute c to many digits from the b-file range (BigInt), and say what is known about such constants (not known
  to be irrational; cite Odlyzko–Wilf, "Functional iteration and the Josephus problem", 1991, after checking it).
- The parity sequence of T: frequency of odd terms, run lengths, block frequencies, against a fair coin, for a
  few thousand terms. Label clearly as computed, with no proof available.
- The same map from other starts: which starting values give which constants, and do orbits merge? (x → floor(3x/2)
  is injective on evens but two starts can meet.) Where do A061418, A070885, A083286 and the author's own
  A117590 and A333588 sit?
- a(n) modulo small numbers, and the primes among the terms.
- Verdict: what is the entry's own contribution (the tree), and what is the known 3/2 iteration?

### Pictures to try

- **The growing tree**, step by step, with a step selector or a slider (no animation that runs by itself is
  needed; a slider is enough). New edges in one colour, leaves as dots, the count beside it.
- a(n)·(2/3)^n against n, converging to c, with the rounding bit as colour: each odd T pushes the ratio down.
- The parity bits of T as a mosaic, and as a walk (+1 for odd, −1 for even).
- T(n) in binary as rows of cells (a triangle that widens by log2(3/2) bits per row): the floor is a shift with
  the last bit dropped.
- A comparison strip of the 3/2 family: A112088, A117590, A333588 (absolute values), A061418, aligned, with the
  first index where each pair differs.

The page computes with BigInt throughout; a few thousand terms are enough and instant. There is no prime sieve
here, so the "Primes below" selector of the template becomes a "Terms" selector.

### Done when

The tree is drawn and matches the sequence, the reduction to the floor-3/2 iteration is proved, T and c are
identified in the OEIS or stated as new, the parity statistics are reported honestly as computed, and the page
says which part is the author's tree and which part is the known 3/2 problem.

### How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A112088&fmt=json` gives the name, data, comments,
  formulas and cross-references. Check your own implementation against the listed terms before anything else.
- Search the OEIS for every derived sequence you find (positions, differences, counts). Say on the page what the
  entry already cross-references, and check that claim against the fetched entry.
- Label every statement as proved, computed (say up to which n) or heuristic. No sales pitch: if the sequence is
  a known object in disguise, say that first.
- Numbers above 2^53 need BigInt. Far-out terms can come from an offline run; mark them on the page (†) and let
  `test.mjs` re-check a neighbourhood. The C compiler on this Mac needs
  `-isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk`.

#### Page structure

Copy the structure of [`oeis-a345366/index.html`](../oeis-a345366/index.html) (the most compact of the family):

1. `<header>`: title, authorship line with OEIS links, the definition in a `<pre>`, one paragraph on the status
   labels, and the "Primes below" selector with a status line.
2. **"Four pictures"**: a `.views` grid of four square canvases, each with a title (`.vt`) and a caption, and a
   small `.controls` row. This comes before any mathematics. Captions say what is seen, in plain words.
3. **"In short"**: a numbered list, each item with a `.st.proved` / `.st.computed` / `.st.conj` tag, then a
   one-paragraph verdict.
4. Numbered sections `01 / …`, each with its plot, a table where numbers matter, and a line of computed text
   filled in by JavaScript (`id="…Line"`).
5. A last section with proposed lines for the OEIS entry.

Code layout: `<script id="shared-code">` holds the pure logic (sieve, collector, models, OEIS data) and is loaded
by `test.mjs` through `vm`; a second `<script>` holds rendering. URL parameters `?limit=…` and `?sync` (finish
before the first paint) must work: the hidden Browser pane and headless screenshots need `?sync`.

#### Visualizations

- Reuse `chart(id,o)` (returns `{g,X,Y,l,rr,t,b,done}`) and `sq(id)` (a cleared square canvas, HiDPI backing
  store) from the sibling page. Size the backing store in device pixels; the owner is on a retina display.
- The four opening pictures should each show a different thing: the OEIS plot, a normalised version that turns
  the structure into level rows or a few lines, a mosaic or return map, and one polar/spiral view when an angle
  is natural (a value divided by its modulus is an angle). If a plot is a sawtooth, wrap it: value/modulus as a
  fraction of a turn joins the teeth into one spiral (see section 07 of `oeis-a347342`).
- Colour by the hidden variable (the prime gap, the branch, the modulus), with a legend that follows the colour
  mode. Offer one or two selectors (number of terms, colour, radius law), not more.
- When points fall into rows or arms, explain why next to the picture, and add a colour mode that makes the
  explanation visible (one colour per row).
- Check for overlapping labels and missing margins, at 1300 px and at 375 px
  (`scrollWidth` against `documentElement.clientWidth`). Label curves inside the plot on a dark backing.
- No auto-rotation, no game mechanics.

#### Tooltips

Every plot gets a hover tooltip. Copy the helper block from `oeis-a345366/index.html`: the CSS for `.mark` and
`.tip`, then `HOVER`, `setupHover()`, `nearPoint(lo,hi,xy,html)`, `tipRow(label,value,note)` and `tipBox(rows)`.
`setupHover()` is called once before `start()`; it appends one ring and one box to `document.body`, so no canvas
needs a wrapper.

- Each draw function ends by registering `HOVER.<canvas id> = (px,py) => ({x,y,html}) | null`, in canvas CSS
  pixels. For point plots use `nearPoint`; for mosaics, heat maps and bars compute the cell from the pixel.
- A tooltip answers "which term is this and what is it made of": n, the primes involved, the gap, the hidden
  variable, the term, and the ratio that the plot shows. Use a real minus sign (−).
- Hover only what is drawn: if a plot thins its points, keep the list of drawn indices and search that.
- If a draw function reuses one `let c` for several charts, capture `c.X` and `c.Y` in a block
  (`{const X=c.X,Y=c.Y;HOVER.v1=…}`), otherwise the first plot's tooltip uses the last plot's scale.
- Never give `nearPoint` an open-ended upper bound; it loops over the whole range on every pointer move.
- Test in the browser by dispatching `pointermove` events over a grid of positions on every canvas and reading
  the box text; a tooltip must appear on each plot.

#### Tests and delivery

- `test.mjs` recomputes every number quoted on the page with independent code, checks the listed OEIS terms, and
  asserts static page text with a `quoted('…')` helper. `node test.mjs` must pass.
- Verify in the Browser pane (`.claude/launch.json` config `static-auto`, URL with `?limit=…&sync`), then in
  headless Firefox:
  `/Applications/Firefox.app/Contents/MacOS/firefox --headless --no-remote -profile <dir> --window-size=1300,4200 --screenshot out.png URL`.
- Repository rules (`AGENTS.md`): `<meta name="description">` of at most about 160 characters, `screenshot1.jpg`,
  a `math` tag in `gallery-tags.yaml`, a line in the root `README.md`, `python3 build_gallery.py`, browser check
  before committing. Replace this brief with a README of the findings, keeping the brief below it.
- Link the sibling pages both ways where a result connects them.
