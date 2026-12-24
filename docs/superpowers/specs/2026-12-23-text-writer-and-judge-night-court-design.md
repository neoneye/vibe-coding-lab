# The writer and the judge: a night court

**Idea.** The judge of this page is a logistic regression, and a logistic regression is a pair of scales: every clue is a weight that pushes one way or the other, and the sum becomes a grade. So the judge is drawn as scales in a horsehair wig, with a dial for a face. The writer is a typewriter ("N. Gram, author") that types by itself. The real book lies open on the other side. Nobody in the room understands a word, which is the lesson of the page.

**What is measured in the picture.** Height of a weight = push of that clue on this passage; pan = its direction; the grey weight = the constant; the needle = 1 / (1 + e^-z). Knobs = the five dials. A crumpled sheet for each dial setting tried (gold: the best so far when it was tried), a folder for each round, a paper strip with the rounds, and a wig that slips in proportion to the judge's errors. The room, the order of the weights and the remarks are made up; the page says so.

**What can be played with.** Everything from the text page is in the bar under the picture or in the picture itself. Added: six ready-made cases, five writers with a character, clues that can be refused as evidence, seven rules (length, passages studied, tries, step, passages per try, depth of memory, seed), a word looked up in the tables and in the writer's own dice, your own text on the scales, two retyped sheets for "You judge", charts of dials and clues over the rounds, twelve settings of the look, picture and link.

**What stays.** The tables, the writer, the clues, the judge and the game are untouched; `test.mjs` checks their source by digest and compares four games on the built-in book with recorded results. `TJX.Court` (in the shared-code block) extends the game so that it can work in small portions between pictures and leave out clues; with the usual rules it gives the same digits, which is tested too. `TJX.dice` repeats the writer's odds for one place and is tested by writing whole passages from it.

**Drawing.** WebGL 2, no library: one vertex format, three spot lights with shadow maps, soft corner shade from a half-size depth pass, bloom, 4x multisampling. The pages are small canvases used as textures, so words can be pointed at. Typing only moves a border in the texture. Nothing is drawn while nothing moves; the resolution drops during motion on slow machines and returns at rest.

**Fallback.** `V` shows the plain text page. It is also what appears without WebGL 2 or float targets. Reduced motion shows every result at once.
