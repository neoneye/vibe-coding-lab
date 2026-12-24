# Granular drum: grains, bands and a ride along the slope

The contact model, its three solvers and their tests are described on the page. This note covers
the picture and the instruments around them.

## Grains

Every bead is a ball in the model. The picture can show it as rice, a lentil, a die, a coffee bean,
a button, a raisin, a hazelnut, an oat flake, a sweet, a nut, a stone or a glass eye. Each shape is
hit by an exact ray in the fragment shader, in the bead's own turning frame, on a triangle that faces
the eye. `WIDE` lists how far each shape reaches beyond its ball. Two shaders are compiled: one for
balls only, and a longer one that is used when a preset needs a shape.

## Room

Six places: laboratory, studio, workshop, black light, kitchen, building site. The wall opposite is
painted once per place into a texture; other directions are worked out per pixel. Haze is one closed
expression per pixel (nearest approach to the lamp's beam), dust is four layers of moving specks.

## Instruments

- **Bands**: 24 rings of equal volume around the middle of the pile, one column per moment. The
  mixture is squared before mixing colours, so layers show earlier. The stored start state carries
  the bands of its four turns.
- **Kept curves**: sorting curves of earlier runs stay on the chart for comparison.
- **Against published numbers**: slope against speed number beside Sunday et al. 2020 (simulated
  drum) and Courrech du Pont et al. 2003 (heaps at rest). The border at 0.3 between cascading and
  cataracting is a guess and is marked as one.

## Camera

The ride follows the measured surface, with position, height, distance and two angles. At distance 0
it is between the plates. A long exposure mixes each picture into the ones before it while the
camera is still. Fast draws about four pictures a second and leaves the rest of the time to the beads.

## Limits

Grain shapes don't collide as shapes, so flat and long grains sometimes cut into each other.
Two drums side by side would halve the speed of both; kept curves answer the same question.
