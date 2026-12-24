# How rainbows work

A standalone explainer: a painted landscape with a rainbow computed from the
optics, and two labs behind it. Open `index.html` in a browser. It is one file
and loads nothing from the network.

## The three parts

1. **The sky.** Stand with the sun behind you in one of seven places: a valley
   after a shower, a waterfall, a mountain lake, a desert road, a coast, a
   ridge above fog, a back garden with a sprinkler. Drag to look round, scroll
   to zoom. Primary and secondary bows, Alexander's dark band, and optionally
   the third to sixth bows, with the theory to choose: light as rays
   (Descartes, Newton), as waves (Airy), or exact (Mie, for fog, with the
   glory). Also drop radius, drops flattened by the air, a second shower that
   twins the bow, the bow of the sun mirrored in water behind you, moonlight,
   a polarising filter, and a sensor for ultraviolet and infrared. Season, wet
   ground, mist, waves, wind and the height of your eyes change the place.
   Eighteen presets and "Surprise me". A side view shows the cone of
   directions. "Save image" writes the sky alone as a 2400 x 1500 PNG, and
   "Copy link" keeps the settings.
2. **One raindrop.** Parallel sun rays traced through a drop by Snell's law,
   with zero to 24 reflections inside. Shows why the rays bunch up at one
   angle (42° after one reflection, 51° after two), why each colour has its own
   angle, and why the second bow has its colours reversed. A plot gives the
   outgoing direction against where the ray entered. Options for white light,
   ultraviolet and infrared rays, the light that leaks out at each bounce,
   Fresnel brightness, a drop flattened by its fall, light drawn as rays or as
   a sheet, and a flash whose front can be followed through the water.
3. **Beyond the colours.** The electromagnetic spectrum from gamma rays to
   radio on a log scale: frequency, photon energy, what is as big as the wave,
   what the air lets through, the glow of a body at any temperature, what
   animals see, who found each part, and whether rain would make a bow at that
   wavelength.

81 parameters in all. `V` switches between the painted and the plain look, `H`
hides the settings. The plain look has the same bows for round drops over a
simple sky, and is used where WebGL2 or float buffers are missing.

## How it works

- Refractive index of water: the IAPWS 1997 formulation, relative to air.
- Rays: Snell, reflection and Fresnel's equations for both polarisations. The
  bow angles are computed from these.
- Sky brightness against angle from the point opposite the sun is built on the
  CPU for about 70 wavelengths. In ray mode it is a histogram of rays over the
  drop's cross-section. In wave mode each bow is Airy's Ai² profile, scaled to
  agree with the ray result once the fringes are averaged; a spread of drop
  sizes damps the fringes analytically. In exact mode, for drops up to 40 µm,
  it is Mie's series over 36 wavelengths, computed a slice per frame. The
  profile is turned into colour with the CIE 1931 observer, blurred by the
  sun's width, and uploaded as a float texture. A worker does this for the
  painted look, so sliders don't wait.
- Flattened drops: the axis ratio is Beard and Chuang's (1987). For each part
  of the arc the ray is followed inside the ellipse cut by the plane of sun
  and sight, which gives a shift of the bow. A test compares it with Möbius's
  first-order formula.
- Sunlight is a black body reddened by Rayleigh scattering and haze along its
  path through the air.
- Painting: the scenery is slow, so a shader paints it once on the inside of a
  sphere (tiles of 15 degrees, a few per frame, as many as the graphics card
  can take), and turning the head only reads the sphere. When the view rests
  it is painted again at full sharpness in ten samples per pixel. The bow,
  rain, shafts of light, falling water and reflections are laid over it in
  every frame. A changed landscape is painted on a second sphere and swapped
  in when the visible part is ready.
- If frames come too slowly the sky is drawn with fewer pixels, down to half.

The last panel of the page lists what is taken from the real thing and what was
chosen. In short: the bows are computed; the places are painted by eye.

URL parameters: `?preset=Fogbow`, `?s_<key>=value` for any sky parameter,
`?w_<key>=`, `?d_<key>=`, `?q_<key>=` for water, drop and spectrum parameters,
`?quick=2` (the n-th "Show" button of the drop lab), `?look=plain`, `?panel=0`
to hide the settings, `?only=sky|drop|spec|cone` to show one picture alone, and
`?nofloat` to try the fallback.

## Tests

    node test.mjs

The optics and the parameter tables are in the `shared-code` script block. The
tests cover the Airy function, the index of water against handbook values, the
bow angles, energy conservation over all orders, polarisation, the ray tracer
against the deviation formula, the ray and wave profiles against each other,
the Mie series, flattened drops, the mirror of a water surface, colour, the sky
table (dark band, colour order, fogbow, infrared bow), the spectrum relations,
and that every preset and place is complete.
