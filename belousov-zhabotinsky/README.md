# Belousov–Zhabotinsky reaction

A standalone page that simulates the Belousov–Zhabotinsky reaction: travelling waves,
target patterns and spirals in a dish on a light table, several dishes with different
recipes at once, and scroll waves in a deep block, a jar or a ball. Open `index.html` in a
browser; nothing is loaded from the network. It needs WebGL2 with float render targets.

## The model

The two-variable Oregonator in Tyson–Fife scaling, with the light term of Krug,
Pohlmann and Kuhnert:

```
ε ∂u/∂t = u − u² − (f·v + φ)(u − q)/(u + q) + ε·Du ∇²u
  ∂v/∂t = u − v + Dv ∇²v
```

`u` is HBrO₂, `v` the oxidised catalyst (what the eye sees). One step is
explicit diffusion on a 9-point stencil, then the stiff `u` reaction by
implicit Euler (six Newton iterations), then `v` implicitly. The fragment
shader is a copy of `stepCPU` in the `shared-code` block.

- **Several dishes** (2×2 to 4×4) share one grid. One number (f, φ, ε or q) runs from
  the first dish to the last, and all dishes get the same start.
- **Deep vessels** solve the same equations in three dimensions (`step3CPU`, 7-point
  stencil, about a million cells laid out as slices in one texture). They use hand-set ε
  and q, so that a front covers enough cells.

`__bz.selftest()` in the browser console compares all three with the CPU version.

With "ε and q follow the recipe" on, ε, q, the time unit and the length unit
come from the bromate, malonic acid and acid concentrations and the
Field–Försterling rate constants, so the page can show seconds and millimetres.

## Two pictures

- **Light table**: the dish is ray-traced. Light is absorbed along the refracted path
  through the layer, the surface mirrors the room, and the glass, meniscus, bubbles and
  walls have their own shapes. Deep vessels are marched as a volume.
- **Plain** (`V`): the flat picture from above. For a deep vessel it shows sixteen levels.
  It is also the fallback without half-float render targets.

## Controls

| Group | What |
|---|---|
| Vessel | one, four, nine or sixteen dishes; block, jar, ball; what differs between dishes, first and last value; height, f gradient upwards, cut-away, solidity of the sheets |
| Recipe | bromate, malonic acid, acidity, diffusion coefficient, link to ε and q, how long the fuel lasts |
| Kinetics | ε, q, f |
| Diffusion and the medium | D_u, D_v, gradient of f, patchiness and patch count, noise, electric field and direction |
| Light | room light φ, projected φ, pattern (half, stripes, checkerboard, disc, ring, ramp, your words, your image), pattern count |
| Pacemakers | f inside a pacemaker |
| Display | catalyst (ferroin, Ru(bpy)₃, cerium, ferroin with cerium, manganese, your own colours), view, layer depth, colour level, lamp, relief, tip or filament trace, scale |
| Liquid and gas | height, meniscus, ripples, gas, bubble size, bubbles that start waves |
| Lamp, room and lens | light table, lamp from above, blue light, dark field; room light, lamp colour, opening in the card, lens, blur, glow, exposure, things on the table, turntable |
| Grid and time step | 256²–1024², width, time step, steps per frame, edge (round dish, square tray, wrap) |

Tools: silver wire (start a wave), wipe (break one), drag the liquid, wall, light,
pacemaker and their erasers, and a probe that feeds the time trace and the phase plane.
Also: eighteen presets, eight starts for a dish and nine for a deep vessel, Stir, Surprise
me, a seed, PNG export and a link that reopens the page with the same settings.

Keys: Space run or pause, `V` plain picture, `H` panel, `T` from above, `R` restart,
`[` and `]` tool size.

Review parameters: `?bare` shows only the dish, `?pump=N` runs N frames before
the first paint, `?still` starts paused, `?scale=X` fixes the resolution, `?notable`
forces the fallback. `window.__bz` has `frames(n)`, `preset(id)`, `set(key, value)`,
`look({yaw, pitch, zoom, x, z})` and `selftest()`.

## What is the page's own

The rate constants and most dates and citations were written from memory and not
checked against the papers. The colours are Beer–Lambert transmission with
absorbances picked by eye. The electric field is a drift term on `u`, light
acts on any catalyst, dragging shifts the pattern without a fluid flow behind it, gas
bubbles follow simple rules, and the patchiness, gradient, noise and presets are this
page's choices. The page lists these next to what comes from the literature.

## Tests

```
node test.mjs
```

About 20 seconds. They check the recipe arithmetic, the steady state and its
stability, the implicit reaction step against RK4, the stirred oscillation and
the excitation threshold, plane-wave speed and its convergence in time step and
cell size, that walls and strong light stop a wave, that a broken wave gives
two spiral tips, that a pacemaker fires, the maze, that each of several dishes runs as it
would alone, that the deep model keeps a flat wave flat, the starts of the deep runs, the
bubbles, and every preset.
