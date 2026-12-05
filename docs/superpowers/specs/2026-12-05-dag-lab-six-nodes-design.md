# DAG LAB synth — Delay, Step Sequencer, Sample & Hold, Quantizer, Distortion, Slew

Date: 2026-12-05. Builds on the synth as shipped in `dag-lab/` (Rust/wasm engine, per-voice nodes, Drum Machine,
Math node). A project: six new node types.

## Intent

I suggested five building blocks after the Math node; the owner asked for all of them ("impl them all"). They fill
the gaps in the node set:

- **Delay** — the only time-based effect today is Reverb; echoes, slapback, chorus/flanger and dub feedback need a delay.
- **Step Sequencer** — the Keyboard only plays its 20 preset loops; the owner wants to make basslines and arpeggios
  by clicking, without typing (the same hands-free tweaking the loops and drum presets were built for).
- **Sample & Hold + Quantizer** — generative patches: random stepped values snapped to a scale
  (noise → S&H → Quantizer → Oscillator is the classic random melody).
- **Distortion** — drive and gain staging for acid/303-style patches (Math's Power only shapes a little).
- **Slew** — smooths jumps in a control signal: glide after S&H/Quantizer, portamento on any pitch, envelope follower.

## Goals

- Six node types, each one Add-menu entry, wired, labelled and inspected like the existing nodes.
- Every node is click-free under edits (parameter moves, plugging/unplugging, mode switches) — the synth's standing rule.
- Faithful, musical DSP; no game mechanics.

## Non-goals

- A patch-wide tempo/transport (owner picked **own tempo knob** per node, option A). Sequencer and Delay each get a
  Tempo knob; they line up with the Drum Machine and Keyboard loops when set to the same BPM, the way drums and loops
  line up today.
- Stereo (the engine is mono), ping-pong delay, sample playback, MIDI.
- Changing existing nodes (except where an engine hook is needed and is a no-op for them).
- New demo patches (the Sequencer presets carry the hands-free part).

## Anti-goals

- A sequencer that plays ×N when it feeds a polyphonic column (the Drum Machine bug class).
- Any knob, mode or rewire that clicks, or a delay/distortion that blows up (NaN, runaway feedback) into the limiter.

## Approaches

1. **Separate nodes, one per job — chosen.** Matches how the synth is built (one Add entry each, Math precedent),
   each node small and testable. Six Add entries.
2. One "Utility" node holding S&H, Quantizer and Slew behind a mode menu — fewer entries, but a menu that changes
   what the slots mean is confusing and blocks chaining S&H → Quantizer → Slew in one column. Dropped.
3. Delay and Distortion as modes of an "FX" node — same objection; and Delay needs its own outputs (Mix/Wet). Dropped.

## Shared rules (all six)

- Per-voice like Amp/Filter (one instance per voice) except the Step Sequencer (one instance, see below).
- Continuous knobs smoothed (`Smoothed`, ~10 ms) — first set snaps; non-finite input or result → 0; subnormals
  flushed; no allocation in `process` (buffers allocated in `new`).
- Menus (mode/scale/sync) switch with a short crossfade (~10 ms) like Math's operation switch.
- Type codes 12–17 in this order: Delay 12, Step Sequencer 13, Sample & Hold 14, Quantizer 15, Distortion 16, Slew 17.
- Categories: Delay, Distortion → effect; Step Sequencer → source; Sample & Hold, Quantizer, Slew → control.
- Old patches load unchanged; a new node missing params gets defaults.
- Each node gets a grid label with its key setting (builder's wording, e.g. `Delay · 375 ms`, `Delay · 1/8.`,
  `Seq · 16 steps`, `Quantizer · C minor`, `Distortion · Fold`, `Slew · 50/200 ms`), a README Nodes-table row and,
  where non-obvious, a short README section.

## Delay (my calls)

- Slots **Audio, Time mod**; outputs **A Mix, B Wet**.
- Params: Time 1–2000 ms (log, default 375); **Sync** menu Off · 1/1 · 1/2 · 1/4 · 1/4 dotted · 1/8 · 1/8 dotted ·
  1/8 triplet · 1/16 (default Off — Time knob rules; otherwise time = note length at Tempo); **Tempo** 40–300 BPM
  (default 120); Feedback 0–0.95 (default 0.4); Tone = low-pass in the feedback path 500–20000 Hz (log, default
  6000); Mod depth 0–50 ms (Time mod adds `input × depth`, so an LFO on Time mod gives chorus/flanger); Mix 0–1
  (default 0.35).
- Time changes glide like tape (delay time smoothed, ~50–100 ms, fractional read with interpolation): pitch bends,
  never clicks. Feedback path has gentle saturation so it stays bounded at any setting; with 0.95 and loud input it
  must not exceed the input level by more than a few dB.
- Buffer covers the longest synced time (1/1 at 40 BPM = 6 s) + max mod depth at the running sample rate, so a synced
  echo is never cut short (my call: about 1.2 MB a voice at 48 kHz, ~9 MB for 8 voices); allocated per voice in `new`.

## Step Sequencer (my calls, owner: own tempo knob)

- **One instance, mono**, like the Drum Machine: it does **not** broadcast into a polyphonic consumer (read on voice 0
  only), so it never plays ×N. Same outputs as the Keyboard: **A Pitch (Hz), B Gate, C Velocity**, so it drives any
  chain the Keyboard drives.
- Slot **Clock** (optional): when plugged, each rising edge through 0.5 advances one step and Tempo/Rate are ignored;
  when empty it runs on its own clock.
- Params: Run (default on, like the Drum Machine), Tempo 40–300 BPM (default 120), Rate (1/4, 1/8, 1/16 default,
  1/16 triplet), Length 1–16 steps (default 16), Gate length 5–100 % of a step (default 50), Glide (slide time,
  default 60 ms), Octave −3..+3, Preset (UI only, like drums); per step (hidden): note (MIDI 48–72, the grid's two
  octaves C3–C5), on/off, accent (velocity 1.0 vs 0.7), slide.
- **Octave transposes what you hear** (whole octaves, like the Keyboard's Octave); the grid always shows the stored
  notes C3–C5 and its header says the octave shift. (My call: one note range, nothing hidden outside the view.)
- **Slide works like a TB-303 (my call):** a step with slide holds the gate into the next step (no retrigger, so the
  Envelope keeps going) and its pitch glides into the next step's note over Glide. A slide into the same note is a
  tie; there is no separate tie flag. Every other on-step retriggers: the gate drops for at least 1 ms before it, even
  at Gate length 100 %. A slide into an off step ends the note at that step's start.
- With Clock plugged, a step lasts from one clock edge to the next; Gate length is a share of the last measured gap.
- Timing as the Drum Machine: sample-accurate, f64 position rebased on tempo change and wrap; rewinds on Run 0→1,
  `restart` (preset pick) and `ctx.loops_gen` (audio on), so at equal tempo it stays locked with drums and loops.
  `readout()` = current step for the playhead.
- Inspector: a piano-roll grid, 16 step columns × 25 note rows (C3–C5), click to set a step's note (clicking its lit
  cell turns the step off), plus rows for accent and slide. ~8 presets (an acid line,
  an arpeggio, a minor bassline, …) chosen from a Preset menu that behaves like the Drum Machine's (an edited preset
  shows as edited; picking it again reverts).

## Sample & Hold (my calls)

- Slots **Input, Trigger**; output **A Held**.
- On each rising edge of Trigger through 0.5 (like the Envelope's gate) it takes the Input's value and holds it.
  Trigger empty → its own **Rate** knob (0.1–50 Hz, log, default 4) triggers. Input empty → it samples a random
  value in −1..1 (each voice its own random sequence).
- Output is stepped by design (put a Slew after it to round it).

## Quantizer (my calls)

- Slot **Pitch**; output **A Pitch (Hz)**.
- Params: **Input** menu — *Pitch (Hz)* (default) or *Control (−1..1)*, which maps −1..1 across **Range** octaves
  (1–4, default 2) centred on the root at **Octave** (default 4, so 0 → C4 with root C) — so noise → S&H → Quantizer
  needs no Math in between. **Root** C..B (default C), **Scale** Chromatic · Major · Minor · Dorian · Harmonic minor ·
  Pentatonic major · Pentatonic minor · Blues · Whole tone (default Minor), **Transpose** −24..+24 semitones.
- Transpose shifts the input before snapping, so the output stays in the chosen scale (my call: a quantizer keeps
  you in key). In Pitch (Hz) mode Octave and Range are ignored.
- Snaps to the nearest scale note in pitch (log) space with a little hysteresis so an input hovering on a boundary
  doesn't chatter. Input ≤ 0 Hz (Pitch mode) → 0 (silence, like an unplugged Pitch). Output steps by design.

## Distortion (my calls)

- Slot **Audio**; output **A Audio**. (Drive modulation = Math Multiply before it.)
- Params: **Mode** Soft (tanh) · Hard (clip) · Fold (wavefolder) · Tube (asymmetric, adds even harmonics) — default
  Soft; Drive 0–48 dB (default 12); Tone (post low-pass 500–20000 Hz, default 8000); **Bits** 1–16 (16 = off);
  **Downsample** 1–32 (1 = off); Mix 0–1 (default 1); Level −24..+6 dB (default 0).
- Drive is gain-compensated so turning it up changes colour more than loudness (builder: roughly matched RMS on a
  sine). The shaper runs oversampled (≥ 4×) to keep aliasing down; the bit/rate crusher aliases on purpose.
- Mode switch crossfades; Tube's DC offset is removed (DC blocker).

## Slew (my calls)

- Slot **Input**; output **A Out**.
- Params: **Rise** and **Fall** time 0–5000 ms (log-ish, default 50 each); 0 = passes straight through.
- Exponential (one-pole) per direction, so it behaves the same on pitch in Hz and on ±1 control; the time is to
  reach ~95 % of a jump (builder may pick the exact convention and say so in the README).
- Envelope follower: Math Difference with B = 0 (|A|) → Slew (fast rise, slow fall).

## Constraints

- Rust/wasm engine (`dag-lab/rust/`), `sh dag-lab/build.sh` re-embeds the wasm; the JS side in `dag-lab/index.html`
  (shared code tested via SynthTests), wasm seam checks in `dag-lab/test.mjs`.
- Click tests measure level (RMS/peak) as well as sample steps.
- Graph buffer and param encoding are unchanged (params are f32 — integer hidden params are exact).

## Testing

- cargo per node: reference behaviour (delay time/feedback decay and tone, sequencer step timing sample-exact and
  locked to drums at equal tempo, tie/slide/accent, S&H edge sampling and rate, quantizer table per scale incl.
  boundary hysteresis, distortion shapes/gain compensation/aliasing bound, slew times both directions), edits without
  steps, bounded output under extreme settings, per-voice independence, sequencer not ×N under a poly consumer.
- test.mjs: types/params/labels/defaults; wasm seam checks per node (e.g. delay echo at the set time, sequencer
  plays its pitches in order, noise → S&H → Quantizer gives only scale notes, slew after S&H rounds steps).
- Browser: add each node, play, edit while playing, sequencer grid and presets, 520 px inspector; Firefox unchecked if
  it can't be launched.

## Left to the builder

Exact smoothing/glide times, interpolation kind, saturation curve, oversampling filter, gain-compensation formula,
the eight sequencer presets, label wording, piano-roll styling, README wording.
