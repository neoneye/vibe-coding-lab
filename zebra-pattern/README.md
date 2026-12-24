# Zebra pattern generator

A standalone page that generates zebra stripes, with a slider for every feature
of them, and puts them on a living animal. Sister of
[leopard-pattern](../leopard-pattern/). Open `index.html` in a browser; nothing
is loaded from the network.

## The animal

A plains, mountain or Grévy's zebra, or a quagga, with up to 330,000 short hairs, a
stiff mane and a tail, alone or in a herd of 25. Its coat is the pattern from
the generator, looked up hair by hair, so every stripe slider and the Turing
growth change the animal too. It stands at a water hole, on a green plain, a
salt pan, a pedestrian crossing or a supermarket till, and can be looked at
through the eyes of a lion, hyena, zebra, person or horsefly.

The *Pattern* group beside the animals holds every slider of the generator, one
set at a time: stripes, waves, forks, flow, shadow, edges and colour, or the
growth equations with play, step and restart. The herd follows, and a small
picture shows the tile. *Save tile* writes it as a seamless PNG.

| Group | What it changes |
|---|---|
| Herd | animals, room between them, pace, age, dust kicked up |
| Coat and mane | hair length, number, thickness and lie, mane, tail, sheen, dust, mud, wet, white belly and legs, brown stripes, or a barcode in place of the pattern |
| Other eyes | whose eyes, distance, facet size, horseflies, motion arrows |
| Pose | head, neck, ears, eyes, tail, breath, how well fed |
| Light | sun or moon, sky, lamp, eyeshine, warmth |
| Air and ground | wind, dust, rain, fireflies, haze, mist, clouds, rainbow, ripples, grass, wet road, scanner |
| Lens | distance, focal length, blur, exposure, bloom, colour, contrast, grain |

Twelve moments and *Surprise me* set many of them at once. The embryo's age when
the stripes are laid down sets their number: 28, 43 and 80 for weeks 3, 4 and 5.

Keys: `1`-`9` views, `space` stops time, `R` surprise, `S` save picture, `T` save tile,
`H` hide the controls, `V` switch between the animal and the plain generator.
The page needs WebGL2 with half-float targets for the animal, and shows the plain
generator without it (`?fallback` forces that).

## Two modes

- **Procedural (instant).** Stripes are where the phase of a wave is near a
  crest. Smooth noise bends the phase. Multiplying the wave by a complex noise
  `1 + f·(N₁ + iN₂)` makes it pass through zero at isolated points; the phase
  winds once round each, which is a stripe fork or a stripe end. The size of
  that factor pinches stripes to points there.
- **Turing growth.** Barrio's reaction–diffusion model, as on the leopard page,
  with the quadratic term `r₂` at zero so that it makes stripes, and with the
  activator diffusing faster along one direction so that the stripes line up.
  It runs as a WebGL2 shader; a plain-JS copy is the test reference and the
  fallback.

Both modes feed one renderer, so stripe width, shadow stripes, edges, hair and
coat colour work the same in each.

## Parameters

| Group | Sliders |
|---|---|
| Layout | stripes per tile, direction |
| Stripe width | black share, width variation and its scale |
| Waves | waviness, bend scale, wobble, wobble scale |
| Forks and ends | forks, fork spacing, fork stretch, taper (negative tapers the white), breaks, break scale |
| Flow over the body | arch, S-bend, spacing drift, converge, fade out |
| Shadow stripes | strength, width, patchiness |
| Edges and hair | softness, roughness, hair fineness, length and direction |
| Coat | five colours, fur shading, sheen, two tints and their scale, speckle |
| Turing | D, δ, α, β, r₂, r₃, anisotropy, direction, contrast |

Also: seven presets, a seed, Randomise, a 1 × 1 / 2 × 2 / 3 × 3 seam view,
PNG export at 512–4096 px (rendered afresh at that size), and a link that
reopens the page with the same settings. Click a slider's value to return it
to the preset's value.

## What is the page's own

The procedural mode is a way of drawing, not a model of an embryo. The presets
are drawn by eye. Using Barrio's model for a zebra, the form and size of the
anisotropy, and when to stop the growth are this page's choices. The page's
own panel lists these next to what comes from the literature (Turing 1952;
Bard 1977; Barrio et al. 1999; Shoji et al. 2002; Liu, Liaw & Maini 2006).
The papers on Turing patterns and Bard's are cited from memory or summaries.

The sharpness of sight comes from Melin et al. 2016, and how often horseflies
land and how long they stay from Caro et al. 2019; both were read. The body,
the gaits, the paths of the flies, the light and the weather are made by eye.

## Tests

```
node test.mjs
```

About 7 seconds. They check the whole-number wave vector, the stripe count and
black share of plain stripes, that the tile and the hair noise wrap, that fork
noise creates dislocations in ± pairs, that breaks, taper and fade remove
black, seeds, every preset, the dispersion peak (k = 0.27 at δ = 6) and that
anisotropy combs the Turing stripes along the fast direction. For the animal:
that each skin is finite and stands on the ground, that no hoof sinks in, that a
seed gives the same hairs and herd, the lion's 80, 46 and 11 m, and the barcode.
