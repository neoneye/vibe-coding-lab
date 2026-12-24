# oeis-a336236

An investigation page for OEIS **A336236**: `a(n) = prime(n−2) − a(n−2)`, `a(1) = a(2) = 1`.
Open `index.html`. Sibling of [`oeis-a340867`](../oeis-a340867/) (the alternating sum of all the primes).

## The picture

The four threads lie as four ropes on a quay at night. They start at one bollard; n runs along the quay, and the painted
line is half the prime, so a rope lies to the side by `a(n) − prime(n−2)/2`. A rod between two terms two apart names the
prime they sum to. Other views lift the ropes (the height is then `a(n−1) − prime(n−2)/2`, and all four turn round one
line), show the terms themselves, the mosaic of above and below, the pen's walk as one long rope, and the 22 checks of
a window with a wrong term. Up to a million terms. Drag to look round, click a rope for its term, `F` fills the window,
`S` opens the settings, `V` switches to the plain page of charts. Without WebGL 2 the page opens as the plain page
(`?nogl` and `?look=plain` show that).

Places of the terms are exact. The ropes are smooth lines through them, too stiff to follow every turn where terms lie
closer than the rope is thick. Quay, lamps, ship, town, water and weather are scenery.

## Findings

Proved:

- **Two strands, four threads.** Odd n and even n are separate. Each strand is an alternating sum of every second
  prime, plus or minus 1. `a(n) − a(n−4) = prime(n−2) − prime(n−4) > 0`, so the terms with equal n mod 4 form a
  strictly increasing thread.
- **Positivity.** The first four terms are 1, 1, 1, 2 and each thread increases, so all terms are positive. Among
  integer starting values only (1, 1) and (1, 2) keep every term positive; (1, 2) is A275017.
- **A walk of prime gaps.** A pen starts at (0, 2), moves `prime(n) − prime(n−1)` at step n and turns a quarter
  turn. Then `a(n+2) = prime(n)/2 ± (x ± y)/2` and `a(n+2) − a(n+1) = ±x or ±y`. With
  `z(n) = a(n+2) + i·a(n+1)` the recurrence is `z(n) = prime(n) + i·z(n−1)`; A008347 is the same with −1 for i.
  Also `a(n+2) + a(n) = A008347(n) + A008347(n−1)`.
- **Values.** For n ≥ 4, a(n) is even for n ≡ 0, 1 (mod 4) and odd otherwise. Every value except 1 occurs at most
  twice. `a(n) = a(n+1)` only for even n (and n = 1, 2), exactly when the pen's y is 0.
- **Error correction.** The checks `a(n) + a(n−2) = prime(n−2)` detect every change except a whole strand shifted
  by +c, −c, +c, … A majority vote per strand corrects any errors on fewer than half of the strand. This is a
  repetition code with a public sequence added: rate 2/N, no better than repeating two numbers. Not a use case.
- **Synchronisation.** Three consecutive terms name n for any starting values (their outer sum is prime(n)). For
  A336236 itself two terms name n for n ≥ 3.

Computed (primes below 10^8, the page default; 5,761,457 terms):

- Largest |a(n) − prime(n−2)/2| is 32,643.5 at n = 5,019,652. The walk's variance is 1.02 times that of
  independent gaps. The gap model of the sibling pages overestimates the gap variance by about 10 %.
- 332,959 terms (5.78 %) have a value that occurs twice; the share follows 1 / (mean gap) closely.
- 250 values of n with a(n) = a(n+1): 1, 2, 12, 16, 20, 4292, 4394, … in clusters.
- 347,444 terms are prime, against 347,518 expected from 2/ln a on the two odd threads.
- a(n)/prime(n−2) has minimum 0.4241 (n = 72) and maximum 0.8 (n = 5), and tends to 1/2.

## Added 2026-12-09, from an external review triaged against computation

Each claim of the review was recomputed with separate code (primes below 10^8) or proved by hand before it went in.

Added:

- **Modulo 3, a lock** (section 02, new strip picture). Two terms two apart are coprime (proved). For n ≥ 5 a
  strand's residue never steps 0 → 0, 1 → 2 or 2 → 1, so it keeps residue 1 or 2 until it passes a multiple of 3
  (proved; 0 forbidden steps in 5,761,453). Stretches between multiples of 3 hold 2.000 terms on average; 48.9 %
  hold one term. Modulo 4 a thread keeps its residue exactly when prime(n−2) ≡ prime(n−4); the primes two apart
  agree modulo 4 in 48.98 % of cases and modulo 3 in 48.96 %.
- **Smallest step of a thread** (section 02): a(n+4) − a(n) ≥ 6 for n ≥ 3, with equality exactly at prime
  triplets; 111,156 times, Hardy–Littlewood 110,969.
- **What the variance ratio measures** (section 03, new bar picture): the ratio is exactly
  1 − 2ρ(2) + 2ρ(4) − …, the alternating sum of the gaps' correlations at even distances inside the blocks
  (proved). Counted: ρ(1) = −0.0372, ρ(2) = −0.0183, ρ(4) = −0.0101, all twelve lags negative; lags up to 12 give
  1.023, the counted ratio is 1.023. The old sentence ("above 1 means gaps two apart are negatively correlated")
  is replaced. The ratio's own sampling error is 0.019, which the page now says.
- **The centre of the pen** (section 03): a(n+2) = prime(n)/2 + (prime(n) − prime(n−2))/4 + (the four
  expressions in the centre), exactly; the centre moves by (g(n) − g(n−2))/2 (proved, checked at every step).
  This is the offset of a quarter of a double gap, seen in the pen.
- **The limit 1/2** (section 04): a(n)/prime(n−2) → 1/2 if and only if x/prime(n) and y/prime(n) → 0 (proved);
  the limit itself is marked open, with a sequence that has the primes' growth and fails.
- **Other step lengths** (section 04): a(n) = prime(n−k) − a(n−k) is positive exactly when 0 < a(j) < prime(j);
  1, 2, 8, 48 positive integer sequences for k = 1 to 4 (proved, brute-forced in the test).
- **Neighbours that differ by 1** (section 05): only for odd n, exactly when x = ±1 (proved); 347 below 10^8,
  none between 10^7 and 10^8. The walk heuristic expects twice as many as ties (427 against 214 late ones);
  counted 319 against 245. Also: two terms two apart are both prime only at n = 6; the distance between the two
  places of a repeated value is about 2·|y| / (mean gap) (largest 2,949 against 2,833).
- **Error correction** (section 06): the text said the decoder "is not told" anything, but it was given the
  position of the first term. The text now says so, and a second decoder (`ecBlind`) works without the position;
  the last line under the strip shows its reading. A window that lost its first or second term cannot be told
  from a window that starts one place later (stated).
- `?limit=` accepts `1e6`, `1000000`, `1,000,000` and `10^6` forms and falls back to the nearest offered bound.

Rejected or corrected:

- "x and y carry a ± ln p four-cycle plus a drift of ½·ln n": the half-gap offset at a fixed n mod 4 is right and
  is the page's quarter of a double gap; the "extra drift" is the same quantity counted twice. The means cannot
  be measured (the walk is a thousand times larger); the page gives the exact centre identity instead.
- "Gaps two apart are positively correlated (the 2, 4, 2, 4 alternation)": the count is negative at every lag
  from 1 to 12.
- "The law of the iterated logarithm predicts largest deviation / s.d. ≈ 2.4": the law is a limit statement and
  gives no figure for a finite range; the counted value is 1.84.
- "Consecutive integers occur twice as often as ties": true of the expected counts only; 1.3 to 1 here, and no
  single range can settle it.
- "The limit 1/2" was not claimed as known by the review either; no proof is asserted on the page.
- "tieHeur should use the walk's variance": a 1 % change in a count that varies by its own size; explained in the
  text, not changed.
- The scaling of the largest repeat distance like √(n·ln ln n): kept only as the relation to |y|.

Statements of the brief that were wrong or imprecise: “nothing forces positivity term by term” (the four-apart
rule does); A275017 is not about primes among the terms (it is the same recurrence started at 1, 2); a wrong term
breaks two checks only if it is not among the first two or last two of the window, and two wrong terms two apart
break two or three checks; the “four interleaved walks” are two walks, each seen with both signs; the strand is
centred a quarter of a double gap above prime(n−2)/2, not on it.

## Test

```
node test.mjs              # primes below 10^8, about twenty seconds
node test.mjs --limit=1e7  # faster
```

The test loads the shared-code block of `index.html` through `vm`, recomputes every quoted number with an
independent sieve and recount, checks the 64 listed OEIS terms and the b-file (n = 1 to 1000, embedded), tries the
error-correction logic on 4000 random windows with nine kinds of corruption each, asserts static page text, and
runs the page against a stub DOM to read its generated text and ask every tooltip. It also compares every
place of the picture with the page's own functions, and the text and arithmetic with their checksums.

URL parameters: `?limit=1e7` (bound; also `10000000` or `10^7`, and a bound that is not offered gives the nearest one), `?sync` (finish before the first paint), `?example=drop` (the prepared
example of section 06).

## The brief

The text below is the brief the page was built from, kept for reference.

An investigation page for OEIS **A336236**, in the family of [`oeis-a340867`](../oeis-a340867/) (the alternating
sum of the primes modulo 4 and 3) and [`oeis-a338530`](../oeis-a338530/). This file is the brief.

### Definition

`a(n) = prime(n−2) − a(n−2)` for n > 2, with `a(1) = 1`, `a(2) = 1`. By Simon Strandgaard (2020).

Data: 1, 1, 1, 2, 4, 5, 7, 8, 10, 11, 13, 18, 18, 19, 23, 24, 24, 29, 35, 32, 32, 39, 41, 40, 42, 49, 55, 52, 48,
55, 61, 58, 66, 73, 71, 66, 78, 85, 79, 78, 88, 95, 91, 86, 100, 107, 97, 92, 114, 131, 113, 98, 120, 141, …

The entry cross-references A000040 and A275017, has a b-file to n = 1000, and no comments or formulas.

### The owner's remark

"Adding a(n) + a(n−2) yields a prime. I don't know if there are any good use cases for that, perhaps error
correction." Take this seriously and answer it honestly in a section of its own: what kind of redundancy the
sequence has, what it can detect and correct, and whether that is useful.

### What is known before starting

- By definition `a(n) + a(n−2) = prime(n−2)`: every pair two apart sums to a prime, and to the primes in order.
- Odd n and even n are two separate strands. Unrolled, each strand is an alternating sum of every second prime,
  plus or minus the starting value. So `a(n) − a(n−4) = prime(n−2) − prime(n−4)`, a "double gap".
- The sibling page oeis-a340867 treats A008347, the alternating sum of all primes; this is the same idea with a
  step of two. Reuse its gap model and its walk statistics.
- Everything is fixed by a(1) and a(2). Changing a(1) by d changes the odd strand by ±d alternately.

### Hypotheses (not checked)

1. `a(n) = prime(n−2)/2 + (−1)^k·D(n)` where D is a slowly wandering half-sum of alternating double gaps. Its
   size should grow like √n times the gap scale. The visible four-term pattern in the data (… 114, 131, 113, 98,
   120, 141, 121, 110 …) is the two strands, each alternating above and below prime/2.
2. The terms stay positive for ever, though nothing forces it term by term. Decide: proved, or computed to a
   bound with a heuristic. Which starting values (a(1), a(2)) keep it positive?
3. The sequence is not monotone and repeats values. Which values never occur? How often is a(n) itself prime
   (A275017 may be about this; read it)?
4. As an error-detecting structure: one wrong term breaks exactly two of the sums a(n) + a(n−2), the ones at n
   and n + 2, so its position is located and, since the two primes are known from the index, its value is
   recovered. Two wrong terms four apart in the same strand… work out exactly what is detectable and what is
   correctable, as for a parity-check code.
5. Verdict on the use case: the "message" is only the two starting values, so as a code it has rate zero; the
   primes play the role of a public pad. If the reader does not know n, the test "is a(n) + a(n−2) prime" is a
   weak check (a random number near x is prime with chance 1/ln x). Say what, if anything, is left: for example a
   self-synchronising check (the sums must be consecutive primes, which pins down n) or a toy checksum. Do not
   oversell it.

### Questions to answer

- Closed forms for both strands; the relation to A008347 and to oeis-a340867, stated and checked.
- The deviation from prime/2: its size, its sign pattern, a random-walk model from the gap model, by decade.
- Positivity; smallest term in each range; what other starting values do.
- Values taken and missed; repeated values (`a(n) = a(n+1)`, and plateaus such as 18, 18 and 24, 24 and 32, 32);
  primes among the terms.
- The error-correction section: a precise statement of what one, two and burst errors do to the sums, an
  interactive demonstration (the reader changes a term or deletes one; the page shows which checks fail and the
  recovered value), and the honest verdict. This is a demonstration of the mathematics, not a game: no scores.
- Synchronisation: given a window of k consecutive terms with unknown position, how large must k be to find n
  uniquely? Compute it.
- Proposed lines for the OEIS entry.

### Pictures to try

- The OEIS plot with the two strands in two colours and prime(n)/2 as a curve between them.
- The deviation a(n) − prime(n−2)/2 against n: four interleaved walks; and its histogram against the model.
- A "check strip": the terms in a row, and above each pair two apart the prime they sum to; a corrupted term
  lights up exactly two failed checks. This is the picture for the error-correction section.
- A mosaic of a(n) mod small m, or of the sign of the deviation.
- Window length needed to synchronise, against position.

### Done when

The strands and their closed forms are on the page with proofs, the deviation is modelled and measured, positivity
is settled or bounded, and the error-correction question has a precise, demonstrated and honest answer.

### How to work

- Fetch the OEIS entry first: `https://oeis.org/search?q=id:A336236&fmt=json` gives the name, data, comments,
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
