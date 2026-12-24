# AI survival: threads of light

Date: 2026-12-23. Folder: `ai-survival/`.

## Idea

A survival curve is a pile of lifelines. The stage shows every AI as a thread of light that runs
from its release to its end. Stacked by lifespan, the ends of the threads are the curve. A gate
stands at the chosen month: the pile that still reaches it is as high as the number beside it.

## What is exact

- Lifespans and Risk over time: the 120 simulated records themselves. When a record is censored
  its share passes equally to those still watched (Efron's reading of Kaplan-Meier), so the pile
  has the height of the estimate in every month.
- Risk over time: one brick per event, height 100 / system-months of its interval.
- What-if views: 100 threads, thread r ends where the curve falls to (r + 1/2) / 100. The number
  still running is the rounded number of the sentence.
- Details are drawn by chance given that end, at the rates of the model: when each copy is lost,
  shared strikes, failed attempts, moves out of a rule's reach, which rival is lost to sabotage.
  `test.mjs` checks their averages against the model. "Other luck" changes only these.
- Lights on the far wall: one for each copy held or running elsewhere. In the first two views,
  weights that still exist though nobody uses the model.

`test.mjs` also compares the model with written-down results for the first group (seed 921) and
many settings.

## What is decoration

Hall, night shore, reflections, haze, pulses along running threads, falling sparks. Copies exist
from the first day in the model; the picture fans them out over the first months.

## Tone

Sober. No alarm, no faces, no sound. The page says next to the picture that the numbers are invented.

## Page

- The stage holds the elements of the page (tabs, introduction, controls, results); `V` or the
  button puts them back where the light page has them. Chart, lessons and sources follow below.
- Without WebGL 2 the page is the light one. A lost context falls back to it until it returns.
- A link can carry the settings: `#agent&t=36&resist=75`. `?look=plain` opens the light page.

## Rendering

Raw WebGL 2: instanced ribbons bent in the vertex shader, a mirrored pass for the floor, room and
haze from 15 lights placed along the curves, halo, tone curve. At rest 30 pictures a second for the
pulses, none when the pulses are off. The resolution drops to 55 % at most while frames come late.
