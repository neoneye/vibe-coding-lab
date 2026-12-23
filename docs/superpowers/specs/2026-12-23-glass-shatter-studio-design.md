# Glass Shattering: studio picture, more glass, more ways to break it

## Goal
Glass that reads as glass, filmed like a high-speed commercial, on top of a fracture model
that stays honest. Many objects, seven ways to break them, and views that show what a camera
cannot: stress and sound.

## The picture
- WebGL2, deferred. Three layers of front and back faces are peeled off, then shaded from
  back to front. Each layer refracts the picture behind it at both faces, per colour, with
  the real Fresnel term, and falls back to a baked map of the studio outside the frame.
- The spotlight is traced through two layers of glass with 384² × 3 rays that land on the
  floor as points: caustics, coloured by the glass and the drink.
- The drink is drawn as spheres in a depth picture, smoothed on a spiral pattern, and slotted
  between the glass layers. Glass dust is drawn as discs as wide as they are out of focus and
  as long as the shutter was open.
- Six lighting rigs, nine floors, a mirrored view under the floor, depth of field, glow.
- Two other views: crossed polarisers (retardation is summed along the ray, then turned into
  colour over twelve wavelengths) and colour schlieren (thin rings at 343 m/s, a Mach cone).
- The number of pixels follows the frame time. When nothing moves the page adds up 36
  slightly shifted pictures and then stops drawing.
- `Plain` is a simpler picture, on `V`, and the fallback where float targets are missing.

## The model
- Shapes are bodies of revolution given as outlines, plus cut facets. The crack model runs
  on their unrolled surface, whatever the shape.
- Ball, hammer, bullet: the time it takes to pass through the wall, times the speed of bending
  waves, gives the patch of glass that is brought up to speed, and so the energy taken. A
  bullet makes a second star on the far wall. A hammer on solid glass follows Hertz.
- Sound: note and swing after French (1983), quality factor per glass. Heat: Manson's fit for
  a wall heated on one side.
- A filled stemmed glass gets a second blow from the inside when it lands.
- The drink is a position-based fluid of about 3600 drops in a worker made from the page's
  own shared code, so it also works from disk. Playback waits for it when needed.

## Guessed
Energy shares per floor, the drink's push on the bowl and on the pieces, the launch speeds,
all numbers for sugar glass, the strength of the air waves, the pattern of the air jets.
The drink and the pieces do not collide. The page says so.

## Links
Model settings and look settings share the address; look settings start with `v.`. An
address without settings opens the bullet and the wine.

## Tests
`node glass-shatter/test.mjs`: materials, outlines, every shape with every action, mass
balance, resonance, thermal shock, facets, volume and floor of the fluid, link round trips.
