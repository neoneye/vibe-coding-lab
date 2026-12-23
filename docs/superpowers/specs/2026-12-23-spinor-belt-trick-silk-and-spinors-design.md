# Spinor Belt Trick: silk, brass and a proof you can pull at

Goal: a picture that stops a visitor, and an explanation of why 720° works and 360° does not.

## One field moves everything
- Space round the core is cut into shells; the point x goes to R(|x|)·x. R is stored as 193
  unit quaternions from core to outer end, lifted so that the outer end is +1. The core's
  quaternion is then the sign of the spinor.
- The field sits in a small float texture (64 rows: the present and the past, for trails). One
  piece of GLSL moves belts, pearls, rings, shells, sheet and points; normals and tangents
  follow from the derivative, and the volume is kept exactly.
- Belts at rest are straight, each inside a cone of 0.46 × the smallest angle between two belts.
  Shells turn rigidly, so the cones never meet: belts cannot touch, whatever the settings.
- Along the radius the field is read through an eased index, so belts leave the core and reach
  their holders without a kink.

## Two modes
- **Watch:** H(u,t) = exp(πt·â(u))·exp(πt·n), with a tilt from n to −n along the belt. Settings
  change where the tilt happens, the plane it goes through, and how far the outer shells lag.
- **Untangle it yourself:** the core is wound by 1 to 4 whole turns and locked. A drag turns the
  shell under the pointer and its neighbours, never the two ends; the belts then shorten by heat
  flow of the curve on the unit quaternions (implicit step). An odd number of turns ends at 360°,
  an even number at 0° after any push. The meter is the length of that curve, not a script.

## Explaining
- The ball of rotations shows the path along a belt, with equal letters at opposite points, gold
  and violet for the sign. The timeline is the curve cos(θ/2).

## Look
- Rotunda with brass inlay, mirrored floor (a second, half-size picture from below), one spot with
  shadow, two rims, environment from a small lamp scene, own bloom and tone curve that keeps hues.
- The camera never moves by itself. Nothing is drawn while nothing changes; the resolution drops
  under load, never below about one dot per CSS pixel, and returns when the motion stops.
- The plain view (V) keeps six belts, a cube and a room of lines, and is the fallback without
  float render targets.

## Not exact
- Belts are perfectly elastic and weightless and all follow the shell that is pulled. The speed at
  which they tighten is chosen by eye.
