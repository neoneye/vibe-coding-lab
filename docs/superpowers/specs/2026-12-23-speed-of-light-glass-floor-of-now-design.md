# Speed of light: the glass floor of now

The page explains the relativity of simultaneity. Its main picture is a spacetime diagram one can
stand in: a dark glass floor in space is "now", height is time, and a train runs over the floor.

## The picture
- An event that is still to come hangs over its place as a stone, sinks at one unit per unit of
  time and happens when it touches the floor. Afterwards it lies below. Its light is a ring on the
  floor, and the glass cone under the ring is the history of that ring.
- "Whose now is the floor?" changes the observer. The floor, bodies, clocks and events are computed
  for any velocity between S and M, so the change itself is a film of a Lorentz transformation.
- A tilted pane shows what the other observer calls now.
- Scenes: the three presets, Einstein's train, a lamp in the train, ladder and barn, the twins,
  a light clock, and events of one's own (drag A or B in the small diagram).

## Exact and drawn
- `SolCore` (shared block) has the arithmetic: `lorentz`, `bodyAt` (place, shortening and clock
  reading of any point of a moving body), `traveller`, `door`, `lightReach`. M passes S at
  the origin (0, 0), which keeps the formulas short.
- Height of the train and people, wheels, steam and lightning are drawn freely, and the page says so.
- "Moving observer sees" means after taking off the travel time of the light. The card says
  separately whose flash reaches the eye first, because the answer can differ.

## Drawing
- WebGL2 without a library: meshes built in code, 4x MSAA in half-float, a half-size mirror pass for
  the floor, additive glass, bloom, text from an atlas. Labels give way to more important ones.
- Things are lit by a strike only when the shell of light passes them.
- A guard lets a large area flash at most twice a second, whatever the time slider does. With
  reduced motion there is no such flash, and the film waits for Play.
- Nothing is drawn while the film is paused and the camera rests.

## Plain view
`V` or the button shows two flat canvases, scene above and diagram below. It is also the fallback
without WebGL2. Settings are kept in localStorage; "Copy link" puts them after `#`.

## Tests
`node speed-of-light/test.mjs`: presets for every slider position, the film of the plain view step
by step, bodies and clocks against the Lorentz transformation, the scenes, doors that never touch
the ladder, and the flash guard.
