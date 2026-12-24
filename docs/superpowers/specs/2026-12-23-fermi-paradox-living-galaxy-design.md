# The Fermi paradox: a living galaxy

The page is an explainer. Its texts, figures, formulas, verdicts and sources are the substance; the pictures show the same numbers.

## Pictures
- **Top of the page:** a Milky Way in 3D (WebGL2). It opens on the paradox itself: one civilisation sets out with the ships of the colonisation calculator, a golden front fills the disc, the clock shows the years, and then the galaxy as we see it, with one light. Click to choose where they start. Other scenes: your Drake numbers, and the five worlds.
- **Drake map and world maps:** the same galaxy, smaller. Civilisations are born, last L years and send shells of radio at the speed of light. Click one to ask who it is.
- **Random draws:** 20,000 grains, one per drawn galaxy; a click takes one apart into its seven factors.
- **Great Filter:** eight gates and a stream of planets. Opening = chance of the step. Light and number of planets = powers of ten left. Gates can be dragged.
- **AI:** one history run with the chosen chances, until the first civilisation (or its AI) spreads.
- **Five places:** a ray-marched view in each world with one meaningful slider. Marked as imagined.
- `V` or the button switches to flat drawings, which are also the fallback without WebGL2 or half-float targets.

## Model (shared code, tested by `node test.mjs`)
- Births: Poisson, in cells one lifetime long, from a seed, so every moment can be asked for directly. Mean alive = N. Mean number of signals passing the Earth = N as well (Grimaldi, Marcy, Tellis and Drake 2018, arXiv:1802.09399).
- `firstSpreader`: geometric draw of the first of n civilisations that spreads. `filterStream`: powers of ten before each gate. `monteCarloDraw`: one draw of the Monte Carlo recomputed. `cosmosBubbles`: expanding spheres, none of which covers us.

## Rendering
- One face-on map of the disc (old stars, young stars, gas, dust) is made once in a shader, with the arms the civilisations are placed on. The disc is marched with 46 steps, dense near the plane; result and star points are cached until the camera or the look changes, so a frame with a still camera costs only marks, shells, glow and tone mapping.
- Five views have their own context, made when first scrolled to. Only visible figures run. Places run at about 30 pictures a second. Late frames lower the resolution, early ones raise it.

## Simplified or guessed
- Stars stand still; the front is round with a rough edge; arms and dust are a model, not a map of the real ones; infrared and radio are false colours; the five places are inventions.
- Figures quoted from papers are still from memory, as the page says.
