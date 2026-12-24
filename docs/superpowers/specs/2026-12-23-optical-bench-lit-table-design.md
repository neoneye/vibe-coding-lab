# Optical bench: a lit table in a dark room

The bench is a two-dimensional spectral ray tracer seen from above. The rays are the
experiment; this note is about the picture round them and the parts and set-ups on it.

## What must stay

- The view opens from straight above. Leaning back ("From a chair", `L`) is a choice, and
  nothing turns by itself unless a part is given a motor.
- The tracer is untouched by the picture. Haze, table, mounts, dust and reflections never
  bend a ray. The parts of the first bench give the same numbers for the same random draws.
- `V` switches to the plain drawing. Without WebGL 2 or float targets the plain drawing is
  all there is, and the controls for the room are hidden. `?cpu`, `?nolit` and `?plain`
  force these states; `?scene=id` opens a scene.
- Links made with only parts and a view in them still open.

## How the picture is made

- Rays add XYZ colour along their path into a float texture, through the same camera matrix
  as the table, so no layer needs a flip in y.
- The light is blurred in steps. The blurred copies give the glow, the light on the table
  and what the glass reflects.
- Table and parts are meshes built from the same outlines the tracer uses. They are drawn
  72 times with small shifts and averaged, which gives soft shadows and smooth edges. Red,
  green and blue take turns with their own index in the glass.
- A screen is a white card leaning away from the light. Its colours are the traced ones; the
  height of the spot is invented.
- Slow light stores the travel time along every piece of a ray, with the group index in
  glass, and draws only the piece inside the flash.

## Choices

- A bench with more than six lamps shares the rays of six, so that it still moves.
- Materials are only those whose numbers could be checked. Zirconia was left out.
- Idealised: matching oil equals BK7 exactly, filters lose nothing, a dichroic mirror does
  not depend on the angle.
- While the graphics card refuses a canvas, the page asks again after 0.7 s. After a lost
  context it reloads, and the address holds the scene.

## Traps

- A part without its size in the height table gave NaN corners and was simply not drawn.
  The page's own `?selftest` checks every shape for this.
- History is written on a timer, so it must wait until a drag is over, or a slow drag
  becomes several undo steps.
- The side on which light meets a screen is negative when it comes from the front.
