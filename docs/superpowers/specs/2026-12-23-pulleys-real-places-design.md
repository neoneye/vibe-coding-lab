# Pulleys: rope, iron and people in real places

`pulleys/index.html`. Tests: `node pulleys/test.mjs`.

## Purpose
Show why a tackle works, and why a real one gives less than the ideal number. The rope path
stays readable from the front; everything else is allowed to be a real place.

## Model (`shared-code`)
- Statics. Tension is followed from the hand over each sheave to the fixed end. Every sheave
  takes a share: bearing friction by type, sheave and pin size, plus rope stiffness.
- Rigs: tackle of 0-4 + 0-4 sheaves, powers of two, Spanish burton, Weston chain hoist.
  Capstan and winch drum use e^(mu theta).
- A crew pulls no more than strength, body weight or boot grip allows, whichever is least.
  On the Moon the weight runs out first: that is why "Moonicorn" does not lift as it opens.
- Rope parts strand by strand above its strength. Bearings warm with the friction work.
- Measured or tabulated, rounded: friction, rope strength and stretch, gravity.
  Guessed: bending loss, chain link friction, how fast strands part, heat capacity.
- Left out: rope weight, slant of the parts, sheave inertia. Sheaves of a block sit side by
  side instead of on one pin, so that the rope can be followed.

## Picture
- Raw WebGL2, no library. Metres; x right, y up, the rope in the plane z = 0. Off-axis camera,
  so the front view has no vanishing-point slant.
- 4x MSAA half-float target, shadow map, environment probe, mirrored floor, fixed-sample
  ambient occlusion, light shafts, depth of field, bloom.
- Rope, chain, slings and hair are tubes from one point buffer. The lay of the rope is a
  function of length along it, so it moves with the rope and never slips on a sheave.
- People, cow, unicorn and car are distance fields meshed at start and skinned.
- Labels and arrows are a 2D canvas over the picture. A weight tag with no room is left out.
- Resolution follows the frame time. After a minute alone, every other frame is drawn.

## Choices
- `V` shows the plain drawing, which is also the fallback without WebGL2 or float targets.
- Setting ids are `set-<name>`; the panel has read-outs with the same names.
- The view turns only when dragged. Sound is off until switched on.
- No inclined plane: it is another machine and would blur what the page is about.
