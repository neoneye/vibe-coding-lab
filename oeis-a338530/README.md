# oeis-a338530

An investigation page for OEIS [A338530](https://oeis.org/A338530): `a(n) = (prime(n) + a(n−1)) mod prime(n−1)`, `a(1) = 1`.
Open [`index.html`](index.html). It sieves the primes in the browser (below 10^7, 10^8 or 10^9) and recounts everything it shows.

## Findings

- **It is the primes minus an offset.** With `c(n) = prime(n) − a(n)`: `c(n) = c(n−1)` while the gap `prime(n) − prime(n−1)` is
  below `c(n−1)`, and `c(n) = c(n−1) + prime(n−1)` otherwise (proved). So `c(n)` is 1 plus the primes at which it stepped:
  1 + 2 + 7 + 113 + 1,357,201 = 1,357,324.
- **Four steps below 10^9**, at n = 2, 5, 31, 104,072 (computed). The offsets 1, 3, 10, 123, 1,357,324 are
  [A175079](https://oeis.org/A175079), and from 3 on one more than [A135543](https://oeis.org/A135543) (proved; the entry
  cross-references only A000040).
- **Every step is at a maximal prime gap** (proved): the 1st, 3rd, 6th and 20th record gaps of A005250.
- **No further step below 2^64** (proved from the table of maximal gaps, largest 1550): `a(n) = prime(n) − 1357324` for
  104072 ≤ n ≤ 425656284035217743.
- **The brief's guess that the table is complete is wrong.** Gaps are unbounded and the offset stands still, so there are
  infinitely many steps (proved). The fifth is at a prime below 1,357,201# + 2 (588,849 digits; proved), a gap of the needed
  size is on record after a 39,279-digit prime (cited from A135543, not checked), and Cramér's model puts it near 10^506
  (heuristic).
- **Other starts:** only the parity of a(1) matters (proved). Even starts give the offsets 2, 5, 28, 1355 and then
  401,429,925,999,155,062, with a fourth step at the maximal gap of 1356 after 401,429,925,999,153,707, below 2^64.
- **Variants:** with modulus prime(n+1) the sum `b(n) + prime(n+1)` is level between steps and steps about once per doubling
  of the primes, for ever (proved). With a minus sign the sequence is the alternating sum of primes,
  `A008347(n) + 4·(−1)^n` for n ≥ 5 (proved, using Dusart's bound on gaps).
- **Verdict:** after n = 104,072 the sequence carries no information beyond the primes. Section 07 of the page proposes
  formula and comment lines for the OEIS entry.

## The picture

The top of the page shows the main result as a landscape. A plateau of red rock is cut open along the number line. Every
record prime gap is a canyon, as deep as the gap is long. A seam of gold lies in the rock at the depth of the offset
`prime(n) − a(n)`. A canyon that reaches the seam sends it down by its prime, and that happens four times. The sparks
above the plateau are the terms a(n), and each standing stone is a prime.

Five views: the four steps, all record gaps below 2^64, the number line round any one of the 85 record gaps, the far
place where Cramér's model expects the fifth step, and the sequence with an even start. Drag to look round, click a
canyon, the gold, a stone or a spark for its numbers. `F` fills the window, `S` opens the settings, `V` switches to the
plain page of charts. The picture needs WebGL 2, and without it the page opens as the plain page (`?nogl` and
`?look=plain` show that).

Depths of canyons and gold share one scale: logarithmic on the plateau, the numbers themselves in the close view. Far
canyons would be thinner than a hair on a logarithmic axis and are drawn wider. How the canyons run on behind the cut
face, the buttes, sky, dust and light are scenery.

## Test

```
node test.mjs              # primes below 10^8, about ten seconds
node test.mjs --limit=1e9  # about a minute
```

The test runs the page against a stub DOM and compares its tables and sentences with an independent sieve, the definition
in BigInt, a brute-force search for A175079, Miller–Rabin checks of all 85 tabulated maximal gaps, and it asks every
plot for a tooltip.

It also checks that words, charts and arithmetic of the sections are unchanged (checksums), and that every canyon, every
level of the gold, every stone and every spark stands where the numbers of the page put it.

Not verified here: that the table of maximal gaps is complete below 2^64 (taken from the b-files of A005250 and A002386),
the 39,279-digit gap cited from A135543, and Dusart's theorem.

## The brief

An investigation page for OEIS **A338530**, in the family of [`oeis-a340649`](../oeis-a340649/) and
[`oeis-a347342`](../oeis-a347342/). This is the brief the page was built from. Where the page found the brief wrong (the table of changes is not complete, and the starting value matters only through its parity) the summary above says so.

### Definition

`a(n) = (prime(n) + a(n−1)) mod prime(n−1)`, `a(1) = 1`. By Simon Strandgaard (2020).
Data: 1, 0, 2, 4, 1, 3, 7, 9, 13, 19, 21, 27, 31, 33, 37, 43, 49, 51, 57, 61, 63, 69, 73, …

### What a first computation shows (all primes below 2·10^8, 11,078,937 terms)

Write the offset `c(n) = prime(n) − a(n)`. It is constant for long stretches and changed only four times:

| from n | prime(n) | a(n) | offset c |
|---|---|---|---|
| 2 | 3 | 0 | 3 |
| 5 | 11 | 1 | 10 |
| 31 | 127 | 4 | 123 |
| 104,072 | 1,357,333 | 9 | 1,357,324 |

So from n = 104,072 on, as far as computed, `a(n) = prime(n) − 1,357,324`: the sequence is the primes shifted.

### Why (to be proved on the page)

With g = prime(n) − prime(n−1), `prime(n) + a(n−1) = prime(n−1) + (a(n−1) + g)`. While `a(n−1) + g < prime(n−1)`,
that is while the gap is smaller than the offset c, the term is `a(n−1) + g` and the offset does not change.
When a gap reaches the offset (g ≥ c), one prime(n−1) is subtracted and the offset jumps to about prime(n).
The gaps that did it: 4 (7 → 11, offset 3), 14 (113 → 127, offset 10), 132 (1,357,201 → 1,357,333, offset 123).

The next change needs a prime gap of at least 1,357,324. The largest gap known below 2^64 is 1,550, so there is
no further change below 2^64 (proved, from the published tables of maximal gaps; cite them). Whether there is
ever another one is the question of whether a gap can exceed its prime's distance from 1,357,324, which Cramér's
conjecture (gaps of order (ln p)²) says happens never again. So conjecturally the table above is complete.

### Hypotheses (not checked)

1. The offset rule above is exact, including the case of several subtractions in one step (can
   `a(n−1) + g ≥ 2·prime(n−1)` happen? only for tiny n).
2. The changes happen at record-like gaps: each is the first gap at least as large as the current offset. Relate
   the three gaps 4, 14, 132 to the maximal gaps A005250 and to the first occurrences A000230.
3. Other starting values a(1) give other finite tables. The set of final offsets over all starts is worth a
   table: which start gives the longest history?

### Questions to answer

- Prove the offset rule and the completeness of the table below 2^64.
- Vary the start a(1) = 0, 1, 2, …, and the variant with prime(n−1) replaced by prime(n+1) or with a minus sign.
  How many offset changes does each have, and where is the last one?
- Is `prime(n) − 1,357,324` in the OEIS in some form? What should the entry say (a formula line for n ≥ 104,072)?
- Honest verdict: after the last change the sequence carries no information beyond the primes.

### Pictures to try

- a(n) against n on a log–log scale, coloured by offset: four pieces, each a copy of the primes.
- The offset as a staircase against n (log axis), with the gap that caused each step marked.
- "How close a call": the largest value of gap/offset reached inside each stretch, against n, so the reader sees
  the three crossings of 1 and how far below 1 everything after is.
- A table or mosaic over starting values a(1): the number of offset changes and the final offset.
- The far future: Cramér's bound (ln p)² against the offset, to show the two curves have separated.

### Done when

The offset rule is proved, the table of changes is recomputed in the browser and in `test.mjs`, the statement
"no change below 2^64" is tied to a cited table of maximal gaps, other starting values are tabulated, and the
page proposes a formula line for the OEIS entry.

### How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A338530&fmt=json` gives the name, data, comments,
  formulas and cross-references. Check your own implementation against the listed terms before anything else.
- Search the OEIS for every derived sequence you find (positions, differences, counts). Say on the page what the
  entry already cross-references, and check that claim against the fetched entry.
- Label every statement as proved, computed (say up to which n) or heuristic. No sales pitch: if the sequence is
  a known object in disguise, say that first.
- Numbers above 2^53 need BigInt. Far-out terms can come from an offline run; mark them on the page (†) and let
  `test.mjs` re-check a neighbourhood. The C compiler on this Mac needs
  `-isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk`.

### Page structure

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

### Visualizations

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

### Tooltips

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

### Tests and delivery

- `test.mjs` recomputes every number quoted on the page with independent code, checks the listed OEIS terms, and
  asserts static page text with a `quoted('…')` helper. `node test.mjs` must pass.
- Verify in the Browser pane (`.claude/launch.json` config `static-auto`, URL with `?limit=…&sync`), then in
  headless Firefox:
  `/Applications/Firefox.app/Contents/MacOS/firefox --headless --no-remote -profile <dir> --window-size=1300,4200 --screenshot out.png URL`.
- Repository rules (`AGENTS.md`): `<meta name="description">` of at most about 160 characters, `screenshot1.jpg`,
  a `math` tag in `gallery-tags.yaml`, a line in the root `README.md`, `python3 build_gallery.py`, browser check
  before committing. Replace this brief with a README of the findings, keeping the brief below it.
- Link the sibling pages both ways where a result connects them.
