# Fluid simulation: liquids, things and light

A flat tank of up to 20 000 drops, drawn as liquid with depth. The page is one file. `V` switches between the lit
picture and a plain one, which is also what a browser without floating-point render targets gets.

## Simulation (`shared-code`, tested by `test.mjs`)

- Particles after Clavet, Beaudoin and Poulin (2005): density and near density over the neighbours. The pressure is
  solved as a density constraint in 4 to 10 short steps per tick, and each step starts from 0.4 of the last pressure.
  With 0.5 the fine liquids never came to rest; with 0.3 and less, buoyancy got lost.
- The inner loops are Rust compiled to WebAssembly with SIMD (`rust/`, embedded by `build.sh`). Drops are sorted by
  cell, pairs are listed every second step. The loops over pairs have no branches and take four distant pairs at a
  time, because neighbours in the list share a drop and would wait for each other.
- Things (duck, ship, anvil ...) are distance tables made from their outlines. Nothing computes buoyancy for them:
  the momentum of the drops that hit a thing is the whole force. The tests compare with Archimedes.
- Two liquids either mix (colour diffuses, conserved) or stay apart. Drops of different mass sort themselves slowly,
  so weight differences get help (`sift`, `trade`, `buoyancy`). The page says so.
- Thick liquids share their speed over a coarse grid (`creep`), an implicit diffusion. Drag between neighbours alone
  leaves honey running like water.
- The tap delivers what the slider says; a narrow opening pushes harder.

## Picture (`makeLit`, WebGL2)

1. Drops are splatted into a half-float density field with colour, heat, foam and glow.
2. 700 beams leave the lamp, bend at the first surface by Snell's law and are added up as strips. The width of a
   strip follows how fast neighbouring beams part, which avoids stripes.
3. The field becomes a slab as deep as the tank, with a rounded skin. One ray per pixel goes through skin, liquid,
   things (ray-marched distance functions) and wall, with Fresnel reflection and absorption along the way.
4. A pass that removes lone bright pixels, then bloom and tone mapping. The resolution drops when frames take too long.

Backdrops are painted once by a shader into a texture and blurred through its mip levels.

## Guessed or invented

Thickness, foam, crust and the light net on the back wall are tuned by eye. Densities are typical values.

## Traps

- A lattice of drops shows as ripples in the surface normal: the beams use a wider blur than the skin does.
- Wave periods near 1.1 to 1.7 s hit the tank's own sloshing and give the biggest waves.
- A flat warm layer under a cold one is a balance that does not tip by itself in this solver.
- A highlight thinner than a pixel breaks into crawling dashes. Its width follows how far the skin turns within one
  pixel (`turn`), the hit point is refined after the march, and slopes of things are taken over a pixel's width.
  Judge it at `renderScale` .34 and at one device pixel per CSS pixel, not in a full-size still.
