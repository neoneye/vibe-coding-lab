# Catapult Range: a siege on film

Six engines, each solved as a jointed mechanism, throw things at a block-built target in a
landscape with weather. The page is a simulator, not a game: there is no score.

## Physics

- `CatapultCore` (the `shared-code` block) holds the mechanics and needs no browser. Arm,
  counterweight, sling and frame are planar Lagrangian systems, stepped with RK4 until release.
  Mounts: hinged, fixed, or half of each; the frame may roll on wheels.
- An energy ledger follows the stored energy into shot, arm, counterweight, frame, lift and
  friction. The bar under Readings draws it. `test.mjs` checks that it adds up, that a
  frictionless engine conserves energy, and that a flight in vacuum has the formula's range.
- Flight has gravity, wind and quadratic drag, with a drag coefficient per payload. The same
  acceleration function drives the prediction and the rigid body.
- Walls are blocks with bonds (Rapier for the loose ones). The force of a blow is the solver's
  push over a fixed contact time, so slow motion does not change how much of the wall falls.
- Pitch burns timber, spreads to timber nearby and hardly marks stone. No fire without air.
  Rain halves the burning time.
- Under a heavy load of loose blocks the film runs slower than the clock rather than skipping,
  and a heap that has lain still for 1.5 s is put to rest.

## Picture

- three.js with its standard material patched for stone, timber, snow, wetness and soot.
  Everything is generated on the page.
- Render order: scene in HDR with multisampling, ambient occlusion, light shafts marched through
  the shadow map, particles at half resolution, bloom, tone curve, then the flight path on top.
- Shadow map and water reflection take turns, one per frame. The resolution follows the frame
  time (0.8 up to the screen's own pixel ratio).
- "Plain" is a simple stage without any of this. It is also the fallback where WebGL 2 with
  half-float targets is missing; `?nofilm` forces it.

## Decisions

- A first visit opens on "The last light of the siege". Thirteen scenes set everything at once.
- "Surprise me" weakens the engine until the shot fits the 220 m field, then places the target
  where the shot lands.
- Default range of the keep is 57 m. A few metres more and the stone drops into its hollow middle.
- Settings live in the address after `#`, only those that differ from the defaults.
- Labels on the flight path that would overlap are thinned, the more telling one stays.
- The camera never moves by itself unless one of the film cameras is chosen.

## Known limits

- Arm bending, sling weight and lift on tumbling shots are left out.
- Timber weight, pull per man, skein losses, mortar strength and contact time are estimates.
- Damage from one shot can differ by some blocks between film speeds, because the contacts do.
