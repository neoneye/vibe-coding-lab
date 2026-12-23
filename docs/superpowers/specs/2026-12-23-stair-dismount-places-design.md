# Stair Dismount: five places and a crash-test dummy

## Aim
Each staircase stands in a real place, and the figure is a crash-test dummy that shows what
happened to it. The comedy is dry and sits in the details: signs, portraits, the accident report.
No blood, and it must read as a dummy.

## What must not change
A push on one of the four standard stairs gives the same score, to the last digit. Therefore:
- The main physics world is created in a fixed order: floor and stairs, 15 parts, joints.
- Everything loose lives in a second world with moving copies of the dummy's parts, so it is
  pushed about without pushing back. "Props push back" and the piano go in the main world.
- Changed stairs, dummy, gravity, piano or solid props keep a best score of their own.

## Simulation and display
- Fixed step of 1/120 s. The simulation runs 26 steps ahead of the picture and records every
  pose. The camera therefore knows about a hit before it happens and can slow down for it.
- Slow motion only changes how fast the record is shown. Forces and scores are untouched.
- Replay, scrubbing, time-lapse figures and the photo in the report use the same record.
- A joint that comes apart removes the joint from the solver. Loose parts get extra damping so
  that the fall can end.

## Places
Museum (straight), cellar (dogleg), lighthouse (spiral), underground (long), department store
(escalator). A place is a function of the staircase it is given, so other step counts, pitches
and widths get a room that fits. A wall is hidden when the camera is behind it.

## Picture
three.js. Materials are procedural and share one noise texture. One shadowed key light with a
cookie, a mirrored pass for the floor, an environment map made from the room itself. Then:
ambient occlusion, light in the air marched through the key light's shadow map, bloom, depth of
field, tone mapping. Every pass uses fixed sample patterns, so a still scene seen from the same
angle gives the same picture. Resolution drops when the frame rate does, and drawing stops when
nothing moves.

The plain look is the same simulation with flat materials. It is also the fallback when
half-float render targets are missing.

## Typical, chosen or simplified
- Friction of the treads: typical or chosen values. Masses are rounded and add up to 72 kg.
- Forces are what stops a rigid part within a solver step. They compare hits, nothing more.
- Dents, dust and repairs are drawn, not simulated.
- The limit for joints coming apart is a chosen setting.
