# Colorblind

A fruit market at dusk behind five panes of glass, each one a different kind of eye. Behind it: ten
situations from daily life, tools for telling colours apart, an explanation, a palette checker, a few
games, and your own camera.

## The rooms

- **Pictures.** Fruit market, autumn wood, coral reef, stained glass and a fuse box, drawn by the page. Look
  at them whole, through a lens, with a wipe, in panes, or all five side by side. Sliders set the time of
  day, the season (ripeness, health of the reef, untidiness…), haze, warmth, blur, where you stand and how
  the glass behaves. "Surprise me" picks all of it. Your own photo works too: choose it, or drop it on the
  page.
- **In daily life.** Is it ripe, is it done, traffic lights, charging lamps, a rash, the underground map,
  football shirts, a graph, a coloured spreadsheet, wires. Each with what falls together and what people
  do about it.
- **Tell colours apart.** Name the colour under the pointer, light up everything of one colour, or make lost
  differences visible by shifting colours, by stripes, or by light and dark. Works on the live camera.
- **Why it happens.** The three cones and a light you can move along the spectrum, the solid of all colours
  that folds flat, inheritance, how many people have which kind.
- **Check a palette.** Which colours merge for whom, a suggestion that keeps them apart, a sample chart and
  map, export as CSS, JSON, hex list, GIMP palette or picture.
- **Try your eyes.** Dot plates, a row to sort, the odd one out. Not a medical test.
- **Camera.** Live, through any of the five eyes. The rear camera is used on phones. "Flip" appears when
  there is more than one camera. User-facing cameras are mirrored.

`V` changes to a plain list of the five vision types with the camera behind it, and back. The plain look is
also what you get when the browser lacks WebGL 2 or floating-point textures.

Keys: `1`–`5` or `←`/`→` vision type, `C` way of comparing, `F` freeze, `S` save the picture, `H` hide
everything but the picture, `P` controls, `R` surprise me, `V` look, `I` about, `Esc` back. In the plain
look, swipe left or right on a phone.

Addresses: `#/life/<name>`, `#/help`, `#/why`, `#/palette`, `#/try`, `#/info`, and `#/<vision type>` for the
camera. Parameters: `?src=test`, `?compare=split`, `?compare=grid`, `?look=plain`. "Copy link" adds the
picture, the view and every setting that isn't at its default.

The camera only works on `https://` pages or on `localhost`. Opened from a `file://` URL, some browsers
refuse it. The page then offers the test card or a photo instead. The video never leaves the browser.

## Statistics

| | Men | Women |
|---|---|---|
| Deuteranomaly | 5 % | 0.4 % |
| Deuteranopia | 1.5 % | 0.01 % |
| Protanomaly | 1 % | 0.01 % |
| Protanopia | 1 % | 0.01 % |
| Tritanopia | 0.008 % | 0.008 % |
| Achromatopsia | 0.003 % | 0.003 % |

For people of Northern European descent: Webvision, Kalloniatis & Luu, Table 1; achromatopsia from
MedlinePlus. Birch (2012) gives 4 to 6.5 % for men of Chinese and Japanese descent, red-green forms together.

## How it works

**Deuteranopia, protanopia and tritanopia:** Brettel, Viénot & Mollon (1997), on linear sRGB. Each
color is turned into the responses of the three cone types (L, M and S). The missing cone's response is
replaced by a mix of the other two, so that the color lands on one of two half-planes. Those are the
colors a dichromat sees the same way as a normal viewer. Each half-plane runs through the neutral axis and
one anchor wavelength.

- cones: Smith & Pokorny (1975) fundamentals, the ones Brettel used, from Judd-Vos-corrected XYZ
- neutral axis: sRGB white, as Vischeck and most implementations do
- anchors: 475/575 nm for protan and deutan, 485/660 nm for tritan
- the exact sRGB curve in both directions

Each half-plane collapses into one 3×3 matrix on linear RGB. A separating-plane normal picks which one
to use for each pixel. That is one decode, one dot product, one matrix multiply and one encode per pixel.

**Achromatopsia** is shown as rod monochromacy, which is what complete achromatopsia is. It uses the CIE
1951 scotopic (night-vision) sensitivity curve V′(λ) in linear light. The least-squares fit
V′ ≈ −0.705 X + 1.042 Y + 0.434 Z matches the linear scotopic formula used in tone mapping. On linear
sRGB that gives the weights (−0.072, 0.645, 0.427): rods are blind to deep red and most sensitive to
blue-green. This is an approximation. Rod sensitivity isn't a mix of the CIE curves (the fit's RMS
residual is 0.19 of peak), and the camera has already reduced each spectrum to three numbers.

`tools/cie-derive.mjs` derives every constant from the CVRL tables (CIE 1931, Judd-Vos, CIE 1951
scotopic) and writes them into `index.html`. It works out which side of the separating plane each
anchor's half-plane belongs to by itself. It also cross-checks against
[libDaltonLens](https://github.com/DaltonLens/libDaltonLens) (public domain, by Nicolas Burrus), which
implements the same model. All six matrices agree to within 1.6·10⁻⁵ (DaltonLens rounds to 5 decimals),
and the separating planes point the same way. The GLSL shader is generated from the same constants as the
JS reference.

What is still a model, not a measurement: dichromats differ from each other, Brettel's anchors are
averages, and a phone camera plus a display is not a calibrated sRGB pipeline. The page shows the
complete forms (-opia). The milder forms (-omaly) are more common, especially deuteranomaly. There is no
slider for them: fading between the original and the complete form would not be a model of anyone's eyes.

**Colours that fall together** lie on straight lines in linear light, along the direction that both matrices
send to zero. The dot plates, the "it could just as well be" names and the folding solid all use that line.

**Shifting colours** follows Fidaner, Lin and Ozguven: what the eye loses is added to channels it keeps, with
the usual factor of 0.7. It pulls apart colours that had merged. Colours that were already apart may come a
little closer.

**Palettes** are compared in OKLab after the simulation. Below a distance of 0.045 two colours are called the
same, below 0.09 hard to tell apart. Those limits were chosen by eye.

**Cones:** Smith & Pokorny (1975), 400 to 700 nm. Single wavelengths are shown with the CIE 1931 fits of
Wyman, Sloan and Shirley (2013), with white mixed in until the screen can show them.

**The pictures** are triangle meshes in raw WebGL 2. Each picture is the average of 80 passes, and every pass
has its own point on the sun, its own direction in the sky, its own spot on the lens and its own depth in the
haze. Soft shadows, blur and beams of light come out of that. A half-size sketch is shown first. Once a
picture is finished it is a flat image, and the eyes, panes and helpers are one cheap pass over it.

## Tests

```
node test.mjs
```

This runs the JS reference in `<script id="shared-code">`. It checks that:

- the statistics match the sources
- normal vision is the identity; black, white and grays are unchanged
- dichromacy stays within 1 level of an independent re-implementation of libDaltonLens, on 4,913
  colors per type
- light saturated blues are not clipped
- achromatopsia follows rod sensitivity
- the test-card dot plate loses contrast for red-green types
- characterization pins (9 colors × 4 types)
- all colours on one confusion line are one colour to that eye, and dot plates hide what they should
- dots don't overlap, a suggested palette has a wider worst pair, shifting separates merged pairs
- colour names, the sorting measure, inheritance odds against 20,000 drawn children, cone curves

The GLSL is checked against the same JS reference on the GPU. In the browser console, run
`__cbv.gpuCheck()`. It renders 256 colors through every vision type and reads them back. On a Mac
(Apple M1 Max, Chrome), all five matched the reference with 0 levels of difference.
`__cbv.rich.stage.check()` does the same for the shader of the pictures.
