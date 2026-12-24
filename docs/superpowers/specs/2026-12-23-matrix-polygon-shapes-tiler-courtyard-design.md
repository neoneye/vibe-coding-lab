# Matrix polygon shapes: a tiler's courtyard

An investigation in sections: what happens when the numbers of a matrix are laid out as a
triangle, a pentagon or a hexagon. One living picture at the top shows the main idea, and the
figures of the sections are lit and can be touched.

## The picture

One shape is multiplied by itself two ways, on two islands in a pool.

- **Left:** the shape as the nonzero pattern R of a matrix. The heap is R, R², R³ or R⁴. A
  regular hexagon fills three quarters of its bounding rectangle and squares up completely in
  a single product.
- **Right:** the shape as an array P, multiplied by convolution. The support grows as P + P
  and a hexagon stays a hexagon. With wrap-around the copies interlock and every cell gets
  the same number of products.
- **A tile is one number.** Height is the number of products that land on it, colour the
  power in which it first appears. Touching a tile raises the cells its products come from.
- Courtyard, water and light are only the setting. The heap of left-over pentagons on the
  jetty is a fact: regular polygons on a lattice exist only for n = 3, 4 and 6.

## Drawing

- WebGL2, instanced bevelled prisms. A picture at rest averages 56 samples with moved sun,
  sky and lens; in motion one steady sample is drawn, and an idle page draws nothing.
- The figures use a second renderer off screen and are copied to ordinary canvases when they
  come into view. The charts stay SVG, with glaze and a tooltip added to the marks.
- `V` or the Plain button shows the page without the picture. It is also what a browser
  without WebGL2 gets.

## Decisions

- Texts, controls, ids, numbers and computations of the sections are not touched. `test.mjs`
  holds hashes of the article, the shared code and the drawing code.
- The counting for the picture is the object `TY` in its own block, `shared-tiles`, built on
  the functions of the sections and with its own tests.
- Nothing turns by itself. Flowing water is a switch and off at first.
- The wheel scrolls the page; zoom is on ctrl + wheel, pinch and the buttons.
- All settings that differ from the defaults go into the link.
