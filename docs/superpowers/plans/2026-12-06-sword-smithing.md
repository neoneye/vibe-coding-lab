# Sword Smithing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `sword-smithing/`, one self-contained page where you heat, hammer, heat-treat and
test real sword blades in five metals, with honest physics and wild synthesised sound.

**Architecture:**
- **Model:** all of it lives in `<script id="shared-code">` as `const Forge` (pure functions over a
  `Bar` object, no DOM) plus `const ForgeTests`. `test.mjs` runs that block in Node.
- **Rendering:** a module script renders the model with three.js (r0.170 from jsdelivr) and drives
  the UI, the Web Audio synth and the `window.__forge` debug handle.
- **The bar:** a Lagrangian quad mesh in the blade's plane. Each cell has top and bottom heights,
  temperature and metallurgical state.

**Tech Stack:** HTML, ES2022, three.js 0.170.0 (CDN, pinned), Web Audio API, Node ≥ 18 for tests,
headless Chrome for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-06-sword-smithing-design.md`. Read it first: it holds the
owner's intent, the metals table, the six shapes and the stages.

## Global Constraints

- **Files:** `sword-smithing/index.html` (everything), `sword-smithing/test.mjs`,
  `sword-smithing/screenshot1.jpg`. No other runtime files, and no audio files.
- **three.js:** `import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";`
  (the same pin as `circus-maximus/`).
- **Educational, not a game:** no score, timer, win screen or achievement. The shape match is
  reported as an informational percentage.
- **Units:** mm, °C and seconds of simulated time throughout the model. Hardness is stored as HV
  and shown as HRC when ≥ 20 HRC (HV for bronze and wrought iron).
- **Time scale (owner's choice):** temperatures, working windows and cooling rates are real. Each
  blow moves `BLOW_SCALE = 5` times a real blow. The panel says "each blow ≈ 5 real blows".
- **Quench cracks (owner's choice):** real odds, shown before the plunge, rolled with a seeded RNG
  (`mulberry32`). The seed is shown in the report and can be set with `?seed=`.
- **Stations are free, not a wizard.** You can always go back. A crack is permanent.
- **Camera:** it never moves by itself (owner's rule: no auto-rotate). Right-drag tilts it.
- **Canvas:** the backing store is sized in device pixels (`devicePixelRatio`), as the owner is on a
  retina Mac.
- **Gallery:** tags `edu, sim, history`. `<meta name="description">` ≤ 160 chars. Run
  `python3 build_gallery.py`. Add a README entry under "### 3D".
- **Commits:** commit to `main`, ending each message with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Before the final commit:** verify in the Browser pane, then Chromium and Firefox. Check for
  overlapping text and labels, and for missing margins.

## Review Focus

1. **Strikes that can't do anything:** off the bar, on a removed (cut) column, or where the bar is
   already at minimum thickness. Each should be a no-op with no NaN anywhere. Tests in Task 2.
2. **The mesh tangling** after long drawing-out, repeated horn bends or folding. Every cell's signed
   area must stay > 0. Test in Task 2 (random strike torture) and Task 5 (fold).
3. **Quenching something that can't harden:** a cold bar, bronze, wrought iron, or a bar below Ac1.
   The quench must give zero martensite, a plain message and no crash. Tests in Task 4.
4. **Wild hammering:** 50 strikes in one second. Live audio voices must stay ≤ `MAX_VOICES = 24`,
   with no audio before the first user gesture. Test in Task 10.
5. **A zero-size or resized canvas:** the hidden Browser pane reports `innerWidth` 0. The render
   loop must not throw, and the backing store must recover on resize. Check in Task 8.

---

### Task 1: Page skeleton, test harness, metal data, glow colour

**Files:**
- Create: `sword-smithing/index.html`
- Create: `sword-smithing/test.mjs`

**Interfaces:**
- Produces:
  - `Forge.METALS: Record<MetalKey, Metal>`, where `MetalKey = "c1084"|"c1095"|"wrought"|"bronze"|"pattern"`.
  - `Forge.glowColor(T: number) → [r,g,b]`: linear 0..∞ emissive.
  - `Forge.mulberry32(seed) → () => number`.
  - `ForgeTests.add(name, fn)` and `ForgeTests.run() → boolean` (prints each result).
  - `Forge.BLOW_SCALE = 5`.

`Metal` fields, with these values:

| key | name | work hot / cold (°C) | burn °C | Ac1 / Ac3 °C | quench at °C | hardenable | tcrit s | HV mart / HV soft |
|---|---|---|---|---|---|---|---|---|
| c1084 | 1084 carbon steel | 1150 / 800 | 1250 | 727 / 750 | 815 | yes | 1.5 | 830 / 260 |
| c1095 | 1095 high-carbon steel | 1100 / 820 | 1200 | 727 / 770 | 800 | yes | 0.9 | 850 / 280 |
| wrought | Wrought iron | 1300 / 900 | 1400 | 727 / 900 | — | no | — | — / 110 |
| bronze | Tin bronze (10% Sn) | cold-worked; hot-short ≥ 700 | melts 950 | anneal ≥ 500 | — | no | — | cast 90, max 230 |
| pattern | Pattern-welded (1084 + 15N20) | 1150 / 800, welds 1200–1300 | 1300 | 727 / 750 | 815 | yes | 1.5 | 830 / 260 |

Each metal also carries:
- `coldDamage`: c1084 1, c1095 2, wrought 1.5 (fibre splits run lengthwise), pattern 1.2;
- `crackFactor` for quenching: c1084 1.3, c1095 1.0, pattern 1.3;
- `albedo` (RGB);
- `history`: one sentence for the guide.

- [ ] **Step 1: Write the page skeleton.** Include `<title>Sword Smithing</title>`, the meta
  description *"Heat, hammer and heat-treat real sword blades in five metals: colour is
  temperature, cold steel cracks, quench and temper decide the sword."*, an empty `#view` canvas,
  `#panel`, a `<script id="shared-code">` with `Forge` and `ForgeTests`, and an empty
  `<script type="module">`. Copy `test.mjs` from `asphalt/test.mjs`, changing it to
  `return ForgeTests.run();`.
- [ ] **Step 2: Write the failing tests.**
  - `metals: windows ordered`: for every steel and wrought iron, cold < hot < burn, and Ac1 ≤ Ac3 <
    quench at (when hardenable).
  - `glow: invisible below 480 °C`: `max(glowColor(450)) < 0.01`.
  - `glow: dull red at 750 °C`: `r > 4*g`.
  - `glow: orange-yellow at 1100 °C`: `0.35 < g/r < 0.8`.
  - `glow: near white at 1300 °C`: `b/r > 0.3`.
  - `glow: brightness rises`: luminance increases across 600, 800, 1000, 1200.
  - `rng: deterministic`: two `mulberry32(42)` give the same first 5 numbers.
- [ ] **Step 3: Run** `node sword-smithing/test.mjs`. Expect FAIL (the functions are missing).
- [ ] **Step 4: Implement the metals table, `glowColor`** (Planck radiance at 610/550/465 nm,
  normalised to the 1300 °C green channel, multiplied by an intensity that is 0 at 480 °C), and
  **`mulberry32`.**
- [ ] **Step 5: Run the tests.** Expect all PASS.
- [ ] **Step 6: Commit:** `sword-smithing: skeleton, metals and glow colour`.

### Task 2: Bar mesh and hammer strikes

**Files:** Modify: `sword-smithing/index.html` (shared-code)

**Interfaces:**
- Consumes: `Forge.METALS` and `Forge.BLOW_SCALE` from Task 1.
- Produces:
  - **`Forge.createBar({metal, length, width, thick, nx, ny}) → Bar`.** Default `nx = round(length/6)`,
    `ny = 12`, with the bar centred on y = 0 and spanning x = 0 … length.
  - **The `Bar` object:**
    - mesh: `nx`, `ny`, `nodes: Float64Array((nx+1)*(ny+1)*2)`, `rest: Float64Array(nx*ny*2)`
      (each cell's rest length along x and along y);
    - per cell: `top`, `bot`, `T`, `strain`, `damage`, `burnt`, `grain`, `aust`, `mart`,
      `temperP`, `layer` and `weld`;
    - per column: `alive: Uint8Array(nx)`, `warpZ: Float32Array(nx)`;
    - whole bar: `cracks: Array<{i,j,len,dir}>`, `scale`, `flipped`, `onEdge`, `metal`, `seed`,
      `log: string[]`.
  - **Measures:** `Forge.cellArea(bar, c)`, `Forge.volume(bar)` (mm³) and `Forge.centerline(bar)`
    (`[x, y][]` per column), and `Forge.curvatureSag(bar)`, the signed in-plane sag in mm (positive
    means the +y side is convex).
  - **`Forge.strike(bar, {tool, x, y, energy, side})`** returns `{moved: bool, dh, cracked: bool,
    burnt: bool}`. `tool` is one of `"flat"`, `"peenX"`, `"peenY"`, `"fuller"`, `"horn"` or
    `"hardy"`; `energy` is 0…1 (from the hold time); `side` is `±1`, used only by the horn.
  - **`Forge.flip(bar)`** swaps top and bottom. **`Forge.setEdge(bar, on)`** stands the bar on its
    edge.
  - **`Forge.relax(bar, iters = 8)`.**

**Strike rule (the one place the plan fixes the algorithm):**
- **Footprint.** Cells under the footprint are struck. Flat: a disc of radius 15 mm. Peen: a 40 × 6
  mm rectangle (peenX has the long side across the bar, so it pushes material lengthwise). Fuller:
  a 6 mm wide line, 30 mm long, along x. Each cell is weighted by a cosine falloff.
- **Thickness.** `eff(T)`: 1 at the metal's hot limit, falling linearly to 0.35 at the cold limit,
  0.1 below it. Bronze is the exception: 1 at room temperature up to 400 °C. Then
  `dh = BLOW_SCALE * 0.4 * energy * eff * weight`, clamped so thickness ≥ 0.8 mm. Take `dh` off
  `top`, or off `bot` when flipped. Leave the anvil side flat.
- **Volume.** Conserve it with `A' = A·h/h'`. Split `ln(A'/A)` between rest-x and rest-y in the
  ratio `wy : wx`, where `wx` and `wy` are the footprint's extents along x and y, clipped to the bar.
  Material flows along the shorter side of the contact patch.
- **Edge mode.** Reduce rest-y by the same law, and raise thickness symmetrically.
- **Horn.** Lengthen rest-x on the `side` half of the struck columns by `0.02·energy·eff`, and
  shorten the other half by the same amount. This bends the bar without thinning it.
- **Hardy.** Each blow cuts `0.6·energy·eff·BLOW_SCALE` mm into the column under the cursor. Once the
  cut is deeper than the thickness, every column from the cut to the nearer end has `alive = 0`.
- **Too cold, too hot.**
  - *Below the cold limit:* `damage += dStrain * coldDamage * (1 + (cold - T)/100)`. When damage
    > 1, push a crack (`dir` is `"x"` for wrought iron, otherwise `"y"`, starting from the edge). A
    later blow near a crack grows its `len`.
  - *Bronze above 700 °C:* damage ×10 (hot-short).
  - *Above the burn temperature:* set `burnt = 1` (and the strike returns `burnt`).
- **Strain.** `strain += dStrain`, where `dStrain = ln(h/h')`.
- **Straightening and hardened steel.** A flat blow reduces `warpZ` at the struck columns by
  `0.5·energy·eff`. A blow on a cell with `mart > 0.5` and `temperP < 9000` (hard, untempered)
  cracks it at once. Tempered hardened steel at room temperature barely moves, so straighten
  before the quench, or warm the blade in the oven (150–300 °C) and strike lightly.
- **Relax.** Afterwards, run `relax` on the struck region plus a 3-cell margin: position-based
  projection of each cell's four edges and two diagonals toward its rest shape.

- [ ] **Step 1: Write the failing tests.**
  - `strike: volume conserved`: 1084 bar 300×25×10 at 1100 °C, 40 flat blows along it (energy 1);
    `|ΔV|/V < 0.5%`.
  - `strike: drawing out lengthens`: the same 40 blows → bar length +≥ 20 %, mean thickness −≥ 15 %.
  - `strike: peen direction`: peenX blows lengthen more than they widen, and peenY widen more than
    they lengthen.
  - `strike: bevel curves the blade`: thin only the +y third with 30 blows at 1100 °C → `curvatureSag > 2`
    (the +y edge is convex).
  - `strike: cold barely moves, then cracks`: at 600 °C, `dh` is < 0.2× the `dh` at 1100 °C, and
    within 30 blows `cracks.length > 0`. With c1095, cracks appear in fewer blows than with c1084.
  - `strike: wrought iron splits lengthwise`: at 700 °C a crack appears with `dir === "x"`.
  - `strike: burning`: 1084 at 1300 °C → `burnt` set on struck cells.
  - `strike: bronze`: at 20 °C it moves (`dh > 0`) and strain rises; at 750 °C a crack appears
    within 5 blows.
  - `strike: hardy cuts off the end`: 8 hardy blows at x = 280 → columns past the cut are dead, and
    the volume drops by about the cut-off part.
  - `strike: flat blows straighten warp`: set `warpZ` to 10 mm; 6 flat blows at 900 °C →
    `max|warpZ| < 4`.
  - `strike: untempered hardened steel cracks`: a cell with `mart = 1` and `temperP = 0` at 20 °C
    cracks on one blow.
  - `strike: horn bends without thinning`: 10 horn blows → `|curvatureSag| > 3`, thickness change
    < 2 %.
  - `strike: misses are no-ops` (Review Focus 1): a strike at y = 100, a strike on a dead column,
    and 200 blows on one spot. After them, thickness ≥ 0.8, no NaN in `nodes`, and the first two
    return `moved: false`.
  - `mesh: never inverts` (Review Focus 2): with `mulberry32(7)`, 400 random strikes (random tool,
    position and energy) at 1100 °C, keeping T at 1100 → every live cell's signed area > 0.
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** `createBar`, the measures, `strike`, `flip`, `setEdge` and `relax`, as
  specified above.
- [ ] **Step 4: Run the tests.** Expect all PASS. Tune only the `eff` slope and the relax iterations
  if the inversion test fails.
- [ ] **Step 5: Commit:** `sword-smithing: bar mesh and hammer strikes`.

### Task 3: Heat: forge, conduction, cooling, scale, grain

**Interfaces:**
- Consumes: `Bar` and `Forge.METALS`.
- Produces:
  - **`Forge.createEnv()`** returns `{fireT: 1100, bellows: 0, station: "forge"|"anvil"|"tank"|"oven"|"vice"|"air", forgeRange: [x0, x1], ovenT: 200, torch: null|{x}, time: 0}`.
  - **`Forge.stepThermal(bar, env, dt)`:** the per-cell lumped model.
    - *Losses:* two faces radiate (ε = 0.8) plus convection (h = 15 W/m²K) to 20 °C, using
      ρc = 3.9e6 J/m³K for steel and 3.4e6 for bronze. On the anvil, the bottom face adds h = 400.
    - *Forge:* columns inside `forgeRange` exchange heat with the fire at `fireT` (radiation plus
      h = 60).
    - *Oven:* drives the bar toward `ovenT` with h = 40.
    - *Torch:* heats a 30 mm spot.
    - *Conduction:* along x and y with k = 35 W/mK.
    - *Substeps:* stay stable for dt ≤ 0.1 s.
  - **`Forge.setBellows(env, on)`:** fireT rises to 1350 °C at 40 °C/s while on, and falls back to
    1100 °C at 15 °C/s.
  - **Scale:** each cell grows scale at `0.002·exp((T-1100)/120)` mm/s above 600 °C. A strike flakes
  off and removes the scale under it (thickness drops by that much). `Forge.strike` returns
  `flaked` (mm³) for particles.
  - **Grain:** grows `+= dt·0.004·exp((T-1050)/60)` above 1050 °C, up to 4. A full
  austenitise-then-air-cool cycle (T > Ac3 and ≤ 900, then < 500) does `grain = max(1, grain·0.7)`.
  `bar.cycles` counts normalising cycles.

- [ ] **Step 1: Write the failing tests.**
  - `heat: 8 mm 1084 plate air-cools 1100→800 °C in 20–60 s`.
  - `heat: 2 mm plate cools ≥ 2.5× faster than 8 mm`.
  - `heat: forge heats a 25×10 bar 20→1000 °C in 60–240 s at fireT 1100`, and faster with
    bellows.
  - `heat: conduction`: a bar with only its left half in the forge for 60 s has a cold end below the
    hot end, and the hot end is above 700 °C.
  - `heat: anvil cools faster than air`.
  - `heat: stable`: dt = 0.1 for 600 s gives no NaN and keeps T within [20, fireT].
  - `scale: grows hot, flakes on strike`.
  - `grain: soak at 1200 °C for 120 s → grain > 2`, then three normalising cycles → grain < 1.5.
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** `createEnv`, `stepThermal`, `setBellows`, scale and grain as specified.
- [ ] **Step 4: Run the tests.** Expect PASS.
- [ ] **Step 5: Commit:** `sword-smithing: forge heat, cooling, scale, grain`.

### Task 4: Heat treatment: austenite, quench, temper, bronze anneal

**Interfaces:**
- Consumes: `stepThermal`, `Bar` and `Forge.METALS`.
- Produces:
  - **`Forge.QUENCHANTS`:**
    - brine: `k 0.15`, risk `0.25`;
    - water: `k 0.25`, risk `0.15`;
    - fastOil: `k 0.6`, risk `0.01`;
    - slowOil: `k 1.2`, risk `0.005`.

    (Four quenchants, splitting oil into fast and slow, is my addition so the spec's "1095 soft in
    slow oil" test means something.)
  - **`Forge.updatePhases(bar)`** runs every thermal step. `aust = clamp((T-Ac1)/(Ac3-Ac1))` for
    hardenable metals. Reheating above Ac1 wipes `mart` and `temperP` in proportion to `aust`. Slow
    cooling from austenite leaves soft pearlite (`mart = 0`).
  - **`Forge.quenchRisk(bar, {quenchant, clay, entry})`** returns a probability. It is
    `risk_q · crackFactor · section · overheat · grainF · clayF`, clamped to 0.9, where:
    - `section` = 1 + the maximum adjacent-cell thickness ratio above 2, times 0.5;
    - `overheat` = 2 if the mean T > quenchAt + 40;
    - `grainF` = 1.5 if the mean grain > 2;
    - `clayF` = 0.6 when clay is present.

    It is 0 for non-hardenable metals.
  - **`Forge.quench(bar, env, {quenchant, clay: Float32Array|null, entry: "tip"|"flat", rng})`** returns
    `{hardened: fraction, cracked: bool, risk, sag, warp, message}`.
    - *Cooling time:* per cell, `t85 = k_q·√h·(clay ? 1 + 3·clay : 1)` s, where clay is 0…1
      (thick = 1).
    - *Martensite:* `mart = aust·m(t85/tcrit)`, where m = 1 at ≤ 0.8, 0 at ≥ 1.4, and linear between.
    - *Hardened cells* lengthen their rest-x by 0.004 (martensite expansion), then the bar relaxes.
      The sag comes out of the mesh.
    - *Flat entry* sets `warpZ` to a half-sine of amplitude `8·k_ratio` mm (where `k_ratio` =
      0.25/k_q); tip-first entry leaves it near 0.
    - *Crack:* roll `rng() < risk`.
    - *After the quench:* the bar ends at 60 °C, and `bar.quenchedAt = env.time`.
  - **`Forge.temperHV(metal, mart, P)`:** the Hollomon–Jaffe parameter `P = (T+273)·(20+log10(t_h))`
    accumulates per cell: `temperP = max(temperP, P_now)`, computed live from the cell's T over the
    elapsed time. Then `HRC = 65 − 0.003·(P − 8130)` (capped at the as-quenched value), mixed with
    the soft HV by `mart`.
  - **`Forge.hardnessHV(bar, c)`** and **`Forge.toughness(bar, c)`**, both 0…1.
    - *Toughness:* untempered martensite 0.1; tempered martensite `0.1 + 0.8·clamp((P-8130)/5000)`;
      pearlite 0.6; wrought iron 0.9; ×0.6 if grain > 2; 0.05 if burnt.
  - **Delayed cracking:** a water- or brine-quenched blade left untempered for more than 600
    simulated seconds gets one roll at `risk·0.5` (`Forge.checkDelayed(bar, env, rng)`).
  - **Bronze:** HV = `90 + 140·(1 − exp(−strain/0.6))`; damage once strain > 1.2. Annealing (T ≥ 500
    °C for 10 s) resets strain and damage to 0 (cracks stay).
  - **Temper colours:** `Forge.temperTint(Tmax)` gives an RGB for the polished-steel oxide colour
    (straw ~200, bronze ~240, purple ~270, blue ~300, grey > 330 °C).

- [ ] **Step 1: Write the failing tests.** Use blades from `makeBarFromShape` (Task 6) once it
  exists; until then, use 6 mm plates with a 1 mm edge band.
  - `quench: 1084 hardens in fast oil` (mart > 0.9 at 6 mm).
  - `quench: 1095 hardens in water, soft core in slow oil` (6 mm: water > 0.9, slowOil < 0.2).
  - `quench: 1095 thin edge hardens in fast oil, thick spine doesn't`.
  - `quench: clay gives hamon` (1095 water, clay thick on +y spine → edge mart > 0.9, spine < 0.2).
  - `quench: clay gives sori, edge convex` (curvatureSag sign toward the edge side, |sag| 8–30 mm on
    a 700 mm blade).
  - `quench: flat entry warps, tip entry doesn't`.
  - `quench: risk ordering` (brine > water > fastOil > slowOil; overheat doubles it; 0 for wrought).
  - `quench: seeded outcome` (the same seed gives the same `cracked`; over 2000 seeds the crack rate
    is within ±0.03 of the risk).
  - `quench: nothing to harden` (Review Focus 3): wrought iron, bronze, and 1084 at 650 °C → mart = 0,
    a non-empty message, no throw.
  - `phases: reheating wipes hardening` (a quenched blade heated to 800 then air-cooled → mart = 0).
  - `temper: hardness falls` (1 h at 200 → 60–62 HRC; at 300 → 54–56; at 400 → 48–51).
  - `temper: untempered is brittle` (toughness < 0.15; after 300 °C, > 0.4).
  - `bronze: work-hardens, anneal resets`.
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run the tests.** Expect PASS.
- [ ] **Step 5: Commit:** `sword-smithing: quench, temper, bronze anneal`.

### Task 5: Pattern welding: flux, weld, fold, layers

**Interfaces:**
- Consumes: `createBar` and `strike`.
- Produces:
  - **`Forge.createBillet({layers: 7, width: 40, layerThick: 3, length: 120})`**: a pattern bar with
    `bar.layerCount = 7` and `weld = 0` everywhere.
  - **`Forge.flux(bar)`** sets `bar.fluxed = true`. It is cleared by any strike below 1000 °C, or 60
    s after application.
  - **Welding:** a strike with T ≥ 1200 °C and `fluxed` sets `weld = 1` on the struck cells. A
    strike that thins an unwelded cell by more than 10 % sets `weld = -1` (delaminated, permanent).
  - **`Forge.fold(bar)`** requires T ≥ 900 and every cell welded. It resamples to the same `nx`
    over half the length, doubles thickness, sets `layerCount *= 2` and `weld = 0` everywhere. It
    returns `{ok, message}`.
  - **`Forge.layerAt(bar, c, depthFrac) → 0|1`** gives the light (15N20) or dark (1084) layer at a
    fractional depth. It includes a per-cell distortion term from accumulated strain, so the layers
    wiggle.
  - **`Forge.resample(bar, nx, ny)`** is a general remesh, also used by Task 6.

- [ ] **Step 1: Write the failing tests.**
  - `weld: hot + flux welds`.
  - `weld: cold or no flux delaminates`.
  - `fold: doubles layers, conserves volume (±1 %), needs a weld first`.
  - `fold: mesh stays valid after 3 folds and 40 draw-out blows` (signed area > 0).
  - `layers: alternate through the thickness` (depthFrac 0…1 crosses `layerCount` boundaries).
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run the tests.** Expect PASS.
- [ ] **Step 5: Commit:** `sword-smithing: pattern welding and folding`.

### Task 6: Shapes, guide steps, shape match

**Interfaces:**
- Consumes: everything above.
- Produces:
  - **`Forge.SHAPES: Shape[]`**, each with `{key, name, metal, history, upper: [x,y][], lower: [x,y][], spine: [x,thick][], section: "lenticular"|"diamond"|"single-edge"|"fullered", fuller?: [x0,x1,width], tangEnd: x, stock: {width, thick} | {cast: true}, quench?: {quenchant, clay: "katana"|null}, temperC, steps: Step[]}`.
  - **`Step`** is `{text, why, done(bar, ctx) → bool}`, where `ctx` is
    `{env, quenched, tempered, finished, history}`.
  - **`Forge.stockFor(shape)`** works out the stock length so stock volume = 1.15 × target volume.
  - **`Forge.createForShape(shape, metal)`** gives the starting bar. Bronze builds a cast blank: the
    target outline at 1.1× width, thickness 4 mm at the edges. The pattern-welded shape starts from
    `createBillet`.
  - **`Forge.shapeMatch(bar, shape)`** returns `{percent, outlineIoU, thicknessErr}`. It aligns the
    tang end to x = 0 and rasterises the outline at 1 mm. The percentage is informational, and the
    page never calls it a score.
  - **`Forge.makeBarFromShape(shape, metal)`** builds an already-forged blade at the target (used
    for `?stage=` review params and the tests). It is flagged `bar.synthetic = true`, and the report
    says so.

**The six shapes** (dimensions within real ranges):

| Shape | Length | Width | Thickness | Notes |
|---|---|---|---|---|
| Bronze-age leaf | 600 | 45 widest | 6 mm midrib | edges 1 mm |
| La Tène | 750 | 45 parallel | 5 | wrought iron |
| Gladius | 500 | 55 | 6 | long tapered point, 1084 |
| Viking | 780 | 55 | 5 | fuller 15 mm wide, pattern-welded |
| Katana | 700 nagasa | 32 | 7 spine | single edge, 1095, clay, water, temper 200 °C |
| Longsword | 900 | 50→18 | 7→3 | diamond section, distal taper, 1084, fast oil, temper 300 °C |

Each shape also has a tang (≥ 150 mm, 20 → 12 mm wide).

**Steps** (6–9 per shape, each with a "why"):
- *Steel:* heat, point the tip, draw the tang, draw the blade, (fuller), bevel and flip, (pre-curve
  for the katana), straighten, normalise ×3, quench, temper, finish.
- *Bronze:* cold-hammer the edges, anneal, repeat, finish.

- [ ] **Step 1: Write the failing tests.**
  - `shapes: six, valid polylines`.
  - `shapes: stock volume is 1.10–1.25× the target`.
  - `shapes: synthetic blade matches itself > 95 %`.
  - `shapes: stock matches < 40 %`.
  - `shapes: every step has text + why`.
  - `shapes: katana from makeBarFromShape quenched per its recipe gets sori + hamon` (the sori test
    from Task 4, now on the real shape).
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run the tests.** Expect PASS.
- [ ] **Step 5: Commit:** `sword-smithing: six shapes, guide steps, shape match`.

### Task 7: Report and flex test (model)

**Interfaces:**
- Produces:
  - **`Forge.report(bar, shape)`** returns:
    - hardness: `edgeHV`, `spineHV`, `edgeHRC`, `spineHRC` (null when < 20 HRC);
    - `toughness`;
    - `match` (from `shapeMatch`);
    - `flaws: {kind, where, text}[]`, where `kind` is one of crack, burnt, coarseGrain, delamination,
      warp, softEdge or untempered;
    - `seed`, `synthetic`;
    - `summary`: one plain sentence.
  - **`Forge.flexTest(bar)`** returns `"springs"|"bent"|"snaps"` plus `{reason}`. It snaps if a crack
    crosses > 30 % of the width, if any cell along the middle has toughness < 0.2, or if the blade
    is burnt. Otherwise it springs if the median HV > 450, and stays bent if not.

- [ ] **Step 1: Write the failing tests.**
  - `flex: wrought iron bends`.
  - `flex: untempered 1084 snaps`.
  - `flex: 1084 tempered at 300 springs`.
  - `flex: annealed 1084 bends`.
  - `flex: bronze bends`.
  - `flex: cracked snaps`.
  - `report: katana lists hamon-hard edge and soft spine`.
  - `report: delamination listed for a cold-welded billet`.
- [ ] **Step 2: Run the tests.** Expect FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run the tests.** Expect PASS.
- [ ] **Step 5: Commit:** `sword-smithing: report and flex test`.

### Task 8: three.js scene, bar rendering, interaction, debug handle

**Files:** Modify: `sword-smithing/index.html` (module script, CSS)

**Interfaces:**
- Consumes: all of `Forge`.
- Produces:
  - **`window.__forge`:** `{bar, env, shape, setShape(key, metal), setStation(name), slide(dx),
    strike(x, y, energy, tool?), step(seconds), quench(opts), temper(T, minutes), finish(),
    report(), render()}`. `step` advances the model synchronously and renders once, so the headless
    shots work without rAF.
  - **URL params:** `?shape=`, `?metal=`, `?stage=stock|forged|quenched|tempered|finished`,
    `?seed=` and `?T=` (sets the bar temperature for shots).

**The scene:**
- *Stations,* left to right: a coal forge (glowing bed whose emissive intensity follows `fireT`,
  with flickering point lights), the anvil (with horn, a hardy hole and the fuller tool), the quench
  tank (one of the quenchants, coloured accordingly), a temper oven, and a vice.
- *Camera:* a 3/4 view of the active station. Right-drag tilts within limits, and the wheel zooms.
  Switching station eases the camera over 0.6 s. The camera never moves without input.
- *The bar mesh:* one `BufferGeometry` with top, bottom and side walls from `nodes`, `top`, `bot`
  and `warpZ`, rebuilt for dirty columns each frame.
  - *Vertex colour:* albedo mixed by state: metal albedo; scale is dark grey (0.08); burnt is pitted
    dark; after finishing, polished steel shows the temper tint, the hamon as frosty white where
    mart > 0.5, and pattern layers from `layerAt`.
  - *Glow:* an `emissive` vertex attribute added via `onBeforeCompile` = `glowColor(T)`.
  - *Cracks:* drawn as dark line segments.
- *Particles:* scale flakes (count from `flaked`), sparks when burnt or at welding heat, steam over
  the tank.

**Interaction:**
- Hover shows the footprint outline on the bar. Holding the left button fills a charge ring over
  0.8 s (energy 0.15 → 1). Release strikes.
- Dragging the tongs handle (the tang end) slides the bar along the station; the wheel with Shift
  also slides it.
- Keys:
  - tools: 1 flat, 2 peen (P toggles X/Y), 3 fuller, 4 horn (the side comes from which half of the
    bar the cursor is on), 5 hardy;
  - F flip, E edge, B hold for bellows, X flux;
  - Space toggles forge ↔ anvil;
  - Q opens the quench dialog, M mutes;
  - hold `>` to fast-forward ×8, which is disabled while the bar is on the anvil.

**Canvas:** sized from its CSS box × DPR. If the box is 0 × 0, skip the render (Review Focus 5).

- [ ] **Step 1: Build the scene, bar mesh, interaction and `__forge`.**
- [ ] **Step 2: Run the unit tests.** `node sword-smithing/test.mjs` should still PASS.
- [ ] **Step 3: Verify in the Browser pane.** Use a `.claude/launch.json` "static" http.server on
  port 8765 if it isn't there already; the file is gitignored.
  - **Checks:**
    - no console errors;
    - heat → strike → the bar visibly lengthens;
    - the glow follows temperature;
    - flip and edge work;
    - a cold strike shows a crack;
    - the tongs drag works.
  - **Resize:** use `resize_window` to 375 wide and back. Use `javascript_tool` to set the canvas
    wrapper to 0 × 0 and confirm there's no exception.
  - **Hidden pane:** if it's hidden, drive it via `__forge.step`.
- [ ] **Step 4: Commit:** `sword-smithing: 3D forge scene and hammering`.

### Task 9: Panel, guide, legend, side view, heat-treat dialogs, finish and report views

**What to build:**
- **The panel (right):**
  - *Pickers:* a shape picker (the six shapes) and a metal picker. When the pairing is historically
    odd, a note appears ("Bronze-age smiths had no steel").
  - *Stage tabs:* the stations, all clickable.
  - *The step checklist:* auto-ticked by `Step.done`, each step's "why" expandable.
  - *Heat legend:* a vertical colour bar from 500 to 1350 °C, with the metal's working window,
    burn line, Ac1/Ac3 and the quench temperature marked.
  - *Thermometer:* a toggle (off by default) showing °C under the cursor.
  - *Status line:* "too cold — back in the fire", "burning!", "non-magnetic now", "welding heat"
    and so on.
  - *Time-scale note:* "each blow ≈ 5 real blows · heat and cooling in real time".
- **A side-view strip** (2D canvas, DPR-sized) under the 3D view: the bar's spine and edge thickness
  along x, against the target `spine`, plus the top outline against the target outline.
- **The quench dialog:**
  - the quenchant choice, entry choice and clay preset (with a simple clay brush on a top view);
  - a magnet indicator;
  - the **crack risk** shown as a percentage before "Plunge".
- **Temper:** oven temperature and minutes (fast-forwarded), or "torch the spine", with the temper
  colours visible on the blade.
- **Finish** runs one animated grind/polish/etch pass. It strips scale and sets `bar.finished`.
- **The report overlay** shows `Forge.report` and a "Flex test" button that animates the blade in
  the vice: springs back, stays bent, or snaps with fragments.

- [ ] **Step 1: Build the panel, side-view strip, dialogs, finish and report views.**
- [ ] **Step 2: Run the unit tests.** Expect PASS.
- [ ] **Step 3: Verify in the Browser pane.**
  - **Walk the katana through every stage:** `?shape=katana&stage=forged` → normalise ×3 → quench in
    water with clay → temper 200 → finish → report → flex. The hamon and sori should be visible and
    the report sensible.
  - **Also check:** wrought iron flex → bent; untempered → snaps; bronze → anneal cycle; pattern →
    flux, weld, fold, etch layers.
  - **Layout:** no overlapping labels in the panel at 1280×800 and at 1920×1080.
- [ ] **Step 4: Commit:** `sword-smithing: panel, guide, heat treatment UI, report`.

### Task 10: Sound

**Produces:** `const Sound`, with:
- `init()`, run on the first pointerdown;
- `strike(energy, T, metal, tool)`;
- `rebound()`;
- `bellows(on)`;
- `coals(level)`;
- `quench(quenchant, T, area)`;
- `sparks(rate)`;
- `crack()`;
- `setMuted(b)` and `setVolume(v)`;
- `activeVoices()`.

`Sound.MAX_VOICES = 24`: steal the oldest voice beyond that.

**The voices:**
- **Strike:**
  - *Transient:* a noise transient through a bandpass (brighter when cold).
  - *Anvil ring:* 6 inharmonic modes. The base is 820 Hz and the ratios 1, 2.32, 3.86, 5.41, 7.12
    and 9.04. Decay is 0.8–2.5 s when the bar is cold, damped to 0.25 s by a hot bar (a dull thud).
  - *Bronze:* cold bronze adds a short clink.
- **Rebounds:** 1–3 lighter "ting" taps at 90–160 ms intervals with random pitch jitter, which makes
  the wild hammering.
- **Quench:** hiss (high-passed noise) plus boiling bubbles (random short sine chirps), scaled by
  temperature and area. Oil adds a low whoosh flare-up when the bar is above 400 °C.
- **Forge:** the bellows roar is low-passed noise with a breathing envelope. The coal crackle comes
  from sparse clicks.
- **Sparks:** crackle when burning.
- **Crack:** a sharp tick plus a short high ring.
- **Master chain:** gain → DynamicsCompressor → destination.

- [ ] **Step 1: Write a browser check** (run via `javascript_tool`, not Node): after `Sound.init()`,
  50 `__forge.strike` calls inside 1 s keep `Sound.activeVoices() ≤ 24`. Before any gesture,
  `Sound` has no AudioContext (Review Focus 4).
- [ ] **Step 2: Implement `Sound`** and wire it into the strike, bellows, quench, sparks and crack
  events.
- [ ] **Step 3: Verify in the Browser pane.** Run the check from Step 1. Meter RMS with an
  `AnalyserNode` on master during a strike (> 0) and when muted (= 0). Note in the commit that the
  sound hasn't been heard by a human.
- [ ] **Step 4: Commit:** `sword-smithing: synthesised forge sounds`.

### Task 11: Gallery, README, screenshot, cross-browser check

**Files:**
- Modify: `gallery-tags.yaml` (`sword-smithing: edu, sim, history`, alphabetical).
- Modify: `README.md` (an entry under "### 3D").
- Create: `sword-smithing/screenshot1.jpg`.

- [ ] **Step 1: Take the screenshot.** Use headless Chrome with plain `--headless=new` (a real GPU,
  not SwiftShader) and an absolute `--user-data-dir` in the scratchpad. Shoot
  `?shape=katana&stage=forged&T=1050` at 1280×800, with the bar glowing orange on the anvil, then
  convert it to JPG.
- [ ] **Step 2: Add the README entry** in the style of its neighbours: a one-paragraph summary
  naming the five metals, the six shapes, the heat-treatment stages, the time-scale honesty note and
  "The model is checked by `node test.mjs`".
- [ ] **Step 3: Update the gallery.** Add the tag and run `python3 build_gallery.py`. There should
  be no warning about sword-smithing (description length, tags).
- [ ] **Step 4: Check it in each browser.**
  - *Browser pane:* reload once more and check the console.
  - *Chromium:* a headless screenshot.
  - *Firefox:* open the page in Firefox and look. Headless Firefox WebGL2 screenshots come out black,
    so check the layout by eye or with a `--screenshot` of the panel only.
  - *Fix:* any overlap or missing margin.
- [ ] **Step 5: Run** `node sword-smithing/test.mjs`. Expect all PASS.
- [ ] **Step 6: Commit:** `sword-smithing: gallery, README, screenshot`.
