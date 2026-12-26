# DAG AUDIO - Synth

A live, audio-only modular synth in the style of Werkkzeug: you build a patch by stacking nodes on a grid
instead of drawing wires, play it on the computer keyboard or put the microphone through it, and every edit
is heard immediately.

It is one self-contained `index.html` (JS + CSS + the engine as embedded WebAssembly). The DSP is our own,
written in Rust (`rust/`), compiled to wasm and run on the audio thread.

## Wiring by layout

The canvas is a 50x50 grid. A node is 1 unit tall and 3 to 40 units wide, and sits on integer coordinates.

A node's inputs are the nodes in the row directly above it whose span overlaps its own span. They fill the
node's input slots left to right in order of their x position; nodes beyond the last slot are not connected
(a red tab on the node, "no free input" in the inspector). To swap two inputs, swap the nodes above. A node
may feed several nodes below it. The layout can't make a loop, so the graph is always a DAG.

Nodes can have several outputs (A, B, C…). The node below uses output A unless you pick another one in its
inspector; a small letter tab on the lower node shows a pick other than A. Picks are kept when the nodes are
moved apart and back.

## Nodes

| Node | Inputs (left to right) | Outputs | Parameters |
|---|---|---|---|
| Keyboard | - | A Pitch (Hz), B Gate, C Velocity, D Note (per voice) | octave, glide, velocity, voices (1-8), loop (Off or one of 20 presets), tempo (40-240 BPM) |
| Oscillator | Pitch, Pitch mod | A Audio | wave (sine, saw, square, noise), duty, frequency (used when Pitch is empty, so it doubles as an LFO), octave, semitone, fine, mod depth, level |
| Microphone | - | A Audio | enabled (off by default), gain |
| Drum Machine | - | A Mix, B Kick, C Snare, D Low Tom, E Mid Tom, F High Tom, G Rimshot, H Clap, I Closed Hat, J Open Hat, K Cymbal, L Cowbell | run, model (808 or 909), tempo (40-300 BPM), shuffle, flam (0-30 ms), accent, length (1-32 steps), volume, preset; per voice tune, decay, tone, level; the pattern (see [Drum Machine](#drum-machine)) |
| Mod File | - | A Tracks, B Samples | run, tempo (32-255 BPM), speed (1-31 ticks a row), repeat (song or pattern), tracks (4-16); the song (see [Tracker](#tracker)) |
| Get Track | Tracks | A Note, B Pitch (Hz), C Gate, D Velocity, E Control (set by effect 8), F Pitch while on (Hz, 0 between notes) | track, number of tracks (the node then has one voice per track, for chords), instrument (Any, or only the notes of one), transpose |
| Get Sample | Samples | A Sample | sample (1-31, or the one each note's instrument names) |
| Sampler | Sample, Note | A Audio | play (until the note ends, or the whole sample), tune, fine, release, level |
| Drum Voice | Trigger (a note or a gate) | A Audio | sound (the Drum Machine's 11 voices), model, tune, decay, tone, level, pitch (fixed, or follows the note), note end (rings out or cuts) |
| Chord Saw | Note | A Audio | chord (one note, octave, fifth, triad, seventh, ninth), key, scale, voicing, detune, cutoff, resonance, envelope to cutoff, Control to cutoff, attack, decay, sustain, release, level; see [Voices in one node](#voices-in-one-node) |
| FM Voice | Note, Index mod | A Audio | ratio, index, index decay and sustain, feedback, Control to index, octave, sub octave, attack, decay, sustain, release, level |
| Pluck | Note | A Audio | decay, brightness, pick position, Control to brightness, release, level |
| Analog Voice | Note | A Audio | wave (saw, pulse, triangle, sync), pulse width, width sweep and its rate, sync ratio, envelope to sync, second oscillator (interval, detune, level), sub octave, blend to noise, cutoff, resonance, drive, envelope to cutoff and its attack and decay, Control to cutoff, vibrato and its rate, attack, decay, sustain, release, level |
| Saxophone | Note | A Audio | horn (small to large), breath, reed, body, tone, air, growl, vibrato with its rate and wait, scoop from below and its time, fall at the end, tongue, Control to breath, attack, release, level; see [Saxophone, whales and rain](#saxophone-whales-and-rain) |
| Whale | Note | A Audio | call (moan, cry, whoop, yodel, creak), sweep, length, wander, size, throat, buzz, rough, second voice, breath, warble and its rate, Control to pitch, attack, release, level |
| Rain | Lightning (a note or a gate) | A Stereo, B Mono | rain, far away and its tone, drops with pitch and ring, gusts and their time, thunder with tone and roll, width, level |
| Step Sequencer | Clock | A Pitch (Hz), B Gate, C Velocity, D Note | run, tempo (40-300 BPM), rate (1/4, 1/8, 1/16, 1/16 triplet), length (1-16 steps), gate (5-100 %), glide (0-1000 ms, on slides), octave, preset; the pattern (see [Step Sequencer](#step-sequencer)) |
| Envelope | Gate | A Level | attack, decay, sustain, release, amount; triggers on a rising edge through 0.5 |
| Amp | Audio, Level | A Audio | gain; with Level connected: audio x level x gain |
| Mixer | Audio 1-4 | A Audio | level 1-4 |
| Math | A, B | A Out | operation (13, see [Math](#math)), B value (used when B is empty) |
| Sample & Hold | Input, Trigger | A Held | rate (0.1-50 Hz, used when Trigger is empty); takes Input's value on each rising edge of Trigger through 0.5 and holds it; with Input empty it takes a random value in -1..1 (each voice its own) |
| Quantizer | Pitch | A Pitch (Hz) | input (Pitch in Hz, or Control -1..1), root, scale (9), transpose (semitones), octave and range (Control only); see [Quantizer](#quantizer) |
| Slew | Input | A Out | rise, fall (0-5000 ms each; 0 passes the input through); see [Slew](#slew) |
| Filter | Audio, Cutoff mod | A Low-pass, B High-pass, C Band-pass, D Notch | cutoff, resonance, mod depth |
| Compressor | Audio, Sidechain | A Audio, B Gain reduction | threshold, ratio, knee, attack, release, makeup; detects on Sidechain when connected |
| Reverb | Audio | A Mix, B Wet | size, damping, pre-delay, mix |
| Delay | Audio, Time mod | A Mix, B Wet | time (1-2000 ms), sync (Off or a note length at its own tempo), tempo (40-300 BPM), feedback (0-0.95), tone, mod depth (0-50 ms), mix; see [Delay](#delay) |
| Distortion | Audio | A Audio | mode (Soft, Hard, Fold, Tube), drive (0-48 dB, level-matched), tone (low-pass, 20000 Hz = open), bits (16 = off), downsample (1 = off), mix, level; see [Distortion](#distortion) |
| Vowel | Audio, Vowel mod | A Audio | vowel (U O A E I, and anything between), mod depth, shift, sharpness, mix, level |
| Phaser | Audio, Sweep mod | A Audio | rate, depth, centre, feedback, stages (4, 6, 8, 12), mix |
| Glitch | Audio, Note | A Audio | mode (repeat, back and forth, tape stop), tempo, speed per repeat; see [Stereo, space and glitches](#stereo-space-and-glitches) |
| Drum Synth | Note | A Audio | tune, start height and fall, body hold and decay, fold, FM ratio and amount, noise, metal, noise filter and decay, click, bursts, drive, Control to pitch, level |
| Smash | Audio | A Audio | attack, tail, squeeze, drive, crunch, boom with pitch and decay, mix, level |
| Gated Room | Audio (mono or stereo) | A Stereo, B Mono | length, shape, pre-delay, tone, low cut, width, dry, room |
| Comb | Audio, Note | A Stereo, B Mono | tune, feedback, damping, sweep rate and depth, left to right, mix |
| Ensemble | Audio | A Stereo, B Mono | rate, depth, width, mix |
| Space | Audio 1-4 (mono or stereo) | A Stereo, B Mono | level and pan 1-4, echo length, tempo, feedback and level, hall size, tone and level |
| Abyss | Audio (mono or stereo) | A Stereo, B Mono | decay (0.3-60 s), size, tone, low cut, shimmer and its interval, water, drift, freeze, width, dry, wet |
| Sound Box | Note | A Stereo, B Mono | two waves with level, semitones, fine and a falling pitch; noise; attack, hold, release and its curve; arpeggio; filter with a sweep in note lengths; drive; pan sweep; echo; Control to cutoff |
| Wavetable | Note | A Stereo, B Mono | table (analog, mouth, growl, glass, razor, bits), position, warp, up to seven copies, sub, chord in a key, filter, drive, an envelope, an LFO in note lengths, glide, attack, decay, sustain, release |
| Speech | Note | A Audio | the words; speaks or sings, pitch, melody, speed, mouth, breath, buzz, consonants, glide, vibrato, how softly a word starts and ends; see [A robot that sings](#a-robot-that-sings) |
| Vocoder | Carrier, Voice | A Stereo, B Mono | bands (4-32), lowest and highest band, sharpness, attack, release, shift, clarity, hiss, hold, width, voice mixed in, brightness, level |
| Grains | Audio (mono or stereo), Note holds | A Stereo, B Mono | grain length, grains a second, how long ago, spread, pitch, scatter, backwards, soft edges, freeze, feedback, width, dry, level |
| Pump | Audio (mono or stereo), Trigger | A Stereo, B Mono, C Gain | depth, note length, how long it stays down, how it comes back, curve |
| Squash | Audio (mono or stereo) | A Stereo, B Mono | amount, up, down, time, gain of three bands and where they split, width, level |
| Sandstorm | Note | A Stereo, B Mono | detune, side saws, width, octave above, cutoff, resonance, envelope to cutoff and its decay, Control to cutoff, drive, glide, attack, decay, sustain, release, level |
| Piano | Note | A Audio | decay, brightness, touch, stiff strings, two strings apart, hammer knock, Control to brightness, release, level |
| Breath | Note | A Audio | size, air, throat, rattle and its rate, chest, attack, release, level; a note is one breath, Control 80 and above draws it in |
| Guitar | Note | A Audio | chord (one string, fifth, fifth + octave, octave, fourth + octave), decay, brightness, pick, pick position, pickup, palm mute, Control to palm mute, vibrato with its rate and wait, slide in from below and its time, strum, strings apart, release, level |
| Guitar Amp | Audio | A Audio | gain (0-60 dB), tight (low cut before the valves), bass, middle, treble, presence, cabinet, level |
| Sweep | Audio (mono or stereo), Position mod | A Stereo, B Mono | one knob from low-pass over open to high-pass, resonance, mod depth, level |
| Desk | Audio 1-8 (mono or stereo) | - | level and pan 1-8, glue, width, volume; heard like an Output, in stereo |
| Output | Audio | - | volume; several Outputs are summed |

Audio, pitch, gate and level connections carry one stream of samples each, and any of them may feed any such
input. Four outputs are of another kind and fit only where they are named: Tracks (into Get Track), Samples (into
Get Sample, or straight into a Sampler), Sample (into a Sampler) and Note, which is pitch, gate and velocity in one
connection and fits Oscillator, Envelope, Quantizer, Drum Voice, Chord Saw, FM Voice, Pluck, Analog Voice, Sound Box, Wavetable, Speech, Grains, Pump, Glitch and Sampler. From a
Get Track it also carries the Control value. A node finds the output that fits by
itself. Oscillators use PolyBLEP saw and square, the
filter is a state-variable filter (all four responses at once), the compressor has a soft knee, and the
reverb is an 8-line feedback delay network. An Output is mono, played on both channels; a Desk is stereo.

The output always goes through a 5 Hz DC blocker, a limiter at -1 dBFS (one gain for both channels) and a hard clip,
so no patch can blast. Parameters are smoothed (about 10 ms), rewiring crossfades (20 ms), a new Output fades in (20 ms),
and a node that leaves the graph (deleted, or no longer reaching an Output) keeps running for 30 ms while
everything that read it fades out, so edits don't click. Nodes that don't reach an Output (and a
Microphone that is off) are drawn dimmed and not computed.

The demo patch has two columns: an 8-voice Keyboard into an oscillator and an envelope, through amp, filter
and reverb; and the Microphone (off) through compressor, filter and reverb. **Projects ▾** in the toolbar brings it
back ("Keyboard and microphone"), opens the twenty-two tracker projects, opens a patch or a .mod file, and saves the patch
to a file. It asks first when the current patch has been changed. With a song in the patch it also saves the song as sound.

## Polyphony

A Keyboard node has 1 to 8 voices (Voices, default 8). Each voice has its own Pitch, Gate and Velocity, and
every node fed by it runs once per voice, so one column of Oscillator, Envelope, Amp and Filter plays chords.

- A node's voice count is the widest of its connected inputs (1 with none). Reverb, Compressor, Ensemble, Space, Abyss, Desk and Output
  always merge to 1 voice: they sum the voices they read, without scaling, like a real polysynth (the
  limiter still protects). A mono source feeding a polyphonic node reaches every voice (an LFO, say), except a
  Drum Machine or a Step Sequencer: they reach voice 0 only, so drums sharing a Mixer with a Keyboard column sound
  once at any Voices. A Step Sequencer is always 1 voice, even when its Clock comes from a polyphonic Keyboard
  (the voices' gates sum into it).
- A polyphonic node shows a small "×N" badge at its right end, and its tooltip ends in "(8 voices)".
- A new note takes a free voice, the one released longest ago; with all voices busy it steals the voice
  holding the oldest note. Glide is per voice.
- Voices 1 is the classic mono synth: last-note priority, a held note comes back without retriggering.
- Lowering Voices (or deleting a polyphonic Keyboard) fades the removed voices out over 20 ms.
- The scope of a polyphonic node shows the sum of its voices.

## Loops

The Keyboard inspector's Loop menu plays one of 20 short presets by itself, at the node's Tempo; the keys
play on top. Picking a loop also sets the Tempo to the loop's own (change it after if you like; Off leaves
the Tempo as it is), and the line under the menu says what the loop is good for exercising. Loop notes use
the node's Octave, and a loop starts at beat 0 when picked and again when audio is switched back on. The
Keyboard's label shows the loop's name while one plays.

Classical (opening bars of public-domain scores, arranged for one keyboard):

1. Bach, Prelude in C major, BWV 846: dense 16th arpeggios over held notes.
2. Bach, Invention No. 1 in C, BWV 772: two independent lines in counterpoint.
3. Mozart, Sonata in C, K. 545: a tune over an Alberti bass.
4. Beethoven, Für Elise: melody and broken-chord bass with gaps (release and reverb tails).
5. Satie, Gymnopédie No. 1: slow bass and chords, a sparse melody (long sustain and release).
6. Chopin, Prelude in E minor, Op. 28 No. 4: soft repeated chords under a held melody.
7. Pachelbel, Canon in D: a sustained progression of bass and chords, then a melody on top.
8. Debussy, Clair de lune: soft thirds over long held notes (slow attack, long release).

Synth (original patterns):

9. Acid bassline: 16ths with velocity accents, slides by overlapping notes (glide).
10. Trance arpeggio: fast up/down arpeggios over a held root.
11. Offbeat techno stabs: short minor chords on the offbeat.
12. Synthwave octave bass: 8ths jumping an octave.
13. Slow pad progression: four-note chords held a bar each (sustain, release, reverb).
14. Berlin-school sequence: a long 16th sequence that drifts and shifts; sweep the filter by hand.
15. Funk bass: syncopation with quiet ghost notes (velocity dynamics).
16. Chiptune arpeggios: 32nd-note chord arpeggios (very fast retrigger).

Unusual (few notes, odd behaviour):

17. Ratchet: one note 1, 2, 4, 8, 16 times a beat and back (retrigger limits).
18. Leaps: C1 to C7 jumps with overlaps (glide extremes, filter modulation range).
19. Drone and pings: a long low drone, rare high pings, long silences (release and tails).
20. Voice stealer: a 10-note cluster over a held chord, more notes than 8 voices (stealing).

## Drum Machine

An 808/909-style drum machine in one node: eleven synthesized voices (no samples) played by a 32-step
sequencer of 16th notes. It has no inputs and always runs as one voice. Output A is the mix; B to L carry one
voice each (the same signal as its share of the mix), so the kick can feed a Compressor's Sidechain or the snare
its own Reverb through the usual output picker. Fed into a polyphonic node (a Mixer shared with a Keyboard
column), its outputs go to voice 0 only, so the drums play once whatever the Keyboard's Voices.

- **Voices:** Kick, Snare, Low/Mid/High Tom, Rimshot, Clap, Closed Hat, Open Hat, Cymbal, Cowbell, after the
  well-known analog circuit recipes (a pitch-dropping sine kick, two-oscillator snare plus noise, six detuned
  square waves for the metal voices, burst-and-tail clap). The closed hat chokes the open hat with a short fade.
- **Model** 808 or 909 changes every voice's recipe (808 boomy and round, 909 punchier and noisier). A switch
  takes effect from each voice's next hit; a hit that is ringing finishes on its old model.
- **Run / Stop:** Stop lets the sounding hits ring out; Run starts again at step 1. Switching audio on starts
  every Drum Machine at step 1 too, on the same sample as the Keyboard loops restart, so equal tempos stay in
  step. A new Drum Machine has an empty pattern, so it is silent until you pick a preset or set steps.
- **Tempo, Shuffle** (delays every second 16th, up to a 16th triplet), **Flam** (a quiet grace hit this many ms
  before each accented step), **Accent** (how much louder, and on kick and snare brighter, an accent is),
  **Length** (1-32 steps), **Volume**.
- **Pattern:** the inspector's grid has a row per voice and a column per step, in groups of four; steps 17-32
  form a second block under the first. Click a step to cycle off, on (teal), accent (amber). Edits take effect
  at once without moving the beat. A light column marks the step playing while the node's inspector is open
  (the playhead comes from the scope tap, which follows the inspected node).
- **Voice knobs:** click a row's name for its Tune (semitones), Decay, Tone and Level; one voice is open at a
  time.
- **Presets:** picking one sets the pattern, model, tempo, shuffle, flam and length, switches Run on and starts
  at step 1 (it starts audio if it is off). The menu then shows the preset's name, followed by "(edited)" once
  a step or one of those settings differs from the preset (Run, Accent, Volume and the voice knobs don't
  count); undoing the change by hand clears it, and picking the preset again reverts to it. Picking None only
  clears the menu: the pattern keeps playing.
  The grid label shows the preset's name.
  - Grooves (original patterns in generic styles): House, Techno, Electro, Boom-bap, Trap (one bar of 32nds),
    Breakbeat, Disco, Dembow, Drum & bass, Electro-funk, Ballad, Shuffle groove.
  - Tests: Sound check (each voice in turn), Accent ladder, Hat choke, Shuffle test.

The pattern is saved with the patch (2 bits a step, packed into 44 hidden integer parameters).

## Tracker

A pattern editor in the style of the old module trackers: time runs down the rows, each of 4 to 16 tracks is a
column, and a list of positions puts the patterns in order. The difference is that a track plays a node instead of a
sample. The song belongs to a **Mod File** node:

    Mod File          the song: Tracks and Samples
    Get Track         one track's notes (or several tracks, as the voices of a chord)
    Osc   Envelope    anything that takes notes: here a synth voice; or a Drum Voice; or a Sampler with a Get Sample
    Amp
    Output

Two short projects in the Projects menu show it, with music written for this page: **synth** (6 tracks: bass, lead, a
three-voice pad, a plucked line) and **synth + percussion** (8 tracks; four Drum Voices, and the kick also
pushes the chords down through the compressor's sidechain).

Two more are songs of about four minutes, written for this page in the spirit of demoscene music. No tune or sample
in them comes from a demo. All their sounds are computed by the nodes:

- **Monolith encounter** (125 BPM, C minor): fast arpeggios, plucked strings, a gliding two-voice lead, a soft filtered synth; the last choruses go up a tone.
- **Demoparty invite** (128 BPM, G dorian): chopped ninth chords under a phaser, pushed down by the kick, and a lead that talks.

One takes its inspiration from four demo groups, farbrausch, Kewlers, Loonies and ASD. It is not a copy of any of them: the tune, the
notes and the sounds are its own.

- **Plasma Disco** (122 BPM with swing, C minor, 30 positions, just under four minutes; 102 nodes). A disco band behind a filter: a loop of string chords
  that starts under a wall (00) and comes out from behind it at 04, a slapped bass, a guitar whose right hand never stops, and a lead with
  a mouth. The tune (08) falls through the circle of fifths. Bass and guitar alone at 10, an electric piano at 12, the filter closes over
  everything at 16, and the last choruses (23) are a whole tone higher.
- **Guru Meditation** (160 BPM, E minor, 36 positions, just over three and a half minutes; 102 nodes). A machine that has given up blinks its box, two tones twice
  a bar, and a metal band plays to it. The riff comes through a small speaker at 02 and with everything at 04; twin leads carry the tune at
  08, the riff stands at half speed at 16, and at 20 a guitar and a synth take turns and then run in thirds. The guitars are the Guitar and
  Guitar Amp modules: the riff's choked notes are a track's Control on the palm mute.
- **Overclock** (100 to 180 BPM, A minor, 32 positions, just under four minutes; 102 nodes). One tune that never changes while the speed does: a slow beat at 100,
  house at 120 (04), a broken beat with acid at 140 (08), a rave piano at 160 (12), too hot and down to 80 (18), and drum and bass at 180 (20). A robot
  says the speed, and gives the order for the next one in the beat of silence before it comes. In the end it is switched off and runs down (30). Every
  pattern begins with its own tempo, so that the song can be entered anywhere, and the echoes change gear with it.
- **Raster Burn** (130 BPM, F minor, 26 positions, three and a quarter minutes; 102 nodes). One bass riff that never leaves: behind a
  wall at 00, out in the open at 04, under a tune at 08, over a broken beat at 10. A rave piano opens the middle at 12, and at 14 the
  same riff stands at half speed with a second, crushed voice on top of it. The last chorus (21) is a whole tone higher.
- **Vertical Blank** (174 BPM, B minor, 35 positions, three and a quarter minutes; 102 nodes). A tune for three thin voices, where a chord is
  one voice that runs through its notes, and then the same tune with the whole machine behind it: the lead that was one plain pulse becomes
  seven, and the two blips become a broken beat. Half as fast at 16, the three voices alone again at 20, a semitone higher at 27, and the
  three voices have the last word at 32.
- **Compo Deadline** (145 BPM, D minor, 30 positions, three and a quarter minutes; 102 nodes). The last night before a competition. A clock ticks,
  the bass plays on every sixteenth but the one the kick has, and there are four breaks, each half as long as the one before: four patterns
  at 08, two at 16, one at 20 and half of one at 22. At 23 the tune is in major: it is done. Its dragged-down chord is played by a
  Sandstorm with a long glide.
- **Greetings** (130 BPM, C sharp minor, 35 positions, four and a quarter minutes; 102 nodes and about 140 moving knobs). One tune in four manners. They
  all stand over the same chords, so that in the end they can be played on top of one another. A crystal behind a wall, in threes and fives
  against the bar, that is ground clear, and only the question of the tune (00). A kick on every beat, a bass that talks, chords whose filter
  opens (06), and the tune (10). A swinging acid line, chopped ninth chords and a solo that slides (12). The piano alone (18), guitars at half
  speed (20), a broken beat with the tune (22). Everything at once (24), a breath (28), and again a minor third higher (29). The crystal and the
  piano go home together (33). Before each of the three big entries there is one beat of nothing.
- **Copper Rush** (144 BPM, C minor, 23 positions, about two and a half minutes). A chip arpeggio starts alone. The kick comes up through
  a filter, the bass answers between beats (02), and two Sandstorm voices trade short stabs and a long, high reply (06). The piano
  takes both parts over strings (10). A snare roll breaks off two rows before the beat comes back (16). The leads overlap, then
  the chip echoes and one last kick close the song (22). The music was transcribed from an original instrumental generated with Sound.
  The notes are rounded to sixteenths and all 16 tracks play the synth's own voices.

Three more are in the spirit of the music for *Blade Runner* and *Alien*, without a tune or a sample from either. They use the
[saxophone, the whales, the rain and the deep reverb](#saxophone-whales-and-rain), and the song moves about 450 knobs:

- **Saxophone rain** (68 BPM, B flat minor). Rain and thunder over a city (00), slow brass calls (02), a saxophone (04), the first chorus
  (06), a siren and no drums (08), the saxophone alone with the bass (10), the great chorus (12), a tone higher (14), and the rain again (16).
- **Cryosleep** (96 BPM). A ship with everybody asleep: the hull, the air, two notes that answer themselves (00). A
  horn (05), a tracker whose ping comes closer (07), nothing at all (11), an animal in the next room and a counter that ticks (12), the airlock (15), a saxophone on the way
  home (16), and the ping once more (20). The chords are minor triads a third apart, so that no key holds them.
- **Beast ASMR** (110 BPM, D minor). A bull and a cow whale call in the deep (00), strings and a low sequence come up under them (01), and it stays
  there: no tune. Something breathes next to your ear, with no echo and no hall (06), slow horns (10), under again (14), the breath and the whales'
  tune (16), the horns in F minor (20), and the deep (24). The breath is the [Breath](#saxophone-whales-and-rain) node.

Three have a singer, a robot made of [Speech and a Vocoder](#a-robot-that-sings). They are today's kind of electronic music
rather than the Amiga's: 16 tracks, about 90 nodes each, drums with effects of their own, and about 450 moving knobs between them:

- **No Wires** (120 BPM with swing, F minor). The robot calls the instruments in one by one (00), sings about the page it lives in (06),
  a solo (12), the four waves of a Sound Box introduced by name (14), no drums (17), a climb (18), the great chorus (20), a tone
  higher (24), and it sends everybody home again (28).
- **Robot singer** (128 BPM, B minor to D minor). Nearly every sound is a Sound Box, the drums too. The robot counts in powers of two (00), and the hook is
  the ruler sequence, one two one three one two one four (12), which the arpeggio plays as well. A verse (16), a countdown from 4096 in which the
  snare roll doubles whenever the number halves (18), the hook (22), a bridge (26), and the hook a minor third higher (27).
- **Particle Choir** (172 BPM, D minor to G minor). Four words become a choir, because Grains cuts the vocoded voice into dust (00). A
  verse (04), a slow half-time beat (08), the drop (16), the chorus in F major (24), a tale about one grain without drums (28), and the chorus with words
  (34), then a tone higher (38).

One is after the eurodance and trance singles of the late nineties, with a tune of its own and a man and a woman who sing, who are two
[Speech](#a-robot-that-sings) nodes that sing the notes they are given:

- **Eurodance 199x** (137 BPM, C minor, 28 positions, about three minutes and a quarter). A kick on every beat, a bass between the beats, chords
  that are stabbed and pumped, a piano that plays the chords one note at a time, and a lead of few notes with a dotted echo through a ringing
  low-pass. The piano alone (00), she sings no words, one long note a bar (02), drums and bass and he sings (06), the lead (08), a breakdown
  without drums (12) that ends in a snare roll (17), everything (18), the way out (24).

One is an instrumental after three cuts from a song the owner had made elsewhere: what the synths do in those cuts, done with these nodes.
The cuts were measured (the notes on a grid of triplets, the partials of every sound, how wide it is, how loud each octave is), and then
the song in the same way, until the two agreed:

- **WIP - crap** (140 BPM, E minor, all in triplets, 20 positions, two and a quarter minutes). A row is a third of a beat here (speed 8),
  twelve rows are a bar and a pattern is four bars of 48 rows; the Pump counts four rows as a beat, so its "1/8 dotted" is a beat. One
  riff carries the song: a single note of a Sandstorm, struck on every row and cut just before the next (EC7): G for a bar and a half, up
  to C, down to B, and at the end of the fourth bar through A to G. Where the note changes, 45 ms of Glide bend it over. The kick is long,
  tuned down onto the bass, and has a tick on top; a Pump takes the riff away for the first third of every beat, so a kick and the two
  notes after it make the gallop. The lead is a saw behind a low filter: it climbs into its note within a row (effect 1), holds it and
  glides down two steps (effect 3). The riff alone on G behind a low-pass that opens, and a burst of noise on the last beat (00), the
  drop (02), a broken beat with pickups, and the lead (06), a breakdown: one kick a bar, a held bass and the lead, then the riff (10), a
  roll of kicks (11) into the drop again, with the riff an octave higher too, and the lead (12), the way out (18).

The last two are for working to. Each holds one mood for seven or eight minutes, changes slowly, has no singer and nothing that asks
to be listened to, and is dense enough to cover what goes on around you. They use the [Piano and Sandstorm](#modern-synth-parts) nodes:

- **WAVE research station** (120 BPM, C minor, 64 positions, eight and a half minutes). One chord every eight seconds: C minor, A flat, E flat, B flat.
  A piano counts the seconds (00). Its left hand (04), strings (08), cellos (12), short strings (16), a clock (20), a horn (24), a drum
  (28), the piano's tune (32), high strings (36), the short strings twice as fast (40), and then everything leaves in the order it came (48).
- **Happy Megacorp** (136 BPM, G minor, 64 positions, seven and a half minutes). A kick on every beat and G minor, E flat, B flat and F, two bars
  each. A piano plays the same eight bars in two ways over a thick detuned synth that holds one note a bar and a glassy wavetable arpeggio whose filter and wave open through each stretch, strings and a Sandstorm that pumps with the kick and opens by a
  little with every round. Piano and strings (00), the kick (06), the saws (16), a breath (24), again (30), a breath (44), again (48).

- The editor opens under the grid with a project, a new Mod File, a double-click on the node, or Edit pattern in its
  inspector. **Tracker** in the toolbar hides it and shows it again. Drag its top edge to resize it.
- A cell holds a note, an instrument (1-31), a volume (00-64) and an effect. The column heads name what each track
  plays. M mutes a track; Shift+click on M plays only that one.
- An instrument is a number, a name and a volume, and optionally a sample. **Load…** in the Mod File inspector reads
  a sound file into it (made mono, 22050 Hz, at most 10 s). A Get Track with an Instrument set answers only that
  instrument's notes, so one track can play several sounds.
- **Keys**, with the pattern focused: notes as under [Playing](#playing), `1` note off, `-` / `=` octave, digits and
  A-F in the number fields, Space play / stop, Enter play from the cursor, arrows, Tab, Page Up / Down, Home, End,
  Shift+arrows to select, Delete, Insert (push down), Shift+Backspace (pull up), Cmd/Ctrl + C X V A Z,
  Shift+Cmd/Ctrl+Z redo, Option/Alt+Up / Down transpose. Keys shows buttons for touch; they are on by default on phones.
- Edits are heard at once. The view follows the song until you move the cursor; Follow turns it back on.
- **Effects:** 0 arpeggio, 1 2 3 slides, 4 vibrato, 5 6 with volume slide, 8 Control, 9 sample offset, A volume slide, B jump,
  C volume, D next position, E1 E2 fine slides, E9 retrigger, EA EB fine volume, EC cut, ED delay, F speed or tempo.
  The slides work in 1/16 semitones a tick, not in Amiga periods.
- **Effect 8** sets the track's Control value, 00 to FF, which glides to it in about a tenth of a second and stays until
  the next one. Chord Saw, FM Voice and Pluck take it with the note (a Control parameter says how much it does); anything
  else, such as a Vowel or a Filter, reads it from Get Track's output E. In other trackers effect 8 is panning, so it is
  not read from .mod files.
- **.mod files** open from Projects ▾ (as a patch with one Sampler) or with Load a .mod… into a Mod File you already
  have. The 31-sample format with 4 to 8 channels is read. Effects 7, 8, E0, E3-E8, EE and EF are left out, and slide
  amounts are converted, which is only exact around C-4, so a module may sound somewhat different from a real
  ProTracker. **.xm** files are not read: their envelopes and sample maps have no counterpart here.

### Knobs that the song turns

A song can move any knob in the patch, not only play notes. Press **Record knobs**, play, and turn one in the inspector: it
is written into the song at the playing row and turns by itself from then on.

- The curve stands under the knob, with a line where the song is. **×** ends it. Turning the knob without Record knobs takes it
  over until the song is started again.
- The small bars on a node are its moving knobs, one each.
- Between two points a value glides, evenly in ratio for a logarithmic knob (Hz, seconds). Points made in a file can also
  hold: `"moves": {"cutoff": [[0, 0, 300], [4, 0, 4000], [8, 0, 900, 1]]}` on a node means position, row, value, and 1 to hold
  until the next point. A menu or a whole number always holds.
- Adding or removing a song position moves the points after it along. Undo in the tracker covers recordings.
- The song is the patch's first Mod File. The knobs of Mod File, Get Track, Get Sample, Keyboard, Microphone, Drum Machine and
  Step Sequencer stay where you put them.

The song and its samples are saved with the patch. A browser keeps only a few MB, so a patch with long samples may
not fit; the toolbar then says so, and Save to a file still works.

**Projects ▾, Save the song as sound (.wav)** writes the song to a sound file: 16 bits, stereo, 48 kHz. The song is played
once from the top through a second engine, as fast as the computer goes (a few times faster than listening), while the
toolbar counts the percent; what you are hearing meanwhile is left alone. Every track lets go after the last row, and the
file ends when the echoes and the reverb have died away, at most 12 seconds later. The song plays as the knobs stand and
as the song moves them, with Repeat on Song, and a Microphone is silent in it.

## Voices in one node

Chord Saw, FM Voice, Pluck, Analog Voice, Saxophone and Whale hold a whole voice, envelope included, and go right below a Get Track, a Keyboard or a
Step Sequencer.

- **Chord Saw** plays seven detuned saws for each note of a chord, through a low-pass. It builds the chord in thirds
  inside Key and Scale, so one track with bass notes gives minor, major and diminished chords where the key has them. A
  note outside the key counts as the scale's next lower degree. Voicing spreads the chord from the root, opens it, or
  folds every note into the octave from G3, so that chords change in small steps.
- **FM Voice** bends the phase of one sine with another that runs at Ratio times the note. Whole ratios are harmonic
  (2 is hollow like a square wave), others ring like metal. Index is how bright it is; it falls to Index sustain. Very high
  notes get a lower index, so that they don't fold over into false tones.
- **Pluck** is a string after Karplus and Strong: a burst of noise goes round a delay one period long and loses its
  highs. Harder notes are brighter.

- **Analog Voice** is the classic subtractive synth: two oscillators and a sub octave, driven into a four-pole ladder
  filter with its own envelope, whose attack can be slow, as in synth brass. Pulse can sweep its width. Sync restarts a fast saw with every period of the note, and
  Envelope to sync sweeps that fast one: a scream that stays in tune. With Blend to noise at 1 it makes wind, risers and
  cymbals, steered by Control.

**Vowel** is three band-passes at the formants of a vowel, **Phaser** a chain of all-pass filters under a slow sine.

## Drums that are not the default ones

Four nodes make drum sounds and bend them out of shape. They take any other sound as well.

- **Drum Synth** plays one hit per note. A sine body falls from up to six octaves above its pitch, with an FM partner for wood and
  metal and a Fold that adds overtones; beside it noise, from hiss to six clashing square waves (metal), through its own
  filter. Bursts repeats the noise for claps. It is tuned at C-4 and follows the note.
- **Smash** finds each hit and reshapes it: Attack and Tail up or down, Squeeze (heavy compression blended in), Drive, Crunch
  for the highs, and Boom, a low sine set off by every hit at its own pitch.
- **Gated Room** is the cut-off reverb of eighties drums: a room that stops after Length. Shape makes it fall, stay level, or rise like
  a tape played backwards. Stereo.
- **Comb** rings at one pitch, so a drum sounds like a pipe or a string. Give it a note, or Tune in Hz; with a Sweep it is a
  flanger. Negative feedback sounds an octave lower and hollow. Stereo.

## Saxophone, whales and rain

- **Saxophone** is a reed that opens once per period, blown through a horn with two body resonances. Breath is loudness and
  brightness together, as on the real one: Control raises it in a tracker, so a long note can swell. Scoop starts a breath from
  below the note (later notes in the same breath get a third of it), Tongue is the gap between two of them, and the vibrato waits
  before it begins. Growl is the player humming along. It plays one note at a time.
- **Whale** sings one slow call per note and slides through the pitch that is written. Moan is low and level, Cry rises, Whoop goes up
  fast, Yodel jumps between two registers, and Creak falls apart into single clicks. Size and Throat set the body, Wander makes every call
  a little different, and Second voice adds another pitch from the same throat.
- **Breath** is something alive that breathes close to the microphone. A note is one breath, as long as the note; effect 8 says which way:
  800 breathes out (lower, falling), 8FF draws it in (higher, thinner). Low notes and Size make a larger creature, Rattle is a purr in the
  throat that also knocks in the Chest, Air is the hiss. Keep it out of echoes and halls if it is to sound near.
- **Rain** needs no input: a far hiss, single drops that ring, gusts of wind. A gate or a note is lightning, and the thunder follows.
- **Abyss** is a reverb as large as an ocean, up to a minute long. Shimmer sends the tail round once more at another
  pitch, Water holds low notes back longer than high ones, as under ice, so a click becomes a falling chirp, Drift keeps
  it moving, and Freeze holds what is in it for as long as you like.

Rain and Abyss are stereo, like the nodes below.

## A robot that sings

- **Speech** says one word per note. Type the words in its inspector; the line under them shows which sounds it will make. It knows a few
  hundred words and spells the rest by rule, so odd ones may need help: `[R OW B AA T]` gives the sounds themselves, `a_b` puts two words on one
  note, and `-` is a rest. Speaks reads at its own pace; Sings holds the vowel as long as the note lasts. In a tracker, effect 9 picks a word: 901 is the first.
- **Vocoder** gives the sound on its left the speech on its right. It splits both into bands and lets the voice open and close those of
  the Carrier. Chords, saws and noise make good carriers. Hiss adds the s and t that a carrier has no sound for, and Hold keeps the last vowel.

## Modern synth parts

- **Sound Box** is a whole instrument in one node, after the small synths that musicians put into 4 kB demos: two waves, noise, an envelope, a
  filter, an arpeggio and an echo. It makes basses, leads and all kinds of drums.
- **Wavetable** moves through a row of waves while a note sounds: the mouth and growl tables are for talking basses, the glass one for
  pads. Warp bends the wave, syncs it, mirrors it or adds FM.
- **Grains** cuts the last few seconds into short pieces and plays them again, higher, backwards or scattered. A note on its second input freezes it.
- **Pump** turns the sound down on every beat and lets it back in, as if a kick pushed it away. With a trigger it follows that instead.
- **Guitar** is up to three steel strings, picked together as a power chord (Chord). Each string is a delay line one period long with a
  low-pass that follows the note. The pitch is followed while the note rings, so effect 3 in a track slides or hammers on without picking
  again. Effect 8 (Control) is the hand on the bridge: 8D0 gives a short, dull, palm-muted note, 800 an open one. Vibrato comes in after a
  note has been held a while; Slide in starts a note from below. It has no amplifier of its own.
- **Guitar Amp** goes below a Guitar. Tight thins the lows before two valve stages (Gain, four times oversampled), then bass, middle and
  treble, then a speaker in a box, which takes away what fizzes above 5 kHz (Cabinet at 0 leaves it out). About 8 dB of gain is clean, 35 is
  a rhythm sound, 45 a lead. For a wide rhythm sound give two tracks the same riff, each its own Guitar and Guitar Amp set a little
  differently, and pan them left and right in a Space.
- **Squash** compresses three bands downwards and upwards at once, which brings out everything that is quiet.
- **Sweep** is the DJ's filter knob: the middle is open, left takes the highs away, right the lows.
- **Sandstorm** is the lead of the trance records around 2000: seven saws a little out of tune with one another, each running freely, with
  the lows under the note taken away so that their beating does not rumble; a second row an octave up, a low-pass with an envelope, and an
  envelope for short, hard notes. Short notes and an open filter give the lead, long notes and a closed one a pad that pumps.
- **Piano** is a hammer on two strings. Every overtone of each string is a sine that dies away by itself, the high ones sooner and a
  little sharp, as on stiff strings; the two strings are a hair out of tune, so a held note swells and thins. A soft key is duller than a
  hard one. It rings until the key is let go, so give it one track for every note that should sound at once.

## Stereo, space and glitches

Four nodes were made for mixing a whole song in a few rows. **Ensemble**, **Space** and **Desk**, like Gated Room and Comb, carry stereo: a connection
between two of them is a left and a right signal. A mono node below one of them reads its output B, the average of the two.

- **Ensemble** is the chorus of old string machines: three copies that swim around the note, spread over left and right.
- **Space** gives up to four signals a level, a place from left to right, one echo that bounces between the sides at a note
  length, and one hall. The echo goes through the hall too.
- **Desk** is the last node of a mix: eight signals with level and pan, Glue (a gentle compressor over everything), Width
  (0 is mono) and Volume.
- **Glitch** lets sound through until its Note slot gets a note. Then it catches what is playing and repeats a slice of it, as
  long as the note is held: C-4 is 1/16 at its Tempo, an octave up is half of that. Speed per repeat makes each slice fall
  or rise; Back and forth turns every other one around; Tape stop brakes the sound to a halt. In a tracker, pass Get Track's
  output F down to it through a Math node.

## Step Sequencer

A 16-step pitch sequencer in the style of the classic bass-line machines: each step has a note, and can be on or
off, accented and slid. Its outputs work like a Keyboard's (A Pitch in Hz, B Gate, C Velocity), so it plays an
Oscillator → Envelope → Amp column in place of the keys. It always runs as one voice.

- **Tempo** and **Rate** (1/4, 1/8, 1/16, 1/16 triplet) set the step length; equal tempos keep a Sequencer in
  step with a Drum Machine (switching audio on, or a loop restart, starts both on the same sample).
- **Clock:** with a gate in the Clock slot (a Drum Machine voice through an Envelope, a Keyboard's Gate, another
  Sequencer's Gate) each rising edge through 0.5 advances one step instead; Gate length is then measured
  against the time between the last two edges; an edge that comes sooner still retriggers the note.
- **Gate** is the share of a step the gate stays high (at least 1 ms low before the next step, so an Envelope
  retriggers on repeated notes). **Accent** steps give Velocity 1 instead of 0.7. A **Slide** step keeps the gate
  high into the next step and glides there in **Glide** ms (the 303 slide): two slid steps on the same note tie
  into one long note. Without a slide the pitch jumps.
- **Octave** shifts the whole pattern; **Length** (1-16) wraps early.
- **Run / Stop:** Stop drops the gate; Run starts again at step 1.
- **Pattern:** the inspector's piano roll shows C5 at the top down to C3 (before Octave), a column per step in
  groups of four. Click a cell to set that step's note and turn it on; click the lit cell to turn the step off
  (its note stays, outlined). The Accent and Slide rows below toggle per step. Edits take effect at once without
  moving the beat; a light column marks the playing step while the inspector is open.
- **Presets:** as the Drum Machine's (they set the pattern, tempo, rate, length, gate, glide and octave, switch
  Run on, start at step 1, and show "(edited)" once something differs). Patterns: Starter (the default pattern),
  Acid line, Minor bassline, Octave pump, Arp up-down, Techno stab, Berlin school (12 steps); Tests: Slide test.

The pattern is saved with the patch (32 hidden parameters: a note and a flags value a step).

## Math

One node, two inputs, one result per sample, for sound and for control signals alike: multiply two
oscillators for ring modulation, double a Keyboard's Pitch for an octave up, add an offset in Hz, turn an
envelope into a gate with Greater. It runs per voice like Amp and Filter.

| Operation | Result |
|---|---|
| Add, Subtract, Multiply | A + B, A − B, A × B |
| Divide | A ÷ B; 0 when B is 0 |
| Min, Max, Average | min(A, B), max(A, B), (A + B) / 2 |
| Length | √(A² + B²) |
| Difference | \|A − B\| |
| Modulo | A mod B, wrapped into [0, B) like a floor; 0 when B is 0 |
| Greater, Less | 1 when A > B (A < B), else 0 |
| Power | sign(A) · \|A\|^B (a waveshaper on audio); 0 when A is 0 |

- **B value**: when nothing feeds B, the knob stands in (−1000 to 1000). Its slider is logarithmic on each side
  of its centre 0 (0.001 to 1000), so a gain of 0.5 is as easy to set as an offset of 100; the number box takes
  any value. The grid label then shows it, e.g. `Math · A × 0.5`; with B connected it reads `Math · A × B`.
  An empty A reads 0.
- A new Math node is Multiply with B value 1, so dropping it under a signal passes the signal through.
- Switching the operation while audio plays crossfades over 10 ms; plugging or unplugging B glides from the
  last B value over 10 ms; the knob is smoothed. A result that is not a number (NaN, ∞) gives 0. Values are not
  clamped (control signals may be large); the limiter on the master protects the speakers.

## Quantizer

Snaps a pitch to the nearest note of a scale: Chromatic, Major, Minor, Dorian, Harmonic minor, Pentatonic major,
Pentatonic minor, Blues or Whole tone, on any root.

- **Input**: *Pitch (Hz)* takes a pitch such as the Keyboard's; *Control (−1..1)* takes a control signal and spreads
  −1..1 over **Range** octaves centred on the root in **Octave** (0 is C4 with root C and octave 4). So the classic
  random melody needs no Math: Oscillator (noise) → Sample & Hold → Quantizer (Control) → Oscillator Pitch.
- **Transpose** shifts the input before it snaps, so the result stays in the scale.
- A note holds until the input passes the midpoint to the next scale note by 0.15 semitone, so a wobbling input
  does not chatter between two notes. The output jumps from note to note (put a Slew after it for glide); changing
  a menu or Transpose while it plays glides to the new note over 10 ms. A pitch at or below 0 Hz gives 0.

## Delay

An echo with a tape-machine feel. **Sync** picks a note length (1/1, 1/2, 1/4, 1/4 dotted, 1/8, 1/8 dotted,
1/8 triplet, 1/16) at the Delay's own **Tempo**; set the same BPM as the Drum Machine or the Keyboard loop to
put the echoes on the beat. With Sync Off, **Time** sets the delay in ms. Synced times reach 6 s (a whole note at
40 BPM) and are never cut short.

- Small Time changes (up to 75 ms) glide like tape: the echoes bend in pitch (at most ±25 %) instead of clicking.
  A Sync change, or a bigger jump, crossfades to the new time in 10 ms, so the echoes are never detuned for long.
- **Feedback** repeats the echo; **Tone** darkens each repeat (a low-pass in the feedback path, open at
  20000 Hz). The feedback saturates gently, so even 0.95 with a loud input stays bounded.
- **Time mod** adds the input × **Mod depth** ms to the time. Chorus: Time 20 ms, an Oscillator at 0.5 Hz (Pitch
  empty, so it runs at its frequency knob) into Time mod, depth 3 ms, mix 0.5. Flanger: Time 3 ms, depth 2 ms,
  feedback 0.7.
- Each voice keeps its own 6 s buffer (about 1.2 MB a voice at 48 kHz).

## Distortion

A waveshaper for acid lines, grit and fuzz. **Soft** rounds the peaks (tanh), **Hard** clips them, **Fold** folds
the wave back on itself (a wavefolder: Drive counts half for Fold, so full drive folds a sine about five times),
**Tube** clips the negative half earlier than the positive half, which adds even harmonics.

- **Drive** is level-matched: turning it up changes the colour more than the loudness (matched on a sine).
- The shaper runs 4× oversampled with antiderivative anti-aliasing, so hard clipping a high note stays clean (a
  5.1 kHz sine clipped at 24 dB: strongest alias −66 dB, against −14 dB unoversampled). That costs about 1 % of
  one CPU core per voice, and the oversampling filters delay the sound by 32 samples (0.7 ms at 48 kHz); the dry
  signal for Mix is delayed to match.
- **Bits** and **Downsample** crush after the shaper, on purpose without anti-aliasing (16 bits and 1 = off). The
  bit levels include 0, so silence stays silent.
- For drive that follows an envelope, put a Math (Multiply) before it.

## Slew

Smooths a signal: the output glides toward the input, with its own time for rising and for falling. A time is
how long a jump takes to cover 95 % of the way (exponential, so a pitch jump from 100 to 200 Hz and a control
jump from 0.1 to 0.2 take equally long); 0 passes the input straight through. A new Slew starts at its input
instead of gliding up from 0.

- Portamento: Keyboard Pitch → Slew → Oscillator Pitch.
- Rounded random steps: Sample & Hold → Slew.
- Envelope follower: audio → Math (Difference, B value 0, i.e. |A|) → Slew with a short rise and a long fall.

## Playing

- Computer keys, tracker layout: lower octave `Z S X D C V G B H N J M`, upper octave
  `Q 2 W 3 E R 5 T 6 Y 7 U I`; `-` / `=` shift the octave. Hold several keys for a chord (as many notes as
  the Keyboard has voices; at Voices 1, last-note priority). Keys play at the first Keyboard's Velocity.
- The Keyboard node's inspector has a clickable piano strip; it lights the held keys (dimmer for a held key
  whose voice was stolen).
- Every Keyboard node hears the keys. Switching audio off, leaving the window or clicking into a field
  releases every held key.
- Notes are ignored while a text field, slider or menu has focus.
- Browsers need a click or key press before sound: the Audio button, or the first note key, starts it.
- The Microphone node asks for the microphone only when you enable it, with echo cancellation, noise
  suppression and auto gain off. Use headphones: speakers feeding an open microphone can howl.

## Editing

- Add ▾ in the toolbar, or right-click / Ctrl+click on empty grid, Add ▸ to place a node at that cell.
- Drag a node to move it (it snaps on release), drag its edges to resize.
- Drag on empty space to box select, Shift+click to add to the selection, Option+drag to duplicate,
  Backspace to delete.
- The inspector shows the selected node's name, parameters (slider plus a number field), inputs with the
  output pickers, outputs, and a scope of the picked output.
- The toolbar shows an output meter, DSP load (render time against the real-time budget); hover DSP load to see the engine path.
- The patch autosaves to localStorage and reloads; Projects ▾ saves it to a file and opens one.

## The look

The modules are drawn as lit blocks on a WebGL 2 canvas behind the page's own labels, handles and tabs, so editing
works the same in both looks. **L** (or Look ▸ Plain look) changes to the plain look and back; V is a note key here.

- **What the light shows.** A note lights its track when the engine reaches its row. The light then moves down the
  connections, one row of modules per step, with a thread for each voice. Drum Machine, Step Sequencer and Keyboard
  loops are counted from their own tempo. So the level lights inside a module follow the notes and are not a meter.
  Measured from the sound: the backdrop, the lights and the thread under an Output or Desk, and the scope line
  in the selected module.
- **Look** (toolbar, or the tab beside Inspector): nine presets, Surprise me, Save picture, and settings for
  modules, threads, backdrop, picture, stage, tracker and drawing. They are kept in the browser, apart from the patch.
- **Stage** (**K**): the patch seen from the side, over a wet floor. Drag to look around, wheel to come closer, click a
  module for its inspector, Space to play, Escape to go back.
- **Map of the song** in the tracker and on the stage: one line per track. Click or drag to go there.
- `?look=night` (or `brass`, `neon`, `aurora`, `ember`, `phosphor`, `deep`, `warp`, `studio`, `plain`) and `?stage` open
  the page that way. Without WebGL 2 it stays plain.

The picture never touches the engine. It listens through its own analysers and through the position the tracker asks for.
A silent page stops drawing after a minute.

## Engine paths

Over http the engine runs in an AudioWorklet (128-frame blocks). Opened from `file://`, where the worklet
can't load, it falls back to a ScriptProcessor on the main thread (2048-frame blocks, so more latency; the
microphone lags noticeably). `?fallback` forces the fallback over http. The toolbar says which path is live.

An iPhone mutes Web Audio while its silent switch is on. While audio is on, the page sets `navigator.audioSession.type` to
`playback`, which plays anyway, as music does. With the microphone on it stays at `auto`, since a playback session cannot record.

## Building and testing

The wasm is embedded in `index.html` as base64 in `<script id="synth-wasm">`. After changing the Rust code:

    sh dag-audio/build.sh

(needs `rustup target add wasm32-unknown-unknown`). It replaces the whole block, so running it twice leaves
no diff. The wasm uses SIMD, so the page needs Chrome 91, Firefox 89 or Safari 16.4, or newer.

Tests:

    cargo test --manifest-path dag-audio/rust/Cargo.toml   # DSP, graph swaps, limiter, timing
    node dag-audio/look.test.mjs                            # the look: light, clocks, camera, threads (under a second)
    node dag-audio/test.mjs                                 # the same, then layout wiring, encoding, keys, patch loading, wasm render (about half an hour)

On macOS with only the Command Line Tools, `cargo test` may need `SDKROOT` pointing at the installed SDK.

## Notes for Future Phases (Phase 2)

Extract js, css, to separate files.
Make a backend using FastAPI + Flask.
Multi user login.

Data Structure: The nodes array is flat. For the backend (FastAPI), this JSON can be sent directly. The backend
would need to perform the same "Implicit Connection" logic to determine the execution order (topological sort
based on calculated edges).

Each output has a domain (`audio`, and for the tracker `note`, `tracks`, `samples` and `sample`), and a slot lists
the domains it accepts, so another kind of signal can be added without connecting to audio inputs.
