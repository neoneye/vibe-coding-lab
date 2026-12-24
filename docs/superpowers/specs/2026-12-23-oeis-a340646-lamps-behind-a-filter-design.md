# OEIS A340646: a wall of lamps behind a filter

**Goal.** Show the finding of the page in one picture: the terms look like noise, and one hidden bit is forced. The sections below keep their words, tables, proofs and arithmetic.

**Picture.** One lamp per term on a wall, row by row. White light, brightness a(n)/q: noise. A round glass in a brass ring stands in front of it. The Legendre symbol of a term plays the part of a direction of polarisation, and the glass passes the kind that fits its angle: all alike at 0° and 90°, squares at 45°, non-squares at 135°. The rows have even length, so even n fall into every second column, and those columns light up whole.

**Opening.** The glass turns from 14° to 45° in seven seconds and stops. The first trace of the columns is there from the start. Nothing else moves except a slow breathing of the lamps.

**Other arrangements.** The same lamps move into the page's plots (share of q, spiral, OEIS plot, term against the next) and into ten piles. Two or three walls side by side compare the sequence with random numbers and with its two variants. "One power" puts the residues modulo q on a circle and follows (−g)^k from k = 0 to n: two steps multiply by a square, so every even k gives one.

**What is data and what is scenery.** Place, brightness, colour behind the glass and how far a lamp stands out are data; the caption says which. The filter is a picture for a calculation. Hall, floor, haze, brass and breathing are scenery. The settings panel says so.

**Drawing.** Lamps are instanced quads, and the shader asks for each fragment whether it is seen through the glass. The polished floor is the scene drawn upside down into a smaller texture. High dynamic range with glow. The lamps change slowly, and no large area flashes. Nothing is drawn while the picture is out of sight.

**Upright subject.** The camera stays in front of the wall: its turn is limited, and moving it goes along the wall.

**Charts.** Each chart draws itself into its own canvas as before; a second canvas over it shows it lit.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (terms, kinds, places, powers; uses the page's own `shared-code`), `sq-core`, `sq-figures`, `sq-panel` (know nothing about the sequence), `sq-scene` (wall, glass, hall), `sq-start` (controls and scenes).

**Tests.** Checksums of words, style and scripts; every lamp against BigInt terms and against the tooltips of the charts; piles against the bins; powers step by step.
