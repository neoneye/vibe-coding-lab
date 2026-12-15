# Difference Engine: design

## Intent

A faithful, educational simulation of Charles Babbage's difference engines, built up in three steps the way the history went: the idea first, then the part of Engine No. 1 that was actually built, then Engine No. 2 as the Science Museum finally built it. It sits beside the Antikythera mechanism, Colossus and the Jacquard loom: a real machine you turn and watch. It is not a game: no score, no challenges.

Success is someone with no background turning the handle on tab 1 and understanding why a table of squares can be made by adding alone. They then see the same adding done by brass wheels on tab 2, and on tab 3 watch the full engine work through a seventh-order polynomial and print the table.

## Goals

- **Exact arithmetic.** Every number the page shows is what the real machine would hold. This includes carries, overflow at the column's width, and negative numbers held as ten's complements.
- **Three tabs on one page**, each a real machine or method, in historical order.
- **Shared core.** One adding core drives all three tabs, so the arithmetic is tested once.
- **Turn it yourself.** Each tab can be stepped by hand (one handle turn at a time) and also run continuously at a chosen speed.
- **Watch the inside.** Each tab shows which column is adding into which, and when a carry happens.

## Non-goals

- The Analytical Engine.
- Modelling all 2,000 or 8,000 parts. The 3D models show the parts that make the arithmetic visible: figure wheels, columns, the crank, carry levers, frame and printer. They leave out the cams, gearing and locks.
- Babbage's "miracles" soirée trick (a sequence that suddenly changes law). How he set the fragment up for it isn't in the sources read, and faking it would mislead.

## Anti-goals

- Wrong arithmetic, or an animation that shows something the machine doesn't do (for example, all columns adding at once on Engine No. 2).
- Game mechanics (scores, timers, play-as modes).
- A model that turns by itself. The owner doesn't want 3D subjects rotating on their own.

## Approaches considered

- **One page, three tabs** (chosen by the owner). One `difference-engine/` folder; tabs v1, v2 and v3 share one adding core. One gallery entry, easy to compare tabs, arithmetic tested once.
- **Three separate pages.** Simpler pages, but the core would be copied three times and could drift apart. Rejected.
- **Content, decided by the owner: "A, real machines".** The three tabs are three real things in historical order, not one machine at three levels of detail.

## Facts the build rests on

Sources: Wikipedia "Difference engine"; Science Museum object co62243; Computer History Museum pages: babbage/, engines/, howitworks/, overview/.

**The 1832 demonstration piece** (assembled by Joseph Clement):
- About 2,000 parts; one-seventh of the planned Engine No. 1.
- 708 × 620 × 500 mm, about 220 kg.
- Works on 6-digit numbers with second-order differences.
- Lady Byron (1833): "raised several Nos. to the 2nd and 3rd powers, and extracted the root of a Quadratic equation".
- The full 1830 design used six orders of difference with 16 digits (CHM) or 20 (Wikipedia).

**Difference Engine No. 2:**
- Designed 1847–49. The Science Museum built the calculating section from 1985 to 1991; the printer was finished in 2002.
- Eight columns of 31 decimal digits (seventh-order differences); 8,000 parts; five tons; 11 ft long and 7 ft high.
- Negative numbers are held as ten's complements.
- Each digit has its own figure wheel. A wheel resting between values counts as jammed.
- A metal tab between 6 and 7 trips the carry lever when a wheel passes from 9 to 0.

**No. 2's cycle.** With the 4:1 reduction gear, four turns of the crank make one cycle, one step per turn:
1. Even columns (2, 4, 6, 8) are added to odd columns (1, 3, 5, 7) all at once; odd wheels passing 9→0 set carry levers.
2. Carries on the odd columns are applied in order, so they can ripple.
3. Odd columns (3, 5, 7) are added to even columns (2, 4, 6). Column 1 goes to the printer.
4. Carries on the even columns.

**No. 2's printer** makes an inked paper copy for checking, and a stereotype mould pressed into plaster for printing plates. It can be set for line height, number of columns, column margins, line or column wrapping, and a blank line every few lines.

**Gaps in the sources, settled as my calls** (marked as reconstructions on the page where it matters):
- **Layout of the 1832 piece:** 3 columns × 6 figure wheels; vertical columns, units at the bottom, numerals 0–9 round each wheel's rim; a handle on top, one turn per step.
- **Adding schedule of the 1832 piece:** the same two-phase odd/even idea, scaled down to 3 columns. Column 2 adds into column 1 and its carries ripple, then column 3 adds into column 2 and its carries ripple.
- **How No. 2 carries:** sequential ripple carry, shown as carry arms going up the column one digit after another. Swade describes them as a helix up the column, but no source read states that.
- **Which wheels No. 2 prints:** each preset sets a fixed decimal point on the column. The digits below it are guard digits, which is why a 31-digit engine suits tables printed to about 8 places: rounding builds up in the guard digits and stays out of print. The printer prints the window of wheels just above that point.
  - Integer presets (x², x³, x⁷, the mixed-sign polynomial, x²+x+41) put the point at the units wheel, and their window is wide enough for the preset's range (x⁷ prints 16 digits).
  - The log table puts 15 guard digits below the point and prints 8 decimals.
  - The digits-printed setting starts at each preset's own default. The sources don't say which wheels the printer read.
- **What the log table shows:** mainly the fit drifting. The 7th-order fit covers a short interval, the engine runs on past it, and the readout marks the step where the printed log stops matching the true one. A second readout shows the rounding error that has built up in the guard digits, still too small to reach print. The page text says both: table makers set the engine up afresh at each new interval, because the fit only holds there; the guard digits are why rounding never forced them to.

## The three tabs

The page opens on tab 1. `?v=1|2|3` opens a given tab, and `?shot` is the gallery still mode, as other pages use.

### Tab 1 · The method of differences (2D)

- A flat, clear view of a few number columns: value, 1st difference, 2nd difference, and up to 4th for the cubic and quartic presets.
- **The handle.** Each turn adds every column into the one to its left, using the old values, which is how a person does it by hand. Arrows show each addition and digits roll.
- **A table grows beside it,** and a "check" column computes f(x) directly, to show they agree.
- **Presets:** squares, cubes, triangular numbers, x²+x+41 (Euler's prime-rich polynomial), and your own polynomial (type its coefficients).
- **A short explanation:** why the last difference is constant for a polynomial, and why that meant tables could be made by adding alone, with no multiplying.

### Tab 2 · The 1832 fragment (three.js)

- A brass and steel model: 3 vertical columns of 6 figure wheels, the frame, and a handle on top.
- **One handle turn is one step:**
  1. Column 2 adds into column 1. The wheels turn, and any wheel passing 9→0 sets its carry lever, which flips visibly.
  2. The carries ripple up.
  3. Column 3 adds into column 2, and its carries ripple the same way.
- **Overflow wraps** at 999,999, as the six wheels would.
- **Presets:** squares, triangular numbers, x²+x+41, and a quadratic you type.
- **A reading of the numbers** under the model. A wheel picked by hover shows its digit.
- **A caption with the facts** (2,000 parts, 220 kg, one-seventh of Engine No. 1, Lady Byron's quote) and what is reconstructed.

### Tab 3 · Difference Engine No. 2 (three.js)

- **The model:** 8 columns × 31 figure wheels in a long frame, a crank at the right end, and the printer and stereotype apparatus at the left, as in the real machine.
- **One crank turn is one step of the four-step cycle** above, with a phase indicator (1/4 … 4/4). The adding step for each phase shows on the wheels, and carries ripple up the column.
- **Negative numbers** show as ten's complements on the wheels, so 9s run along the top of a negative column. The decoded value shows beside it.
- **The printer:**
  - Each cycle prints column 1 on a strip of paper beside the model, and on a stereotype mould shown as type pressed into a plaster slab.
  - Settings: digits printed (default 8), number of columns, and a blank line every N lines, from the CHM list.
- **Presets:**
  - x², x³, x⁷;
  - a seventh-order polynomial with mixed-sign coefficients, which needs complements;
  - x²+x+41;
  - "A table of logarithms": a seventh-order fit to log₁₀ x over a short interval, computed as fixed-point integers. The printed table is shown against the true log, so you can see why table makers set the engine up afresh every so often.
- **Setting up.** No. 2's columns add in two half-steps, and the later even phase uses odd columns that were already updated. So the starting wheel values are not the plain forward differences. The core works out the right starting values, so that column 1 prints f(x0), f(x0+1), … exactly. A note on the page explains why they differ from tab 1's.
- **Full speed** turns the crank continuously, at an adjustable speed up to many cycles a second. Below a threshold speed the wheel animation is simplified (snaps instead of rolls).

## The adding core (shared)

- **One engine model** with `columns`, `digits` and a schedule. The schedule is "sequential" (tab 1), "fragment" (tab 2) or "No. 2" (tab 3).
- **Exact integers:** BigInt; values are kept modulo 10^digits.
- **One step returns an event list** for the view to animate: which column added into which, the digit-by-digit result, which carry levers tripped and the order the carries rippled in. The arithmetic is computed once, and the views only animate the events.
- **Ten's complement** encode and decode for display.
- **Set-up from a polynomial** (coefficients, x0, step) for each schedule.
- **Tests** in the repo's usual pattern: a `shared-code` script block run by `node difference-engine/test.mjs`.
  - Column 1 equals the polynomial exactly for every preset, on all three schedules, over many steps. For the log table, column 1 is checked against the polynomial on exact integers, and what is printed is checked separately against the window above the decimal point.
  - Complements round-trip.
  - Carries ripple through runs of 9s.
  - Overflow wraps at the column width.
  - No. 2's 31-digit columns hold 31 digits exactly.

## Constraints

- **One self-contained `index.html`** in `difference-engine/`, with three.js 0.170 from a CDN via an import map, like the other pages. Add it to `gallery-tags.yaml` (tags: computer, history, edu), the README and the gallery (`python3 build_gallery.py`).
- **A meta description** of at most about 160 characters, and a `screenshot1.jpg` gallery still.
- **Retina sharpness:** the 2D canvas is sized in device pixels.
- **Orbiting** works by left-drag, since the owner has no right-drag on the trackpad.
- **Verify in the browser** before committing, in Chromium and Firefox where possible. Check for overlapping labels, missing margins, and phone width.

## Left to the builder

- **Look:** palette, typography and the exact geometry of frames and wheels. Brass and steel, Victorian engineering, readable numerals.
- **Animation pacing** and the speed threshold for the simplified animation.
- **How the user's own polynomial is typed in.**
- **Which tab-3 parts get labels or hover notes.**
- **The order of work, and how to split the page's code into sections.**

## Revision: the gear trains are shown (2026-12-15)

The owner found the 3D models hard to follow because they showed no gears. This replaces the non-goal "they leave out the cams, gearing and locks", the 1832 layout under "Gaps in the sources", and the plain carry arms of No. 2.

- **1832 piece.** Sources: Lardner, Edinburgh Review, July 1834 (full mechanism); Babbage, Passages (1864), chapter V and its engraving. The table column is on the right. Figure wheel, unbolting wheel with wedge, bolt, adding wheel, bolting finger; ratchet, claw, spiral carry fingers. Each column stands 0.42 of a wheel pitch above the one on its left: the adding wheel must be level with the next column's unbolting wheel, and the engraving measures the same. Neighbouring columns turn opposite ways, as the engraving's numerals show.
- **Engine No. 2.** Source: the Science Museum's technical description on ed-thelen.org. 40-tooth figure wheels with four runs of 0 to 9, sectors between columns with three lift positions, drive arms and nibs, carry levers (unwarned, warned, carried), 30 carry arms at 22.5 degrees with one double gap (two turns a carry), locks, racks, bevel drive, cam stack, 4 to 1 reduction. At rest after steps 1 and 3 the giving columns really stand at 0.
- **Kinematics** are pure functions in the shared core (`MECH`), tested for continuity and for wheel plus sector always holding the digit.
- **Views:** whole machine, two digits close up, from above, the carry (No. 2), from behind; parts named on request and on hover.

## Revision: real brass (2026-12-15)

The metal read as tan plastic. It is now a `metal()` material (MeshPhysicalMaterial plus a shader patch), after a photo of
an Engine No. 2 wheel at the Computer History Museum: anisotropic lathe grooves round each part's own axis (straight grain on
plates), patchy tarnish with a per-copy `seed`, chamfered edges from `slab()`, and a `studio()` environment of bright panels
with dark gaps. The figures on the barrels are black wax in full metal. Grooves fade out before they alias, and are weaker on rods.

## Revision: path tracing, zoom, fullscreen (2026-12-15)

- **Path tracer** (`pathTracer()`, own WebGL2 code): starts about 0.2 s after the last change in `stage.render()`. Two-level BVH: one tree per
  shape (built once), one over the placed copies (rebuilt at each stop). Same lamps (`LAMPS`, key light as a 5.5° disc), lathe
  grooves and tarnish as the raster picture; lamp sampling with MIS, anisotropic GGX, scrambled Sobol. An edge-aware filter hides
  the grain until about 700 samples; it stops at 1024. It fades in from 12 samples. Work is cut in rows paced by GL fences. `?nopt` turns it off.
- **While moving**: raster, with the key light split in four for soft shadow edges and a lit table instead of a flat shadow.
- **Zoom** was broken because OrbitControls moves the camera inside the wheel event, so the draw-on-change check missed it; the stage now listens to `change`.
- **F** fullscreen on `.stage`, Esc leaves; where the browser refuses, the view fills the page instead.
- Checks: `?trace=N` draws N samples at once, `__de.pt` shows state and sample count.

## Revision: made and used metal (2026-12-15)

- **Shapes**: `slab()` rounds its edges (2 to 3 steps) and `soften()` gives flats a flat normal right up to the edge. `gearGeo`
  varies each tooth a little in place, height, width, lean and root depth (looks only; the gearing is computed, not collided).
- **Surface**: one GLSL function, `wear()`, shared by the raster and the traced picture: turning grooves with deeper tool bites,
  cutter ripple on tooth flanks, filed unevenness, scattered scratches, knocks, rubbed edges, tarnish that spares the edges.
  Each mark fades out when a pixel can no longer hold it. Reflections use the `quick` version.
- `Run` starts its first turn at once (it used to wait out one whole turn).

## Revision: an imagined Engine No. 3 (2026-12-15)

Asked to speculate about a third engine with other mechanics. Tab 4 keeps the chain of columns but lets it flow: differences become
slopes, and y'' = c + ky·y + kv·v is solved by rolling. The page says plainly that it is imagined.

- **Mechanics** (each one real): ball and disc integrators (James Thomson), rope torque amplifiers and the whole idea of a
  differential analyser (1920s, 1931), change wheels of 1/4 to 2 with an idler for the sign, a bevel differential as adder, pen on a
  lead screw, counter with Geneva carries. The feedback is Babbage's "engine eating its own tail".
- **Core** `ROLL` in the shared code: small-step integration with slip, shaft angles as pure functions of the state (`turns`), tested
  against exact solutions, against meshing rates, and for the counter. The engine stops when a ball reaches the rim or the pen its edge.
- **Slip** starts at 0.1 % (0 to 3 %), so the error column is never empty: the loss of exactness is the point of the comparison.
- **Tracer**: textures with `userData.live` (the chart paper) are copied into the atlas again at each stop.
- Not modelled: scuffing of a single ball, rope tension, how starting values are set.
