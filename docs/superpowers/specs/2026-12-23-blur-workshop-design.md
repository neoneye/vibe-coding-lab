# Blur workshop

A tool for blurring a picture, and for seeing what a blur is.

## Idea
The stamp (kernel) is the main thing on the page: what one point of light turns into. Ten tiles under the picture
show ten blurs that way. The panel shows the chosen stamp as bars, one per neighbour, and four numbers about it.
The colour of the page follows the kind of blur; the area round the picture stays neutral.

## Kinds
- **Box**: one-dimensional box blur along rows, quarter turn, along rows again, turn back. Radius 0 to 100,
  1 to 8 iterations, wrap X and Y, on the stored values. `test.mjs` holds a separate copy and compares the bytes.
  The four steps are shown on thumbnails made with the same functions.
- Gauss, Lens (8 openings, rim, mirror, width), Motion (bend, tail), Shake (numbered random paths): one stamp for
  the whole picture. Lens and paths use running sums at the places where the weight changes.
- Zoom, Spin, Tilt, Mosaic, Paint (Kuwahara): change over the picture.

## Decisions
- "Mix as light" (sRGB curve) is off for Box and Gauss, on for the others. Paint uses stored values.
- "Lamp power" is a guess about clipped highlights, and the page says so.
- Use: blur, sharpen, glow, or what was taken away. Area: oval or rectangle, inside or outside, or a solid fill,
  since a blur does not hide a name.
- Work runs in up to four Blob workers, in strips. Heavy kinds show a small copy while a slider moves. Without
  workers the page does the same work in slices.
- Saved pictures have the full size of the source, whatever the zoom. Links hold settings, never the picture.
- All samples are drawn by the page.

## Simplified
One distance for the whole picture; Tilt goes by position, with three boxes per pixel of varying width.
