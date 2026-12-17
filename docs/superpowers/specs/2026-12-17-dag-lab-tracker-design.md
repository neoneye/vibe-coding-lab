# DAG LAB tracker: design

**Asked for:** a tracker like .mod/.xm with 4-8 tracks, where a track calls a node in the graph instead of playing a
sample; maybe a "mod file" node with outputs tracks and samples, and a "get sample" node; three demo projects:
percussion, synth, synth + percussion.

Built while the owner was away, so the choices below were made without asking.

## Approaches considered

1. **A Mod File node with typed outputs (used).** Tracks and Samples come out as their own kinds; Get Track and Get
   Sample pick from them. Follows the request, and any existing node can play a track.
2. A tracker node with 4-8 x (pitch, gate, velocity) audio outputs. No new kinds, but up to 24 outputs to pick from and
   no place for samples.
3. A track names its target node directly. Less to place on the grid, but a second, hidden kind of wiring.

## Nodes

- **Mod File**: the song and the player. One engine voice per track (pitch, gate, velocity, instrument).
- **Get Track**: track, number of tracks (n tracks = n voices, so chords work), instrument filter, transpose. Output A is
  a Note (pitch + gate + velocity in one link), B-D are the parts as plain signals.
- **Get Sample**: picks one sample, or "by the note". Exists only in the page: the encoder folds it into the Sampler.
- **Sampler** and **Drum Voice** (one voice of the Drum Machine).
- Keyboard and Step Sequencer got a Note output too (appended last, so saved picks keep their meaning).

## Choices

- **.mod is read, .xm is not.** .mod is small and fits (notes, volume, loops). .xm needs envelopes, key maps and more
  channels than the 8 tracks here.
- The editor is a dock under the grid, so the graph and the pattern are visible together.
- "Reset patch" became a Projects menu, as there was no place to choose a project.
- A typed note sounds through whatever its track feeds. If the audio is off it starts with the song stopped.
- Songs go to the engine as a whole on every edit, apart from the graph; samples separately, only when they change.
- Old patches are unchanged: checked by rendering five of them in the old and new page (identical samples).

## Known limits

- A one-voice chain next to a chord in the same Mixer plays once per voice (as before); the demos merge chords in a
  Compressor first.
- Slides are in 1/16 semitones a tick, so slides of imported files are only right around C-4.
- Panning effects do nothing, as DAG LAB is mono.
