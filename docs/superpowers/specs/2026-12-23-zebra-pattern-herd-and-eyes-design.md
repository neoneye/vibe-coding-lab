# Zebra pattern: a herd, and who is looking at it

The page draws stripes. The animal exists to show them where they matter: on a
body, among other striped bodies, and through the eyes of whoever the stripes
are supposed to be for.

## Decisions

- **One source of stripes.** The coat is the generator's own tile, with the black
  share in its alpha channel. Each vertex carries two stripe coordinates in
  metres, across and along; hairs look the colour up at their root. All sliders,
  Turing growth and seeds therefore reach the animal without a second generator.
- **Species differ by body numbers and by the lie of the stripes:** a fan at the
  flank (plains), a gridiron on the rump (mountain), rings round the tail
  (Grévy's). Stripe count follows the embryo's age (28, 43, 80 in weeks 3, 4, 5).
- **Body:** a distance field of a horse-like animal, meshed once in a worker,
  then hair ribbons drawn in instances. Pose and gait are done in the shader.
- **Other eyes:** the lion's view blurs to the finest grating it resolves at the
  chosen distance and drops red. The fly's view averages over hexagonal facets.
  Only the sharpness values and the flies' landing numbers are measured ones.
- **Motion arrows** show the part of the running speed that lies across each
  stripe, which is all a small patch of an eye can report.
- **Turing mode in a herd:** the first animal grows its coat; the others keep the
  preset's, so there is something to compare with.
- **Plain generator:** stays as it is, below the animal and alone with `V`. Its
  links open unchanged; settings of the animal have the prefix `l.`.
- **Pattern group beside the herd:** the generator's sliders a second time, one set per
  button, tied to the ones below through `rows[key]`. Hair fineness, length, direction,
  shading and sheen belong to the tile only, and the group says so.
- **Moving a pattern slider shows it:** a barcode or plain coat goes back to stripes, and a
  paused growth runs on.
- **Humour stays in the props and captions:** the crossing, the till, the barcode.

## Limits

- One quick tile (512 px) while a coat grows, 1024 px when it stands still.
- Resolution follows the frame time, 50 to 100 %, never rising during a drag.
- After a lost graphics context the animal is rebuilt, three times at most.
- Neighbours share one tile, moved along, so parts of a coat can turn up twice in
  a herd.
