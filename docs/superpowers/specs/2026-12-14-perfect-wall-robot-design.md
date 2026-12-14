# Perfect Wall: the robot bricklayer

Approved by the owner 2026-12-14 ("Yes, build it").

## Intent

Perfect Wall (`perfect-wall/`) is a sandbox where the player lays bricks badly. The owner wants an AI bricklayer
that is entertaining to watch, "doing mistakes on mistakes": the player becomes the audience. The owner picked a
visible robot over an invisible hand or a generic worker.

## Goals

- A humanoid-creator robot that works by itself: walks to bricks, carries one, trowels mortar, lays it, steps back
  and looks.
- Its mistakes compound: after each brick it reads the actual world (tilt, sliding, wet joints, fallen bricks, gaps)
  and picks a bad remedy, so each error is the cause of the next.
- A thought caption over its head ("Level enough." "The mortar will sort that out." "It'll settle.").
- Slapstick: a physical body that shoves loose bricks and can be knocked over by falling bricks or pallets; it lies
  there, gets up and carries on ("Nobody saw that").
- Replayable: `?robot&seed=N`.

## Non-goals and anti-goals

- No full ragdoll with jointed limbs (Rapier joint quirks, see memory); a stiff topple is enough.
- No exact foot planting on uneven ground, no speech audio.
- No camera that turns by itself (owner dislikes auto-rotation); a follow camera only as an opt-in toggle, if at all.
- No score.

## Approaches considered

1. Invisible hand + captions: cheapest, wall stays the star, but little to watch.
2. Visible humanoid-creator robot (picked): funnier, literally an AI, reuses News Studio's embedded builder with
   walk and elbow/knee handles; several times the work.
3. Simple low-poly worker: in between.

## Decided design

- **Figure:** a copy of News Studio's `makeHumanoid(P)` (humanoid-creator builder, metric, ~1.7 m) in the
  plastic-face worker style the owner called "dystopian". Legs swing while walking, arms posed per action
  (carry, trowel, place, hands on hips, lean).
- **Planner (pure, in the shared core, node-tested):** given a summary of the world near the work (last brick's
  tilt and speed, whether it fell, wet joints, gaps along the course, stock left, current course height), returns
  the next action and a caption. Habits are weighted and seeded:
  - tilted brick → mortar on top "to level it", or copy the tilt on the next brick, or tap it harder;
  - brick fell → lay another on the same wet bed;
  - gap → a brick on end;
  - out of bricks → order a pallet onto the scaffold plank;
  - low stock → switch brick kind mid-course;
  - spreading is hard → thin the mortar (wetness up);
  - idle → lean on the wall while thinking.
- **Execution:** actions go through the page's own functions (`addMortar`, `layBrick`, `makePallet`, `setSliders`,
  `shove`), timed to the robot's animation. The player's tools keep working while it builds.
- **Body:** a kinematic capsule in Rapier while upright. A large enough contact impulse switches it to a dynamic
  capsule that topples; after it comes to rest for a moment it gets up (animated) and resumes.
- **UI:** a Robot card with Start/Stop and speed (×1, ×3); a "Watch the robot" demo; `?robot&seed=N`.

## Left to the builder

Robot preset values, the exact habit weights and caption wording, the capsule size, the knockdown threshold, the
walking route (ground in front of the wall; scaffold only for the pallet), and how the world summary is measured.
