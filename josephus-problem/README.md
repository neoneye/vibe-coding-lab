# The Josephus problem

n people stand in a circle, every k-th is removed, round and round, until one is left. The page
[`index.html`](index.html) demonstrates it and explains the mathematics, with proofs. It is one self-contained
file with no dependencies and works from a `file://` address.

## What is on the page

- **The stage.** The circle as people with hats, a counter who points, and an exit for everybody who is counted
  out: a trapdoor with a form in triplicate, a hook, a cannon, a polite swan, a sofa that eats people, a promotion,
  a call on hold, balloons, a claw, a slide, a fence. Eight scenes (an office, a lifeboat of accountants, a dinner,
  a game show, garden gnomes, robots, penguins, sheep), six kinds of light, five seats for the camera. Those who
  can count worry and edge towards the safe place; somebody argues about zero; the minutes keep a line for everyone
  who left, and the last one gets a certificate. The order, the steps, the laps and the safe places are the page's
  simulation. The people, their lines and the exits are invented.
- **The mathematics on the stage.** The gaps can stay open, or close after every lap (k = 2 halves the circle) or
  after every removal, or close with “one” moved to the top, which is the renumbering of section 03. The digits of n
  in binary walk (section 02), and J(n, k)/n for n up to 56 and k up to 33 is a landscape to click on. With the
  stage n goes up to 3,000, in a spiral or a bowl.
- **The circle.** The plain circle, small beside the controls, and large after the button *Plain circle* or the key
  `V`. n from 1 to 300 (3,000 with the stage), k from 1 to 999. Step, Back, Run/Pause, Reset, a speed slider and a slider over
  the removals. Run counts one person at a time; the count moves only when a button is pressed (the stage opens with a two-second wave, not with reduced motion). Removed people carry
  the step at which they went; the count is drawn with a pointer and the numbers called; an option marks the
  safe places (the last m to remain). Presets: Josephus (41, every 3rd), 16 and 19 people with k = 2,
  10 people with k = 3, the ship puzzle (15 + 15, every 9th), the *Jinkōki* stepchildren (15 + 15, every 10th),
  200 people with k = 7. Hovering a person gives the position, the step of removal and the count that did it.
- **k = 2.** J(2j) = 2J(j) − 1, J(2j + 1) = 2J(j) + 1, the closed form J(2^m + ℓ) = 2ℓ + 1, the binary rotation,
  a picture of the first lap with old and new numbers, the sawtooth.
- **Any k.** g(n) = (g(n − 1) + k) mod n with the renumbering drawn; the O(n) loop; the lap-at-a-time rule
  (about k·ln n steps) with a proof and a box for n of up to 60 digits.
- **The order of removal.** The numbering argument (every count gets a number; the person removed at step i
  carries k·i), the backward rule that gives the whole Josephus permutation, the one-step recurrence, cycle
  lengths, the single-cycle cases (A163782, A163783).
- **Odlyzko and Wilf.** D(m) = ceiling(k·D(m − 1)/(k − 1)), J(n, k) = k·n + 1 − D(m) for the first
  D(m) > (k − 1)·n, derived from the backward rule; K(k) for k = 2 … 10; their Theorem 1 and Corollary 1 checked;
  the rounding digits and their conjecture; the restarts of the sawtooth as first differences of D
  (A005428 for k = 3, A005427 for k = 4); the link to the 3/2 pages `../oeis-a112088/` and `../oeis-a117590/`.
- **Pictures.** J(n, k)/n against n for k = 2, 3, 5, 9; a heat map over n and k; a polar plot of where the last
  person sits.
- **Variants.** The last two and three; choosing k (every place can be made safe: a proof with Bertrand's
  postulate and the Chinese remainder theorem, carried out for n ≤ 40); k = lcm(n + 1, …, 2n) removes the second
  half first; counting direction; a table of off-by-one conventions.
- **History**, short, and a table of 19 OEIS entries compared term by term.

## Conventions

- People are numbered 1 … n clockwise; positions are 1-based.
- The first count starts at person 1, who is counted "one". The k-th person counted is removed, so the first to
  go is person k (when k ≤ n). The next person still in the circle is then "one".
- J(n, k) is the number of the last person left; g(n, k) = J(n, k) − 1 is the same with positions from 0.
- A removal is a step; there are n − 1 steps. In the permutation the person left counts as step n.
- This is the convention of OEIS A032434 and of the Wikipedia article. Other conventions (person 1 removed
  first, "skip k", anticlockwise) are in the table of section 08.

URL parameters: `?n=41&k=3&step=20` opens the circle at a given moment, `&count=2` inside a count,
`&safe=2` marks the last two, `?preset=ship` (ids: `josephus`, `pow2`, `pow2plus`, `ten`, `ship`,
`stepchildren`, `large`).

The stage: `set` (`office`, `lifeboat`, `dinner`, `show`, `gnomes`, `robots`, `floe`, `sheep`), `exit`, `light`,
`view`, `form`, `close`, `act` (`march`, `land`), `hats`, `face`, `zoom`, `seed` and the sliders by name, for example
`?set=floe&n=20&k=4&close=each`. *Copy link* writes them. `look=plain` opens the plain circle. The page remembers the
settings of the stage in the browser. `screenshot1.jpg` is `?n=41&k=3&exit=swan` during step 7.

## How the stage is drawn

WebGL 2 without a library. The figures are signed distances joined softly and turned into meshes when the page opens,
in a second thread where the browser allows it; until the fine ones are ready coarse ones stand in. One lamp with a
soft shadow, a mirrored floor, haze lit through the shadow map, focus and glow. The picture is drawn only while
something moves, with fewer pixels when the frames take too long. Without WebGL 2 or float render targets the page
shows the plain circle and hides the controls of the stage.

## Test

```
node test.mjs
```

About half a minute, no dependencies. It simulates the circle count by count (a separate implementation from the
page's) and compares with it: the page's simulation, the recurrences, the closed form and the binary rotation
for k = 2, the lap rule, the Odlyzko–Wilf iteration, the backward rule for every step, the numbering table.
With exact integers it checks Theorem 1 (−(k − 2) < D(m) − K·(k/(k − 1))^m ≤ 0), D(m) = floor(K(3)·(3/2)^m) for
m < 200, the digits of K(3) and K(4) against the OEIS, the restarts, the single-cycle criterion, the
construction of a k for every place (n ≤ 44), the conventions, the presets, the ship seating and its mnemonic,
the *Jinkōki* story with the change of direction, every listed OEIS term, and the numbers quoted in the text.
For the stage it checks
the seating against the simulation (the circle that closes up, the renumbering of section 03, the halving for k = 2),
the binary march, the cast, the exits, the lines, the settings and links, and that the meshes are closed.
Then it runs the page's script against a stub DOM, without the stage: presses Step, Back, Run, Pause, Reset, moves the slider,
picks every preset, tries extreme n and k, and asks every canvas for tooltips at 900 and 343 pixels.

## Sources

Read for this page (December 2026):

- Josephus, *The Wars of the Jews*, tr. W. Whiston, book III, ch. 8, §1 and §7 (Project Gutenberg 2850): forty
  others in the cave, lots, left with one other man. No circle and no count of three in the text.
- W. W. Rouse Ball, *Mathematical Recreations and Essays*, Macmillan, printing of 1905 (Project Gutenberg 26839),
  "Decimation": the circle story attributed to Hegesippus, places 31 and 16; the ship puzzle with 15 Turks and
  15 Christians, every ninth, cited to Bachet (problem XXIII) and earlier Tartaglia; the places of the
  Christians and the mnemonic line.
- A. M. Odlyzko and H. S. Wilf, "Functional iteration and the Josephus problem", Glasgow Math. J. 33 (1991),
  235–240, in the copy on Odlyzko's pages (the text layer of that PDF is unusable; pages 1, 2, 4, 5 and 6 were
  read as images). The procedure (1), Theorem 1, Corollary 1, K(3) = 1.62227050288476731595695098289932411…,
  the remark that the formula is no improvement without another way to K(3), and the conjecture on the digits.
- Wikipedia: "Josephus problem" (the attribution to Bachet 1612 via Dowdy and Mays; Halbeisen and Hungerbühler's
  constant 0.8111…; the lap-at-a-time recurrence, which is marked "citation needed" there and is proved on the
  page), "Siege of Yodfat" (67 CE, 47 days), and the Japanese article ままこ立て (*Jinkōki* 1627, the stepchildren
  story, the unsourced sentence about Seki).
- OEIS: A006257, A032434, A054995, A088333, A181281, A007495, A321298, A061419, A061418, A005428, A073941,
  A081614, A081615, A005427, A390254, A163782, A163783, A083286, A390321.

Not read, and worded accordingly on the page: Hegesippus, Bachet, Tartaglia, the *Jinkōki* itself, *Concrete
Mathematics* (cited through Odlyzko and Wilf and the OEIS; the proofs on the page are complete without it),
Halbeisen and Hungerbühler (1997). That Hegesippus is a late Latin reworking of Josephus is from memory.

Notes:

- The proof that every place can be made safe is written for this page. *Concrete Mathematics* has exercises of
  this kind, as far as I remember; I did not check them.
- In section 4 of Odlyzko and Wilf, the table of c(α) prints 2.0763957… against α = 1.25. By computation that is
  c(4/3) = K(4) (OEIS A390321); c(5/4) = K(5) = 2.6872305827… Their values at 2.5 and 5.5 also differ from an
  exact computation (1.2832…, 1.0940…). The page does not use that table.
