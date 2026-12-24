# Bird Synth: talk with the birds

Purpose: a person whistles, hums, draws or presses keys, and a bird on the bough answers in
the voice of its species, at once and visibly. The scene (bough, birds, line in the air) stays.

## Voices (`BirdVoices`)
- A song is a list of notes: frequency curve (Hz, smooth on a log scale), loudness curve,
  weak overtones, breath. Each species has rules for syllables, order, trill rates, number of
  song types, pauses, a short call and an alarm. `bird` picks the individual, `rnd` the
  rendition; the same numbers give the same song, so a link brings it back (`take`).
- `render` turns it into samples; nothing is recorded or copied. `woodland` is the impulse
  response: ISO 9613 air loss plus a share for leaves, scattered early returns, short tail.
- Sourced: pitch ranges and timing of most species. Estimated: wren and blue tit pitches,
  chiffchaff rate and length, note lengths of pigeon and owl, overtones, breath, syllables.
  The page lists both.
- The oscillator voices stay as "Simple tones". Links of version 1 open with them; new links
  are version 2. The Beeper only has simple tones.

## Ear (`BirdEar`)
- Frames of 10 ms. Whistles: one narrow FFT line above the room noise of its own bin. Voices:
  normalised autocorrelation, 75 to 1000 Hz. A note splits on a leap or a dip in loudness.
- A phrase ends after 0.45 s of silence (adjustable); a sudden broad noise is a bang.
- Half duplex: while a bird sounds, `learn` takes everything for room noise, so neither the
  bird nor its dying echo is heard as the person. With headphones the ear stays open.
- Microphone after a click only, with echo cancelling, noise suppression and gain control off.
  AudioWorklet, or a ScriptProcessor when the page is opened from disk. Off when hidden.

## Answers (`BirdTalk`)
- The phrase moves by whole octaves into the range of the species, and is squeezed only if it
  spans more than the bird can sing. Freedom: repeats you, answers half in its own way (its
  ending, or the phrase again and again), or sings its own nearest song.
- Mood: new phrases excite (sooner answers), repeats bore, a bang startles, silence tires.
  Song matching, pitch matching and habituation come from studies; singing the person's own
  notes, and the numbers of the mood, are inventions, and the page says so.

## Page
- Two big buttons: talk, let it sing. A box to draw in shows both lines on one pitch scale.
  All sound and scenery controls sit behind "Sound and scenery" (key S), or on the plain page.
- "Call outside": one clean species with its pauses, stops by itself, with a note on disturbance.
- Pitch scale in the air spans the range of the species and the person's line.

## Tests
`test.mjs` checks the voices against the published numbers, the ear on whistles, hums, speech
and noise at three sample rates, the round trip (whistle, ear, answer, ear), and the mood.
