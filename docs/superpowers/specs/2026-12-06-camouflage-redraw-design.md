# Camouflage: redraw the cuttlefish, the flounder and the test backgrounds

Approved by the owner 2026-12-06 ("Yes, go ahead").

## Why

The owner has seen real footage of cuttlefish on checkerboards and of flatfish on gravel, and the page's
versions look like cartoons next to it. The decision rule already works (99 % disruptive on the lab
checkerboard); the drawing is what fails:

- Cuttlefish: slim torpedo, crisp geometric square and bars, no grain.
- Flounder: dots on a grid on a plain oval.
- Backgrounds: flat circles on sand, one checkerboard size.

## Goals

1. Cuttlefish drawn from Hanlon and Messenger's component list: white square, white head bar, white mantle
   bar, white posterior triangle, dark paired mantle spots, dark transverse mantle lines and dark head bar,
   each with noisy edges, over a fine mottle, on a broad mantle with a fin fringe.
2. Flounder drawn as a flatfish: fringing fins with rays, fan tail, both eyes on one side; skin mixes fine
   speckle, pale ocelli and dark blotches at two sizes, plus the fixed dark blotches along the lateral line.
3. Sea-floor backgrounds rendered per pixel: rippled sand with shell grit, fine gravel, a pebble beach of
   mixed colours, pale stones on dark sand, lab checkerboards in three check sizes and a teal one.

## Non-goals

- No change to what the animals measure or to the pattern rule (`CamoCore.look`, `cuttlePattern`).
- Octopus, chameleon and gecko keep their drawings. Reef, leaves and bark keep their pictures.
- No photographs shipped with the page (licences, and the page stays self-contained). Upload covers them.

## Approaches

- **Redraw in the existing shader and scene generator (picked).** One file, same uniforms, same tests.
- Ship real photographs as backgrounds: more convincing at once, but licence checks and extra files.
- Texture the animals from photographs: looks real, explains nothing about how the skin makes a pattern.

## Left to the builder

Exact shapes, palettes, noise scales. Judge by eye against the owner's two reference pictures.
