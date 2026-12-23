# Perfect Wall: brick, mortar and ways to knock it down

A sandbox of bad brickwork. The wall should be so real that one wants to touch it, and so wrong that it hurts.

## Shape of the page

- Two looks over one physics world. **Living** (default) draws everything with procedural matter; **plain** is a
  light three.js scene, used when WebGL2 or half-float targets are missing, with `?nogl`, or with the `L` key.
- `V` changes the view, so the look sits on `L`. `X` shows forces, `G` the next place, `N` a surprise.
- Settings live in one table (`PW.SPEC`): label, range, default and card. The panel, the link (`?s=key.value~...`,
  only what differs from the defaults), the saved settings and "Surprise me" all read that table.

## A wall laid to a plan

`PW.generateWall` returns footings, bricks, bed joints and head joints for a bond, a shape and an opening, and adds
each kind of mistake by its own amount. Every bed becomes an ordinary mortar patch, so the wall breaks by the same
rules as one laid by hand. Arches, herringbone and dry stone get the bed strength they need to stand on day one,
because the thrust between wedges is not solved. Head joints are drawn and carry nothing.

## What breaks it

- `BB.analyze` carries weight and side loads down through the joints. A brick on two joints shares its load along
  the line between them; the offset across that line goes on down, so a gale works hardest on the lowest bed.
- Wind: 1.3 x half the air density x speed squared. Quake: a few sines, 0.35 g at strength 1. Frost: a share of
  the strength per night, more when wet. Ball, car and piano hand over momentum. The spread of a blow, the quake
  and the frost law are guesses and the page says so.
- Rapier reports impulses; force is impulse over the step, and the step is fixed. Slow motion interpolates between
  steps, so the damage is the same at any speed.

## Drawing

- Bricks are instanced per kind, with chips in the vertex shader and stains, salt, soot and moss in world space.
- Mortar is meshed from a distance field (surface nets) between the two real faces, all joints in one buffer, with
  matrices in a texture. The hidden middle is left out until the joint opens. Very big walls get simpler beds. A bed
  follows only a brick that still sits on it.
- Passes: HDR scene with depth, ambient occlusion, light in haze, dust, depth of field, bloom, grade. Puddles use a
  planar reflection. Resolution follows the frame rate, and a scene at rest is drawn seldom.
- Eight places, each with its own light, weather, gravity, props and signs.

## Tone

Dry: an inspector who leans on the wall and files a report, a safety sign that resets, a spirit level whose bubble
has left. No scores, and nothing turns by itself.
