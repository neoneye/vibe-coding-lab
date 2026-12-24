# OEIS overview: a star chart

**Goal.** The front door of thirteen pages. A first-time visitor sees at a glance that there are thirteen investigations, what each looks like, and that one click opens it. The sections below keep their words, map, cards and table.

**Picture.** A chart of the night sky in the manner of an engraved atlas, seen straight on. One constellation for each page, made from the terms of its sequence by the page's own rule, with a name and a short sentence. The Josephus explainer is a fourteenth. The prime gap, which eight pages turn out to be made of, is the pole star with a compass rose. Five small stars are the other OEIS entries that join two pages.

**What is data and what is drawing.** Coloured stars are terms or tree nodes; the threads follow the rule. The lines between constellations are the 22 relations in the page's data (whole: proved, dashed: computed, dotted: stated). Engraved figures, washes of colour, Milky Way and white stars are scenery. Three liberties are named in the settings: a logarithmic radius for A344348, tubes moved apart in A345366, logarithmic depth in A338530.

**Ways to a page.** A click on the drawing, a click on the name, Tab and Enter, *Fly to a page*, the guided tour, the map, the cards and the table. The names are real links. On a touch screen a tap on the drawing opens the card and a tap on the name opens the page. Pointing opens a card beside the constellation; it lets the pointer through, so that it never keeps a neighbour out of reach. A card opened by a flight or a tap has its own button.

**Pictures of the pages.** Loaded from the neighbouring folders by relative path when a card or the scene with pictures needs them. A missing file leaves a card without a picture. Saved posters show the constellations, not the pictures, because a page opened from disk may not export foreign images.

**Layout.** With room for the heading at the left: four columns by three rows beside it and the two rotations below it. In a full window: five columns with the prime gap in the middle. Below 1100 px: a tall chart of two to four columns that scrolls with the page. Posters get a layout for their own shape.

**Movement.** A faint light runs along n, and the stars twinkle a little. Nothing turns unless the sway is switched on. Reduced motion holds everything still, and then nothing is drawn while nothing changes. While the camera moves the names are part of the picture and come back as links when it rests, which keeps Firefox fast.

**Two looks.** The lit page, and the plain page (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, constellations, layout, ways of the lines), `sq-core`, `sq-figures` and `sq-panel` (canvas and camera, lit map, controls; they know nothing about sequences), `sq-scene` (sky, stars, paper), `sq-start` (names, cards, controls and scenes).

**Tests.** Every star at three sizes against the definitions with separate code; layouts at many window sizes; checksums of the words, data, script and plain style.
