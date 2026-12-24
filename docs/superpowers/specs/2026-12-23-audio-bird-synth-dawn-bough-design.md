# Bird Synth: two birds on a bough at dawn

A birdsong synthesizer. Two birds sit on a misty bough, sing and answer each other, and the
song hangs in the air as a line.

## Parts

- `shared-code` holds `BirdCore` (voices, phrases, timeline, sound graph, share link) and
  `BirdForm` (species, body, feathers, feet). Neither needs a browser; `test.mjs` runs both.
- `DawnView` draws with WebGL 2, without a library.
- The page script connects the controls, the audio and the birds' movements.

## Sound

- A phrase is a list of notes (pitch 0..1, length, glide). `timeline` turns it into times and
  frequencies; the sound, the line and the bill all read that one list.
- Added stages (overtone, trill, second voice, breath, distance, echo, stereo) create no audio
  nodes at their neutral setting. The digests in `test.mjs` guard the four first voices.
- A slider holds only its own steps, so a preset must lie on them; the tests check that.
- Nothing sounds, and no audio context exists, before the first click.

## Birds

- The body is a smooth union of ellipsoids sampled to a mesh; feathers are instanced curved
  blades laid along the body. Skin weights move head, jaw, tail and throat.
- Marks, proportions and feet follow published descriptions: three toes forward and one back,
  two and two for the cuckoo. The Beeper is invented and so is any bird with a plumage number.
- The bill opens with loudness. In real songbirds it mostly shapes the overtones.

## The line

- Time runs away from the bill, height is the logarithm of frequency, thickness is loudness.
  Five materials: light, breath, ink, dewdrops, silk.

## Picture

- Shadow map, four-sample antialiasing, a far tree drawn at half size and blurred, sun shafts,
  bloom. Resolution follows the frame rate, down to half.
- The free area between the panels is given in page pixels and converted to canvas pixels
  before the camera uses it. Mist is measured from the subject, not from the camera, so a
  narrow window does not bury the birds.
- The turntable is off until asked for. V shows a plain page with every sound control, which
  is also what a browser without WebGL 2 gets.

## Guessed

Pitches and rhythms imitate each species by ear. Colours and proportions are made by hand, not
measured. The translations are jokes on the two usual subjects of song: territory and mates.
