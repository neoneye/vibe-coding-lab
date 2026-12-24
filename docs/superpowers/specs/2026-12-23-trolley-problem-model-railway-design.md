# Trolley problem: a model railway at evening

**Aim.** The question is about people, so the picture shows people, at a distance that keeps it bearable: turned
wooden figures on a model railway in an attic. Dry, never cruel.

**What the picture says**
- One line comes out of a tunnel and splits into one branch for each track. Coloured bulbs mark the route the lever has set.
- The brass lever points at enamel letters. If it jams, it shakes and the route falls back to the default course.
- The seven theories sit on a bench and hold up the letter of the track they choose, or a question mark for a coin flip.
  A click on one shows its reason.
- Someone used as a means stands on a footbridge, and the trolley stops there.
- Nobody is seen being hurt. Before the trolley arrives a lantern goes out, the figure fades and the hat stays behind;
  windows in the house at the end of the line go dark. Those who live step aside.

**Rules kept**
- `Trolley` (cases, verdicts, sampling) is separate from `Stage`, which only decides how things are shown.
  `test.mjs` holds fingerprints of all verdicts and of seeded samples.
- The outcome is drawn first, then played. Animation and plain drawing tell the same result.
- Clothes are a guess from the words of a label. The page says so.

**Around the simulator**
- "Run 1,000 times" shows the spread behind one outcome.
- A strip under each moral weight shows what the theory that uses it would choose along the slider.
- A board lists all 33 cases against the seven theories, with the weights as set.
- A link carries a whole dilemma (`?s=`). `?preset`, `?choice` and `?run` work too, and `?look=plain`.

**Drawing.** Raw WebGL 2, no library. Instanced meshes made in code; one room lamp with a shadow map; all small
lamps are added into a map of the board (colour, and direction to the light), so their number hardly matters.
Then ambient occlusion, depth of field, bloom and film. Depth is stored as the distance from the focus, since half
floats are too coarse for the full distance. At rest it draws a quarter of the frames, and after a minute none.

**Fallback.** Without WebGL 2 or float targets the line drawing is used. `V` switches between the two.
