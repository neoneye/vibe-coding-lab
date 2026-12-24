# Camera head scanner: the carving studio

The page scans a head or a body from two turns in front of a webcam. The studio shows how that works while it
happens, and lets everything be tried without a camera.

## Rules
- A scan of a person is a plain record of what the camera saw. No control changes a face or adds detail. Smoothing can
  only be lowered. The looks are neutral ways to see a shape.
- The page opens on a stand-in. The camera is asked for only by its button. Pictures stay in the page's memory;
  only settings are stored.

## Stand-ins
Phrenology head, skull, tin robot, coloured test head; artist's manikin and coloured test figure. The modelled ones are
distance fields, meshed in the page. Because the true shape is known, the scan can be compared with it ("shape off").
They are photographed by a virtual camera and go through the same tracker, carving and texturing as a person. The angle
errors, fidgeting and bad outlines are invented disturbances, not measured from real cameras.

## While scanning
A coarse block (56 voxels high) loses the voxels that a silhouette does not cover, and takes colours from the photos.
It is an illustration beside the real calculation: the model is built afterwards from all photos at full resolution,
where a voxel goes only when more photos than the ignored votes see background there. For stand-ins the block starts
narrower than the crop, so that it does not hide the stage.

## The result
Photos, texture (plain, lit), vertex colours, clay, points, voxels, wire, slices, depth lines, how much each part was
seen, and distance from the original (stand-ins only). The photos can stand in a ring where they were taken.
Silhouettes cannot show hollows: eye sockets and the inside of an ear come out filled.

## Drawing
three.js, with a mirrored floor, bloom and automatic resolution (0.5 to 1). Frames are drawn only when something changes.
Photos of the stand-in are read back asynchronously; building runs in a worker made from the page's own code, or on the
page when workers are refused. `V` is the plain view. Without WebGL 2 the coloured test head is drawn in 2D and the
result is a turnable set of photos.

`?standin=`, `?look=`, `?mode=body`, `?demo=fast`, `?nogl` and `?noworker` select a state for testing.
