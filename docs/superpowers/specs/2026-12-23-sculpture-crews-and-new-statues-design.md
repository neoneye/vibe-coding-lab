# Sculpture: crews that work, an Olmec head, a Cycladic figure

Extends `2026-12-23-sculpture-light-and-stone-design.md`. Eight statues, stone and one clay soldier.

## People
- `people.js` part of the shared code: 44 figures from one body builder. Joints first, then limbs, clothes and
  a head on its own finer grid. The elbow is solved from shoulder and hand, so tools end where `tip` says.
- Figures are baked once and drawn as instances. Two bone weights per arm move the shoulder and the elbow:
  striking, rubbing, pulling, brushing. Chips and dust start at the moment of the blow.
- Three Aegean figures are seen from close by and have hands with fingers on a third grid.
- A test checks arm lengths, reach and that nobody leaves his box. It found rope pullers with 10 cm too much arm.

## Statues that melt into shape
- Olmec head, Cycladic figure, Sphinx and soldier have a second, rough model (`build(B, rough)`). The `core`
  parameter goes from the rough distance field to the finished one, and each stage shows the marks of its tool.
- Olmec: after San Lorenzo Head 6 (1.67 x 1.41 x 1.26 m, 8 to 10 t). Colours and their places are a guess.
- Cycladic: Spedos type, 42 cm, made lying on a slab. Paint is put together from traces on several figures.

## Open ground
- `SCENE 4` is one shader branch with two flavours: a clearing (five cylinders of forest, lit crowns, real mesh
  plants near by) and an Aegean terrace (terraced slope, sea, islands, a slab for a bench). The ground height is
  the same function in GLSL and JavaScript, so that plants, chips and people stand on it.
- A ray that grazes the lawn runs out of steps; the ground is then found directly by iteration.

## Opening
A visit without a link opens on the colossal head while its face is being carved, already playing. The head is first
baked at half resolution together with its crew, and swapped for the full model when that is ready; carving and the
STL export always wait for the full one. Links and `?statue=` behave as before.

## Clothes
Cloth is a mesh of its own, not part of the distance field: `cloth(key, grid)` hangs wraps, panels and a cloak on the
finished body and lets them fall (position-based, against the body's grid). A wrap opens over a raised knee. A colour
over 1 means the crew's own colour, shaded in the folds. Olmec: wide belts, wrapped loincloths and flaps are on the
reliefs. Rapa Nui: hami with its cord, barkcloth cloak. Egypt: wrapped linen kilt. Cyclades: unknown, so a plain wrap.
The cut, colours and knots are guesses, and the page says so.

## New settings
Smoke and wax, snow, sawn open, how many turn up, pace, dust. Settings with nothing to do are greyed out and
say why. Sound of the blows is off by default and remembered.

## Decisions
- One terracotta soldier only, as before. No rows.
- Nothing about Bamiyan is a joke. "What breaks" names what is known.
- Exposure depends on the statue and the light, not on the stage looked at before.
