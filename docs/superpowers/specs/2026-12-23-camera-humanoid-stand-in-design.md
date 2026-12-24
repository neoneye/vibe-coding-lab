# Camera Humanoid: a lit robot and a drawn stand-in

The page mounts a webcam face on a parametric robot that copies the head and arms. This note covers the lit places
and the drawn face that shows everything before a camera is used.

## Rules
- The camera is asked for only by a click on "Use my camera". Tracks are stopped with "Stop the camera".
- How a camera face (or a saved one) looks on the mask is fixed. The robot, place, light and drawn faces may change.
- Tests and pictures use drawn faces only. A drawn picture as a canvas stream plays the camera in tests.

## Drawn stand-in (`ACT` in the shared code, `DRAW` on the page)
- Seven painted faces, five expressions besides the pose's own, a sitting of eight poses that move and then hold still, so the still
  picture can settle and the graphics card rests.
- It gives the same input as the trackers: a head frame of three axes and 33 body points. Both take the same way
  through `headPose` and `driveBody`.
- With "Painted" chosen and the camera on, only the openness of eyes and mouth and the head and body pose are used.

## Two materials for one mask
- Camera and saved faces: the plain look's three lamps and room, fixed to the robot; the plain tone curve; then the
  inverse of the lit picture's own curve. These pixels carry alpha 0, so contact shading and glow skip them.
  Result: within about 10 of 255 of the plain look in smooth areas, and the same in all six places.
- Painted faces: an ordinary material in the light of the place, with its own coat, cracks with wear.
- The layout on the mask is `ACT.layout`, the same numbers for both looks.

## Following
- `DRV` holds the result of tracking independent of the look: weights and two directions per limb, yaw, lean.
- Lit robot: base pose, then hips on the floor (`ACT.stand`), then head and arms (`HM.reach`). A neck stops at 75°.
- Servo steps sample and hold. Other robots replay a history with a delay each.

## Links and storage
- The robot link has the same parameter table as Humanoid Creator. Face, stand-in and tracking settings are not in it;
  they stay in local storage. `?live=key:value,…` sets them for tests, `?act=2` starts the sitting at a time.

## Not real
Bone lengths are the robot's own, fingers are not followed, the profile is the mask's.
