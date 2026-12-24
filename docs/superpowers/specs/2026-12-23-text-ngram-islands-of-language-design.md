# Text N-gram Analyzer: islands of language

A tool for counting n-grams in texts, with pictures that show the same counts.

## Counting
- Ten ways to cut a text into tokens, six columns (a, ab, abc, a\*b, a\*\*b, a\*b\*c) and one pattern of your own. By default the first 200 rows, ties in alphabetical order, no n-gram across two files.
- `NG` in the shared code does all of it, without a browser. `test.mjs` holds it against a second, plain implementation for ten modes and eight texts, and against a digest of every count of one sample.
- Texts over 400,000 characters are counted in a worker made from the same code; without workers the page counts itself.
- Options that change counts are off at the start: every alphabet, stop at sentence or line ends, leave out the commonest tokens, a least count.

## Pictures
- **Islands**: first token on the left shore, following token on the right, height = count. In doublings each ring is twice as often. The summit is exact; pairs below the sea level show as shoals. "Tokens apart" goes from 1 to 12. Rock, plants and weather are decoration, except that with two texts the plants show which text uses the pair at the higher rate.
- WebGL2: one tower mesh drawn once per pair, a shadow map, the towers drawn upside down for the reflection, water with shoals and foam from a small texture of the counts. Drawn only when something changes; waves run at 30 frames a second and rest after 25 seconds without a touch.
- **Where** (places in the text), **Slopes** (rank and count, both logarithmic), **Compare** (Dunning's G², ratio of rates, cosine) and a **chart** of the pairs with numbers are 2D canvases. The chart is also the fallback without WebGL2 (`?gl=0` shows it).
- The commonest pairs lie at the far corner so that tall islands do not hide small ones.

## Around it
- One picked n-gram is shared by tables, pictures and the Look up panel (counts, neighbours, places in the text).
- The writer is a plain table lookup with a seed, one to five tokens of memory.
- `V` shows the tables alone. Settings are kept in the browser and fit in a link; texts are never stored or sent.

## Samples
Parts of four books out of copyright, and the source of the page without them.

## Limits
- Words are a–z, digits, `'` and `-` unless "every alphabet" is chosen, so a curly apostrophe splits a word.
- "Against chance" takes the tokens as independent, which no language is.
