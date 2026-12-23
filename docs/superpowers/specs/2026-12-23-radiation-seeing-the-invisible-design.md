# Radiation: seeing the invisible

How ionising radiation works, for somebody who has never thought about it: where it comes from, what stops
it, how a Geiger counter hears it, what a sievert is, and how much a person gets where. The subject cannot be
seen, so the page shows the places where it leaves a trace. The tone is dry. No fear, no belittling, and no
instructions for making or handling sources.

## Scenes

| Part | Lit scene | What it shows |
|---|---|---|
| top | reactor pool | Cherenkov light, decay heat after a shutdown, a pulse |
| 1 | tray of 480 beads, one nucleus | half-life; three whole decay chains, random waits, marbles that add up |
| between | cloud chamber, scintillation screen, Cherenkov cone | three ways to see it |
| 2 | bench with five shields | attenuation with thickness and energy |
| 3 | tube cut open, dial, oscilloscope | avalanche, voltage plateau, averaging, a sheet in between |
| 4 | staircase of doses | each step is ten times the last |
| 5 | house, tree, city and aeroplane, cut open | cosmic, ground, radon; walls, airing, altitude, the Sun |

The cloud chamber is small on purpose: `cloud-chamber/` is a page of its own.

## Drawing

- One small path tracer in WebGL2, one canvas per scene. A scene is a list of boxes, cylinders, capsules and
  signed-distance shapes. The still picture gathers samples, a filter cleans it, and light from two lamp groups
  is kept apart, so that day and night can be mixed without tracing again.
- Whatever moves (particles, avalanches, sparks) is drawn on top of it with depth, and lights it through up to 24
  small lamps.
- Only scenes on screen are drawn and only one is traced at a time. A sample is cut into strips and the
  resolution lowered when the graphics card cannot keep up. Pictures far off screen give their memory back.
- `V` or the button switches to plain 2D drawings, which run on the same simulation. They are also what a browser
  without WebGL2 or float render targets gets.

## Model

All formulas are in the `shared-code` block and tested by `node radiation/test.mjs`: NIST attenuation
coefficients, Katz and Penfold beta range, the three natural chains, Way and Wigner decay heat, Cherenkov
threshold and angle, tube plateau, room radon from ventilation, activity index of building materials.
The default settings reproduce the UNSCEAR 2008 average of 2.4 mSv a year; the page mentions the newer 3.0.

Guessed or sketched: brightness of the glow to an adapting eye, the tube outside its plateau, the share of each
source that passes a sheet, basement gamma and cosmic rates. The last panel of the page says so.

## Decisions

- Sounds stay off until switched on, also after "Surprise me" and from a shared link.
- Nothing turns by itself. The aurora at an active Sun and the duck in the pool are decoration.
- Settings are kept in the browser and in the copied link. `?place=`, `?skip=`, `?look=plain` and `?look=nogl` work.
