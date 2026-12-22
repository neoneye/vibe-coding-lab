# Spartan Arena: the sculpted look

A second look for the game: smooth, lit figures in a full arena, with a dark comedy streak. Rules, moves,
AI, sound and controls are the same as in the voxel look. V switches, and the choice is remembered.

## Decisions

- **The match knows nothing about looks.** `SA.createMatch` runs the fight, and a look only reads its state
  and its events. Jokes never touch health, position or timing.
- **Same joints, same poses.** The sculpted figures hang on the joint names in `SA.MODELS`, so
  `fighterPose`, `lionPose` and `elephantPose` drive both looks. Small touches (feet kept on the sand,
  a shield that faces the viewer, breathing, eyes) are added afterwards.
- **No image files.** Figures are signed distance shapes, meshed by `SA.surfaceNets` when the page opens.
  Colour, roughness, metal and skin weights are stored per vertex. Signs, shields and sand are drawn on canvases.
  The page therefore also works from disk in this look, and each look is built only when first shown.
- **One picture chain:** multisampled half-float target, blur for the far stands, bloom, tone curve, grain.
  It renders at most 3.2 million pixels, and fewer if frames take too long.
- **The herald** (`SA.Herald`) is plain logic with a seeded shuffle, and is tested without a browser. A verdict can
  interrupt a remark, not the other way round.

## The jokes

Arms that crawl home, a lion that takes one along, Lost Property, judges with Roman scorecards, a dozing
Caesar with two patient senators, vultures, "Days since last accident: NVLLA", an elephant with a
complaints address, and a sponge on a stick for the blood on the lens. Romans had no numeral for zero, so
the word *nulla* stands in for it.

## Limits

The arena is a stage set and not a reconstruction: lettering, uniforms and architecture mix periods freely.
