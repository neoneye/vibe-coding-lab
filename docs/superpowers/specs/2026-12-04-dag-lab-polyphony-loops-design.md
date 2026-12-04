# DAG LAB synth — polyphony and preset loops

Date: 2026-12-04. Builds on `2026-12-04-dag-lab-synth-design.md` (the synth as shipped in `dag-lab/`).

## Intent

The owner wants to tweak synth parameters without typing on the keyboard. The Keyboard node gets about
20 built-in **preset loops** that play by themselves and exercise many parts of the synth: busy loops with
lots of notes, sparse loops that do unusual things, classical piano, and typical synth lines. Classical piano
needs chords, so the synth becomes **polyphonic**.

## Decisions made with the owner

- **Polyphony is added** (previously a non-goal).
- **Automatic merging:** nodes fed by a polyphonic Keyboard run once per voice; **Reverb, Compressor and
  Output merge the voices** (sum them) before processing. No explicit merge node.
- **Voices live in the engine** (each node holds per-voice state), not as copies made in JS.
- Loops are played by a sequencer **inside the Keyboard node in Rust** (sample-accurate on both audio
  paths); the loop note data lives in JS and is sent to the engine.

## Goals

- Pick a loop from the Keyboard node's inspector and hear it repeat while editing anything else.
- Chords from loops and from the computer keyboard.
- Voices = 1 behaves exactly like today (last-note priority, glide, retrigger).
- The loops between them exercise: glide (legato overlaps), envelope retrigger (fast repeats), sustain and
  release and reverb tails (long notes and gaps), velocity (Velocity → Amp), wide pitch range (filter
  cutoff modulation, oscillator range), voice stealing, dense chords, odd rhythms.

## Non-goals

Per-voice effects after a merge node (compressor per voice), MIDI, loop editing/recording in the UI,
swing/groove settings, stereo, more than 8 voices.

## Anti-goals

- A loop starting by itself (the demo's Loop is Off).
- Copyrighted melodies: classical loops are public-domain compositions; synth loops are original patterns
  in familiar styles.
- Regressions in mono behaviour or in the "edits never click" fixes.

## Approaches considered

1. **Voices inside the engine — chosen.** Per-node voice count; per-voice DSP state and output buffers;
   poly→poly per voice, poly→merge summed, mono→poly broadcast.
2. **JS expands polyphonic nodes into N copies** with synthetic ids plus hidden summing nodes. Rejected:
   fabricated ids reset/fade copies on every edit, voice allocation still needs the engine, 8× graph size.

## Polyphony

### Voice counts (resolved in JS, sent in the graph)

- Keyboard: its `voices` parameter (1–8).
- Reverb, Compressor, Output: always 1 (they merge).
- Every other node (Oscillator, Envelope, Amp, Mix, Filter, Microphone): the **largest voice count among
  its connected inputs**, or 1 with no inputs. (Microphone has no inputs, so it is always 1.)
- Input rules: a source with the same voice count → voice by voice; a 1-voice source into a polyphonic
  node → the same signal to every voice; a polyphonic source into a 1-voice node (only possible at merge
  types) → summed over voices; a source with fewer voices than the consumer but more than 1 (two
  Keyboards with different counts) → voice v reads source voice v, extra voices read silence.
- The grid shows a small "×N" badge on every node with N > 1.

### Engine

- Graph buffer **version 2**: each node record gains a voice count right after its type code. Version 1
  buffers are no longer produced.
- A node holds one DSP state per voice and output buffers per voice. Crossfades, parameter smoothing,
  NaN/Inf zeroing and flagging, subnormal flushing and the intermediate/final graph hold all work per
  voice. Parameters apply to every voice of a node.
- A voice count change on an existing node keeps the voices that still exist; new voices start silent
  (gate off). A Keyboard drops its removed voices at once; every other node keeps its removed voices
  running for 20 ms while their output fades to 0, then drops them (ruling R8: lowering Voices or deleting
  a polyphonic Keyboard no longer clicks). Neither kind of voice picks up a note from the edit: a voice a
  node gains reads nothing from the sources it had before, and a voice it is removing reads nothing from
  the sources it gets (a held note broadcast from a mono Keyboard would otherwise sound or retrigger there).
- The tap/scope of a polyphonic node shows the **sum of its voices**.
- Merge nodes sum voices without scaling (like a real polysynth); the limiter still protects. The demo
  patch's oscillator level is lowered so an 8-note chord does not live in the limiter.

### Keyboard node (polyphonic source)

- New parameters, appended after the existing three (indices 0–2 unchanged):
  3 `voices` 1–8 (default **8**), 4 `loop` 0–20 (0 = Off, default 0), 5 `tempo` 40–240 BPM (default 120).
- It owns its voices. Outputs Pitch, Gate, Velocity exist **per voice**.
- **Key events become raw:** JS sends `on(note, velocity)` / `off(note)` per key press and release (the FFI
  `engine_note_off` gains a note argument). Every Keyboard node receives them. The last-note-priority logic
  moves from JS `MonoKeys` into the Rust Keyboard node (used when voices = 1); JS keeps a held-key set
  only for dedupe and release-all.
- **Voice allocation (voices > 1):** a new note takes a free voice (gate off), preferring the one released
  longest ago; if none is free it **steals the voice holding the oldest note**, with a one-sample gate dip
  so the envelope retriggers. Note-off releases the voice holding that note **from the same source** (keys
  or loop), so a loop note never releases a held key of the same pitch. Glide applies per voice, from that
  voice's previous pitch.
- **Voices = 1:** exactly today's behaviour (tests stay green): last-note priority across keys and loop,
  glide, retrigger on new press, return to a still-held note without retrigger.

### Loops

- Loop data: a JS table `SynthCore.LOOPS` of 20 entries
  `{name, category: 'classical'|'synth'|'unusual', bpm, beats, notes: [[startBeat, lengthBeats, midiNote,
  velocity], …], exercises: '<one line>'}`. Notes may overlap (chords, legato). MIDI notes 21–108.
- The whole table is sent once to the engine when audio starts (`{t:'loops', buf}`, a flat Float32Array;
  new FFI `engine_set_loops(len)`), and again if the engine restarts. Selecting a loop is then just the
  `loop` parameter.
- Playback: while `loop` ≠ 0 the Keyboard node advances its own beat position at `tempo`, fires note-ons and
  note-offs at the exact sample (`round(beat · 60 / tempo · sr)` within the block), and wraps at `beats`.
  Changing `loop` releases the loop's sounding notes and restarts at beat 0. Changing `tempo` keeps the beat
  position. Loop notes use the node's `octave` parameter like keys do. Keys can be played on top.
- Choosing a loop in the inspector also sets `tempo` to the loop's `bpm` (the user can change it after).

### The 20 loops (content is the builder's, within this list)

Classical, public domain (short openings, faithful pitches and rhythm, arranged for one keyboard):
1. Bach — Prelude in C major, BWV 846 (arpeggiated 16ths; lots of notes)
2. Bach — Invention No. 1 in C, BWV 772 (two-voice counterpoint)
3. Mozart — Sonata in C, K. 545, opening (melody over Alberti bass)
4. Beethoven — Für Elise, opening (melody with broken-chord bass, gaps)
5. Satie — Gymnopédie No. 1, opening (slow, bass then chord, sparse melody; long tails)
6. Chopin — Prelude in E minor, Op. 28 No. 4, opening (slow repeated chords, soft)
7. Pachelbel — Canon in D, bass line with chords (sustained progression)
8. Debussy — Clair de lune, opening (soft chords, rubato-like long notes)

Synth (original patterns):
9. Acid bassline (16ths, accents by velocity, slides by overlapping notes → glide)
10. Trance arpeggio (16th up/down arpeggio over four chords)
11. Offbeat techno stabs (short minor chords on the offbeat)
12. Synthwave octave bass (8th notes bouncing between octaves)
13. Slow pad progression (four-note chords held a bar each; release and reverb)
14. Berlin-school sequence (long 16th sequence that shifts slowly)
15. Funk bass (syncopation, ghost notes at low velocity)
16. Chiptune arpeggios (very fast 32nd-note chord arpeggios)

Unusual (few notes, odd behaviour):
17. Ratchet: one note repeated 1, 2, 4, 8, 16 times per beat (envelope retrigger)
18. Leaps: C1 ↔ C7 jumps with overlaps (glide extremes, filter modulation range)
19. Drone and pings: one long low note, rare high pings, long silences (release, reverb tails)
20. Voice stealer: a 10-note cluster on top of a held chord (more notes than 8 voices; stealing)

## Editor and inspector

- Keyboard inspector: Voices slider, a **Loop** `<select>` with optgroups Classical / Synth / Unusual (and
  Off), Tempo slider; a one-line "exercises" hint under the Loop menu.
- Keyboard label on the grid: `Keyboard`, or `Keyboard · <loop name>` when one plays (ellipsis when
  long); the voice count is the ×N badge, not label text, and the node's tooltip adds "(8 voices)".
- "×N" badges on polyphonic nodes (at the right end of the node, between the bands where output tabs
  straddle its top and bottom edges); the label keeps equal room on both sides, so it stays centred.
- The piano strip and computer keys play chords when voices > 1.
- Demo patch: Keyboard voices 8, Loop Off; oscillator level lowered (builder picks the value so a
  four-note chord through the demo chain peaks around −6 dBFS).
- Old saved patches load with the new Keyboard parameters at their defaults (so they become 8-voice).

## Also fixed in this round (touches the same code)

The open regression from the last round: `EngineDriver` keeps the last graph buffer and the held final
graph, but slider edits send only `param` messages, so deleting/disconnecting a node replays stale
parameters for 30 ms and a param sent during the hold is reverted. With the graph layout changing to
version 2 anyway, `handle('param')` must patch the value into the stored current and pending graphs.

## Testing

- **cargo test:** voice allocation (free voice preference, oldest-note stealing with gate dip, release by
  note and source, glide per voice); voices = 1 unchanged (existing tests); poly → merge sums, mono → poly
  broadcast, fewer-voice sources; per-voice crossfade and NaN flag; voice-count change; loop timing
  (note-on lands on the exact sample at several tempos and sample rates), wrap, loop change releases notes,
  keys and loop together; subnormal flush per voice; bench: demo chain at 8 voices playing a dense loop
  < 10 % real time natively.
- **node test.mjs:** voice-count propagation (merge types, max of inputs, mic), graph v2 encoding, loop
  table validity (20 loops, unique names, categories 8/8/4, notes in range, starts inside `beats`,
  lengths > 0, velocities 0–1), loops buffer encoding, param patching into stored graphs (the regression
  test: mute an Output by param, delete it, master stays near 0), a wasm seam check that a chordal loop
  sounds and that 8 voices sum.
- **Browser:** Chromium (worklet and `?fallback`) and Firefox: pick each loop category and hear/measure
  output, play a chord on the computer keys, ×N badges visible and not overlapping tabs, inspector fits.

## Calls settled after the builder check (mine, owner may override)

- **Message queue with raw notes:** note events become an ordered FIFO (capped at 256, dropping the
  oldest). Notes are never merged across note numbers. The "a drain stops before an off that directly
  follows an on" rule applies **per note number**, so a quick chord tap after load still renders one block
  with every gate high. The engine decides retrigger itself (mono: a new press while the gate is high;
  poly: stealing).
- **Keyboard state across graph changes:** the per-node state (voices, held notes per source, loop
  position) is kept by node id like every other node, including through the 30 ms intermediate graph.
  A newly created Keyboard node starts silent: it does not pick up keys that are already held. The
  engine keeps the loop table for its lifetime; a Keyboard with Loop ≠ Off stays silent until the table
  arrives, and the host sends the table again whenever an engine (re)starts.
- **Voice counts per slot:** a node's voice count is the largest among **all** its connected inputs (so an
  Amp with a polyphonic audio input and a mono level input has 8 voices, and the level goes to every voice).
  The rules (same count: voice by voice; 1 voice: broadcast; fewer voices: extra voices silent) apply per
  input slot. A voice-count change upstream is resolved and sent in the same rewire. During a 20 ms slot
  crossfade, the old and the new source are each read per voice with their own rule and the fade weights
  apply per voice.
- **Loop velocity:** loop notes use their own velocities as written; the Keyboard `velocity` parameter is
  the velocity of computer keys and the piano strip only.
- **Fewer voices than loop notes:** stealing applies silently. Voices = 1 with a chordal loop is
  last-note priority with return to still-held notes. Held notes are tracked per (note, source) in mono
  mode too, so a loop note-off never releases a held key and vice versa.
- **Loops buffer:** its own engine buffer (`loops_alloc(len)` + `engine_set_loops(len)`), consumed in that
  call, separate from the graph buffer.

## Left to the builder

Exact loop notes within the list above (openings of a few bars, 2–8 bars, faithful for the classical ones),
voice-allocation tie-breaks, the internal layout of per-voice buffers, the loops buffer encoding, badge
styling, demo levels.
