# oeis-a123015

An investigation page for OEIS **A123015**: a binary tree in which a node grows to label 3 and then takes two
children, one per step; a(n) is the sum of the labels. Open `index.html`. A sister of
[`oeis-a112088`](../oeis-a112088/).

## The picture

At the top the tree stands as a red coral on the sea floor: one knob per node, one twig per parent and child. A new
node is gold with open arms, a node with label 2 orange, a full-grown one red; only the red ones branch. In front
stand the corals of steps 0 to 8 with their label sums 1, 2, 3, 4, 6, 8, 10, 13, 17.

- **Views**: the reef, the first steps, one coral (up to step 40, 4,671 nodes), taken apart (the corals of steps n−3
  and n−4 and one loose node, which is the recurrence), four rules side by side.
- **Controls**: scene, step, colour, shape, label limit, children, and *Grow it*, *Take apart*, *From above*, *Save
  picture*, *Copy link*, *Full window*, *Settings*. Point at a knob for its facts, click it for a card.
- **What is exact**: in the dome and the first sea fan the distance from the root is the step of birth, in the second
  sea fan the level. Directions of the branches, bends, water, light, sand, weed and fish are scenery.
- **Plain page**: `V` or the button gives the page of charts alone, and `?look=plain` opens it. It also opens by
  itself without WebGL 2.

## Findings

- **The rule is about ages** (proved from the Ruby program in the entry). A node born at step b has label 1, 2, 3
  at steps b, b+1, b+2, gets its children at steps b+3 and b+4, then never changes. The nine drawings in the
  entry are reproduced. No node shields another; the only ambiguity in the words is whether a node gets a child
  in the step in which it reaches 3 (it does not).
- **Recurrence and generating function** (proved): the tree at step n is a root over the trees of steps n−3 and
  n−4, so a(n) = a(n−3) + a(n−4) + 3 and A(x) = (1 + x + x²)/((1 − x)(1 − x³ − x⁴)). Also
  a(n) = N(n) + N(n−1) + N(n−2) with N = A123552 (nodes), and N is the partial sums of B = A017817 (births).
- **Companion counts**: labels 1, 2, 3 are B(n), B(n−1), N(n−2); nodes with 0, 1, 2 children are A079398(n+1),
  B(n−3), N(n−4); a(n) − a(n−1) is the number of leaves. The height is floor(n/3).
- **Constant**: r = 1.2207440846… (A060007, root of x⁴ = x + 1), a(n) = C·rⁿ − 3 + oscillation,
  C = (151 + 250r + 237r² + 176r³)/283 = 3.99131308824329973438…, a root of 283x⁴ − 1132x³ + 10x² − x + 1.
  The complex roots have modulus 1.0633 > 1, so the oscillation grows: a(n) is the nearest integer to C·rⁿ − 3
  for n ≤ 16 only, and never for 83 ≤ n ≤ 1000 (computed). a(n+1)/a(n) → r with damping 0.8711 per step and
  period 3.478 steps.
- **Shape**: level d holds C(d,0) + … + C(d, n−3d) nodes and is full exactly when d ≤ n/4 (proved). Most nodes
  lie near level 0.2898·n, 0.2898… = r³/(4r³ − 1) (computed; mean = 0.2898·n − 1.292, variance ≈ 0.00603·n + 2.1).
  The widest level is floor(2n/7) for n ≤ 30 and not at n = 31.
- **Variants**: label limit 1, 2, 3 with two children give Fibonacci, Padovan and this entry; Narayana's cows
  need limit 3 and unlimited children. A table of twelve rules with their OEIS entries is on the page.

Statements of the brief that were wrong are listed in section 08 of the page: the height does not share the
recurrence; the other roots are not all complex and "C·rⁿ − 3" is not a closed form; Narayana's cows are not the
three-children variant; the rule's ambiguity is not about shielding.

## Test

```
node test.mjs
```

It loads the shared-code block of `index.html`, recomputes every number quoted on the page with independent
code (its own port of the Ruby program, its own fixed-point arithmetic), checks the 51 listed terms and the
nine drawings of the entry, and runs the rendering script against a stub DOM to check the text lines, the
tables and a tooltip on every canvas.

For the picture it compares every knob with the page's own trees and tree drawing (step of birth, level, label,
children, place), checks that every piece of a coral taken apart is the whole coral of an earlier step, and holds the
words, style and scripts of the sections to checksums.

## The brief

An investigation page for OEIS **A123015**, a growing binary tree, in the family of
[`oeis-a112088`](../oeis-a112088/) (the author's other tree) and [`oeis-a117590`](../oeis-a117590/). This section is
the brief as it was written before the page was built.

### Definition

From the entry: grow a binary tree. Initially there is a single node labelled 1. At each step add 1 to all
labels less than 3. If a node has label 3 and zero or one descendants, add a new descendant labelled 1. a(n) is
the sum of all labels at step n (offset 0).

Data: 1, 2, 3, 4, 6, 8, 10, 13, 17, 21, 26, 33, 41, 50, 62, 77, 94, 115, 142, 174, 212, 260, 319, 389, 475, …

The entry has the author's Ruby program (the exact rule: a node below 3 only increments; a node at 3 first lets
its children grow, then takes a new child if it has fewer than two), drawings of steps 0 to 8, and:

- `a(n) = a(n−3) + a(n−4) + 3` (Ralf Stephan, 2006).
- G.f. `(1 + x + x²)/(1 − x − x³ + x⁵)` (Christian G. Bower, 2006), with the comment that this is an analogue of
  Fibonacci's rabbits: a node of age 0 or 1 grows, one of age 2 or 3 produces a new node.
- Cross-reference: A123552. Keywords: nonn, easy.

### What is known before starting

`1 − x − x³ + x⁵ = (1 − x)(1 − x³ − x⁴)`, so the growth rate is the real root of `x⁴ = x + 1`, about 1.2207.
(Check; identify the constant in the OEIS.) Everything here is provable: this is a linear recurrence, so the
page is about making the tree and its bookkeeping visible, not about open problems.

### Hypotheses (not checked)

1. The rule in words is ambiguous (do all nodes act at once, or does a node that is growing shield its
   children?). The Ruby program decides it. State the rule exactly and check the nine drawings in the entry.
2. The number of nodes, the number with label 1, 2, 3, the number of nodes with 0, 1, 2 children, and the height
   of the tree each satisfy a recurrence with the same characteristic polynomial. Find them and look them up
   (A123552 is probably one; the Padovan and "x⁴ = x + 1" families are candidates).
3. `a(n) ~ C·r^n − 3`-like closed form with r the root above; give C exactly as an algebraic number or to many
   digits, and the exact formula through the four roots.
4. The tree is very unbalanced: the first child of a node is always older than the second. Its shape tends to a
   self-similar limit; describe it (depth ~ n/3? width?).
5. Small changes of the rule (label limit 2 or 4 instead of 3, three children instead of two) give Fibonacci,
   Padovan, Narayana's cows and relatives. A small table of rule → recurrence → OEIS entry is worth having.

### Questions to answer

- Prove Stephan's recurrence and Bower's generating function from the rule (each node acts by its age).
- Exact rule, and the trees for the first 20 or so steps built in code; `test.mjs` checks their label sums
  against the listed terms and the b-file range you fetch.
- The companion counts (hypothesis 2) with their OEIS entries, each checked against the built trees.
- The growth constant, the closed form, and how fast a(n+1)/a(n) converges (the other roots are complex: is the
  convergence oscillating, with what period?).
- The shape: height, number of nodes per level, the limit profile.
- The rule variants table.
- Verdict: what the entry is in one sentence, and proposed lines (formula with the constant, cross-references).

### Pictures to try

- **The growing tree** with a step slider: labels 1, 2, 3 as three colours, new nodes highlighted, the label sum
  and node count beside it. Hovering a node says its label, age, birth step and children.
- A "generation chart": one row per step, one cell per node in birth order, coloured by label. The rabbit
  analogy becomes visible as stripes.
- a(n)/r^n against n, converging with a damped oscillation; the complex roots in the plane as an inset or a
  small separate picture.
- Nodes per level against level, for several steps, normalised: the limit profile.
- The same tree for two or three rule variants side by side.

BigInt is only needed far out; a few hundred terms are instant. The header selector is "Steps", not "Primes
below".

### Done when

The exact rule is stated and the trees reproduce the entry's drawings and terms, the recurrence and generating
function are proved from the rule, the companion counts and the constant are identified, the tree can be stepped
through with tooltips, and the rule-variant table places the entry among its relatives.

### How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A123015&fmt=json` gives the name, data, comments,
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
