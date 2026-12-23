# MOAT

A facility-management game about keeping twelve crocodiles alive and everybody
else out.

You are the facility manager for a firm that installs live-crocodile security
moats for clients with more money than judgement. You did not design the
product. You did not sell it. You are the person standing beside it at 6 a.m.
with a clipboard, counting.

Three obligations fight each other: the animals must stay well, the perimeter
must work, and the accident must not happen.

Crocodile activity is one derived value. Warm, hungry animals guard a perimeter
and endanger your staff; cold, well-fed ones are safe to work around and stop
nobody. You never set that value directly — you set heaters, shade, depth,
filtration and the feed schedule, and it falls out of them. There is no setting
that is safe in both directions, only a setting that is correct for what is
about to happen, and you do not always know what is about to happen.

The morning census is an observation, not a fact. Murky water is better for the
animals and better for deterrence, and it is exactly why you cannot count them.
A short count is always ambiguous, and every decision that follows is made on
incomplete information.

Open `index.html`. Each day opens with a briefing where you spend a fixed pool
of handler-hours — a thorough count is three hours not spent inspecting culvert
4. Then time runs at 1×/4×/16× and you react. Six contracts: five are open from
the start, and The Aviary unlocks when those are closed.

## The living picture

The moat is a model cut open at the front, drawn with WebGL2: the client's
house, guests, staff, weather, the hour of the day, and the animals of the
contract by name. An animal that basks in the contract basks on a heated
platform; one that hides goes where you cannot count it. Drag, scroll or pinch
to look around, click an animal to meet it. There are six cameras. The Picture
panel has presets, light, sky, water and place, reading size, and Save picture.

What happened gets a photograph in the log, staged from the text. The picture
never shows what you have not been told, and it never uses the contract's random
numbers, so a seed plays the same in every look.

`V` switches to a plain drawing from above, which is also what a browser without
WebGL2 gets.

## Also

- **Records:** activity, water, hunger, fatigue, satisfaction and money by the
  hour, with what happened marked, and a table.
- **Feed by roster:** feeds at noon by the feed interval, if you want it to.
- **Write your own contract:** any of the six sites, thirteen terms, three
  troubles and seven ready-made contracts. It does not count towards the
  campaign, and a link carries it to somebody else.

Keys: Space pauses, `1` `2` `3` set the speed, `F` feeds, `C` changes the
camera, `H` hides the panels, `V` changes the look.

Address options: `?client=voss&seed=7`, `?own=…`, `?look=plain`, `?gl=0` (without
WebGL2), and any picture setting, as in `?view=aerial&hour=21&sky=storm`.

A perfect run is one where the log is empty and the client is faintly
disappointed that nothing exciting happened.

Spec: `../docs/superpowers/specs/2026-07-25-moat-design.md`.
The picture: `../docs/superpowers/specs/2026-12-23-game-moat-living-moat-design.md`.
Plan: `../docs/superpowers/plans/2026-07-25-moat.md`.
Tests: `node test.mjs`.
