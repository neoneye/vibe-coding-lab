# Richardson's Forecast Factory: design

**Intent.** `forecast-factory/index.html`: the hall Lewis Fry Richardson imagined in 1922, in
which 64,000 people work out the weather of the globe, and his one real trial, the forecast
for 20 May 1910 that went wrong by 145 hPa. The visitor sees the hall at work and then finds
out why the trial failed. Not a game.

**Four rooms.**
1. *The hall.* 40 rings, exactly 2,000 columns of air, 32 people to each. A team may start a
   step only when the numbers of all its neighbours have come over. Rosy and blue beams, night
   signs, a team that falls asleep. Below it his sum of people: 32 × 2,000 = 64,000, and
   204,800 for the grid he describes.
2. *One desk.* His twenty winds, a form that is filled in line by line, the hay and the coal.
3. *What went wrong.* Europe as a relief of pressure, and two curves: winds as they were, and
   smoothed in time first. Misfit, time step and length of the smoothing can be changed.
4. *The grounds.* Offices, research house with the bowl, fields, lake, mountains.

**The sums** (`shared-code`, no browser).
- `pressureForm`: the flow into one column in five strata, from the printed table. Gives
  145.7 hPa, each stratum within 0.25 hPa of Lynch's table.
- `EuropeLab`: linear shallow water on Richardson's chequerboard, leapfrog, and a digital
  filter (Lanczos window, six hours) run forward and backward. Longest step about 7 minutes.
- `Globe` and `Air`: nonlinear shallow water on the rings of the hall, tried on the standard
  steady flow. Holds up to 20 minutes, breaks at 25 to 30.
- `Hall`: teams that wait for each other. The numbers are bit for bit those of a hall in step.

**Sourced and guessed.** The plan of the hall, the people, the beams and the grounds follow
his text. The nine wind points and nine pressure points are his. Everything further out in
room 3 is invented: a smooth pattern and errors of the same size. So the first slope is his,
and the shape of the wiggle is an example. After smoothing it gives about +7 hPa in six hours,
where Lynch, with real observations and five strata, got −3. The size of the hall, velvet,
lamps, and how much a beam helps are ours, and so is the weather in the hall. The eddies in the
bowl are drawn by a rule and not simulated. The page says all this.

**Picture.** One three.js renderer, four scenes, no image files. People are instanced and
bent in the shader; far away each is a point of light. The coast is a distance field, so that
the gilded line stays sharp close by. `V` shows a flat map, form, chart and plan.

**Traps.**
- The divergence and the gradient on the rings must belong together. Fitting each by itself
  blew up after some 200 steps; taking one as the plain transpose of the other was wrong at
  the rings where the number of boxes changes. The wall vectors are adjusted to satisfy both.
- Pressure goes into the texture as its difference from 1010 hPa. As a half float, 1013 has
  steps of half a hectopascal, and the isobars turn into stairs.
- The labels over the picture are written only when they move. Reading `offsetWidth` in every
  frame took Firefox from about 100 frames a second to 30 or 40.
- `#include` in a shader must start its line, or three.js leaves it as it is.
