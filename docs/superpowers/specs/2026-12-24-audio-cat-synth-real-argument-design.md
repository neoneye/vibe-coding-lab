# Cat Synth: two cats having an argument

The page is for one thing: to hear two cats argue. The picture, coats, neighbours and weather serve that.

## Voices

- Each call is calculated sample by sample in `renderCall`: a pulse per beat of the vocal folds (with uneven, doubled
  or lost beats when rough), five resonances that follow the mouth, and breath. Hiss and spit are breath alone.
- `makeCall` sets length, pitch, mouth and roughness. Lengths and pitches stay within the ranges in Schötz (2015), a
  study of 468 calls between four cats; `test.mjs` checks this. Throat resonances, roughness and loudness are guesses.
- In that study hisses average 0.70 s with a spectral centre of 1105 Hz, spits 0.54 s and 2006 Hz. Here a spit is
  brighter than a hiss too, but less so (about 1600 against 1200 Hz).
- The first simple oscillator voices are kept under "Voices: Simple tones", with an evening of that name.

## The quarrel

- `Quarrel` decides call by call who is next, with what and when. Tension rises with Aggression and Escalation.
- Cats talk over each other, answer a howl near its pitch, and often go on without waiting for a reply.
- If both are cross, it comes to two or three seconds of fight, one hiss from the winner, and muttering.
- Howls are the most common call (46 % against 49 % in the study), then howls that sink into growls (24 % against 25 %).
- The subtitles are invented: six subjects of ten lines each, and asides for hisses, growls and the fight.

## Checks

Measured and looked at as spectrograms; nobody had listened to it when it was published.
