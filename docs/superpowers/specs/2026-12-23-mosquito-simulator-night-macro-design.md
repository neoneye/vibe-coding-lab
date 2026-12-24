# Mosquito simulator: a lit night, from the room to the needle

## Goal
Show the same night the model computes as a place one can look into: a bedroom, a sleeper with real skin, an
insect with scales and compound eyes, and the invisible signals she follows. It stays a simulator. No score, no
male to play, blood type off by default.

## One model, two pictures
`MosquitoSim` in the shared-code block decides everything. The night picture and the plain drawing both read the
same `world` and never write to it. `V` switches. If the browser has no float render targets, or `?fallback=1`,
only the plain drawing is offered and its controls stay.

New in the model, all neutral by default so a seed gives the same night: bed net (none, whole, torn), feet out of
the covers, long loose sleeves, arm hair, light sleeper, loudness of her whine.

## The night picture
- Head, arms, feet and pyjamas are distance fields meshed with surface nets; anchors on the skin are found by
  walking down the same fields, so the needle and four feet land on the drawn surface.
- Skin relief is a tile baked on the graphics card and laid from three sides. Hair is ribbons.
- She is 5 mm long up close and drawn larger from afar (the scale bar says how much).
- Two directional lights, window and hall, with shadow frames that shrink with the view.
- Breath and skin odour are Gaussian puffs with an exact integral along each line of sight; the wisps are drawn.
- "Under skin" cuts the skin at the bite. "Her eyes" is a coarse hexagonal picture.
- "Film" chooses the camera by what she does, in turns of 6 to 12 seconds, with slow moves. A drag or the wheel
  takes the camera over. With prefers-reduced-motion it only cuts, and shows a flight from a fixed place.

## The first minute
The page opens on night 332, seconds before a bite that ends with a full belly: half a minute of close-up at 4x,
the needle out, a heavy flight to the window sill, then the itch. `fullMeal` in the shared code tries the night in
the visitor's own browser first, because rounding may differ, and falls back to other nights. Afterwards "Your
night" follows, if nobody has touched the camera. Only the speed of the clock is changed, never the model. In Film
the clock waits a few seconds before it skips a quiet stretch.

## Honest limits
Thresholds, waking, net, sleeve and hair effects are tuned by hand. Species change only her looks. The section,
the colours of the air and her view are illustrations. The page says so under "What is real here".

## Performance
Lights are never switched on or off, only dimmed: a changed number of lights makes three.js rebuild every shader.
The render scale drops to 0.5 at the lowest and climbs back.

## Tests
`node mosquito-simulator/test.mjs` covers the model, including the net, sleeves, feet, hair, whine and the full meal.
