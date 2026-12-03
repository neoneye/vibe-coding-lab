# Spartan Arena AI Gladiator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a computer-controlled gladiator to Spartan Arena. It comes in three strengths (easy, medium, hard), can take either side, and supports drop-in seats: AI vs AI as attract mode, human vs AI, and human vs human.

**Architecture:**
- **Engine side.** Two new pure-JS modules go in the `<script id="shared-code">` block of `game-spartan-arena/index.html`, next to the engine, so `node test.mjs` runs them:
  - `SA.AI`: a rule-based brain. It acts on a delayed observation of the fight and returns held keys.
  - `SA.Seats`: who controls each side, drop-in claiming, idle hand-back and attract restarts.
- **Page side.** The page code in `runGame` replaces the old dice bot (`makeBot` and `botInputs`). It feeds each AI brain's held keys into that side's `SA.InputQueue`, exactly as the bot did, routes the keyboard through `SA.Seats`, and draws a compact title panel over a live AI vs AI match.
- **The engine rules are not changed.**

**Tech Stack:** plain JS (ES2020) in the existing page; three.js 0.170.0 is already there and untouched; Node 22 for `test.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-03-spartan-arena-ai-design.md` (it builds on `2026-11-24-spartan-arena-design.md`).

## Global Constraints

- **No cheating.** Every AI action is a held-key set that goes through the same input path as a human's. The AI gets no extra damage, health or armour, and no engine rule is changed for it.
- **No input reading.** The AI decides from an observation `reaction` ticks old, plus jitter. It never reads the opponent's input queue or held keys. It knows its own fighter's state at once.
- **Its own RNG.** The brain uses `SA.rng(seed)` and never calls `m.rng`.
- **Committed actions.** Once the brain commits to an action, it holds the keys until the action is over. It does not re-decide every tick.
- **The AI never ends a screen a human is waiting on.** It presses nothing in the `salute`, `title` or `champion` phases.
- **Difficulty names** are exactly `"easy"`, `"medium"` and `"hard"`. The HUD labels are `AI EASY`, `AI MEDIUM` and `AI HARD`.
- **Idle hand-back:** 30 s, which is 1800 ticks.
- **Attract restart:** a few seconds after an attract match reaches the champion screen. Use 300 ticks.
- **Sound in attract mode:** sound effects and crowd at a quarter of normal volume; music unchanged. M still turns all sound on or off.
- **localStorage key** for the difficulties: `spartan-arena-ai`, holding JSON `["medium","medium"]`. Wrap every access in try/catch. The default is medium for both sides.
- **URL parameters:**
  - `?ai=<red>,<blue>`: each value is `easy`, `medium`, `hard` or `human`
  - `?demo=1`: attract AI vs AI with the title panel hidden
  - existing `?level`, `?round`, `?phase`, `?pose` and `?view` without `?ai` or `?demo`: both sides human, as today
  - no parameters: attract mode
- **Repo rules** (from CLAUDE.md):
  - verify in the browser before committing: no overlapping text or labels, margins present, Chromium and Firefox where possible
  - the `<meta name="description">` stays at or under ~160 characters
  - rebuild the gallery with `python3 build_gallery.py`

## Review Focus

1. **A fighter replaced between rounds.** `SA.resetRound` creates new fighter objects, so a brain that caches `m.fighters[i]` acts on a stale body from round 2 onwards. Expected: the brain reads `m.fighters[seat]` each tick. → Task 3, test "the brain keeps fighting after a round reset".
2. **A second player joining in the draft or on the champion screen.** The joining press must not confirm a draft pick or start a rematch. → Task 5, test "joining in the draft does not pick".
3. **Both humans walking away mid-match.** After both seats go idle, the game must become attract mode and keep playing, without freezing, whatever phase it's in. → Task 5, test "both seats idle returns to attract and the match keeps running".
4. **An AI that has lost its sword arm, or has thrown its sword.** It must keep fighting with fists and kicks, walk back for a thrown sword, and not stand still pressing slash. → Task 3, test "a swordless AI still lands blows".
5. **An AI that wins on time-out while far away.** In the verdict it must reach the loser within the 6 s, even from the far wall. → Task 4, test "Medium and Hard land the verdict from the far wall".

---

### Task 1: AI profiles, perception and brain skeleton

**Files:**
- Modify: `game-spartan-arena/index.html`. Add an `SA.AI` section in the shared-code block, after `SA.step` and before `var SATests`. Add a `T("AI perception", ...)` group inside `SATests.run`.

**Interfaces:**
- Produces:
  - `SA.AI.LEVELS = ["easy", "medium", "hard"]`
  - `SA.AI.PROFILES[level]`: an object with:
    - `reaction`, `jitter`: ticks
    - `guard`: chance to guard when the opponent is in range and free
    - `guessRight`: chance to pick the right guard height
    - `readsHabits`: bool
    - `seeSlow`: chance to answer a slow, visible move
    - `punish`: chance to punish a seen miss or block
    - `aggression`: chance per decision to start an attack in neutral
    - `slip`: chance a decision is committed a beat late or repeats the habit
    - `skills`: a Set of skill names
    - `habit`: a string naming the habit
  - `SA.AI.create(seat: 0|1, level: string, seed: number) → brain`
  - `brain.think(m) → {left, right, up, down, punch, kick, special}`: all booleans, all seven keys present
  - `brain.setLevel(level)`
  - `brain.seat`, `brain.level`
  - `brain.profile`: a copy of `PROFILES[level]` that tests may replace
  - `brain.memory`: habit memory (Task 2)
  - `brain.debug.seenMove(tick)`: the opponent move name in the observation used at that tick
  - `SA.AI.observe(m, seat) → obs`: a plain snapshot of what can be seen of the opponent and the beast
  - `SA.AI.heldToInput(prevHeld, held) → {held, pressed, released}`: for tests and Node runs; the page uses the queues instead

- [ ] **Step 1: Write the failing tests**
  Add `T("AI perception", ...)` with these checks:
  - `check("a brain returns all seven keys", ...)`: `SA.ACTIONS.every(a => typeof b.think(m)[a] === "boolean")` for a fresh `SA.createMatch({seed:1})`.
  - `check("the AI never touches the match rng", ...)`: run 600 ticks of Hard vs Hard, using `SA.AI.heldToInput` edges into `SA.step`, on match A. Run 600 ticks of the same match B with both sides idle. Then `A.rng() === B.rng()`.
  - `check("the brain is deterministic for a seed", ...)`: two runs of Medium vs Medium, seed 5, 1200 ticks, end with equal fighter x and health.
  - `check("obs is delayed by the reaction time", ...)`:
    - Use a Hard brain with `jitter` forced to 0 through `b.profile = Object.assign({}, b.profile, { jitter: 0 })`.
    - Script the opponent to start a kick at tick T.
    - `b.debug.seenMove(T + reaction - 1) === null` and `b.debug.seenMove(T + reaction) === "kick"`.
    - `brain.debug.seenMove(tick)` returns the opponent move name in the observation the brain used at that tick. Keep a small `debug` log ring of 64 entries for this.
  The `profiles table` values are from the spec. Check them for Easy, Medium and Hard: `reaction` 30 / 18 / 10, `jitter` 8 / 5 / 3, `guard` 0.2 / 0.55 / 0.8, `guessRight` 0.5 / 0.7 / 0.85, and `readsHabits` false / true / true.

- [ ] **Step 2: Run `node test.mjs`.** Expected: the new checks FAIL (`SA.AI` undefined), and all old checks still pass.

- [ ] **Step 3: Implement `SA.AI.PROFILES`, `SA.AI.observe`, `SA.AI.create` and `SA.AI.heldToInput`.**
  - **The observation buffer** is a ring of `obs`, one per tick. The brain uses `ring[now - (reaction + jitterSample)]`, clamped to the oldest entry it has. It draws a new jitter sample at each decision, not every tick.
  - **The observation** holds:
    - opponent x, y, vx, facing, state, health, `move` name and `t`, `charge`, and arm wounds
    - the beast's kind, state, attack, x and facing
    - the props' kind, x, landed, owner and flying
  - **The decision loop.** If the brain is committed (`until > m.tick`), it returns the committed held keys. A tap releases its tapped key after one tick, the same way `makeBot` did. Otherwise it calls `decide(m, me, obs)`. In this task `decide` returns `{}`; Task 2 fills it in.

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 5: Commit**
  ```bash
  git add game-spartan-arena/index.html
  git commit -m "spartan-arena: AI profiles, delayed perception and brain skeleton

  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  ```

### Task 2: Fight skills — spacing, guarding, punishing, offence

**Files:**
- Modify: `game-spartan-arena/index.html`. Fill in `decide` in the `SA.AI` section. Add `T("AI fighting", ...)`.

**Interfaces:**
- Consumes: `SA.AI.create`, `brain.think`, `SA.AI.heldToInput`, `SA.MOVES`, `SA.canSword` and `SA.blockCovers` (Task 1 and the engine).
- Produces: `decide` handles `m.phase === "fight"` in Levels 1–2. It also keeps the brain's habit memory: `brain.memory.heights`, a count of `{high, mid, low}` over the opponent's last 12 attacks, which is kept across rounds.

Rules, with the exact numbers the tests rely on:
- **Guard (anticipation).** When the observed opponent is free, its best move's reach plus 6 covers the distance, and a `guard` roll succeeds, the brain holds away for 12–24 ticks.
  - The height is a guess. If `readsHabits` is set and `memory.heights.low` is the largest count, it crouches with chance `guessRight`, otherwise with chance `1 - guessRight`. With no habit read, it crouches with chance 0.5.
  - The guard height may only change after a new observation shows a different move. Because of the delay, it never changes sooner than `reaction` ticks after the move started.
- **Slow moves:** `charging` held 30 or more ticks, a `charged` or `thunder` move in startup, a jump-in heading for it, or a flying `thrownSword` heading for it. Seen with chance `seeSlow`, the brain stand-guards (jump-ins, charged, thunder and thrown swords are not low) or backs out of reach.
- **Punish.** Seen opponent recovery left = `startup + active + recovery - move.t` in the observation, minus the ticks of delay. If that is more than its fastest move's startup + 2, it attacks with chance `punish`.
- **Offence in neutral:**
  - with chance `aggression`, walk into reach of its poke (slash with a sword, kick without) and press it
  - sweep a stand-guarder: `skills.has("sweepBlocker")`, when the opponent was seen blocking standing at least twice in the last 3 s
  - jump-kick or jump-slash a croucher: `skills.has("jumpIn")`
- **Spacing.** Keep about 4 voxels outside the opponent's reach when the opponent's reach is longer (fist against sword). Walk towards the middle when `|x| > 160` and the back is to the wall.
- **Anti-air** (`skills.has("antiAir")`). A jump-in seen landing within 10 ticks: punch or slash.
- **Charged-strike chop** (`skills.has("chop")`, Hard always, Medium at half the rate). When the opponent's sword or shield wound is 60 or more and the opponent is out of reach or in recovery, hold punch 62 ticks, then release in reach.
- **Habits**, pinned so the README can name them:
  - **easy:** after taking a hit it backs off to the wall and waits
  - **medium:** after its kick is blocked it kicks again straight away
  - **hard:** after its kick is blocked it answers with a slash (with a sword) or a punch (without)
  A `slip` roll makes a decision commit 8–15 ticks late.
- **Skills per level:**
  - **easy:** `{}`
  - **medium:** `{sweepBlocker, jumpIn, cards, beastBasics}`
  - **hard:** `{sweepBlocker, jumpIn, cards, beastBasics, antiAir, chop, lure}`

- [ ] **Step 1: Write the failing tests** in `T("AI fighting", ...)`. Use a helper `aiVs(m, brainOrNull0, brainOrScript1, n)`. For each side it takes either a brain or a script `(m, k) => heldObject`, and uses `heldToInput` edges.
  - `check("an Easy brain with guard 0 never blocks", ...)`: with `b.profile = Object.assign({}, b.profile, { guard: 0, seeSlow: 0 })`, zero `block` events by Easy against a scripted kicker over 1200 ticks.
  - `check("Hard blocks clearly more than Easy", ...)`:
    - setup: 50 scripted kicks at distance 24, each kick starting 40 ticks after the last one ended
    - count the kicks blocked by each brain
    - `hard >= easy + 15`
  - `check("Hard learns to crouch-guard a sweeper", ...)`:
    - the script only sweeps
    - crouch blocks in sweeps 31–50 > crouch blocks in sweeps 1–20
  - `check("the guard never switches to crouch before the reaction time", ...)`:
    - setup: Hard with jitter 0, guarding standing at distance 24; the script sweeps at tick T
    - no tick in `[T, T + reaction)` shows the Hard fighter in `crouch` unless it was already crouching at T
  - `check("Hard answers a charged strike", ...)`:
    - setup: Level 2; the script holds punch 70 ticks at distance 60, walks in to 28, then releases
    - out of 10 tries, `charged` hits on Hard ≤ 1
  - `check("Hard punishes a whiffed kick", ...)`:
    - setup: the script kicks at distance 40, out of reach
    - Hard lands a hit within 30 ticks of the kick's recovery start in at least 7 of 10 tries
  - `check("a swordless AI still lands blows", ...)`:
    - setup: Level 2; Hard with `arms.sword.on = false` against an idle script
    - after 600 ticks, there is at least one hit event by the AI
    - and the AI never starts a move named `slash`

- [ ] **Step 2: Run `node test.mjs`.** Expected: the new checks FAIL.

- [ ] **Step 3: Implement the rules above in `decide`.** One function per skill, each returning a committed action `{ held, ticks, tap }` or null. `decide` tries them in priority order:
  1. slow-move answer
  2. punish
  3. anti-air
  4. guard
  5. chop
  6. offence
  7. spacing
  8. idle walk

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes. Tune the profile numbers only within ±30% of the spec's; if a test still fails, fix the rule, not the test.

- [ ] **Step 5: Commit** with `spartan-arena: AI fight skills (guard, punish, offence, spacing, chops, habits)` and the Co-Authored-By line.

### Task 3: Cards, beasts and staying sane through a whole match

**Files:**
- Modify: `game-spartan-arena/index.html` (the `SA.AI` section). Add `T("AI cards and beasts", ...)`.

**Interfaces:**
- Consumes: Task 2's `decide` and its skills list; `SA.useCard`; `m.animal`; `SA.BEASTS`.
- Produces:
  - a card skill (`skills.has("cards")`; Easy uses a card at 10% of the rate)
  - a beast skill (`beastBasics`, `lure`)
  - sword pickup: walk to its own landed `thrownSword`

Card rules. Use Special for `rewards[0]` and Down+Special for `rewards[1]`.
- `swordThrow`: at distance 60 or more, when the opponent isn't jumping. Then walk to its own landed sword.
- `leap`:
  - to cross over a cornered opponent, or to escape an elephant charge
  - press Special again at the peak over the opponent to stomp
- `furyFists`: at distance 22 or less, when the opponent is free.
- `whirlwind`: at distance 22 or less, or when the beast and the opponent are on opposite sides within 30.
- `thunder`: when `me.thunder >= 100` and the distance is 34 or less.
- `shieldBash`: against an opponent who keeps guarding standing, or to catch recovery when the distance is 25 or less.

Beast rules:
- **beastBasics:**
  - kick or slash a lion when it's in reach; never punch it
  - back away from the elephant's `charge` startup
  - hit the elephant during `recover`
  - finish a beast whose health is 15 or less
- **lure** (Hard only): when it's the beast's target, walk so that the opponent ends up between itself and the beast.
- **Easy** ignores the beast.

- [ ] **Step 1: Write the failing tests**
  - `check("the brain keeps fighting after a round reset", ...)`:
    - setup: Medium vs an idle script; play until round 2 starts
    - the Medium fighter lands a hit within 600 ticks of the round 2 `roundStart`
  - `check("an AI uses its cards", ...)`: in Level 2 with `rewards = ["furyFists", "whirlwind"]`, Medium against an idle script uses both cards within 1200 ticks (`attack` events with moves `fury` and `whirl`).
  - `check("an AI picks its thrown sword back up", ...)`: after a `throwSword` event by Medium, a `pickup` event of kind `thrownSword` by the same side follows within 900 ticks.
  - `check("AIs survive Level 3 sanely", ...)`:
    - setup: 6 rounds of Level 3, Hard vs Medium (seeds 1–6), using the random-brawl sanity checks
    - in bounds, health between 0 and 100, no NaN, the beast in bounds
    - every round ends: phase leaves `fight` within the round clock
  - `check("Hard takes less beast damage than Easy", ...)`: over the same 6 seeds, the sum of beast hits on Hard is less than the sum on Easy, each paired against Medium. Count `hit` events with `who` = that seat and `by === -1`: `SA.applyHit` emits `{ type: "hit", who, by, dmg, move }`, and beasts attack as `id: -1`.

- [ ] **Step 2: Run `node test.mjs`.** Expected: FAIL.

- [ ] **Step 3: Implement the card skill, the beast skills and sword pickup.** Slot them into `decide`'s priority list:
  - the beast answer comes after the slow-move answer
  - cards come between chop and offence
  - sword pickup comes first whenever its own thrown sword has landed and no attack is seen coming

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 5: Commit** with `spartan-arena: AI cards, beasts and sword pickup` and the Co-Authored-By line.

### Task 4: Verdict, draft, quiet screens, whole matches and the ladder

**Files:**
- Modify: `game-spartan-arena/index.html` (the `SA.AI` section). Add `T("AI match flow and ladder", ...)`.

**Interfaces:**
- Consumes: everything above; `m.draft` (`cards`, `order`, `turn`, `cursor`, `taken`, `turnStart`); `SA.K.PICK_GUARD`, `SA.K.VERDICT_REACH` and `SA.K.VERDICT_TICKS`.
- Produces: `decide` handles every phase:
  - **`verdict`.** Only when `m.winner === seat`.
    - Walk to a landed `gladius` if it has no sword, then to within `VERDICT_REACH - 4` of the loser, and tap punch.
    - Easy waits 60–200 ticks before starting. With chance 0.25 it dawdles, walking slowly with pauses, and may run out the clock.
  - **`draft`.** Only on its own turn.
    - Wait 42–90 ticks after `turnStart`, then move the cursor one step at a time, with 20–30 ticks between steps, to the chosen card, then tap punch.
    - Easy chooses a card at random. Medium and Hard choose by `SA.AI.CARD_PREF`.
    - `SA.AI.CARD_PREF[level]` maps each card to a score. Base scores:
      - thunder 5, whirlwind 5, leap 4, furyFists 3, shieldBash 3, swordThrow 2
      - going into Level 2 (the draft after Level 1): +1 for furyFists and whirlwind, which work without a sword
      - going into Level 3: +2 for leap, to deal with the elephant
  - **`salute`, `title`, `champion`, `roundEnd`:** return `{}`.

- [ ] **Step 1: Write the failing tests**
  - `check("Medium and Hard land the verdict", ...)`:
    - setup: 20 rounds each, half in Level 1 (gladius) and half in Level 2
    - the winner, forced as the AI by setting the loser's health to 1 and letting the AI finish, gets a `chop` event with `verdict: true` 20 out of 20 times
  - `check("Medium and Hard land the verdict from the far wall", ...)`:
    - setup: the AI at x = -186, the loser at x = 186; call `SA.endRound(m, aiSeat, "timeout")` directly
    - `chop` with `verdict: true` happens before the verdict ends
  - `check("the AI drafts in good time and never takes a taken card", ...)`:
    - setup: `SA.startDraft(m, aiSeat)` with both seats AI, 20 seeds
    - both picks are made within 600 ticks
    - every pick is a card that wasn't taken before it
    - `m.phase === "salute"` afterwards
  - `check("the AI never skips the salute", ...)`: after `SA.startLevel(m, 2)` with two AI brains, phase stays `salute` until `phaseT >= SA.K.SALUTE_TICKS`.
  - `check("AI vs AI plays whole matches to the champion screen", ...)`:
    - setup: for each level in `LEVELS`, a mirror match, plus Easy vs Hard, starting from `SA.newMatch`
    - each reaches `champion` within 400,000 ticks through `salute`, `fight`, `verdict`, `roundEnd` and `draft`
    - the random-brawl sanity checks pass throughout
  - `check("the ladder holds", ...)`:
    - setup: single rounds of Levels 1 and 2, seeds 1–20, swapping sides on odd seeds
    - the win shares are: Hard over Medium ≥ 0.70, Medium over Easy ≥ 0.70, Hard over Easy ≥ 0.85
    - fewer than half of all rounds end by time-out
    - print the shares in the check info

- [ ] **Step 2: Run `node test.mjs`.** Expected: FAIL.

- [ ] **Step 3: Implement the verdict, draft and quiet-screen handling, and `SA.AI.CARD_PREF`.** Then tune the `PROFILES` until the ladder passes. Keep each value within ±30% of the spec table, and keep Hard's `guard` at 0.9 or below and `guessRight` at 0.9 or below, so it stays beatable.

- [ ] **Step 4: Run `time node test.mjs`.** Expected: everything passes, with the whole run under 60 s. If it's slower, shrink the seed counts, but keep at least 12 per pairing.

- [ ] **Step 5: Commit** with `spartan-arena: AI verdict, draft, whole-match play and the difficulty ladder` and the Co-Authored-By line.

### Task 5: Seats — drop-in, idle hand-back and attract

**Files:**
- Modify: `game-spartan-arena/index.html`. Add an `SA.Seats` section in the shared-code block after `SA.AI`. Add `T("seats", ...)`.

**Interfaces:**
- Consumes: `SA.newMatch(m)`, `SA.AI.LEVELS`.
- Produces:
  - `SA.Seats.create({ kinds = ["ai", "ai"], levels = ["medium", "medium"] }) → seats`, with the fields:
    - `kinds: ["ai" | "human", ...]`
    - `levels: [level, level]`
    - `idle: [0, 0]`
    - `attract: bool`, true when both kinds are `"ai"`
    - `changed: bool`, a flag the page reads and clears to rebuild brains, save the levels and update the HUD
  - `SA.Seats.key(seats, m, side, action) → { forward: bool }`, called on each keydown of a game key:
    - **In attract, punch or kick:** `kinds[side] = "human"`, `attract = false`, then `SA.newMatch(m)`. Returns `forward: false`.
    - **In attract, up or down:** cycle `levels[side]` up or down through `LEVELS`, wrapping round. Returns `forward: false`.
    - **In attract, any other key:** returns `forward: false`.
    - **Not in attract, on an AI side:** that side becomes human and its `idle` resets. The function returns `forward: true` only when `m.phase` is `fight` or `verdict`.
    - **Not in attract, on a human side:** its `idle` resets and the function returns `forward: true`.
  - `SA.Seats.tick(seats, m)`, called once per simulation tick:
    - every human side's `idle++`
    - when a side's idle reaches 1800, it becomes `"ai"` and sets `changed`
    - when both sides are AI and `!attract`, set `attract = true`; the current match continues underneath
    - when `attract && m.phase === "champion" && m.phaseT >= 300`, call `SA.newMatch(m)`
  - `SA.Seats.IDLE_TICKS = 1800` and `SA.Seats.ATTRACT_RESTART = 300`.

- [ ] **Step 1: Write the failing tests** in `T("seats", ...)`:
  - `"punch in attract claims the side and starts Level 1"`:
    - `kinds` is `["human", "ai"]`
    - `!attract`
    - `m.phase === "salute"`, `m.level === 1`
    - `forward === false`
  - `"down in attract cycles the difficulty without claiming"`:
    - `medium` → `easy` → `hard` (wrapping)
    - `kinds` is still `["ai", "ai"]`
  - `"a key mid-fight claims an AI side without a restart"`:
    - setup: Level 2, round 2, fight, side 1 health set to 40
    - after `key(…, 1, "left")`: `kinds[1] === "human"`, `m.level === 2`, `m.round === 2`, `m.fighters[1].health === 40`, `forward === true`
  - `"joining in the draft does not pick"`: in `draft`, on the picker's AI side, `key(…, "punch")` returns `forward: false`, and `m.draft.turn` is unchanged after one `SA.step` with empty input.
  - `"30 s idle returns a side to AI"`: after 1799 `tick` calls `kinds[0] === "human"`; after the 1800th it is `"ai"`.
  - `"both seats idle returns to attract and the match keeps running"`:
    - setup: human vs human in `fight`; 1800 ticks of `tick` plus `SA.step` with empty input
    - afterwards `attract === true` and `m.phase !== "title"`
  - `"an attract champion screen restarts by itself"`: `phase === "champion"` with `phaseT = 300` → after `tick`, `m.phase === "salute"` and `m.level === 1`.

- [ ] **Step 2: Run `node test.mjs`.** Expected: FAIL.

- [ ] **Step 3: Implement `SA.Seats`.**

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 5: Commit** with `spartan-arena: seats for drop-in play, idle hand-back and attract restarts` and the Co-Authored-By line.

### Task 6: Page wiring — attract title, HUD labels, keys, sound, URL parameters

**Files:**
- Modify: `game-spartan-arena/index.html`, page code only, in `runGame`, `drawHud`, `drawTitle` and `createAudio`:
  - delete `makeBot` and the `botInputs` that uses it, and replace them
  - the keydown and keyup handlers go through `SA.Seats.key`

**Interfaces:**
- Consumes: `SA.AI.create`, `brain.think`, `brain.setLevel`, `SA.Seats.*`, `SA.AI.LEVELS`.
- Produces:
  - `window.__sa.seats` and `window.__sa.brains`, for review
  - `audio.setAttract(bool)`

Wiring:
- **Start-up.**
  - Read `?ai` and `?demo`, then localStorage.
  - With no review parameters, call `SA.newMatch(m)` right away and create `seats` as attract.
  - With `?level` or `?phase` and no `?ai` or `?demo`, both seats are human: the old review behaviour.
  - `?ai=a,b` sets kinds and levels, `human` meaning a human seat.
  - `?demo=1` means attract, with the title panel hidden.
- **Each simulation tick:**
  - for each AI side, `want = brains[i].think(m)`, then apply the `down` and `up` differences against the previous held keys to `queues[i]`, as `botInputs` did
  - then `SA.Seats.tick(seats, m)`
  - then `SA.step(m, [queues[0].take(), queues[1].take()])`
- **Key events.**
  - Keydown: `const r = SA.Seats.key(seats, m, side, action)`. If the side was AI before this key, first call `queues[side].releaseAll()` and clear that brain's held set. If `r.forward`, call `queues[side].down(action)`.
  - Keyup goes to the queue only when that side is human.
  - Keep the existing `blur` → `releaseAll`.
- **On `seats.changed`:** rebuild or `setLevel` the brains, write `spartan-arena-ai` to localStorage, call `audio.setAttract(seats.attract)`, and clear `changed`.
- **Title panel** (attract mode, not `?demo`):
  - a compact panel in the lower part of the screen, so the fight above stays visible
  - lines: `SPARTAN ARENA`, `RED  AI <LEVEL>   W/S CHANGE`, `BLUE  AI <LEVEL>   ↑/↓ CHANGE`, the two control lines in short form, and a blinking `PRESS PUNCH OR KICK TO FIGHT`
  - The current full panel goes, since the controls are now in the README and in the short lines.
- **HUD name slot:** `AI EASY`, `AI MEDIUM` or `AI HARD` when that side is AI, otherwise `TEAM_NAME[i]`. Banners keep `TEAM_NAME`.
- **`audio.setAttract(on)`:** master gain target `0.8 × (on ? 0.25 : 1)` when sound is on, 0 when it's off. `toggle()` respects it. `musicEl.volume` stays unchanged.
- **The `DEMO` label** shows only with `?demo=1` without `?bare`, as today.

- [ ] **Step 1: Run `node test.mjs`** to confirm the engine is still green before you touch the page.

- [ ] **Step 2: Implement the wiring above.**

- [ ] **Step 3: Verify in the Browser pane.**
  - Serve with the gitignored `.claude/launch.json` "static" http.server on 8765, and open `http://localhost:8765/game-spartan-arena/`.
  - The pane pauses rAF while hidden, so drive it with `__sa.step(n)`.
  - Check:
    - no params: the AIs fight under a compact title panel; the fighters are not hidden by the panel; the HUD shows `AI MEDIUM` on both sides
    - `S` cycles Red's level and the label updates; after a reload the level is remembered
    - `F` starts a Level 1 salute with Red as `RED` and Blue as AI
    - mid-fight, `.` hands Blue to the human without a restart
    - `__sa.step(1800)` with no keys returns that side to AI
    - `?demo=1` shows no title panel
    - `?ai=human,hard&level=2` starts a Level 2 fight against Hard
    - `read_console_messages` shows no errors
  - Take screenshots of: attract with the title panel, the HUD in human vs AI, and the draft screen with an AI picking.
  - Check that no text overlaps at 1280×720, 800×600 and 375×812.

- [ ] **Step 4: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 5: Commit** with `spartan-arena: attract title, drop-in keys, AI HUD labels and quiet attract sound` and the Co-Authored-By line.

### Task 7: README, description, gallery and cross-browser check

**Files:**
- Modify: `game-spartan-arena/README.md`
- Modify: `game-spartan-arena/index.html`, the `<meta name="description">` only
- Regenerate: the gallery, via `python3 build_gallery.py` from the repo root

- [ ] **Step 1: Update the README.**
  - Change the opening line: there's no longer "two-player" only. It's played by two players, one against the computer, or it plays itself.
  - Add a new section "Playing against the AI":
    - drop-in: punch or kick claims a side
    - W/S and ↑/↓ on the title change each AI's difficulty, and the difficulty is remembered
    - a key mid-match lets a second player join
    - 30 s idle hands a side back to the AI
    - attract mode, and its quieter sound
    - one habit per difficulty, as hints, with the wording of Task 2's habits
  - URL table: add `?ai=red,blue` (`easy`, `medium`, `hard` or `human`) and the new meaning of `?demo=1`.
  - Testing section: mention the AI tests and the ladder.

- [ ] **Step 2: Update the `<meta name="description">`.** Mention the AI opponent and keep it at or under 160 characters. Check with `python3 -c` on the extracted string.

- [ ] **Step 3: Rebuild the gallery.** Run `python3 build_gallery.py` from the repo root. Expected: no warning for `game-spartan-arena`.

- [ ] **Step 4: Check Firefox.**
  - Open the page in a real Firefox window if one is available (headless Firefox renders WebGL black).
  - Check attract, the title panel and the HUD labels for overlap.
  - If Firefox can't be checked, say so in the hand-off.

- [ ] **Step 5: Run `node test.mjs`.** Expected: everything passes.

- [ ] **Step 6: Commit** README, index.html, the gallery index and `sitemap.xml` with `spartan-arena: README, description and gallery for the AI gladiator`, and the Co-Authored-By line.
