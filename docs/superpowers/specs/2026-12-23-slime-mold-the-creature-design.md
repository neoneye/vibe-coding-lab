# Slime mold: the creature

One page, `slime-mold/index.html`. Physarum as a wet yellow body on agar, bark, moss and
leaves, with experiments that can be measured. "Plain" (key V) is the bare trail map on
the CPU; it is also what a browser without WebGL 2 and float targets gets.

## Parts

- **Shared code** (`<script id="shared-code">`, tested by `node slime-mold/test.mjs`): the CPU
  engine, settings and links, the colony's budget, maps (maze, Kanto, trap, cage), and the
  measuring: thinning, tracing, pruning of dead ends, shortest tree round walls.
- **Agents on the GPU.** One RGBA32F texel per agent (x, y, heading, species), points added
  into an RGBA16F trail, one 3x3 mean with decay. An agent lives when its index is below `n`,
  so growing and shrinking is a change of `n`. With the extra rules off and the same agents
  per cell, trail mean, spread and bare share agree with the CPU engine.
- **Extra rules**, all with sliders: smell (diffusion on 192x192), a food budget, scouts,
  light, memory of old slime (trail alpha), rivals, and streaming. Streaming solves pressure
  between a changing pair of foods over the slime; agents move from cells with little flow
  to cells with much. This is what prunes loops.
- **A body** (setting "Fan, branching veins": dish, rivals, writing). A bistable front on 256x256
  carries up to three molds and their age; it is faster in some places and towards food. In
  the worker every cell of slime sends its flow to the nearest food along the cheapest way
  (`routeVeins`); cost is uneven ground divided by how thick the vein is already, neighbouring
  foods are linked, and thickness follows flow to the power 0.42. Agents are placed again at
  random where slime is wanted, so the trail takes over the order of thickness. Log, moss,
  leaves, maze, rail, trap, three oats and cage use the trails alone.
- **Patterns.** Six sets of rules on a bare square of 512 cells, seen from above. Waves,
  Fingerprint, Pores and Labyrinth also avoid crowds over a wider area (minus a wide blur of
  the trail, felt with a delay of 20 steps), which keeps the spacing even; with attraction alone the lines merge.
- **The picture.** Trail becomes a height with a round profile, times a pulse from coupled
  oscillators. A ray march over ground plus slime, soft shadow, an environment for
  reflections, a glass dish, then depth of field, bloom and tone.

## Decisions

- The page opens on the log, partly grown: patches along ways to the three nearest mushrooms,
  then 180 steps before the first picture.
- With attraction and memory alone a dish fills with parallel strands of equal width. Photographs
  of *Physarum* in a dish show few winding trunks, tapering branches with free tips, and a lacy
  fan at the front. That order needs veins that compete for flow.
- Rivals can be eaten only once a patch is about 900 steps old. Otherwise the dish winds up
  in spiral stripes.
- After a pair of foods changes, the pressure settles before its flow counts. Otherwise the
  end where the pressure starts gets all the slime and the other food is lost. Agents on
  food are not moved by streaming.
- Food is a local pull in the smell texture. Food stamped into the trail looked like slime
  on oats nobody had reached.
- The shortest tree is taken over the connected foods only, so the ratio means something
  while a network is incomplete.
- Slow pictures first cost resolution, then steps, then resolution again. No catching up.

## Sources and guesses

Jones 2010 (the agent rule), Nakagaki 2000 (maze), Tero 2010 (rail network and its numbers),
Reid 2012 (memory, trap), Alim 2013 (period of the pulse). Guessed: the strengths of
all extra rules, and any link from steps to hours. Towns, coast, hills and railway links are
sketched by hand.

## Known limits

- In some mazes the second-best way wins, and in long ones a vein may break.
- In the trap the mold gets out with and without memory; memory changes how far it searches.
- The speed of the front, the uneven ground and the ageing of slime are set by eye.
- Waves and Labyrinth straighten into parallel stripes after some thousand steps.
- Ground is a height field, so the camera keeps its distance in the forest.
