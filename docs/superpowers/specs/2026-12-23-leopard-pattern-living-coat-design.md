# Leopard pattern: the living coat

**Goal.** Show the grown pattern as real fur on a real-looking cat, and let the visitor
watch it grow from newborn to adult. The Turing model, its presets and its timings stay
untouched; the tile and its export stay.

## Parts

- **Body.** A signed distance field per species (`BODIES`: proportions, hair, ears, tail),
  meshed by surface nets: 8.5 mm cells for the body, 3.2 mm for the head. Built in a worker
  from the shared-code block in about 2 s; on the page's own thread if workers fail.
- **Fur.** 330,000 instanced ribbons (190,000 on a phone). Each has a root, a normal, a
  direction, a tuft and a random order, so drawing only the first part thins it evenly. The
  colour is looked up once per hair and kept in a texture. Close up a ribbon splits into locks.
- **Pattern on the body.** Three projections, blended sharply. The tail is wrapped once, which
  gives bands. Legs keep the pattern from the end of stage 1.
- **Face.** Built in a frame of its own from skull parts (cheek bones, jaw, muzzle box, pads,
  chin, slanted lids). Its paint, and the rows of small spots, are placed by rule (`facePaint`).
  Each species sets the width, muzzle, forehead, jaw, eyes and ears.
- **Time.** The analysed pattern is read back without waiting and kept as snapshots, so the
  slider can go back. Age, size, hair and proportions follow the same clock.
- **Picture.** Shadow map, HDR with 4x MSAA, a half-resolution backdrop for each place, depth
  of field, bloom, grain.

## Decisions

- The animal is the first thing seen; the chemistry follows below on the same page.
- **Pattern group beside the animal**, above moments and places, so that the coat is in sight
  while its numbers change. It drives the same state as the controls by the chemistry.
- A changed number regrows the coat from the saved end of stage 1. The animal keeps its old
  coat until then, with a growing sign. The fast mode draws a 192 px tile during a drag.
- Low D with high r2 ran off to infinity at dt = 0.02. `stepParts` cuts the step for numbers set
  by hand only, so the species' own coats do not change.
- The visitor's numbers are saved and go in the link (`pat`). The sphere is a body like the cats.
- `V` switches to the plain page, which is also the fallback without WebGL2 float targets.
- New species use the same equations and step times. The king cheetah is stage 1 with a low r2,
  where spots run together; the page says that the real cause is a gene.
- Sliders that do nothing in a place are hidden there.
- The turntable is off. The camera moves only when asked.
- Resolution follows the frame time (0.55 to 1) and never rises while the camera moves.
- Nothing is drawn when time is stopped or the animal is scrolled out of view.

## Sourced and guessed

The model and the leopard and jaguar steps are from Liu, Liaw and Maini (2006). Everything about
the animal was judged by eye: anatomy, mark sizes, tail bands, ageing, light. The page lists this.

## Checked

`node leopard-pattern/test.mjs`; every slider changed and set back with time frozen; UI, reload,
link, picture and tile export in Chrome and Firefox; `file://`; 1440, 1280 and 375 px wide.
