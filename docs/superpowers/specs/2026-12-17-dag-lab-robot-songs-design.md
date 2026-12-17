# DAG LAB: three modern songs with a singing robot, and eight nodes

Asked for: three demoscene-like tracks of about four minutes, as modern synth pieces and not in the Amiga .mod style; more inventive
and better finished than the earlier ones; many synth nodes in view; drums that are not the defaults; "Vocoder. Soundbox."

"Soundbox" is read as the small synths that 4 kB intros carry their music in (SoundBox, Sonant). Original music only; no tune, text or
sample comes from a demo.

## Nodes (engine codes 41-48)

| Node | Why |
|---|---|
| Sound Box | a whole instrument in one node, so one song can be built almost entirely from it, drums included |
| Wavetable | sounds that move inside one note: talking basses, glass pads |
| Speech | the voice for the vocoder: words typed in the inspector, one per note; a small dictionary plus spelling rules, formant synthesis in Rust |
| Vocoder | carrier left, voice right; 4-32 bands |
| Grains | turns the vocoded voice into a choir; freeze |
| Pump | ducking without wiring a kick to a compressor |
| Squash | three bands, compressed up and down |
| Sweep | one knob from low-pass to high-pass, for transitions |

- A Mod File has up to 16 tracks (was 8) and 48 usable columns. Songs with 8 tracks or fewer are saved and sound as before.
- Nodes with a rhythm (Sound Box, Wavetable, Pump, Space) take the tempo of the song. Their Tempo knob counts only without one.
- The words travel with the patch as `text` on the node. Effect 9 in a Speech track picks a word, so a pattern can be edited without
  moving every word after it.

## Songs

| Song | Tempo | Key | Positions | Nodes | Moving knobs | Idea |
|---|---|---|---|---|---|---|
| No Wires | 120, swing 13:11 | F minor, then G minor | 30 | 90 | 127 | the robot calls in the instruments and sings about the page itself |
| 4096 | 128 | B minor, then D minor | 32 | 90 | 169 | powers of two: ruler sequence as hook and arpeggio, Thue-Morse rhythm, a countdown that halves while the roll doubles |
| Particle Choir | 172 | D minor, F major, G major | 43 | 96 | 156 | one word turns into a crowd; half-time first, then drum and bass |

All three last 240 seconds.

## How they were checked

Without ears, so by measuring. Each song was rendered whole and by desk channel:

- loudness per position, so that builds rise, breakdowns drop and the last chorus is the loudest (-11.7 to -12.1 LUFS for the whole song, peak -1 dB);
- the voice against the rest of the mix in the bands where words are understood;
- semitone clashes between parts that sound together, after which the chords were revoiced;
- clicks, spectrum against the earlier songs, stereo width, and CPU: 26 to 31 % of real time on the machine it was written on, twice Kilobyte Cathedral.

Whether they are good music is for a listener to say.

`test.mjs` plays each song through. The page's own tests check that every moved knob exists, that every knob of the new nodes moves in some song
(with a short list of exceptions), and that a song survives being saved.
