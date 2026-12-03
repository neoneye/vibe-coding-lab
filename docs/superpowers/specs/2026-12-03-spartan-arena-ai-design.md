# Spartan Arena: AI gladiator, design

Date: 2026-12-03
Directory: `game-spartan-arena/` (one `index.html`, plus `test.mjs` and `README.md`). Builds on `2026-11-24-spartan-arena-design.md`.

## Intent

Spartan Arena was built as a two-player game for the owner and the owner's brother. Now it gets a computer-controlled gladiator that can take either side, at three strengths: easy, medium and hard. Any mix of players must work:

- **human vs human** (unchanged)
- **human vs AI**: either side can be the human
- **AI vs AI**: when nobody is playing, two AIs fight, so the arena is never empty

The AI should feel like a human opponent. It reacts a little late, it sometimes guesses wrong, and it has habits you can learn and exploit. It should never feel like a machine that reads the game's memory and answers instantly.

## Goals

- **Hard is beatable on a good day.** The owner or the brother, playing well, should beat Hard some of the time. It is a strong opponent, not a wall.
- **The ladder holds.** Hard beats Medium and Medium beats Easy, most of the time.
- **The AI plays the whole match,** not just the fight:
  - it walks up and lands Caesar's verdict, picking up the thrown gladius in Level 1
  - it takes its turn in the reward draft
  - it uses its reward cards
  - it copes with the lion and the elephant in Level 3
- **Drop-in play.** Pressing a side's keys makes that side human, with no menu to go through.
- **AI vs AI is worth watching.** It runs as the attract mode behind the title.

## Non-goals

- Online play, gamepads, touch controls, more than two gladiators.
- An AI that learns or adapts across matches.
- Different personalities or fighting styles beyond the three difficulties.
- Changing the game's rules, moves or tuning to suit the AI.

## Anti-goals

- **Input reading.** The AI must not react to a move faster than its reaction time, and must not see a key press before the move starts on screen.
- **Perfect play at Hard,** for example blocking 100% or always punishing.
- **Cheating by rule.** The AI gets no extra damage, no extra health and no hidden armour. Every action goes through the same key queue a human uses.
- **Stray takeovers.** A key pressed by accident must not lock a side to human forever.
- **A human losing the match or the draft** because the AI hurried a screen past them, for example skipping the salute or confirming a draft pick on their behalf.

## Decided with the owner

| Topic | Decision |
|---|---|
| Modes | AI vs AI, human vs AI (either side) and human vs human are all possible. When nobody plays, two AIs fight |
| Choosing who plays | **Drop-in, arcade style.** Both sides are AI until a side's keys are pressed |
| Difficulty | Easy, medium, hard. Hard is "beatable on a good day" |
| Approach | **Rule-based fighter with a reaction delay** (see Approaches) |

## Approaches

1. **Rule-based fighter that sees things a little late (chosen).** Each tick, the AI reads a delayed snapshot of the fight and chooses from simple rules: block at the right height, punish a miss, keep out of range, sweep a standing blocker, go for the verdict, avoid the elephant. Every choice is a key press into the side's input queue. A few settings set the difficulty. Its mistakes look human, it is easy to tune, and it is easy to reason about. This is what the owner picked.
2. **Look-ahead search.** The engine is deterministic, so the AI could copy the match and try a few action sequences a second ahead. It's strong without hand-written rules, but expensive every tick (beasts, props), hard to make lose believably, and it tends to make uncanny, perfect choices. That works against "beatable on a good day". Rejected.
3. **Tune the existing demo bot's dice per difficulty.** The cheapest option, but the bot never looks at what the opponent is doing, so it can't block or punish on purpose. Hard would only be busier, not better. Rejected.

## Who controls each side (seats)

Each side, or seat, is either `human` or `ai` and has its own AI difficulty.

**Title screen (attract mode).**
- Both seats are AI, and an AI vs AI match plays behind a smaller title panel. The current title panel covers too much of the fight; shrink it, or move it to the top or bottom, so the fight shows.
- When the attract match reaches the champion screen, a new attract match starts by itself after a few seconds.
- The panel shows each side's difficulty, for example `RED  AI HARD` and `BLUE  AI EASY`.
- **A side's up or crouch key** (W/S, ↑/↓) cycles that side's difficulty. It does not claim the side.
- **A side's punch or kick key** claims that side for a human and starts a fresh match at Level 1. The other side stays AI at its chosen difficulty. So to play Red against a hard Blue, press ↓ until Blue shows HARD, then press F.
- The chosen difficulties are remembered in localStorage, if it's available. Otherwise they default to Medium.

**During a match.**
- Pressing any key on an AI side's keys hands that fighter to a human on the spot: same health, same cards, no restart. That's how a second player joins.
- First the AI's held keys are released (`releaseAll`), then the human's key goes into the queue, so the press that joins also acts.
- During the salute, the verdict, the draft and the champion screen, joining works the same way. The joining press is not also used as a confirm. The draft's existing pick guard helps with this.

**Going idle.**
- A human seat with no key input for 30 seconds goes back to AI, at that side's difficulty. The HUD shows the change.
- When both seats are AI again, the game returns to the title and attract mode. Whether to continue the current match underneath or start a new one is left to the builder.

**The AI never ends a screen that a human is waiting on.**
- In a match with a human, the AI does not press to skip the salute and does not start a rematch on the champion screen. Only a human press, or the existing timers, move those screens on.
- In attract mode the AIs also leave the salute to its timer.

**HUD.**
- A side's name slot shows `AI EASY`, `AI MEDIUM` or `AI HARD` in the team colour when that side is AI, and the usual RED or BLUE when it's human.
- The banners ("RED SLAYS THE LION!") keep using the team names.

**`?demo=1`** now means attract AI vs AI with the title panel hidden, so the existing screenshot and review hooks keep working. The old dice bot (`makeBot`) is removed.

A new review parameter, **`?ai=easy,hard`**, sets the two seats' difficulties. A side given as `human` starts as human, for example `?ai=human,hard`.

## The AI

### Where it lives

In the shared-code block, as `SA.AI`, so that `test.mjs` can run it in Node. The interface:

- `SA.AI.create(seat, difficulty, seed)` returns a brain.
- `brain.think(m)` is called once per tick and returns the held keys `{left, right, up, down, punch, kick, special}`.
- The page turns changes in held keys into `queue.down` and `queue.up` calls, exactly as `botInputs` does today, so taps, holds and the charged strike all go through the real input path.

The brain keeps its own seeded RNG. It never calls `m.rng`, so a match's random draws (draft cards and so on) don't depend on who is playing.

### Perception: what it sees, and when

- Every tick, the brain records an **observation**: the opponent's x, y, facing, state, health, and current move name and its tick, the beast's state, attack and x, and the props.
- It decides from the observation **`reaction` ticks old**, plus a little random jitter. Its own state it knows at once, just as a player knows what their own hands are doing.
- From the delayed observation it may work out what a human could tell from the animation: which move is coming, its height (high, mid or low, from `SA.MOVES`), its reach and its timing. It may **not** peek at the opponent's input queue or held keys.
- **Blocking is mostly anticipation (my call, from the builder check).** The reaction times are longer than the startup of every ground move: punch 4, slash 6, kick 7 and sweep 8 ticks. So no human-paced AI can block a poke after seeing it, and a human can't either. Like a real player, the AI **guards**: when the delayed snapshot shows the opponent in range and free to act, it holds away (or crouches), and it guesses the height from the opponent's recent habits. The difficulty's block numbers are guard and guess rates.
  - Moves slow enough to see (the charged strike's hold, thunder, jump-ins, a thrown sword, later hits of fury fists) can be blocked or dodged on reaction.
  - The anti-goal still holds in this form: the AI never *changes* its guard height (for example to crouch-block a sweep) sooner than its reaction time after the move started.
  - So Hard should feel like a careful player who guards a lot and guesses right more often than not, not like one who blocks everything.
- **Deciding is not the same as doing.** Once it commits to an action (an attack, a jump, a block), it holds the keys for that action until it ends. It does not re-decide every tick. This avoids inhuman twitching.

### Skills

- **Spacing.** Walk into range of its best poke. Back off when the opponent has more reach, for example sword against fist or charged against slash. Don't get cornered: move towards the middle when its back is near the wall.
- **Blocking.** When it sees an attack starting that will reach it, block at the right height:
  - crouch-block a sweep
  - crouch under a standing punch: a ground high blow passes over a crouching fighter, so it costs nothing, not even the chip of a block (the charged strike is high too, but it is slow enough to be answered by stepping out of reach)
  - stand-block a kick or slash (a standing block walks back out of reach), except against a busy opponent (three attacks seen in 1.5 s) who doesn't jump much: there a crouch guard, which also covers punches and sweeps, is the better guess
  - against a jump attack, stand-block
  Whether it gets the height right depends on difficulty.
- **Punishing.** When the opponent's move misses or is blocked and is in recovery, hit back with something fast enough to land. The AI works this out from frame data, from the move it saw a reaction time ago: its own walk-in and startup must end before the opponent, free again, could land its fastest move.
- **Reading a rhythm** (Medium and Hard). An opponent who attacks with the same move at steady intervals (the last four starts evenly spaced) is predicted from the brain's memory of the starts it saw, and it times a blow into the gap after each strike, holding its guard until then. It rolls for this once per beat, at its punish rate.
- **Opening a turtle.** Sweep, or charge and then strike, an opponent who keeps standing and blocking. Jump-attack one who keeps crouching.
- **Anti-air.** Against a jump-in: walk back, block, or (Hard only) punch or slash just before landing.
- **Charged strike and arm chops** (Hard, sometimes Medium). Go for a charged strike when the opponent's arm wound is 60 or more and they are in recovery or at range. Hold punch through the charge time, then release.
- **Reward cards.** Each card has a rule for when to use it:
  - sword throw: at range, when the opponent isn't jumping; then go and pick the sword up
  - leap: to cross over, or to stomp a blocker; also to clear the elephant
  - fury fists and whirlwind: at close range when the opponent is free
  - whirlwind: also when the beast and the opponent are on both sides
  - thunder: when it's full and the opponent is in range
  - shield bash: to break a blocker, or to catch recovery
  The AI uses Special or Down+Special for the slot the card is in. Easy rarely uses its cards.
- **Beasts (Level 3).** The beast goes for the nearest gladiator.
  - Medium and Hard try to keep the opponent between themselves and the beast: lure it onto the opponent.
  - Kick or slash the lion; don't punch it.
  - Get away from the elephant's charge and hit it while it recovers.
  - Finish a weak beast for the +20 health.
  - Easy mostly ignores the beast and gets hit.
- **Verdict.** As the winner: walk to the gladius if there is one, walk into reach (30) of the loser and press punch.
  - Easy is slow to start and sometimes runs out the six seconds.
  - Medium and Hard always land it.
- **Draft.** When it's the AI's turn: wait a human-feeling beat (about 0.7–1.5 s), move the cursor one step at a time with a visible pause, then pick.
  - Easy picks at random.
  - Medium and Hard pick from a preference table that takes the next level into account. For example, cards that need a sword are worth less going into a level where it might lose the sword arm. The builder writes the table.

### Difficulty settings

A starting point; the builder tunes it.

| | Easy | Medium | Hard |
|---|---|---|---|
| Reaction (ticks at 60 Hz) | ~30 ± 8 | ~18 ± 5 | ~10 ± 3 |
| Guards when the opponent is in range and free | 20% | 55% | 80% |
| Guesses the right height (stand or crouch) | 50% (no memory) | 70% (reads habits) | 85% (reads habits) |
| Reacts to a slow move it can see (charged, jump-in, thrown sword) | sometimes | usually | almost always |
| Punishes a seen miss or block | rarely | about half the time | mostly |
| Aggression (how often it starts something when nothing is happening; a little more where its own block would be a plain one, which still takes half the blow) | low | medium | medium-high |
| Skills it uses | spacing, poke, verdict | + punishing, sweep vs blocker, jump-ins, cards, beast basics | + anti-air, charged-strike chops, luring the beast, card combos |
| Deliberate slip ("good day" window) | often | sometimes | occasionally, e.g. ~10% of decisions it commits to something a beat late, or repeats a habit |

**Learnable habits.** Each difficulty should have at least one habit a human can spot and exploit. For example, Hard tends to answer a blocked kick with a slash, which you can block and then punish. These are what make Hard "beatable on a good day" rather than random. The builder picks them, and the README names one per difficulty as a hint.

## Testing

Add tests to the shared-code `SATests`, which `node test.mjs` runs:

- **Seats.** Do this if the seat logic lives in shared code; it should, as a small `SA.Seats` with `claim`, `input` and `idle` steps.
  - an attack key on the title claims a side and starts Level 1
  - up or down on the title cycles the difficulty without claiming
  - mid-match, a key claims an AI side without a restart
  - 30 s idle returns a side to AI
  - both sides AI returns to attract
- **Perception.** After an opponent's sweep starts, a Hard brain never switches from standing guard to crouching guard sooner than its reaction time. An Easy brain with guard chance 0 never blocks.
- **Guarding works.** Over 50 scripted kicks from a fixed distance, Hard blocks clearly more than Easy. Against an opponent who only sweeps, Hard and Medium learn to crouch-guard more often than at the start. A charged strike seen coming is blocked or dodged by Hard almost every time.
- **The whole match.** AI vs AI at each difficulty reaches the champion screen through every phase, with everyone in bounds. This reuses the random-brawl sanity checks.
- **Verdict.** Medium and Hard land the verdict in 20 out of 20 rounds, including picking up the Level 1 gladius.
- **Draft.** The AI picks within a few seconds and never picks a card that's already taken.
- **The ladder.** Over a fixed set of seeds, play single rounds of Levels 1 and 2:
  - Hard beats Medium in at least ~70% of rounds
  - Medium beats Easy in at least ~70%
  - Hard beats Easy in at least ~85%
  - not every round times out: the AIs actually fight
  The whole AI part of the test should stay well under a minute.

**In the browser** (the repo's CLAUDE.md applies):
- attract mode looks like a real fight
- the title panel doesn't hide the fighters
- the HUD AI labels don't overlap the health bars or the reward slots
- drop-in works from both sides, with screenshots
- check in Chromium, and in Firefox as far as it renders (headless Firefox renders black, so use a real Firefox window if available)

**Not testable by machine:** whether Hard is beatable on a good day. That needs the owner and the brother. After they've played, the settings get one tuning pass from what they report.

## Sound in attract mode (my call, from the builder check)

Once the music has started (after the first key press), a match the AIs are playing on their own, in attract mode, keeps the music but plays its sound effects at a quarter volume. A tab left open in attract mode is background, not a fight shouting for attention. M still turns all sound on or off. A human match sounds as it does today.

## Docs and gallery

- **README:**
  - new section "Playing against the AI": drop-in, the difficulty keys, the 30 s idle, attract mode
  - one learnable habit per difficulty as a hint
  - the new `?ai=` parameter and the new meaning of `?demo=1`
  - remove "two-player only" wording
- The page's `<meta name="description">` mentions the AI opponent.
- Rebuild the gallery: `python3 build_gallery.py`.
- The screenshot can stay as it is.

## Left to the builder

- The exact rules, thresholds and probabilities, and the habits per difficulty.
- The draft preference table.
- The title panel's new size and placement.
- Whether returning to attract continues the current match or starts a new one.
- How the AI handles corner cases:
  - being tossed by the elephant
  - a thrown sword in flight
  - a severed sword arm (no sword moves)
  - an opponent with no arms
