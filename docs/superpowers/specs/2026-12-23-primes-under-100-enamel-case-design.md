# Primes under 100: a case of enamel badges

Goal: the page teaches 25 numbers. The picture should make them easy to tell apart and pleasant to look at, and every
detail in it should say something true about the number.

## What a visitor sees

- **Chart.** A velvet case with 100 compartments. A prime is a round enamel badge, everything else a square slate with
  small badges for its prime factors. 49, 77 and 91 wear false moustaches. Pointing at a number explains it, a click
  picks it up. Beads beside the case show the same count as equal groups, or as one ring for a prime.
- **Sieve.** 2, 3, 5 and 7 can be taken out one by one. What is still standing is white, so that nothing is given away
  until 7 has been used. The moustaches fall off at 7. Buttons in the text show each claim in the case.
- **Six layouts**: rows of ten, rows 30 apart together, columns of six, spiral, by the number that catches them, and
  the box of 25.
- **Drills.** Prime or not and Factorise take place on a desk, Recite fills the box, Progress colours the case.

## Decisions

- The stage decides nothing. The page's own script holds the chart, drills and history and tells the stage what happened.
  `test.mjs` hashes everything the drill functions compute.
- In a drill the number on the desk must not hint at the answer: same white badge, same 24 rays, and hats and moustaches
  handed out by chance. The stage has a random number generator of its own and leaves `Math.random` to the drills.
- Legibility comes before gloss: reflections fade out near the digits, and the glass is darker round them.
- The plain page stays on `V`, and is what a browser without WebGL 2 shows.
- Look settings are saved apart from the drill history (`primes-under-100.look.v1`).

## Technique

- Instanced meshes with one shader. A badge and a slate are the same mesh with two profiles, so one can turn into the
  other. Digits are strokes turned into a distance field once, which gives sharp edges and raised wires at any size.
- Enamel: an engraved metal plate seen through coloured glass, metal wires, and a clear surface that mirrors the lamps.
- Moustaches are single strands. The desk mirrors by drawing the scene upside down under a thin wood layer.
- A still picture is the mean of 40 samples (edge, lamp, lens), then drawing stops. In motion one sample is drawn without
  random offset, shadows are kept while only the camera moves, and the resolution drops if frames are late.

## Sourced and invented

The story of 57 as the "Grothendieck prime" is cited from Allyn Jackson (Notices of the AMS, 2004), read through
Wikipedia, and the page says so. Badges, moustaches and remarks are invented.
