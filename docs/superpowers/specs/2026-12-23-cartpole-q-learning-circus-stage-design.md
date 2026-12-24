# CartPole Q-learning: a stage for the learner

## Purpose
Show how a program learns to balance a pole from nothing but falling, in a picture that
makes people want to watch it try. The physics is Gymnasium's CartPole, unchanged.

## The picture
- One WebGL2 canvas, no libraries. A cart with gears on a rail, in five places: circus,
  laboratory of 1983, restaurant, Antarctic ice, girder above a city.
- Eight loads (penguin, tray, fish bowl, cake and so on) sit on the pole. They are only for
  the eye: the simulated pole is always the plain 1 m, 0.1 kg rod. The page says so.
- What happens after a fall is drawn, not part of the task: a small separate simulation
  (`AfterFall`) lets the pole drop and the load fly.
- Poles of past tries stay in the air as thin lines where they ended, blue for a fall to
  the left, orange for one to the right.
- Remarks after a fall depend on how it ended, how long it lasted and what was on the pole.

## What the learner knows
- Landscape: height is the expected points, colour the preferred push, the white line is
  where the choice changes. For the Q-table each terrace is one box.
- Flat map: the same as a map. Inside: the network's neurons or the table's boxes.

## Rules kept
- Training uses its own random numbers. Watching, the rehearsals on stage and the scenery draw
  from others, so a seed and settings always give the same run.
- While training runs at full speed the stage shows what the learner can do at that moment.
- Learning settings are lists of fixed choices, stored in the link by position. Add new
  choices at the end of a list, or old links change meaning.
- "Runs worth making" describes only results that were measured over several seeds.
- Nothing turns by itself; the turntable is a switch and starts off.

## Plain look
`V` shows the flat 2D drawing with the angle and spin map. It is also what a browser without
WebGL2 gets, and what the page falls back to when the graphics card gives up.

## Speed
The picture is drawn at a lower resolution (down to half) when frames are slow. An idle page
stops drawing after less than a minute.

## Tests
`node cartpole-q-learning/test.mjs`: physics against Gymnasium, learning on several seeds,
recorded runs, links, remarks and the fall after a try.
