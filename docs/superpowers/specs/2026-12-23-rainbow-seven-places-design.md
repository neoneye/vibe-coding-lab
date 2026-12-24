# Rainbow: seven places to stand

One page, `rainbow/index.html`, no build and no libraries. Question: what decides where a rainbow is, how
wide, how bright and which colours? The visitor stands in a landscape first and opens the drop afterwards.

## Computed

- One table: brightness and colour against angle from the point opposite the sun, for two polarisations,
  from rays, Airy waves or Mie's series. Everything that glows with a bow reads that table: sky, spray,
  streaks of rain, jets of the sprinkler, mirror images.
- Flattened drops: Beard and Chuang's shape, rays in the ellipse cut by the plane of sun and sight. The
  result is a shift per part of the arc, so the sides stay and the top sinks. Rays leaving the plane are
  left out. Two drop populations give a twinned bow.
- Sun mirrored in water behind you: the same table round a mirrored axis, weakened by Fresnel.
- Lit drops in the drop lab are Snell and Fresnel rays; the flash uses the speed of light in water.

## Painted by eye

Valley, waterfall, lake, desert road, coast, ridge above fog, garden. Height fields, simple solids and
clouds in one shader, compiled per place when first needed. Brightness of the bow against the land, shafts,
patches in the rain, shimmer and night colours are chosen. The page says so.

## Drawing

- Scenery does not depend on time, so it is painted on a sphere round the eye (24 x 12 tiles) within a
  budget of pixels learnt from frame times. Looking round reads the sphere: same angle, same picture.
- A rough tile stands in where nothing is painted yet. A changed setting fills a second sphere, swapped in
  when the visible tiles are ready.
- At rest: ten jittered samples at full size, a few rows per frame. With "The weather moves" off, nothing
  is drawn once that is finished.
- Every frame: bow, shafts, streaks, water, bloom, tone curve. Pixel count falls to 50 % (60 % on a phone)
  if frames are late.
- Tables come from a worker made from the `shared-code` text; without workers the page computes them itself.
- Labels keep clear of the title, buttons and note. The panorama never shows past the zenith.

## Plain look

`V`. A simple sky, thin rays, round drops only. Also the fallback without WebGL2 or float buffers.

## Decisions

- Reality first: no scores, nothing turns by itself. The jokes are in the notes and the props.
- The glare near the sun is held back, and the moonbow may be shown in the grey the eye sees.
