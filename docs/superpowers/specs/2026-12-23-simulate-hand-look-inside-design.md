# A hand you can look inside

`simulate-hand/index.html`: a hand with 27 joints that holds things, in five looks.

## Idea

One set of 27 joint angles drives everything. Skin, tendons, bones, robot and a plain
drawing are five pictures of the same pose, so what you learn in one holds in the next.
Grip force, contacts and slip margin come from the model, never from the picture.

## Model (in `shared-code`, tested by `test.mjs`)

- **Flesh:** a signed distance field around the skeleton, turned into a mesh once per set
  of hand proportions and skinned on the graphics card. Half-angle bones at each joint keep
  the bent fingers from collapsing.
- **Touch:** 188 sensors on the skin. A sensor inside a thing pushes back like a spring.
- **Grips:** 19 grips for 11 things. Fingertips are placed by a least-squares solver, then
  each finger is closed until the thumb carries half of the asked force and the other
  fingers share the rest.
- **Holding:** friction times grip force against weight gives the slip margin. With
  "let the hand choose" on, the hand grips a little harder than it must.
- **Tendons:** curves through pulleys. How far they slide follows from their length.

## Picture

- Own post chain: half-float target, bloom, depth blur, tone curve. Without half-float
  targets only the plain look is offered.
- Draws only when something changes. While moving, resolution drops if frames are slow and
  returns about 0.3 s after the last movement.
- Labels hide when the held thing covers what they point at.
- A soft knee on bright reflections keeps metal from flooding the bloom.

## Sourced and guessed

- Sourced, from abstracts and later papers rather than the originals: friction of
  fingertips and the usual safety margin (Johansson and Westling 1984), egg strength 32 N,
  tendon travel of the deep flexor, the families of the GRASP taxonomy.
- Guessed: skin stiffness (40 N/cm), glass strength (70 N), weights, muscle sizes. Bones
  are modelled by eye. The robot is invented.

## Left out

Torque and turning of the thing between the fingers, sweat, skin sliding over bone, and
any force that the tendons would need for the grip.
