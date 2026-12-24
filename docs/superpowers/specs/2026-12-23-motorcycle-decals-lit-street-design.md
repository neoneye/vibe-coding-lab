# Motorcycle decals: the bike in real light

Date: 2026-12-23. Directory: `motorcycle-decals/`. One `index.html` with three.js 0.170 from jsdelivr, plus `test.mjs`.

## Intent

A decal is judged on the bike: how it bends round the fairing, what the clear coat does to it, how it looks at speed and in the rain. The page therefore shows the bike in seven places, with materials a sign shop would recognise, and can send it past the camera without a rider. The designer comes first: bikes, colours and layers are the first tab, proposals lie under the picture.

## Decisions

- **Artwork stays vector, in millimetres.** The side-projected template feeds both the 3D paint and the decal sheet. Each layer has a film: gloss, matt, metal flake, mirror foil, carbon, rainbow foil or glow. The sheet lists the films to cut from.
- **Codes beside the picture.** The films are painted a second time as code colours into two half-size textures; the paint shader reads them per pixel.
- **Eleven motifs and twelve proposals** join the first ten and twelve: claws, splats, drips, hexagons, scales, rays, camouflage, contour lines, lightning, wings, brush strokes. The gallery alternates between both sets.
- **Same outlines, more depth.** Panel side views are those of the template. Only the depth is sculpted, so a decal lands on the same spot in both views.
- **Lamps with a shape.** Softboxes, tubes and rows of road lamps are reflected analytically in the clear coat; the place itself is an environment picture; the floor is a planar mirror blurred by roughness.
- **Motion from depth.** Road and walls move, wheels turn, the bike stands still: the blur is computed per pixel from the depth picture. Ride by slows time at the closest point.
- **Plain** (button and key V) is the studio-grey view on standard materials. It is also what remains if the lit view cannot start.
- Undo, a saved design file and storage in the browser. Settings read from a file are checked and limited.
- Nothing turns by itself. The picture is drawn only while something moves, and in lower resolution when the machine is slow.
- **Two bikes.** While the picture moves, and in the mirror and the shadow at all times, a light bike is drawn: about 40 % of the triangles, all plain parts joined into a few meshes whose material looks its colour up in a table, and a cheap paint in the mirror. At rest the full bike is drawn at full resolution. The cost of the full bike does not depend on the resolution: thousands of tiny triangles each pay for the heavy paint shader, so fewer pixels alone did not help.
- The mirror image is drawn every second frame while moving. It is projected with the camera it was drawn from, so it stays in place.
- The moving resolution goes down when frames take too long and is tried again after a pause, with longer waits after each failed try.
- A layer setting that does nothing until another one is set is greyed out, with the reason as a tooltip.

## Measured, simplified, guessed

- From geometry: wheel speed, chain speed, mirror image, motion blur, decal sizes.
- Simplified: light of the big lamps falls as a few directional lights; the shadow is one map; the wet road is a mirror with noise.
- By eye: paint, flakes, dirt, scratches, water drops, smoke, all lamps and the sun. The exhaust, engine and frame are unbranded inventions. The number plate is empty on purpose.

## Lessons

- A camera library that fires "change" during a frame can ask for a second frame inside the first. Two become four. Mark the frame as running until it ends.
- A hidden message box with `display:grid` in its style still covers the canvas; `[hidden]` needs its own rule.
- `exp(-pow(x, 2.))` with negative x painted half the floor black.
- Particles without a `uv` attribute sample one transparent corner and are silently invisible. The sweep that compares pictures before and after each slider found it.
