# oeis-a340867

An investigation page for OEIS **A340867**, `a(n) = (prime(n) − a(n−1)) mod 4`, and its twin **A339448**, the same
with `mod 3`, both with `a(0) = 0`. Sibling of [`oeis-a345366`](../oeis-a345366/),
[`oeis-a340649`](../oeis-a340649/) and [`oeis-a347342`](../oeis-a347342/). Open `index.html`; it sieves the primes
in the browser (10^7 to 10^9) and recounts everything it shows.

## The picture

The page opens on the walk of its fourth chart, laid out as a path along a snow ridge at dusk. Every term is one
glowing footprint in the colour of its value, and the value is the direction of the step: for A340867 0 is right,
1 up, 2 left, 3 down. The ridge adds only that n also runs forward. A walker goes along it and says each term with
its sum.

- Seen from the front the ridge folds up into the fourth chart. From above only the left and right steps remain
  (modulo 4 the odd n), from the side only the up and down steps (the even n).
- Twelve scenes, among them the hidden bit in two colours, the longest stretch with `a(n) = a(n-2)`, the walk among
  40 walks by lot, and 200,000 terms. Moduli 3, 4, 5, 6, 8 and 12, linked with the selectors of the four charts.
- Point at a footprint for its term, click for a card. Drag to look round. `P` stops the walker, `F` fills the
  window, `S` opens the settings, `V` or `?look=plain` shows the plain page. Pictures can be saved as PNG.
- Footprints, colours, numbers and the walks by lot are computed. Mountains, clouds, light and the walker are
  scenery. Without WebGL 2 the plain page appears by itself.

## Findings

Proved:

- Both are A008347 (the alternating sum prime(n) − prime(n−1) + …) reduced modulo m. The A340867 entry has this
  formula; the A339448 entry does not and does not mention A340867.
- One step apart `a(n) + a(n−1) ≡ prime(n)`, two steps apart `a(n) − a(n−2) ≡ prime(n) − prime(n−1)` (mod m). The
  odd n and the even n are two strands, each adding every second prime gap. Both rules are already on A008347.
- Modulo 4, `a(n) ≡ n + 1 (mod 2)` for n ≥ 1 (the brief had the parity the other way round), and
  `a(n) = ((n + 1) mod 2) + 2·b(n)` with `b(n) = (1 + #{k ≤ n : prime(k) ≡ 3 (mod 4)}) mod 2`. The bit flips at the
  indices in A080148 and equals `((n + 1 + A038698(n))/2) mod 2`. The bit sequence is not in the OEIS.
- Modulo 3, `a(n) ≡ (−1)^n·(1 + T(n))` for n ≥ 2, where T(n) is the alternating sum of ±1 over the primes ≡ 1 and
  ≡ 2 (mod 3). A 0 is never followed by a 0.
- `a(n) = a(n−2)` exactly when 4 divides the gap (m = 4, the middle branch of A345366) or 6 divides it (m = 3). By
  Shiu's theorem both sequences contain arbitrarily long stretches of period 2.

Computed (primes below 10^8, 5,761,455 terms; the page recounts for the chosen bound):

- Shares of 0, 1, 2, 3 modulo 4: 0.2498, 0.2501, 0.2502, 0.2499. Shares of 0, 1, 2 modulo 3: 0.3332, 0.3331,
  0.3336. Below 2·10^8 the brief's figures are reproduced (`node test.mjs --limit=2e8`).
- 44.35 % of the gaps are divisible by 4 and 43.89 % by 6. The right naive value is one half, not one third; the
  deficit is the Lemke Oliver and Soundararajan bias. The Hardy–Littlewood gap model of the sibling pages, with
  nothing fitted, is within 0.0052 (m = 4) and 0.0035 (m = 3) for every decade from 10^4.
- Runs of the bit: 44.4 % have length 1 (a fair coin gives 50 %). A two-state chain on the classes modulo 4 gives
  the run lengths to within 0.008; long runs are rarer than it predicts. The longest run has 17 terms, starting at
  n = 804,583; the 16 primes ≡ 1 (mod 4) in it start at 12,270,077 = A057624(16).
- Variance of the count of each value over blocks of 2000 terms: 0.100 to 0.104 per term modulo 4 (walk with the
  same step law 0.0996, independent values 0.1875); modulo 3: 0.058, 0.426, 0.420 (walk 0.058, 0.406, 0.406).
  By decade no excess is beyond 2.54 model standard deviations. No bias found.

Heuristic or open: the shares of repeats tend to 1/φ(m); the equal shares of the values follow from mixing and are
not proved (a case of Zhi-Wei Sun's conjecture on A008347).

Verdict: neither sequence has anything of its own beyond the primes and their gaps in residue classes.

## Test

```
node test.mjs              # primes below 10^8, about a minute
node test.mjs --limit=2e8  # also 1e7, 1e9
```

It loads the page's shared-code block through `vm`, recounts every quoted number with a separate sieve and separate
loops, checks the listed terms of A340867, A339448, A008347, A038698, A080148, A098058, A098059 and A057624,
simulates the walk models, then runs the whole page against a stub DOM, reads its generated text back and asks
every tooltip.

For the picture it looks up its footprints in the fourth chart for six moduli (every one up to 3,000 terms, a
sample of 200,000), and checks the colours, the two strands, the stretches that can be lit up and the snow under
the path. Checksums hold the page's words, tables, style and scripts.

## The brief

The original brief, kept for reference.

An investigation page for OEIS **A340867** and its twin **A339448**, in the family of
[`oeis-a345366`](../oeis-a345366/), [`oeis-a340649`](../oeis-a340649/) and [`oeis-a347342`](../oeis-a347342/).
This file is the brief. Nothing is built yet.

### Definition

- A340867: `a(n) = (prime(n) − a(n−1)) mod 4`, `a(0) = 0`. Data: 0, 2, 1, 0, 3, 0, 1, 0, 3, 0, 1, 2, 3, 2, 1, 2, …
- A339448: `a(n) = (prime(n) − a(n−1)) mod 3`, `a(0) = 0`. Data: 0, 2, 1, 1, 0, 2, 2, 0, 1, 1, 1, 0, 1, 1, 0, 2, …

Both by Simon Strandgaard (2020–2021). Unrolled, a(n) is the alternating sum
prime(n) − prime(n−1) + prime(n−2) − … reduced modulo 4 or 3.

### What a first computation shows (all primes below 2·10^8, 11,078,937 terms)

- `a(n) − a(n−2) ≡ prime(n) − prime(n−1)` (mod m), with no exception. So two steps apart the sequence moves by
  the prime gap modulo m. This is the link to A345366, whose branches are the gaps modulo 4.
- Modulo 4, a(n) has the parity of n from n = 2 on (even n gives 0 or 2, odd n gives 1 or 3), because the primes
  are odd. The content is therefore one bit per term: write `a(n) = (n mod 2) + 2·b(n)`. The bit b flips, two
  steps apart, exactly when the gap is ≡ 2 (mod 4).
- All four values modulo 4 occur with shares 0.2499, 0.2500, 0.2501, 0.2500; the three values modulo 3 with
  0.3333, 0.3331, 0.3337.
- One step apart the move is prime(n) modulo m (Dirichlet: equal shares, Chebyshev's bias small). Two steps
  apart it is the gap modulo m, which is far from equal: on the A345366 page gaps divisible by 4 are 41 % of the
  pairs near 10^5 and rise slowly towards one half.

### Hypotheses (not checked)

1. The sequence is a walk on Z/m driven by the gaps, in two interleaved strands (odd and even n). Each strand is
   the running sum of every gap modulo m.
2. The equal shares of the values follow from the walk mixing, not from Dirichlet's theorem.
3. Runs and repeats two steps apart (`a(n) = a(n−2)`) happen exactly at gaps divisible by m: for m = 4 the
   middle branch of A345366, for m = 3 the gaps divisible by 6. Their share follows the Hardy–Littlewood gap
   model already implemented on the sibling pages.
4. Modulo 3 the well-known reluctance of consecutive primes to share a residue (Lemke Oliver and Soundararajan,
   2016) should be visible as a deficit of `a(n) = a(n−2)` against the naive one third.

### Questions to answer

- State and prove the two-step rule and the parity rule; give the bit sequence b(n) and search the OEIS for it
  (and for the positions of its flips: primes with gap ≡ 2 mod 4, A098058/A098059 and neighbours).
- How long are the runs of the bit, and how do the run lengths compare with the gap model?
- Is the walk biased? Compare the excess of each value with a random walk of the same step law, by decade of p.
- What does the mod 3 version share with the mod 4 one, and where do they differ? Is a general modulus m worth a
  selector (m = 3, 4, 5, 6, 8, 12)?
- Is there anything here that is not a restatement of gaps modulo m? Say so plainly if there is not.

### Pictures to try

- The walk: the cumulative count of each value minus n/m, against n (log axis), one colour per value.
- A mosaic of the terms in order, and a mosaic of the bit b(n) alone.
- A two-step return map as a small heat map: a(n−2) against a(n), m × m cells, brightness by count.
- A "turtle" or spiral drawing: turn by a(n) quarter turns (m = 4) or thirds (m = 3) at each step and walk one
  unit, to make the drift visible. Offer the strands separately.
- Share of `a(n) = a(n−2)` by decade against the gap model (the A345366 share plot, reused).

### Done when

The two-step rule and the parity rule are proved on the page, the run lengths and value shares are compared with
the gap model and a random walk, both moduli are covered, and the verdict says what, if anything, is the
sequence's own.

### How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A340867&fmt=json` gives the name, data, comments,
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
