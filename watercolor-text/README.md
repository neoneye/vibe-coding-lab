# Watercolour Text

Type a title and watch drops of water land on the paint. The water re-wets the pigment, pushes it outward,
wicks along the paper's fibres and frays the edges, and dries with a dark rim where the pigment piled up. The
sheet lies on a painter's table in raking light; the pans, the salt and one of the two mugs can be used.

- **Titles under the drops:** eight, among them dark red capitals on near-black navy, matched to stills from a film title sequence.
- **Whole sheets that paint themselves:** an evening whose masked letters are peeled off, snow made with salt, colour let into letters of clear water, backruns, a wet garden, a sea with a dry brush.
- **Tools:** water, round brush, wash brush, dry brush, fine line, spatter, salt, masking fluid, a thirsty brush and blowing. Undo keeps four strokes.
- **Settings:** water, lettering, four paints at a time out of seventeen (or your own colours), papers, sheet sizes, light and view. They are kept in the browser and fit in a link.
- `V` shows the plain picture: the same water without the table and the light.

## How it works

A simplified GPU version of the watercolour model of Curtis, Anderson, Seims, Fleischer and Salesin
("Computer-Generated Watercolor", SIGGRAPH 1997). Four RGBA32F textures hold the state: water depth, velocity and
the water in the paper (`A`); four paints floating (`G`); the same four settled (`D`); masking fluid, salt grains
and dissolved salt (`X`). The passes, in WebGL2 fragment shaders:

- **splat and apply:** every drop and brush dab is a small square, added up in three textures and then applied at once.
- **flow:** surface water slides down its own slope and into the paper's hollows, is drawn outward near the rim of a wet patch (the coffee-ring flow), and is pulled along a tilted board.
- **advect:** water and floating paint move between cells by conservative upwind fluxes, never through masking fluid or in over the edge.
- **paper:** the paper drinks water and wicks it to its neighbours, but only out of cells wetter than both cells' thresholds. Fibres have low thresholds, so the wet front advances in fingers (invasion percolation). Paint rides along, mixes with wet neighbours, is pushed from salty to fresh water, lifts off wet paper (staining paints less), settles as the water thins (granulating paints into the hollows), and everything evaporates fastest at a patch's rim.
- **show:** Kubelka-Munk colour of the four paints over the paper, from how each looks over white and over black; relief, water reflections and light on top. The table is ray-marched once, over sixteen frames, and kept until the view or the light changes.

The clock runs in equal steps with a seeded random generator, so Replay paints the same sheet drop for drop.
One step is never longer than 1/60 s: the wicking becomes unstable (speckled) with longer ones.

`WaterCore` in the `shared-code` block holds the paper generator, the drop schedule, the sheets' scripts, the
colour equations and the camera. `node test.mjs` runs their tests. `?selftest` presses every control in the browser.

In the address: `?sheet=snow` (rain, blood, ultraPaper, inkPaper, ochreBlack, sapPaper, tilt, creep, evening, snow,
flood, bloom, garden, sea, blank), `?text=HELLO`, `?look=plain`, `?bare` (no panels).

## Not modelled

All paint is one mixed layer, not separate glazes. The rates are tuned by eye and everything dries in about half a
minute. The colours are matched by eye, and the light and the table are invented.
