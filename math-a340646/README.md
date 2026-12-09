# math-a340646 (brief, not yet built)

An investigation page for OEIS **A340646**, the "powers" relative of [`math-a340649`](../math-a340649/). This
file is the brief. Nothing is built yet. Of the three briefs written together (A340867, A338530, A340646) this
is the one most likely to end with "it is pseudo-random"; that is an acceptable result if it is shown properly.

## Definition

`a(n) = prime(n)^n mod prime(n+1)`. By Simon Strandgaard (2021).
Data: 2, 4, 6, 3, 7, 16, 5, 9, 7, 1, 6, 16, 21, 32, 36, 16, 17, 22, 63, 4, 10, 75, 63, 96, …

Siblings by the same author: A340649 `(n·prime(n+1)) mod prime(n)` and A340128 `(n·prime(n)) mod prime(n+1)`.

## What is known before starting

- With p = prime(n), q = prime(n+1), g = q − p: `p ≡ −g (mod q)`, so `a(n) = (−g)^n mod q`. The sequence is a
  power of the (small) gap, not of the (large) prime.
- A first computation (n ≤ 200,000): the share of terms below q/10 is 0.1006, and a(n) = 1 happens 7 times. So
  the values look evenly spread in [0, q).
- The Legendre symbol is forced: `(a(n)/q) = (−g/q)^n`. For even n the term is always a square modulo q. For odd
  n it is a square exactly when −g is. This is structure a random sequence would not have.

## Hypotheses (not checked)

1. a(n)/q is equidistributed in [0, 1), and consecutive terms are uncorrelated.
2. Along the twin primes the terms are `(−2)^n mod q`; along a fixed gap g they are `(−g)^n mod q`. While g^n < q
   the term is g^n or q − g^n exactly, but that only covers the first terms (2 = 3 − 1, 4 = 2², and gap-2 pairs
   for a few more n); after that the power wraps many times.
3. a(n) = 1 exactly when the multiplicative order of −g modulo q divides n. The expected number of such n up to
   N grows very slowly (like a sum of d(n)/prime(n)); compare with the count.
4. Small values and values near q are not more common than chance, apart from hypothesis 2's small-n range.

## Questions to answer

- Prove the reduction to (−g)^n and the Legendre-symbol rule; check both on every computed term.
- Test equidistribution properly: χ² over bins by decade, the pair correlation of consecutive terms, the share
  of quadratic residues split by the parity of n (should be 100 % for even n, and for odd n about half).
- Where are a(n) = 1, a(n) = q − 1 and a(n) = a(n+1)? Are the positions in the OEIS?
- Does the multiplicative order of −g modulo q, divided into q − 1, show anything (Artin's conjecture says −g is
  a primitive root for a positive share of q when −g is not a square)?
- Compare with the two obvious variants: `prime(n+1)^n mod prime(n)` (= g^n mod p) and `n^prime(n) mod
  prime(n+1)`. Do they differ in any visible way?
- Verdict: is anything visible beyond the quadratic-residue rule? If not, say that the entry is a
  pseudo-random sequence with one hidden bit, and stop.

## Pictures to try

- The OEIS plot, then a(n)/q against n: a uniform cloud is the expected picture; show it next to a truly random
  cloud of the same size so the reader can compare.
- The same cloud coloured by the Legendre symbol of a(n), and by the parity of n: the hidden bit becomes visible.
- A spiral: n at radius √n and angle a(n)/q of a turn, with the same colour modes.
- A histogram of a(n)/q with the equal share, by decade, and a return map a(n)/q against a(n+1)/q.
- For the twin primes only: `(−2)^n mod q` against n, to show the one subsequence with a simple base.

Computation needs modular exponentiation with BigInt (or a mulmod as in the shared code of `math-a340649`), since
q² exceeds 2^53 beyond q ≈ 9.5·10^7.

## Done when

The reduction and the Legendre rule are proved and checked, equidistribution is tested with numbers, the special
positions are listed and looked up, and the verdict states plainly how much structure there is.

## How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A340646&fmt=json` gives the name, data, comments,
  formulas and cross-references. Check your own implementation against the listed terms before anything else.
- Search the OEIS for every derived sequence you find (positions, differences, counts). Say on the page what the
  entry already cross-references, and check that claim against the fetched entry.
- Label every statement as proved, computed (say up to which n) or heuristic. No sales pitch: if the sequence is
  a known object in disguise, say that first.
- Numbers above 2^53 need BigInt. Far-out terms can come from an offline run; mark them on the page (†) and let
  `test.mjs` re-check a neighbourhood. The C compiler on this Mac needs
  `-isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk`.

## Page structure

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

## Visualizations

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

## Tooltips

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

## Tests and delivery

- `test.mjs` recomputes every number quoted on the page with independent code, checks the listed OEIS terms, and
  asserts static page text with a `quoted('…')` helper. `node test.mjs` must pass.
- Verify in the Browser pane (`.claude/launch.json` config `static-auto`, URL with `?limit=…&sync`), then in
  headless Firefox:
  `/Applications/Firefox.app/Contents/MacOS/firefox --headless --no-remote -profile <dir> --window-size=1300,4200 --screenshot out.png URL`.
- Repository rules (`CLAUDE.md`): `<meta name="description">` of at most about 160 characters, `screenshot1.jpg`,
  a `math` tag in `gallery-tags.yaml`, a line in the root `README.md`, `python3 build_gallery.py`, browser check
  before committing. Replace this brief with a README of the findings, keeping the brief below it.
- Link the sibling pages both ways where a result connects them.
