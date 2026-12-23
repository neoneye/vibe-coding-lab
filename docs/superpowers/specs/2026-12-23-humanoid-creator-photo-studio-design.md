# Humanoid creator: photo studio and places

The page draws a parametric robot figure from 114 numbers. It has two looks. The **studio look** builds
detailed shells and machinery and photographs them in a place. The **plain look** draws simple shapes on a
backdrop. `V` switches between them, and a browser without float render targets gets the plain look only.

## Figure

- `HM` in the shared code holds the parameters, the body dimensions, the poses, the serial number and the
  catalogue text. It is tested by `node humanoid-creator/test.mjs`.
- A link holds one byte per parameter. **Add parameters last.** A shorter link gets the default for the rest.
- `buildRobot(P, q)` collects geometry per joint and per material, so a figure is about ninety meshes.
  `q` below 1 builds with fewer facets: for company, for the background, and while a slider is dragged.
- Shell panels are sheets with a real thickness and rounded edges. Behind them are ribs, a tank, pumps, pistons
  and cables, which show when the shell is see-through, pulled apart or missing.
- Legs and reaching arms use two-bone reach, so feet stay on the floor and bones keep their length.
- Materials are kept while only shapes change. Making them again takes three times as long as the geometry.

## Picture

- Floor mirror, scene, contact shadow, bloom, tone curve. The reflections on the robot come from a cube picture
  of the place itself, lamps included.
- When nothing moves, 44 exposures are averaged with the lamp, the lens and the pixel grid moved a little. That
  gives soft shadows, smooth edges and lens blur. Then drawing stops.
- In motion one exposure is drawn, at a lower resolution if frames are late. It never rises during a gesture.
- Dragging turns the robot on its spot and moves the camera only part of the way (`cameraShare`), so the camera
  cannot end up behind a wall or the paper. The salt flat has no walls and lets it walk all the way round.
- Nothing turns by itself. Movement and the turntable are choices, and both are off at the start.

## Decisions

- Six places: photo studio, assembly line, neon rain, showroom, returns depot, salt flat.
- The chest is one broad armour plate at every setting. The figure stays a machine with adult proportions.
- A stiff skirt is cut short in poses where the legs swing.
- "Random · all" leaves pose, place, light and the inside alone. "Surprise me" changes pose, place and light.
- The GLB has named joints, plain materials without the shader finishes, and the current movement as a clip.

## Invented

The robots, their numbers and the catalogue text. The weight is a guess from the volume. Nothing is computed
about strength or balance.
