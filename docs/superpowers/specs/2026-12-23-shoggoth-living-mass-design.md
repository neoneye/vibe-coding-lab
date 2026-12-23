# Shoggoth: the living mass

The shoggoth is drawn as one wet, seething body: lobes, arms and lips melt together, luminous
cells drift under the skin, and small eyes open, watch the pointer and dissolve. "Plain" shows the
same specimen as smooth simple shapes on a dark stage; `V` toggles between the two.

## Parts

- **Genome and plain model**: the genes grow a skeleton and simple shapes. Both pictures use it.
- **LivingLook** (`<script id="living-look">`): reads the skeleton every frame, fills a 3D texture
  with the distance to the merged body, and draws skin, eyes, mouths, suckers, slime, props and
  one of seven settings with the page's own renderer.
- **LOOKS** (`shared-code`): 34 settings of flesh, glow, gaze, hunger, setting, lamps and lens.
- **SCENES** (`shared-code`): nine named pairs of a genome and a look.

## Decisions

- Look and genome are separate. A link is `#s1<genes>~<look>`, one byte per look setting. Links
  without `~` are complete genomes. New look settings, like new genes, are appended last.
- The skin is found by marching through the 3D texture. Froth, wrinkles and cells are added at
  the surface, so they stay sharp although the texture is coarse.
- Each mouth owns the skin around it, and the nearest one wins where two overlap.
- Arms are tubes blended into the body at the root; suckers and slime strands sit on points that
  are moved to the surface on the graphics card.
- Slime strands start only where they can hang free, and the arm with the mask ends behind it.
- Highlights are limited before the lens blur, or a tiny glint becomes a bright disc.
- If frames are slow the picture is drawn with fewer pixels, down to half in each direction. A
  paused picture is not redrawn. Without float render targets, or if a shader fails, the page
  stays in Plain and hides the settings that need the living picture.
- The camera turns by itself only when the slow orbit is switched on.

## Sourced and guessed

- Sourced: bubbles, faint light, temporary eyes and the city under the ice (H. P. Lovecraft, *At
  the Mountains of Madness*); the smiley mask (a joke about chatbots from 2022); pupil shapes of
  cats, goats, cuttlefish and geckos.
- Simplified: the body does not flow or keep its volume, light under the skin is a formula, slime
  has no weight, and reflections show the room but not the arms.
- Guessed: everything else about the animal.

## Checks

`node shoggoth/test.mjs` covers genes, links, looks and scenes. To test that a look setting does
something, compare two pictures at the same clock time and with the same random numbers; the
animal moves, so any two pictures taken at different times differ.
