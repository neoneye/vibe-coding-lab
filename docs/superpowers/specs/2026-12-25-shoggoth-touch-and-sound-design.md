# Shoggoth: touch and sound

Goal: a richer voice, and a creature that answers in a surprising way, seen and heard, when a visitor
touches an eye, a mouth or a tentacle.

## Touch

- `Shoggoth.pickPart` finds the eye, mouth, tentacle or mask a ray meets first; the body hides what is
  behind it. In the living picture the graphics card decides where eyes and mouths sit, so their places
  are read back without waiting. A guess from the processor was off by 0.4 on average and 1.3 at most.
- A click gives an answer, holding plays the part like an instrument, and dragging a tentacle pulls it.
  A drag that starts on an eye or a mouth still turns the view.
- Each kind of part has a shuffled deck (`Shoggoth.deck`): every answer once before any comes twice.

| Part | Click | Hold or drag |
| --- | --- | --- |
| Eye | all stare · pops out on a stalk · slot machine · splits into several · cries | reddens and bursts, grows back |
| Mouth | eats the pointer · talks · screams · burps on the lens · amen | sings: up and down pitch, sideways vowel, others join |
| Tentacle | slaps the glass · rolls up · wave round the body · tickled | creaks, twangs when released, comes off when pulled too far |
| Mask | squeaks, and the rest is ashamed | |
| Body | an eye opens; knock a rhythm and it knocks back | |

- Touching raises its temper, which falls again by itself. At the limit it goes dark and quiet, then
  everything opens at once. The Nerves setting says how fast; at 0 it never happens.
- Running acts write into one object, `fx`, that starts from rest every frame. Both pictures and the
  sound read it, so an act needs to be written only once.
- With reduced motion the camera doesn't shake and the light barely dims.
- No genes were added, so old links show the same creature.

## Sound

- `sound-code` renders every sound sample by sample from a name, some numbers and a seed. It runs in a
  worker, which also works from disk. Pools of ready sounds are refilled as they are used.
- Voices are pulses of air through four resonances set to vowels. Lips follow the loudness of the voice.
- Layers: voices, body, place, touch. The first three have their own sliders. Measured alone in a
  resting creature: about -30, -33 and -35 dB, with the loudest answer at -16 dB and peaks below 0.9.
- The first touch turns the sound on, unless the visitor has turned it off.

## Checked by measurement only

Loudness, clipping, spectrum, and that the same seed gives the same sound. How it sounds to a person was
not judged.
