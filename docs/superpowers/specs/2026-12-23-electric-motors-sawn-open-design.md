# Electric motors: six motors sawn open

The six benches as real objects on a workbench, driven by the same simulation as the
cross-sections, scopes and torque curves below them. Single page, raw WebGL 2, no libraries.

## Structure

- The opening picture has all six motors running. Every bench has its own stage above its
  drawing, readout, scope and controls. The controls of the simulation stay beside it.
- One WebGL canvas (the dock) moves to the stage that fills most of the window. The others
  keep a still copy, so only one picture is drawn at a time.
- `V`, `?look=plain` or a browser without WebGL 2 gives the drawings alone. A button brings
  the motors back.

## Picture

- Geometry is built from the parameters and rebuilt when they change. `item()` turns the
  state of a bench into currents per coil, forces, shaft angle and load position.
- The cut is a wedge: fragments inside are discarded and back faces are shaded as the cut
  surface. Laminations, wire, enamel and wood are made in the shader.
- The room is one shader function, used as background and, blurred, as reflections. It is
  drawn at half size when the background is out of focus.
- The load has its own turning group, so it stays behind when the rotor is pulled out.
- Shadow map and mirror image are redrawn on alternate frames, and both in a still.
- Automatic detail: at most 2.4 million pixels, fewer when frames take over 21 ms.

## Field

- Vector potential on a polar grid, iron with high fixed permeability. The matrix changes only
  with the geometry: one Cholesky factorisation, then one back-substitution per frame.
  The reluctance rotor is factored again as it turns, on a coarser grid.
- Lines are contours, so each carries the same flux. The scale is set by eye. The torque
  comes from the circuit equations and never from this picture.

## Simulation

- Loads: wheel, bucket lift, drill and grinder beside brake, eddy disc and fan. Drill and
  grinder depend on the angle; the torque curves use their mean.
- Heat runs on its own clock. During a fast change of speed it keeps to motor time, or a
  start of half a second, shown for half a minute, would cook the windings.
- The synchronous model has no winding resistance: no switch for hot copper there.

## Honesty

- Sparks, smoke, chips and the glow are for the eye. Thermal constants are guesses. The
  motors are drawn from general knowledge, not from a particular product. The page says so.
