# Continued fractions: Ford circles, a seed head and Ford spheres

An explainer in ten tabs, all in exact arithmetic, with one living picture above them. The
picture shows the idea the tabs work out in numbers: some fractions are much closer to a
number than others, and the continued fraction finds them.

## The picture

One WebGL2 canvas, three scenes, drawn only when something changes.

- **The number line.** The circle of p/q has radius 1/(2q²). A beam stands on the chosen
  number; every circle it meets is a convergent (Legendre). Gold is a convergent, copper is
  a step between two of them. The circles in view are found by walking the Farey tree with
  BigInt fractions, so the zoom is exact down to the last stored digit.
- **The seed head.** Seed n stands √n steps out, turned n times by the number (Vogel). The
  arms that show are denominators of the number's fractions.
- **The complex plane.** A ball of radius 1/(2|q|²) on every Gaussian fraction; the gold
  ones are the convergents of the Complex tab. The balls of the Gaussian integers are left
  out at first, since they hide the rest. No ball but a convergent is yellow.

## The tabs

Texts, controls, ids and computations stay as they are. Each canvas has a lit version of the
same data with tooltips. `V` or the Plain button shows the page on white without the
picture. "Set in all tabs" carries the number of the picture into the tabs.

## Decisions

- The arithmetic of the picture is the object `VIEW`, appended to the shared code with its
  own tests; the arithmetic of the tabs is not touched.
- `test.mjs` runs the script of the tabs against a stand-in for the page and compares all
  tables and sentences with stored fingerprints. A deliberate change of a text needs new
  ones: `node test.mjs --print`.
- "Of two neighbouring convergents the beam meets at least one" is shown on the page by a
  short argument and checked by a test, without naming a source.
- Without WebGL 2 the picture is drawn flat, and the controls that would do nothing go.

## Simplified or made up

Metal, enamel, pearl and light are decoration. A real sunflower grows from the rim of its
middle and its angle wavers. The petals follow the rule of the seeds whatever the number.

## Limits

The depth of the zoom ends with the stored digits. A clicked point on the plane is rounded
to six decimals, so its expansion ends.
