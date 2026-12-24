# Antikythera mechanism: the machine in bronze

**Goal:** show the mechanism as an object of metal that works, not only as
diagrams. The engine, tooth counts, sources and explanations stay.

**The picture.** One stage fills the first screen: the machine in three.js, with
its own camera, light and controls. Below it are the flat dials, the notes and
the verdict. `V` gives the drawn dials with the plain 3D gearing, which is also
what a browser without WebGL 2 or float targets gets.

**What is real.** Tooth counts and pitch radii come from the sources. The arbors
are placed by a search: meshing wheels stand exactly their two radii apart, the
back dials sit on the middle line, no two wheels on one level overlap. Teeth
start in gaps. Pins, slots and followers move by the geometry that also gives the
readings. Found wheels are greener than rebuilt ones.

**What is guessed, and said so on the page.** The order of the wheels from front
to back, the crank handle, the case, the rods, every place it stands in.

**Places.** Workshop, terrace, sea bed, museum, X-rays. Ten stops set the view,
the parts and the light for one subject each.

**Errors.** "Off centre" gives every wheel a sine error with its own phase.
"Play in teeth" holds the driven wheel until the play is taken up, so it shows
only when the crank is turned back. Both are off at first.

**Rendering.** Half-float target with 4x MSAA, bloom, depth of field at half
size, own tone curve. The metal is one shader on object coordinates: patina,
wear, file marks, and engraving read from a canvas that holds the cut depth.
- Turned metal throws light back in a fan. The shader bends the normal round the
  grooves of a wheel, so each disc shows bright and dark sectors. It needs a dark
  room with a few narrow bright panels to reflect; even light looks like cardboard.
- A half-size pass darkens the gaps between the wheels.
- The names on the sky ring show only when the dial is seen from in front. From the
  side they would hang over the wheels.
- Depth of field takes the nearest depth of its neighbours and weights bright
  pixels down. Without that, bright teeth leave dotted rings.
- Resolution falls under load while something moves and is full at rest. The
  flame and the fish stop after 45 seconds without a visitor's hand.

**Corrected on the way.** The Games dial is right of the middle and the Callippic
dial left. The eclipse letters start from the mean phase of the Moon at
calibration. The drawn crank can be taken exactly at the top.
