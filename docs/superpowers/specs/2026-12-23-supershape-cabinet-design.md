# Supershape: a cabinet of path-traced shapes

One page, `supershape/index.html`, that draws the superformula (Gielis 2003) in two ways: a 3D path
tracer and a 2D light trace.

## What a visitor meets

- The opening picture is a ribbed lamp in milk glass, lit from inside, with city lights behind it.
- A shelf under the picture holds 40 presets in eight families. The Cabinet shows them large, breeds
  relatives of the current shape, and keeps the visitor's own shapes in the browser.
- 16 finishes and 12 places can be combined with any shape. Surprise me picks all three.
- Morph blends the radii of two shapes, by hand or played. Nothing turns by itself.
- 2D shapes can be set as jewels: metal wire, beads, cut edge, chain and a ground of velvet, slate,
  steel or walnut. The rays are traced; the setting is painted and bends no light.
- Export: PNG, link, STL and OBJ (closed mesh, flat foot, size in mm), SVG outline, sheet of eight views.
- Plain (`V`) shows the shape in white porcelain or clear glass without added effects.

## Decisions

- Every parameter keeps its key and default, so links to earlier settings decode to the same shape.
- The field has one copy in the main march, one in the shadow march and one in the normal. More
  inlined copies make some drivers compile for minutes.
- No `isnan()` in the path tracer: on a Mac it switches off fast maths for the whole shader and made
  it about ten times slower. A clamp and a comparison do the same job.
- The graphics card gets its work in bands of rows, and the next batch waits for a fence. The size
  follows the measured time, and starts small after a change of scene.
- While the camera moves, the last picture is carried to the new view by the depth of the first hit,
  with one fresh sample per pixel. If that is too slow, half of the 8 x 8 blocks skip their turn.
  On a mirror-like floor the depth is that of the thing reflected.
- A small edge-aware filter smooths the grain while few samples are in and fades out later.
- The pictures on the shelf are rendered beforehand and stored in the page.
- Without WebGL 2 the page draws a simple shaded picture and the 2D rays on a plain canvas.

## Sourced, simplified, invented

- Sourced: the formula, the glass constants (n_d and Abbe number), Fresnel, Beer-Lambert.
- Simplified: thin-film colours at three wavelengths and stronger than a real coating, single
  scattering in haze, unpolarised light, no birefringence.
- Invented: the places, the painted skies, the patterns and the jewellers' work.
