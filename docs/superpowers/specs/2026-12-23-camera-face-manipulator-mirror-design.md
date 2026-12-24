# Camera Face Manipulator: a mirror with someone in it

## What it is
A lamplit dressing-room mirror. In it sits a drawn figure on which every effect can be tried; a
button puts the visitor's own camera picture there instead. Two panels hold the controls.

## Limits
- The page opens without asking for the camera and without fetching anything.
- The effects on a camera picture are a fixed set. New work goes into the room, the drawn figures
  and ready-made settings ("acts") of the existing controls, not into new or more lifelike ways
  of changing a real face.
- The room never touches a camera picture: the picture is a canvas of its own on top of the room,
  and the old-glass layer is switched off while the camera is on.
- The opening act belongs to the figure. A visitor who has not chosen an act or effect sees their
  plain camera picture first; back at the figure its act returns. `ownEffects` in the saved
  settings tells the two apart. A shared link does not count as the visitor's choice.
- Tests and pictures use the drawn figures only. The camera path is tested with a fake camera
  that shows a still of the drawn doll.

## Parts
- `shared-code`: measures of the figures, lid and mouth curves, face mesh, acting, bulbs, rooms,
  acts, links. Tested by `node camera-face-manipulator/test.mjs`.
- Figure shader: a ray-marched head per kind. It uses the same lid and mouth curves as the script,
  so the effects know where the features are without a detector. The depth of each mesh point is
  read back once from the same surface.
- The mesh uses MediaPipe's point numbers for the named points and its own triangles (Delaunay,
  holes at eyes and mouth). `TRIS` and `OVAL` are swapped when the source changes, and drops and
  splatter are cleared, since they are stored per triangle.
- Room shader: each group of lamps (bulbs, candle, colour behind, the dying bulb) builds up in a
  picture of its own over 44 samples, and a small shader mixes them live. Brightness, warmth and
  flicker cost nothing; wall, frame, dead bulbs and window size start the samples again.
  The light settles in tiles, more per frame when there is time; tiles behind the picture are
  skipped, tiles behind the panels get 8 samples.
- The figure moves at 30 pictures a second (60 while it follows the pointer or eyes explode) and
  the room is drawn in the frames between. The shader behind the figure lowers its resolution on
  a slow machine. The picture is 960 x 720, or 640 x 480 while a cut-out head moves; saved and
  still pictures are full size.
- Sizes in the effects that are in pixels are multiplied by `px`, which is 1 for a camera.

## Fallbacks
Without WebGL 2: the ink drawing (2D canvas) on the plain page. `V` switches between room and
plain page. With Movement at 0 and no moving effect nothing is drawn.

## Guessed
Everything about the figures, the light and the liquid is tuned by eye.
