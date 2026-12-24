# Browser boundaries: walled gardens

An origin is a walled garden with a gate, and the browser is the official at the gate, here a garden
gnome in uniform. The picture at the top shows three gardens: this page in front, child A and child B
behind it. The hexagons beyond are other gardens, for the rest of the web, and are only decoration.

## Real and drawn
Two real iframes are loaded with the page. Fourteen questions are really tried on them, nine from this
page and five from inside the child, for six kinds of child (srcdoc, sandboxed, sandboxed with both
flags, blob:, data:, scripts off). The page shows the value, the error name or the silence.
- A wall and an official stand at a gate only where `contentDocument` was really refused.
- The number of glasshouses is the child's `length`, the flowers have its background colour.
- "Be busy" stops the picture, because the child shares this page's thread.
- Drawn: the courier's walk (it is slowed down), the weather, the remarks. The page says so.
- The picture sends nothing anywhere. Only the older experiments further down contact named sites.

## Figures in the sections
- Section 1: the wall figure is a list of eleven things to try on a hidden sandboxed iframe, with a
  switch that takes the wall away.
- Section 2: a chart of the measurements in the load table.
- Section 5: threads from visited sites to the tracker's folders, from the state of the simulation.
- Preflight: the recorded exchange can be played, also with a server that says no.

## Rules kept
- Texts, numbers, sources and experiments are untouched. `V` shows the plain page without the picture.
- The head script for `?csp-self-child` stays first: the page is its own child in the CSP demo.
- Without WebGL 2 or half-float buffers the questions and answers remain, without the picture.
- With reduced motion nothing moves by itself.

## Drawing
Raw WebGL 2: about 260 000 triangles of stone, wood and iron, 140 000 leaves, 10 000 flowers. Leaves
outside the three gardens are single diamonds. The gnome is a distance field turned into a mesh by
surface nets. One shadow map, drawn again only when the light or a gate changes, 4x multisampling,
bloom, a slight tilt-shift. The resolution follows the speed of the machine between 50 and 100 %, and
nothing is drawn while the picture is out of sight.

## Tests
`node browser-boundaries/test.mjs`: gates and walls line up, every verdict has a remark, a refused
courier never passes, continuous light, links and presets, a closed mesh.
