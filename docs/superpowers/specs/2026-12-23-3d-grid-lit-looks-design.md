# 3D Grid of Dice: glass, enamel, metal and neon

## Aim
The grid should pop. The flat look (20 colours of one brightness, no lighting) stays as it is, one click or V away.

## Looks
- **Glass** (default): the ray bends into the die (index 1.52), meets up to five inner walls, and leaves at the walls where it can. The first ray out is followed to the neighbouring dice, split a little into red, green and blue where it only meets the lamps.
- **Enamel**: opaque and polished. **Metal**: mirrors the neighbours. **Neon**: dark dice with glowing edges.
- **Flat**: unchanged, apart from the light wave, which turns its colours towards white.
- Points become shaded beads, coloured by direction.

## How it works
- WebGL2, no library. A texture holds place, size, turn and light of every node, computed in JavaScript (`DICE.nodes`) with the same formulas as the flat vertex shader. The fragment shader reads it to walk through the grid cell by cell: for reflections, for light leaving a die, and for shadows (a ball stands in for the die there).
- Dice are convex, so a ray meets one by testing its face planes, two opposite faces at a time.
- Rounded edges are real triangles (`DICE.rounded`); inside, the die has sharp edges.
- Opposite faces add up to one more than the number of faces (to 9 on the D10, which counts from 0). Which pair goes where is arbitrary. The D4 has its numbers at the corners.
- Half-float target with MSAA, bloom, blur by distance, tone curve. Dice are drawn nearest first.
- While things move the picture loses pixels when it has to, to keep up. At rest it is drawn in full and averaged over 24 slightly shifted pictures, then drawing stops. Save PNG does the same.
- Dice under about 34 device pixels in radius get fewer bounces.

## Simplified or chosen by eye
Rays stop at the first neighbour, which is then shaded without bounces of its own. The lamps, the saturation and the glow are chosen for looks.

## Fallback
Without half-float targets, or if a shader fails, the page logs why, hides the Look box and stays flat.

## Tests
`node 3d-grid/test.mjs`: numbering, closed rounded solids, every wave, visualizer sizes.
