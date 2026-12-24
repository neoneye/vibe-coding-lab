# Cartoon Face Studio: a head with volume

60 expressions and their sliders drive two pictures of the same face: a solid, lit head (the opening view) and a
plain SVG drawing (`V`). Everything a slider means is defined once, in `FaceCore` in the shared code.

## The head
- Distance shapes, ray-marched in WebGL2. What does not move (skull with ears, hair, hat, beard; body and clothes)
  is baked into two 3D textures, one channel per kind, and only the changed channel is baked again.
- What moves is computed: lids, eyeballs, brows, nose, mouth, teeth, tongue, tears, hearts. Brows, moustaches, tears
  and the angry vein use "distance to the skin" as their third coordinate, so they follow any head shape.
- Mouth: the two curves of the drawing, in head units. The lips are a tube round the opening, the jaw drops with it.
- `person()` turns age, shape and build into about 25 numbers. Eyes, nose and mouth are placed on the surface that
  `headSurface` gives, which is the same formula as `headCore` in the shader. Change both together.

## Looks
- Clay, vinyl, felt, wood and china are materials. Ink, cut paper and comic print are drawn in a second pass from part
  numbers, directions, colours and light.
- Places are painted once into a panorama with mipmaps, used as backdrop, reflection and surrounding light.

## Drawing only what is needed
- In motion: one picture per frame at a resolution that follows the frame rate, never more than two waiting for the
  graphics card. At rest: 20 pictures are averaged, then drawing stops.
- A blink or a glance redraws only the rectangle round the eyes, at full resolution.

## Saving
- PNG at a chosen size, also without background; a sheet of all 60.
- SVG of the lit head: colours are grouped per part (k-means), the areas traced and smoothed, with each part's whole
  outline underneath so that no gaps show. In the plain view the SVG is the drawing itself.

## People
All characters are invented. When adding one, check that it does not look like a known figure: green and bald, red
braids with freckles, or a bowler hat with a moustache are too close to somebody.

## Limits
The mouth follows letters, not sounds. The mumbling voice is two resonances on a saw wave and is off at first.
