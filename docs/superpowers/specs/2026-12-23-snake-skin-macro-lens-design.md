# Snake skin: a macro lens on six places

The skin generator makes a seamless tile from 100 settings. The page shows that skin on
things: a body on a wet branch, a heap of coils, an old skin peeling off, a pinned hide,
a belt and a printed cushion. All settings of the tile stay beside the picture.

## How it works

- Raw WebGL2, no library. The tile's own surface shader is run again over a strip of
  several repeats (noise does not repeat per tile there), so tile and body cannot differ.
- The strip becomes colour, slope/height and crevice textures with mipmaps. While a
  slider is dragged a small strip is baked at once; the large one follows in rows. A
  sharper patch is baked where the lens looks.
- Bodies are swept tubes along a path. The heap is settled once from touching spheres
  with a bend limit. Shedding is plain geometry: the fold moves half as fast as the snake.
- One shadow map, a painted environment for reflections, and a blur by depth while
  something moves. At rest up to 64 pictures are added up, each with another point on
  the lens, the lamp and the pixel. Then drawing stops.
- Slow machines get fewer pixels (down to half) and coarser meshes while moving.
- A lost graphics context is rebuilt. Without WebGL2 or float targets the page shows the
  plain tile.

## Decisions

- Panel tabs: Skin (everything of the tile, open first), Scene (the place, 41 settings,
  only those that act), About.
- The address holds everything: tile settings as before, `place=`, `w.*`, `cam=`,
  `shot=`, `still=1`, `look=tile`. `?plain`, `?bare`, `?still`, `?view=` and `?tile=`
  open the plain tile.
- A cushion is flat, so relief and gloss of the tile are printed as shade.
- Wide belly scales are added under a body when the tile has none.
- The body slides for ever along its own track and shows no head.

## Set by eye

Clouding, crumpling and transparency of the old skin, drops, the meal, leather, inks. The
ridges on the scales are drawn far too coarse, so that their sheen can be seen.
