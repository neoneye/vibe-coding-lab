# math-a347112 (brief, not yet built)

An investigation page for OEIS **A347112**, in the family of [`math-a340649`](../math-a340649/) (n·gap modulo
prime(n)) and [`math-a347342`](../math-a347342/). This file is the brief.

## Definition

`a(n) = concat(prime(n+1), n) mod prime(n)`: write prime(n+1) in decimal, append the digits of n, and reduce
modulo prime(n). By Simon Strandgaard (2021). Keywords: nonn, base.

Data: 1, 1, 3, 2, 3, 7, 10, 10, 0, 7, 22, 5, 8, 27, 4, 33, 40, 8, 17, 7, 37, 27, 42, 23, 37, 24, 15, 14, 102, 74, …

The entry links a plot of 10,000 terms by the author (`https://oeis.org/A347112/a347112.png`) and
cross-references A000040 and A075110. Look at the plot before starting; describe its structure on the page.

## What is known before starting

With p = prime(n), q = prime(n+1) = p + g and d = the number of decimal digits of n:

`concat(q, n) = q·10^d + n ≡ g·10^d + n (mod p)`.

So the term is `(g·10^d + n) mod p`: the prime gap times a power of ten, shifted by n. Compare A340649, which is
`(g·n) mod p`. Here the multiplier 10^d is constant inside each block of n with the same number of digits and
jumps by a factor of ten at n = 10, 100, 1000, …

Inside a block, 10^d lies between n and 10n, while p is about n·ln n. So `g·10^d + n` is a few times p at most
for small gaps near the end of a block, and many times p near the start. For a fixed gap g and a fixed number of
wraps k the points lie on `a = n + g·10^d − k·p`, a curve of slope `1 − k·(ln n + 1)`: steeply falling pieces,
restarting at every power of ten.

## Hypotheses (not checked)

1. The plot is made of such pieces, one family per (g, k), with a visible seam at each power of ten. Colouring
   by gap should separate them, as on the A340649 page.
2. The gap can be read back: `g ≡ (a(n) − n)·10^(−d) (mod p)`, and g < p. So, like A340649, the sequence is the
   prime gaps in a reversible disguise. Prove and check.
3. `a(n) = 0` (n = 9 is listed: concat(29, 9) = 299 = 13·23) happens when p divides g·10^d + n. Find all such n
   in range, the expected number, and look the list up.
4. a(n)/p is close to equidistributed, with the same comb as A340649 near the end of each block (where few
   wraps happen) and smooth near the start.
5. The base matters only through d and 10^d. In base b the same construction gives `(g·b^d + n) mod p`. A base
   selector (2, 3, 10, 16, and "unary-like" large bases where d = 1 and the term is `(g·b + n) mod p`) shows
   which features are the primes' and which are the base's.
6. The mirror `concat(prime(n), n) mod prime(n+1)` and the plain `concat(prime(n), n) mod prime(n)` = `n mod
   prime(n)` = n are worth one paragraph each. A075110 is probably the concatenation itself; check.

## Questions to answer

- Prove the reduction and the read-back rule; state for which (g, k) a piece exists in a given block.
- Describe the plot: the seams, the families, where the terms are largest, the envelope.
- The zeros and other special values (a(n) = n, a(n) = a(n+1)); counts against a random model.
- The distribution of a(n)/p by block and by position in the block, against the Hardy–Littlewood gap model used
  on the sibling pages.
- What changes with the base, and what does not.
- Verdict: is there anything beyond prime gaps plus the base-ten bookkeeping? Say so plainly if not.
- Proposed lines for the OEIS entry (the formula through g and d; the read-back rule; cross-references).

## Pictures to try

- The OEIS plot coloured by gap, with the powers of ten marked; and coloured by the number of wraps k.
- a(n)/p against n on a logarithmic axis, one block per decade, so that every block has the same width.
- "Before the fold": `g·10^d + n` with the curves p, 2p, 3p, … (as on the A340649 page), for one block.
- A spiral with angle a(n)/p of a turn and radius log n or √n: each block is a ring; rows inside a ring are
  explained as on the A347342 page (colour by gap).
- The same four pictures in another base through a selector.

Numbers stay below 2^53 for the default range (q·10^d < 2^53 while q < 9·10^8 or so with d ≤ 7; check the bound
and switch to the reduced form `g·10^d + n`, which is always small).

## Done when

The reduction and the read-back rule are proved and checked, the plot's structure is explained piece by piece
with a picture coloured by gap, the special values are listed and looked up, the base selector shows what is the
base's doing, and the verdict states what the sequence is.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A347112&fmt=json` gives the name, data, comments,
  formulas and cross-references. Check your own implementation against the listed terms before anything else.
- Search the OEIS for every derived sequence you find (positions, differences, counts). Say on the page what the
  entry already cross-references, and check that claim against the fetched entry.
- Label every statement as proved, computed (say up to which n) or heuristic. No sales pitch: if the sequence is
  a known object in disguise, say that first.
- Numbers above 2^53 need BigInt. Far-out terms can come from an offline run; mark them on the page (†) and let
  `test.mjs` re-check a neighbourhood. The C compiler on this Mac needs
  `-isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk`.

### Page structure

Copy the structure of [`math-a345366/index.html`](../math-a345366/index.html) (the most compact of the family):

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
  fraction of a turn joins the teeth into one spiral (see section 07 of `math-a347342`).
- Colour by the hidden variable (the prime gap, the branch, the modulus), with a legend that follows the colour
  mode. Offer one or two selectors (number of terms, colour, radius law), not more.
- When points fall into rows or arms, explain why next to the picture, and add a colour mode that makes the
  explanation visible (one colour per row).
- Check for overlapping labels and missing margins, at 1300 px and at 375 px
  (`scrollWidth` against `documentElement.clientWidth`). Label curves inside the plot on a dark backing.
- No auto-rotation, no game mechanics.

### Tooltips

Every plot gets a hover tooltip. Copy the helper block from `math-a345366/index.html`: the CSS for `.mark` and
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
- Repository rules (`CLAUDE.md`): `<meta name="description">` of at most about 160 characters, `screenshot1.jpg`,
  a `math` tag in `gallery-tags.yaml`, a line in the root `README.md`, `python3 build_gallery.py`, browser check
  before committing. Replace this brief with a README of the findings, keeping the brief below it.
- Link the sibling pages both ways where a result connects them.
