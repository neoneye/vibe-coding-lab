# MCDA and ELECTRE: a weighing hall

**Idea.** ELECTRE's concordance test is a balance: put each criterion's weight in the
pan of the option that is at least as good, and see how far it tips. So the options
stand as enamel figures around a brass balance in a round hall at night, and every pair
that passes both tests is joined by an arrow of light. The shortlist stands in light.

**Five views, one set of figures.**
- *Shortlist*: the outranking graph as arrows; options left out stand lower, unlit.
- *One pair*: weights in the pans, needle and threshold jewel for concordance, organ
  pipes for the weighted gaps, a glass plate at the discordance limit. A losing pipe
  that breaks the plate glows red.
- *Weighted sum*: each option stands on drums of weight x place between worst and best.
- *TOPSIS*: the floor is a map that keeps both true distances. Curves of equal score are
  circles; since d+^2 + d-^2 <= L^2, nobody leaves the ring through the two corners.
- *PROMETHEE II*: green tube won, red tube lost, the option stands at the difference.

**What stays.** The methods, the first four examples, the tables, the panels and the
article. `test.mjs` checks the source and the wording by digest, and the results of the
four examples and 400 made-up tables to 12 digits.

**Questions around the methods** (`LAB` in the shared code; it only asks `MCDA`): weights
that are roughly right, one option less (rank reversal), every pair of thresholds, three
weights at once, tables as text, links with the whole decision. Five more examples each
show one thing: compensation, rank reversal, a loop, disagreement, agreement. Tests check
that the notes under them are true.

**Colour.** Options keep their colours everywhere. Criteria are polished stones, with
the same dot in the panel, on the weights and in the drums.

**Drawing.** Raw WebGL 2, no library: two shadow maps, a mirrored pass for the floor,
4x multisampling, bloom. Figures are built in code. Nothing is drawn when nothing moves;
the light along the arrows rests a few seconds after the last change. Resolution drops
while moving on slow machines. Names are page elements laid over the picture and are
drawn into the saved image, which is framed without room for the panels.

**Fallback.** `V` (or `?plain`) shows the plain page, also shown without WebGL 2 or
float targets. Reduced motion jumps to the end positions.

**Decoration.** Hall, light, figures, order of the piled weights, height of the arrows.
