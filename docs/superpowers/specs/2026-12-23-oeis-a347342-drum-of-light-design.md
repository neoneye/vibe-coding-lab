# A347342: the residues as a drum of light

The page `oeis-a347342/` opens with a picture that says what the sequence is: a(n) = prime(n) mod m(n), with
m(n) = floor(prime(n)/n).

## What stands for what

- A ring is one modulus k. It is cut into k windows; window r stands at r/k of a turn.
- A window is open when the value r has occurred with that modulus. Its light follows its share of the terms.
  Values that share a factor with k stay shut; that is the pattern one sees.
- The height is ln n, so ring k begins at the first index with modulus k (A062742) and the rings are nearly equal.
- A grain is one term, up to a million. n = 1 to 4, the only zeros, stand on the foot.
- The drum flattens into the dial and unrolls into the plot of the terms: one geometry, two sliders.
- One ring alone shows the counted steps from a(n) to a(n+1) as ribbons.
- A350493 is wound round the same drum at a(n)/n of a turn.

## How it is made

- WebGL 2. The wall is a surface of revolution (cylinder, cone, disc, or a very wide cylinder for the wall view),
  met by each line of sight exactly. A lamp stands on the axis; its light reaches floor, walls and haze only
  through the open windows, read from one map of the wall.
- Terms come from the page's own sieve. Above a million the counts come from the page's table of the offline run.
- The drum stands still until it is switched on. Its speed is limited so that at most 2.7 windows a second pass one
  place in the finest ring, below the three flashes a second that are a risk.
- Metal, haze, hall and the strength of the light are scenery, and the page says so.
- The heat map of the steps is drawn without extra glow, because its brightness is the data.

## What stays

The text, tables, charts and arithmetic are the same bytes with and without the picture. V or `?look=plain` shows the
plain page, and so does a browser without WebGL 2.

## Tests

`node oeis-a347342/test.mjs` (`--limit=1e7` is quick): checksums; the million terms against the definition; windows
against the collector; ring edges against A062742; the dial and the spiral against the angles of the page's charts;
pointer against geometry; ribbons against the transition counts; the speed limit.
