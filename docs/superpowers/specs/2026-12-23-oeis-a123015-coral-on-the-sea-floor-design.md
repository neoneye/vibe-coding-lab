# OEIS A123015: a coral on the sea floor

**Goal.** Show at a glance what the sequence is: a tree whose nodes grow to label 3 before they branch, and whose label sums are the terms. The sections below keep their words, tables, proofs, charts and arithmetic.

**Picture.** One large coral at step 24 (sum 475), and in front of it the corals of steps 0 to 8 with their sums. One knob per node, one twig per parent and child. Label 1 is gold with open arms, label 2 orange, label 3 coral red. Teal water, light from above, shafts of light and a net of light on the sand.

**What is data and what is scenery.** The trees come from `growTree` of the page. In the dome and in the sea fan by birth the distance from the root is the step of birth; in the sea fan by level it is the level, and the slots are those of the page's own tree drawing. In the staghorn shape each twig starts at its parent. Old wood is wider by the number of nodes it carries. Directions, bends, water, weed and fish are scenery, and the settings panel says so.

**Taken apart.** a(n) = a(n−3) + a(n−4) + 3 as a movement: the coral breaks below its root into the whole corals of steps n−3 and n−4 and one loose knob. The irregularities of a branch depend only on its path from the root of its piece, so a piece equals the earlier coral knob for knob. A second and third cut give four and eight pieces.

**Four rules.** Label limits 1 to 4 at the same step. With limit 1 nothing grows before it branches, so open arms mark the nodes born in this step.

**Drawing.** WebGL 2 without libraries. Instanced twigs with three levels of detail, crowns of arms only where arms are open, one shadow map, four samples a pixel, a glow and a tone curve. The resolution drops when frames come late, nothing is drawn while the picture is out of sight, and reduced motion holds the water still. The names under the corals are buttons; while the camera moves the picture draws them itself, because moving page elements over the canvas is slow in Firefox.

**Two looks.** The lit page, and the plain page of charts (`V`, `?look=plain`, and by itself without WebGL 2).

**Blocks.** `sq-math` (places of the knobs, pieces, facts), `sq-core` (canvas, camera, glow, picking, posters), `sq-figures` (lit charts), `sq-panel` (controls, saved settings, links), `sq-scene` (coral and sea), `sq-start` (controls and scenes of this page).

**Tests.** Checksums of the words, the style and the scripts of the sections; every knob under nine rules and four shapes against the page's trees, labels, counts and drawing; every piece against the earlier coral; the sums of the pieces against the terms.
