# Cat Synth: a fence at night

Two cats argue on a fence by moonlight. Every sound is synthesised in the browser, and
the picture shows what the sound is doing.

## Sound

- Hiss, growl, yowl, spit, meow, purr, trill and chatter are built from oscillators,
  filtered noise and distortion. They are tuned by ear, not fitted to recordings.
- All chance comes from a seeded generator, so "Argument no." repeats an argument and
  the WAV export renders the same turns offline.
- `test.mjs` runs the four quarrel sounds on a recording fake audio context and compares
  digests of every node and parameter. A change of sound shows up as a failed test.
- Rasp, echo, left/right and the listening places are neutral at their defaults.
- Nothing sounds before a click. Stop fades out within 50 ms.
- Turns are scheduled by a timer and not by the animation, so a hidden tab keeps going.

## Picture

- Raw WebGL2, no libraries. Each cat is a distance field turned into a mesh at load,
  moved by 35 bones. Legs are solved so that the feet stay on the rail.
- Fur is drawn in shells; "Hair on end" lifts it, and fear or anger lifts it by itself.
- A posture per sound: arched back and flat ears for a hiss, low body for a growl.
- The washing line is the live waveform, in the colour of the cat that speaks.
- Noise adds up in the street. Windows light one by one, then something is thrown.
  It lands on or behind the fence and never hits a cat.
- The picture's resolution drops when the graphics card is slow and climbs back later.
  The page draws 30 frames a second at rest.

## Page

- Start, Stop, turns, pause, aggression, both cats' sounds and sliders are in the first
  window. Coats, night, neighbours and listening place are in panels below.
- `V` shows a plain page with the waveform and all sound controls. It is also what a
  browser without WebGL2 gets.
- Settings are kept in the browser and in the address made by "Copy link".

## Sourced and guessed

- Sourced: the kinds of calls (Schötz 2015) and the rate of purring (Sissom, Rice and
  Peters 1991; Schötz and Eklund), both read from abstracts and summaries.
- Guessed: body proportions, how far each posture goes, the neighbours' patience, and
  the size of the moon, which is several times too large.
