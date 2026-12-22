# Brain in a Vat: the laboratory look

A second way to draw the 3D scene in `brain-in-a-vat/`: a tiled laboratory with a vat that bends light, an anatomical
brain and some dark comedy. The 2D diagram and the plain 3D look stay. `V` or the "3D look" control switches.

## Decisions

- **Look, not mode.** `look: 'lab' | 'plain'` is a parameter like the others, so it travels in share links. The lab reads
  the parameters and never changes them.
- **Separate and optional.** The lab lives in its own `<script id="lab-look">` and is loaded after three.js. If it cannot
  be made, the page warns in the console and draws the plain look.
- **The humor sliders rule the jokes.** At zero humor it is a sober laboratory: no mug, no consent form, no safety sign,
  no skull, no cat.
- **Things to touch.** Glass (a tap), cat, skull, duck and the switch on the power strip each make the brain say
  something. No sound, no score.
- **No turning by itself.** Auto-rotate is off by default. In the lab it sways, because there is a wall behind the bench.

## The vat

Index of refraction 1.34. The room is drawn once without the vat, and the hull shader follows a bent ray through the
fluid to the far wall, the surface or the bottom, and looks up the room where the ray comes out.

What floats in a round vat is bent per vertex and not per pixel: for each point the shader solves for the direction in
which a ray from the eye, bent at the glass, arrives at that point (five steps of a fixed-point iteration), and draws it
there. Bending the finished picture instead smears the outline of the brain, since the picture has no sides or back.
Rays through the surface get a second picture, so from above the brain is seen twice, as in a real vat. In the tank the
walls are flat and the ray is walked through the picture.

Not modelled: the thickness of the glass, reflections of the brain inside the fluid, true scattering. The glow in the
fluid is a formula chosen by eye.

## The brain

Two hemispheres, lobes, a cerebellum with fine ridges and a stem. The folds are a warped noise field evaluated on a
sphere (`BV.brainMesh` in the shared code). They are not real gyri. While a slider moves, a coarse mesh is shown.

## Cost

Geometry is rebuilt in groups, each only when one of its own parameters changes. At most 2.9 million pixels are drawn,
and fewer (down to 0.9) when frames stay slower than 25 ms.

## Tests

`node brain-in-a-vat/test.mjs` covers the shared code: brain mesh, vat profiles, choice of lines and the shelf of jars.
