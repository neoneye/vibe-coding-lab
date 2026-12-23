# Pascal's triangle: lit tiles, a Galton board, a pyramid and row one trillion

The page shows one rule, "every cell is the sum of the two above it", as something to look at and walk through.

## Four things to show

- **Triangle**, 2 to 2048 rows. Colour by remainder (2 to 30), divisibility by a prime, special numbers, eleven
  patterns, size, share of the row, or one colour. Height can show the same things. Rows fall into place, or come one
  at a time with their sum. Each edge follows a preset or up to 12 numbers of one's own.
- **Galton board.** Balls bounce left or right with a chosen chance, tiles count them, blue marks show the expected piles.
- **Pyramid** of trinomials, up to 64 layers.
- **Far down.** Windows of 5 starting rows, from about a million to a googol, modulo a prime.

The plain drawing (up to 64 rows) stays as its own view. `V` changes between them, and it is what a browser without
WebGL2 or float targets gets. Both share rows, edges and highlights through the address.

## Numbers

Nothing on a tile is rounded. Cells are BigInt. A single cell far down is summed over its paths from the edges, factors
of C(n, k) come from Kummer's theorem, windows far down from Lucas' theorem and then plain adding. Colours for 2048
rows use exact remainders. Only heights and the size colouring use floating point (log2). `test.mjs` checks each
against an independent definition, and checks what the pattern captions claim.

## Picture

- One full-screen fragment shader walks the hexagonal lattice cell by cell. Near tiles are distance fields with
  bevels, tiles that are small on the screen are plain prisms. Colour, height and digits come from data textures, so
  the cost follows the pixels and not the rows. Rays skip the level floor around the triangle.
- Balls and the bins are drawn as geometry into the same depth buffer, with a shadow map and a half-size mirror pass.
- A still picture is the mean of 48 samples (edges, lamp size, lens), then drawing stops. A moving picture is sample 0
  without any random offset, so the same camera always gives the same pixels. Resolution drops in motion if frames are
  late, never below half, and never rises during a drag. At most two frames are under way.
- Glow is kept off the digits, and lit tiles get dark digits. The numbers that matter must be the easiest to read.
- An upright screen opens with 25 rows instead of 75, so that numbers can be read.

## Sourced and invented

The history comes from Wikipedia articles and one paper on Pingala's rules. The originals were not read, and the page
says so. The 1303 view imitates the printed figure and is no copy. Materials, colours and lamps are taste. The balls of the
Galton board follow drawn paths with random turns, not collisions.
