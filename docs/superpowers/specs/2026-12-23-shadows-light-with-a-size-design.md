# Shadows: light with a size

A page about where shadows and their soft edges come from. Seven scenes, plus the plain cube
and ball in a spotlight. `shadows/index.html`, tests in `shadows/test.mjs`.

## Model

- A lamp is a surface: disc, ring, tube, square, crescent, heart or star. It is replaced by up to 32
  points on that surface, and each point casts one hard shadow (a 1024 px depth map). Their
  average has the right umbra, penumbra and antumbra without any blur rule.
- Moving picture: a fixed set of points, 16 when the lamps are small, otherwise 24 to 32, slightly
  smoothed. Still picture: 48 rounds with fresh points are averaged, then drawing stops.
- Widths behind a ball: soft edge = D b / a, umbra = d - (D - d) b / a, umbra length = a d / (D - d).
- Sun: Spencer's series (1971) for declination and equation of time, with his corrected first constant.
- Eclipses: cones from rounded radii and distances. Distances can be squashed; the sun is widened by
  the matching factor, so the shadow on the ground keeps its true size.
- Rubbish: pieces are thrown at random into the cone between lamp and silhouette, and kept when
  their own shadow stays inside it and covers something not yet covered. Seeded, about 0.1 s.
- Puppets: dyed hide multiplies the light, stored as one colour map per lamp point.

## Picture

- Raw WebGL2, no library. Haze is marched at half resolution against the same depth maps. Plank
  floors have a planar mirror. Tone mapping keeps saturated colours saturated.
- While something moves the picture has no sub-pixel offset, the resolution only goes down during a
  drag, and the camera glides about 40 ms behind the pointer.
- "The lamp seen from here" draws the lamp from the point under the mouse and counts what is left.
- Without WebGL2 or float textures only the plain scene (three.js) and the drawn lesson are offered.

## Guessed or chosen by eye

- Bounce light, haze density, all materials, the red of the eclipsed Moon.
- Coastlines are drawn from memory; clouds, craters and city lights are invented.
- The sun over the tree is three times too large by default, so that its images can be seen.
- The puppets, their play, and shadows that disobey their owner.
- Left out: diffraction, refraction near the horizon, light that bounces more than once.

## Address parameters

`?scene=lamps|rubbish|theatre|tree|sundial|eclipse|ball`, `?look=plain|lit|nogl`, `?fresh` (ignore
saved settings), `?bare` (no panels). Copied links carry one scene after the `#`.
