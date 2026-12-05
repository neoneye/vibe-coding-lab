# Sword smithing — design

Date: 2026-12-06. Directory: `sword-smithing/` (single self-contained `index.html` + `test.mjs` +
`screenshot1.jpg`). Gallery tags: `edu, sim, history`.

## What the owner asked for

"A standalone html page, where the user can hammer on hot metal and shape it into swords. When is
the metal hot enough or too cold. And some wild hammering on metal sounds. … multiple example shapes
that the user can try out. With instructions on how to hammer out a sword."

Clarified in conversation:

- **Purpose: learn real smithing, with various types of metal.** This is an educational simulation,
  not a game. There is no score, no timer to beat and no win screen. The CLAUDE.md rule applies: be
  faithful to the real phenomenon.
- **Heat treatment is included** (normalise → quench → temper), not just shaping.
- **Time scale (owner chose):** temperatures, working windows and cooling rates are real, but each
  blow moves several times more metal than a real one (about 5×), so a sword takes roughly
  10–20 minutes. The panel says so plainly ("each blow ≈ 5 real blows").
- **Quench cracks (owner chose):** real odds. Before the plunge, the panel shows the crack risk
  computed from steel, quenchant, temperature, cross-section and clay (e.g. "water, 1095, thin edge:
  ~15%"). The outcome is rolled from a seed shown in the report. Doing it right keeps the risk low,
  but never zero in water or brine. Tests assert the probabilities, and fix the seed for outcomes.
- **Hammering is click to strike.** The blow lands where the cursor is, and holding the button
  longer gives a heavier blow.
- **Approach A:** a 3D bar made of a grid of thickness cells, rendered with three.js (see
  Approaches).

## Intent

After ten minutes or so, someone who has never stood at an anvil should understand:

- **Colour is temperature.** You can judge working heat by eye, and each metal has its own working
  window.
- **Hammering moves material, it doesn't remove it.** Volume is conserved. Drawing out makes the bar
  longer, and spreading makes it wider. Bevelling an edge lengthens that edge, so the edge becomes
  convex and the blade curves toward the spine. That's why smiths pre-curve a blank before
  bevelling.
- **Why working too cold cracks the metal, and why too hot burns it.**
- **Why heat treatment makes a blade a sword.** A quench hardens it, a temper makes it tough, and
  getting either wrong ruins it.
- **How the metals differ.** Bronze hardens by cold hammering, not by quenching. Wrought iron never
  hardens. Pattern-welding is forge welding plus folding. 1095 can be given a hamon.

## Goals

- **The full process**, with the bar on screen at each stage: forge, anvil, normalise, quench,
  temper, finish (grind/polish/etch), and an optional flex test at the end.
- **Five metals**, each teaching something different (table below).
- **Six example shapes** with step-by-step instructions. Each is shown as a ghost outline (top view)
  plus a target thickness profile (side view) to forge toward.
- **Heat you can read.** The bar glows from the blackbody colour of each cell's temperature, plus
  an optional thermometer readout and a colour/heat legend. Clear in-world feedback: "too cold —
  back in the fire", sparks when burning, a crack appearing.
- **Wild synthesised sound**: anvil ring, rebound taps, quench hiss and boil, oil flare-up, the roar
  of the bellows, the crackle of burning steel, and a crack tick.

## Non-goals

- Scores, ratings, achievements, timers, levels or play-as modes.
- Grinding as a skill. Finishing is one automatic step that removes scale and refines the surface
  so the hamon and pattern show. The shape is the user's forging.
- Hilt, guard, pommel assembly and sharpening.

## Anti-goals (it would be a failure if…)

- The metal deforms like clay, regardless of temperature or metal type.
- Volume isn't conserved: a bar shrinks or grows from hammering alone.
- Heat treatment is a single "harden" button with a guaranteed result.
- All metals feel the same.
- The sound is a single sample-like "clang" repeated.
- Needing a server, build step or audio files: it's one HTML file. three.js comes from the CDN with a
  pinned version, as on the lab's other three.js pages (e.g. `three@0.170.0` via jsdelivr).

## Metals (data values are approximate but in real ranges)

| Metal | Teaches | Working window | Burns / fails | Heat treatment |
|---|---|---|---|---|
| **1084 carbon steel** | the forgiving starter | ~1150 → ~800 °C | burns above ~1250 °C (sparks, pitting) | non-magnetic ~770 °C; quench in fast oil (water risks cracking); temper 200–300 °C |
| **1095 high-carbon** | a narrower window; the hamon | ~1100 → ~820 °C | cracks quickly if worked cold; burns above ~1200 °C | shallow hardening: needs water/brine or very fast oil; clay coat → hamon + sori; water crack risk is real |
| **Wrought iron** | fibrous, forgiving, never hardens | ~1300 → ~900 °C (welding heat is fine) | below ~900 °C it splits along its slag fibres | quenching does nothing; flex test bends and stays bent (the La Tène sword story) |
| **Tin bronze (~10% Sn)** | work cold, anneal often | cold hammering (room temp) | hammered above ~700 °C it crumbles (hot-short); melts ~950 °C; cracks if strained too far without annealing | hardened by cold work only; anneal at dull red (~600 °C) to soften |
| **Pattern-welded (1084 + 15N20 stack)** | forge welding + folding | weld at ~1250–1300 °C with flux; then like 1084 | cold or unfluxed welds delaminate | like 1084; etch reveals the layers |

Stainless steel was floated as a "maybe". It's left out: five metals already cover the lessons.

## Example shapes

Each shape has a suggested historical metal, but any metal can be chosen with any shape (the guide
then notes the mismatch). Each has a starting stock, a target outline and thickness profile, and its
own instruction steps.

1. **Bronze-age leaf sword** (bronze): starts from a *cast* blank (thick edges). Cold-hammer the edges
   thin and hard, and anneal between passes.
2. **Celtic La Tène sword** (wrought iron): a long, straight, soft blade.
3. **Roman gladius** (1084): short, wide, with a long tapered point.
4. **Viking sword** (pattern-welded): build the billet, weld, fold, then draw out a broad,
   parallel-sided blade with a fuller.
5. **Katana** (1095): straight blank forged with its edge bevel. Clay coat thick on the spine, thin at
   the edge. Water quench → the blade gains sori and a hamon.
6. **Longsword** (1084): long, with distal taper, a diamond cross-section and an oil quench.

**Instruction steps** appear in a side panel as a checklist. Steps tick off automatically when their
condition is met in the simulation (e.g. "tang drawn to ≤ 12 mm wide over 120 mm"). Every step says
*why*. This is guidance, not grading.

## Stages and interaction

1. **Forge.** Drag the bar so a section of it sits in the coals. The bellows button (or hold B) raises
   the fire's temperature. Heat flows along the bar by conduction. Leaving the bar in a hot fire too
   long grows coarse grain (shown in the report; normalising fixes it) and eventually burns it.
2. **Anvil.** Strike by clicking on the bar.
   - **Blow weight:** how long you hold the button sets how heavy the blow is (a ring fills under
     the cursor).
   - **Tools (1–5, the fuller being the fifth, listed under My calls):**
     - *flat face:* draws out, spreading in both directions.
     - *cross-peen:* moves material mostly perpendicular to the peen, with a toggle for the peen
       direction.
     - *horn:* bends the bar into a curve.
     - *hardy:* cuts, to trim or to cut part-way for folding.
   - **Handling:**
     - *Flip (F):* turns the bar over so the other face is up. The anvil is flat, so you have to
       flip to bevel both sides evenly.
     - *Edge (E):* stands the bar on its edge. Striking it then narrows the width and thickens the
       edge (upsetting).
     - *Move:* drag the bar along the anvil.
   - **Camera:** right-drag tilts it. It never turns by itself.
   - The anvil, contact with it, and the air cool the bar. Thin sections cool fastest.
3. **Normalise.** Heat the whole blade above its critical temperature, then let it cool in air (with
   a fast-forward button). Three cycles refine the grain, and the panel explains why.
4. **Quench.**
   - *Magnet test:* touching the bar with a magnet shows whether it still sticks.
   - *Choices:* the quenchant (water, brine, oil); for the katana, the clay pattern (a preset for
     each shape, with a simple paint tool); and the entry direction (tip-first vertical vs
     sideways).
   - *What it decides:*
     - Cooling rate per cell decides martensite vs pearlite.
     - Asymmetric entry warps the blade.
     - Expansion of the martensite edge against a soft spine produces sori.
     - Quench severity, cross-section changes and the steel together set crack risk.
5. **Temper.** Set the oven temperature and time (fast-forwarded), or torch the spine and watch the
   temper colours run (straw ~200 °C, bronze ~240 °C, purple ~270 °C, blue ~300 °C). Waiting too long
   before tempering a water-quenched blade can crack it.
6. **Finish.** One automatic grind, polish and etch. It strips scale and reveals the hamon and the
   pattern-welded layers.
7. **Report and flex test.**
   - *Report:* edge and spine hardness (HRC, or HV for bronze), toughness, the shape match against
     the outline (as a percentage, informational), and a list of flaws (cracks, burnt steel, coarse
     grain, delamination, warp, soft edge).
   - *Flex test:* the blade bends in a vice and either springs back, stays bent or snaps.

Bronze skips stages 3–5. Its cycle is cold hammering ↔ annealing in the forge.

## Simulation model (approach A)

- **Bar = a Lagrangian quad mesh in the plane of the blade.**
  - *Each cell stores:* top and bottom surface heights (thickness can vary across the width, which
    gives bevels), temperature, plastic strain, damage, grain size, carbon/metal identity (layer
    index for pattern-welded), phase fractions (austenite, martensite, pearlite) and temper state.
  - *Each node stores:* its in-plane position, so the outline and the curvature come from the mesh
    itself.
- **A strike** squashes the cells under the hammer face in thickness. Because volume is conserved,
  the cells grow in area. How that area splits between length and width depends on the tool (flat:
  both, peen: biased) and on the neighbours' resistance. Afterwards the mesh is relaxed toward each
  cell's target area. Local lengthening of a thinned edge then bends the blade by itself (and that
  has to be tested).
- **Deformation per blow** is the blow energy divided by the metal's flow stress at that temperature,
  capped. Below the working window it barely moves, and damage accrues instead. When damage passes a
  threshold, a crack forms and grows with further blows. Above the burn temperature, the cell is
  marked burnt.
- **Thermal:** per-cell temperature with heating by the forge zone, conduction along the bar,
  radiation and convection to air (scaled by thickness), contact cooling on the anvil, and quench
  cooling with a boiling-film phase for water. Forging runs in real time. Normalise, temper and
  air-cooling waits have fast-forward.
- **Scale:** grows on hot cells and flakes off as particles when struck. It thins the bar very
  slightly.
- **Heat treatment:**
  - *Austenite:* forms between Ac1 and Ac3.
  - *Quench:* martensite forms where the cooling rate through ~800 → 500 °C beats the steel's
    critical rate (clay slows it, oil is slower than water, water slower than brine). Expansion of
    the martensite cells bends the blade.
  - *Temper:* hardness after tempering comes from the Hollomon–Jaffe parameter.
  - *Bronze:* hardness rises with accumulated cold strain, and annealing resets it.
- **Shared logic:** all of the model lives in a `<script id="shared-code">` block with its own tests,
  run by `test.mjs` in Node.
- **What the tests check:**
  - volume is conserved;
  - bevelling bends the blade toward the spine;
  - cooling times are plausible;
  - each metal's quench outcome is right (1084 hardens in oil, 1095 hardens in water but is soft in
    slow oil, wrought iron never hardens);
  - temper hardness falls with temperature;
  - bronze work-hardens, and annealing resets it.

## Rendering, UI, sound

- **three.js** loaded the same way as in the lab's other three.js pages. The scene is a forge with
  coals, an anvil, the bar, a quench tank and a vice.
  - *Glow:* each cell's emissive colour comes from blackbody colour × temperature.
  - *Surface:* scale is shown as dark flakes. Burnt areas get sparks and pitting.
- **Canvas:** the backing store is sized in device pixels (the owner is on a retina Mac).
- **Side panel:** shape, metal, current stage, the instruction checklist, a heat legend with the
  working window marked for the current metal, and a thermometer toggle.
- **A small side-view strip** shows the thickness profile against the target.
- **Sound, all synthesised with Web Audio** (no audio files):
  - *Strike:* noise transient plus inharmonic anvil modes. Hot steel gives a duller thud, cold steel
    rings brighter, and a cold strike on bronze gives a sharp clink.
  - *Between blows:* random rebound "ting-ting" taps on the anvil face.
  - *Quench:* hiss and boil, and an oil flare-up whoosh.
  - *Forge:* the bellows roar and the coal crackle.
  - *Steel:* sparks crackle when it burns, and a crack makes a sharp tick.
  - *Controls:* a mute button (M) and master volume.
- **Debug handle:** `window.__forge` with synchronous step/strike hooks and `?shape=` / `?metal=` /
  `?stage=` URL params, used for headless screenshots and the selftest (rAF doesn't advance under
  headless virtual time).

## Delivery

- Add the folder to `gallery-tags.yaml` (`edu, sim, history`) and the README.
- Give the page a `<meta name="description">` (≤160 chars) and a `screenshot1.jpg`, then run
  `python3 build_gallery.py`.
- Verify in the Browser pane, then Chromium and Firefox. Check for overlapping labels and missing
  margins.
- Exported images aren't in scope (there's no save-image feature).

## Approaches considered

- **A. A thickness-cell grid in 3D with three.js. Chosen by the owner.** The physics is honest (volume
  conserved, bevels bend the blade) at a cost that's practical, and 3D makes bevels, distal taper,
  sori and the hamon readable.
- **B. A flat 2D canvas (top view + side view).** Quicker, and clear as a diagram. But it loses the
  feel of hot metal on an anvil, and bevels and the hamon barely show.
- **C. A full 3D deforming mesh.** It looks the most realistic, but volume conservation is hard to
  keep honest, it's slower and fragile, and a blade is a thin plate, so A captures the same physics.

## My calls (owner can override)

- **Folder and tags:** the folder is named `sword-smithing/`, tagged `edu, sim, history`.
- **Scope:** five metals, with stainless left out. Six shapes, as listed above.
- **Stages:** the flex test and the automatic finish step are included. Grinding as a skill and hilt
  assembly are excluded.
- **Timing:** forging runs in real time. Normalise, temper and cooling waits are fast-forwarded.
- **Mismatches:** any metal can be used with any shape, and the guide says so when it's a
  historically odd pairing.
- **Free stations, not a wizard.** Where the bar is (forge, anvil, tank, oven/torch, vice) is what you
  are doing. The checklist suggests the next step but doesn't lock anything. You can always go back:
  reheating a hardened blade above Ac1 re-austenitises it and wipes martensite and temper. A blade
  reheated and cooled slowly is annealed and can be forged again. A cracked blade stays cracked.
- **Pattern-welding is partly abstracted.** A **flux** button sprinkles borax on the hot billet. The
  first light blows at welding heat set the weld per cell (unfluxed or below ~1200 °C → a delamination
  flag). **Fold** is one guided action: notch on the hardy, then an animated fold, after which length
  halves, thickness doubles, the layer count doubles and a fresh weld is needed. The cell mesh stores a
  layer coordinate plus the global layer count, and the etch reads layers from depth ÷ thickness, so
  bevels and grinding cut through the layers.
- **A fifth tool, the fuller** (a top fuller, set on the blade and struck), thins a narrow channel
  along the blade. The Viking sword and the longsword use it.
- **Grade:** the 15N20 in the pattern-welded stack is modelled as having the same hardenability as
  1084. The difference only shows in the etch (bright layers).

## Left to the builder

- Exact grid resolution, relaxation scheme and flow-stress curves (within the real ranges above).
- Exact Web Audio voice design.
- UI layout details and keyboard shortcuts beyond those named.
- How the clay paint tool and the step conditions are encoded.
