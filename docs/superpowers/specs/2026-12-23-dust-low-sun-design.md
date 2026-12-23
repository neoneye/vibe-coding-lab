# Dust: the lit window

A dusty pane seen from inside a dark room, with something worth uncovering behind it and a low sun shining through.
`V` switches between "Lit window" and "Plain"; both draw the same simulated dust.

## Simulation (CPU, `shared-code`, tested by `node dust/test.mjs`)

- 750 × 500 cells of 0.8 mm. Each holds loose dust, crust, fog, wetness and ice, and the mix of dust kinds. Whatever
  leaves the pane is booked in `lost`; what the snail lays down is booked as a negative loss, so the grams always add up.
- Stamps (thumb, hand, cat, pigeon) lift or press dust through a shape; strokes (squeegee, snail) go through the same
  code as the finger. A stroke that crosses a drop takes the water and the mud.
- Condensation starts below the dew point (Magnus formula, constants of Alduchov and Eskridge 1996). Below 0 °C, frost
  grows from tips that bend, branch at about 60° and stop at other ice.
- Rows where nothing dries or slides are skipped until they are touched or the conditions change.

## Picture (WebGL 2, half-float)

1. The view is drawn once per change by its own shader, then blurred with a disc, so lights turn into discs. Moving
   lights are added as instances on top, and mipmaps give the blur seen through dust, fog and drops.
2. A 500 × 334 map holds what the pane lets through. Marching it toward the sun's place on screen gives the shafts.
3. The glass: absorption by the mass per area, forward scattering (two Henyey–Greenstein lobes), relief shadows from a
   short march toward the sun, grain, flakes, fluorescence, fog beads, frost, and drops that show the view upside down.
4. Motes adrift in front of the pane, lit through the same map. Wiping throws more of them into the air.
5. Bloom and one tone curve.

Sharpness falls when frames come late and returns when the picture is still. A paused pane is not redrawn. Without
half-float targets the page shows the plain window and hides the controls that need the lit one.

## Decisions

- The sun stays where the slider puts it. Nothing turns by itself; "Movement outside" can be set to zero.
- Scenes are ordinary settings plus a few strokes, so everything in them can be drawn over, wiped, linked and undone.
- In the garden, somebody comes closer only while the dust hides them, and is not there when you look. No message says so.
- The link holds the settings, not the drawing.

## Not physical

Dust relief is exaggerated some hundred times; frost follows a drawing rule; the views are painted; the stickiness of
Martian dust, bronze powder and glitter and the drag of the wind are guesses. The page says so.
