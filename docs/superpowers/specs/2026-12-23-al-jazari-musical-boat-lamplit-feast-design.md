# Al-Jazari's musical boat: the lamplit feast

The boat of 1206 on a palace pool (or an open lake) at night, with floating lamps,
water that mirrors it, painted wood, brass, patterned robes, and a hull that can be
cut open while the machine runs. The daylight view with simple shapes stays as
"Plain" (`V`, or `?look=plain`), and is used when the browser has no half-float targets.

## Decisions

- The machine in the `shared-code` block is one model for both looks, the drawing and
  the sound. The picture only reads it. Bucket size and spout are the two new inputs.
- Figures follow the painters of the time: calm oval faces, long eyes, patterned robes
  with gold bands. Golden discs behind the heads are a setting, off at the start.
- The harp stays silent, as in the book. Sounding it is a choice.
- The controls for playing come first: Start, Skip, pegs, flute, harp, ballast, wait,
  readings. "The feast" holds light and cloth, "The works" the cut and the machine.
- Cutting: a clipping plane through the hull, with the cut face of planks and lake drawn
  by one shader from the same hull function. Vessels get glass walls on the open side.
- Sourced: what the page's prose says the book describes. Invented and said so on the
  page: lamps, lake, petals, hour, colours, traditional rhythms beside al-Jazari's pegs.

## How the picture is made

- Bodies, heads and hands are signed-distance functions, meshed once at the start with
  exact normals and ambient occlusion per vertex. One mesh for each material.
- Each frame: one of two shadow maps (they take turns), the mirror image at half size
  with an oblique near plane, the scene with 4x MSAA in half float, glow, height haze,
  soft distance, tone curve.
- The resolution drops in steps to 0.52 when frames are slow. A still boat left alone
  for 12 seconds is drawn at half the rate. Off screen, nothing is drawn.
- The surroundings for reflections must exist before the first picture. Made later, every
  material is compiled again, which stops Firefox for seconds on a busy machine.
- 2.4 million triangles in four passes cost more than all pixels. A 28 % coarser mesh with
  exact normals looks the same.

## Settings

`B.SET` in the shared code lists every setting with its default and range. Links carry
only what differs from the default, after `#`. `?shot&view=…&at=…` gives a bare picture.
