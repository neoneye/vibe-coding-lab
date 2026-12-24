# Camera pose estimation: a stand-in on a stage

## Goal
A visitor can see and try how a pose gets its name without switching on a camera. A jointed
figure on a lit stage plays the person; camera and video file are one click away.

## Decisions
- The page opens on the stand-in and never asks for the camera by itself. The network (MediaPipe
  Pose Landmarker) loads only for camera, video file or "Let the network look".
- A person's picture is shown unaltered. Drawings (lines, glow, ink, stars) go over it, and the
  drawn figure copies the pose beside it. "Save image" never contains the camera picture.
- The pose rules (joint angles, fixed order of questions) are the core and stay simple. `explain`
  lists the same questions with their live values; a test holds it to the classifier's answer.
- Seven figure styles: wood, bronze, porcelain, neon, ink, stars, and the 1883 suit of Marey.
  Three places: theatre, rehearsal room, gymnasium. `V` shows the plain stick figure.
- Joints can be dragged. The pose goes into the link.
- The trainer tells what to change and waits. There is no score.
- Nothing turns by itself; the turntable is a switch.

## Structure
- `shared-code`: `PoseLogic` (landmarks to angles to name) and `PoseLogic.Stage` (movement, solid
  skeleton, posing by hand, links, tips, trainer, point errors). No browser needed; `test.mjs`.
- WebGL2 renderer without libraries: three spotlights with shadow maps, haze, floor reflection,
  bloom. Ink and stars are one full-screen shader. Without WebGL2 the plain figure is shown.
- Resolution adapts between half and full; a paused stage draws nothing.

## Sourced, simplified, guessed
- Sourced: two networks, 33 points, metres from the middle of the hips (Google's guide); Marey's
  black suit with bright lines.
- Simplified: the figure's movement is a blend between poses, not muscles; the ribbon follows the
  stick's path and is not a cloth simulation.
- Guessed: the limits of the pose rules and the trainer's tolerances. Set on synthetic poses, not
  tested on real people.

## Known limits
- The network was trained on people. On the faceless doll it can swap left and right, or see its
  back; "Paint a face on" helps. The page says so.
