# Say: a computer that talks through a cut-open head

## Goal
Type a sentence and see how a formant synthesizer makes it: an old computer on a desk, and beside it a head cut down the middle whose jaw, lips, tongue and soft palate follow every speech sound. Silent until the first click; before that it rehearses without sound.

## The voice is untouchable
- sam-js 0.3.1 from the CDN, then a one-pole 4 kHz low-pass. With all treatments at zero the samples are bit-identical to that pipeline; `test.mjs` holds SHA-256 digests for 7 presets x 10 phrases.
- Treatments (tone, vibrato, more voices, worn samples, echo, room) act on the finished samples. SAVE writes the treated sound.
- sam-js has no licence text, so it is loaded and not embedded.

## From sound to mouth
- Phoneme string from the library; the end of each sound is measured by rendering growing prefixes (~50-180 ms per sentence, in slices).
- A table of poses (jaw, lips, tongue, soft palate, voice, noise) per sound, glides for diphthongs, blended over time. The poses are hand-set from general phonetics.
- Formants: linear prediction (order 18) on the samples at half rate. Light bands show the pressure swing in a 17 cm tube, closed at the folds and open at the lips.

## Picture
- three.js, WebGL 2. The cut face is one quad: outlines are painted by the graphics card into distance textures (still parts once, moving parts each frame) and shaded in the fragment shader.
- The outside is a surface-net mesh of z^2 = Q(x, y), with Q a soap film over the profile. The far half is solid, the near half glass. JavaScript and the vertex shader share the jaw and lip movement.
- The tube is a 480 x 360 canvas behind a curved screen shader. Desk mirror, bloom, five times of day.
- Automatic resolution between 0.5 and 1, never raised in a drag; about 30 pictures a second while nobody talks.

## Controls
Say (text, preset, four knobs, phrases), Voice (treatments), Sounds (36 sounds, vowel chart), Desk (picture), About. `V` or the right gadget shows the plain window; it is also the fallback without WebGL 2 or three.js.

## Honesty
The page says that this is SAM and not the Amiga's own narrator.device, that the mouth is set by hand, and that the tube model is only a guide.
