# Perfect Wall robot bricklayer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A humanoid robot in Perfect Wall that lays bricks by itself, reads what went wrong and picks a bad remedy each time, with thought captions and slapstick knockdowns.

**Architecture:** The source lives in the session scratchpad (`bb/head.html`, `bb/core.js` → `<script id="shared-code">`, `bb/main.js` → module) and `bb/build.py` assembles `perfect-wall/index.html`, keeping the block `build_gallery.py` generates. The planner is a pure function in core (node-tested). The figure is News Studio's embedded copy of the humanoid-creator builder, copied into new scratch files `bb/hm.js` (the `HM` parameter block, into shared code) and `bb/figure.js` (`makeHumanoid`, into the module). The robot's driver in `main.js` runs a queue of timed steps that call the page's own `addMortar`, `layBrick`, `makePallet`, `setSliders`, `shove`.

**Tech Stack:** three.js 0.170 (import map), Rapier compat 0.21.0, plain JS, `node test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-14-perfect-wall-robot-design.md`

## Global Constraints

- Single self-contained `perfect-wall/index.html`; rebuild with `python3 bb/build.py`, then `python3 build_gallery.py` (no warnings).
- No camera that turns by itself; no score; no speech audio; no jointed ragdoll.
- `?robot&seed=N` starts the robot with a replayable seed; robot choices use their own rng (`BB.rng(seed * 101 + 7)`), never `Math.random`.
- Robot preset: humanoid-creator "Orange worker" (`HM.preset('Orange worker')`), the plastic-face worker style.
- Commit to main and push once verified (owner's standing rule). Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- The robot's target is gone or unreachable (no hit at the next x, wall collapsed to the footing): it must pick another spot or look, never throw or freeze. Test: planner with `topY: null` returns `look` or `relay`, and the driver survives `buildWorld` while busy.
- The player resets, undoes or runs a demo while the robot carries a brick: the robot drops its plan and restarts from the new world without errors. Check in the browser.
- The pallet it fetches from was cut or knocked over: it treats stock as 0 and orders another. Test: planner `stock: 0` → `orderPallet`.
- Knocked down near the wall or the scaffold: it must get up upright on the ground, not inside the wall. Check in the browser: after get-up, feet at y ≈ 0 and capsule clear of colliders (liftClear-style).
- Long runs: 10 minutes of robot time without errors and with the frame time under ~20 ms. Stress run in the browser.

---

### Task 1: The planner (core)

**Files:** Modify `bb/core.js` (new section `// ---- the robot bricklayer`, export from the returned object), tests in the same file's `BBTests`.

**Interfaces:**
- Produces `BB.robotPlan(s, r) -> { act, caption, ... }` where `s` is
  `{ tilt, sliding, fell, wetBed, gap, stock, kinds, wetness, mistakes, last, topY }` (radians, booleans, metres, counts, the previous act) and `r` an rng `() => [0,1)`.
  `act` ∈ `'lay' | 'mortarOnTop' | 'copyTilt' | 'tapHarder' | 'relay' | 'brickOnEnd' | 'orderPallet' | 'switchKind' | 'thinMortar' | 'lean' | 'look'`.
- Produces `BB.ROBOT_LINES[act] -> string[]` (captions) and `BB.robotSloppiness(mistakes) -> number` (0.35 + 0.06·mistakes, capped 0.9).

- [ ] **Step 1: Tests** (in `BBTests.run`):
  - `stock: 0` → `orderPallet`.
  - `fell: true` → `relay` in at least 60% of 200 seeded calls.
  - `tilt: 0.2` → one of `mortarOnTop | copyTilt | tapHarder` in at least 80% of 200 calls.
  - `gap: 0.06` → `brickOnEnd` at least once in 200 calls.
  - `topY: null` → `look` or `relay`, never `lay`.
  - nothing wrong → `lay` at least 70% of the time, and `lean`, `thinMortar`, `switchKind` each appear at least once in 500 calls.
  - every returned `caption` is a non-empty string from `ROBOT_LINES[act]`; the same seed gives the same sequence.
- [ ] **Step 2:** run `node perfect-wall/test.mjs` after `build.py`; the new tests fail.
- [ ] **Step 3:** implement as weighted choices per situation (priority: stock → fell → sliding → tilt → gap → idle habits).
- [ ] **Step 4:** tests pass.
- [ ] **Step 5:** commit.

### Task 2: The figure and its poses

**Files:** Create `bb/hm.js` (News Studio lines between `const HM = (() => {` and the end of that IIFE, plus `HMTests` dropped), `bb/figure.js` (News Studio `function makeHumanoid(P) { … }`); modify `bb/build.py` to put `hm.js` into the shared-code block and `figure.js` into the module before `main.js`; modify `bb/main.js` (new section `// ---- the robot`).

**Interfaces:**
- Consumes `makeHumanoid(P) -> { root, height, armL, armR, legL, legR, pivot, hipY, shoulderY, upLen, foLen, MAT }` (arms have `userData.elbow`, legs `userData.knee`; `armR.scale.x = -1`; negative `rotation.x` swings forward).
- Produces `robotPose(rb, name, t)` with names `'stand' | 'walk' | 'carry' | 'trowel' | 'place' | 'hips' | 'lean' | 'tap' | 'down' | 'getup'`, `t` the phase; `rb = { g, f, brickMesh }` from `makeRobot()`; the carried brick is a mesh parented to the right elbow.

- [ ] **Step 1:** `?robot&pose=<name>&paused` places the robot at (0.3, 0, 0.75) facing −z in the chosen pose; screenshot each pose in the pane and check: no limbs through the body, brick in the hand for `carry`/`place`, feet on the ground.
- [ ] **Step 2:** commit.

### Task 3: The driver, captions and the Robot card

**Files:** Modify `bb/main.js`, `bb/head.html`.

**Interfaces:**
- Consumes `BB.robotPlan`, `robotPose`, and the page's `topHit`, `addMortar`, `layBrick`, `makePallet`, `palletPose`, `setSliders`, `shove`.
- Produces `robot.start(seed)`, `robot.stop()`, `robot.update(dt)` (called from `tick`), `survey(p) -> s` (the planner's input measured from the last placed part: tilt from its up axis, speed of its body, `fell` if its top is below the course height by 0.1 m, `wetBed` from the patch under it, `gap` from `topHit` samples every 2 cm across the next 0.3 m), `__bb.robot`.
- Work route: ground in front of the wall (z = 0.6), courses left to right from x = −1.4; bricks come from a ground pallet at (2.3, 0, 0.9) placed on Start; when it is empty the robot orders a pallet onto the scaffold plank (`topHit(-2.55, 0.71)`) and fetches from there. Taking a brick removes one entry from the stack's `visualBricks`.
- Steps: walk (0.9 m/s × speed), pick (0.8 s), walk, trowel (1.2 s, `addMortar` at the end), place (0.6 s, `layBrick` with `robotSloppiness`), step back and look (1.5 s, then `survey` + `robotPlan`).
- Caption: a DOM bubble projected above the head, 2.5 s per line.
- Robot card: Start/Stop, speed ×1/×3, a demo "Watch the robot" in the demo list.

- [ ] **Step 1:** in the pane, `?robot&seed=3` for 3 minutes of robot time via `__bb.step`: at least 6 bricks laid by the robot, at least 2 non-`lay` acts in `robot.log`, no `__bbErr`.
- [ ] **Step 2:** Review Focus checks: Reset, Undo and a demo while it carries a brick; cut the ground pallet's straps; no errors and it carries on.
- [ ] **Step 3:** commit.

### Task 4: Body, knockdown and get-up

**Files:** Modify `bb/main.js`.

**Interfaces:**
- Produces a capsule collider (radius 0.2, half-height 0.6) on a kinematic-position body following the robot; contact force events on it. A force above `ROBOT_KNOCK = 900` N (tune by eye) or a support drop of over 0.25 m switches the body to dynamic with an impulse along the force, the figure follows the body; resting for 1.5 s starts `getup` (1.2 s) back to kinematic, upright, lifted clear, caption from `ROBOT_LINES.getup`.

- [ ] **Step 1:** in the pane: drop a pallet onto the robot (`makePallet` 1 m above it, `drop = true`): it topples, lies, gets up with feet at y ≈ 0 and carries on; shove a loose brick at it: it does not topple.
- [ ] **Step 2:** commit.

### Task 5: Verify, ship

- [ ] Stress: seeds 1–3, 10 robot-minutes each at ×3 with shoves and pallets; no errors, worst frame noted.
- [ ] `node perfect-wall/test.mjs`; the six demos still run; mobile width has no overflow.
- [ ] README entry and the page's explanation mention the robot; `build_gallery.py`.
- [ ] Commit and push.
