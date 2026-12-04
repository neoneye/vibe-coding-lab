# DAG LAB synth — Drum Machine node (808/909-style)

Date: 2026-12-05. Builds on `2026-12-04-dag-lab-synth-design.md` and `2026-12-04-dag-lab-polyphony-loops-design.md`
(the synth as shipped in `dag-lab/`: Rust/wasm engine, per-voice nodes, Keyboard with 20 preset loops).

## Intent

The owner wants drum-machine mechanics in the synth, in the style of the analog drum synths (TR-808 / TR-909):
synthesized drum voices driven by a step sequencer, with **preset beats** so they can hear at once whether it
works and then tweak sounds while it plays. Same motive as the Keyboard loops: tweak without typing.

## Decisions made with the owner

- **808/909 drum synth**, not a sampler (not SP-404 style).
- **One Drum Machine node** holding the sequencer and every voice (not a modular sequencer + voice nodes; no
  trigger outputs this round).
- The design below (voices, 808/909 model switch, outputs, accent/shuffle/flam/choke, 32-step pattern editor,
  presets incl. test patterns, own tempo) was played back and approved ("Looks right").

## Goals

- Drop a Drum Machine onto the grid, put an Output under it, pick a preset: a beat plays.
- Every voice sounds recognisably like its analog drum-synth archetype and responds audibly to its knobs.
- Patterns are editable in the inspector and saved with the patch.
- Per-voice outputs so the kick can feed a Compressor sidechain, the snare a Reverb, etc., with the existing
  output picker.

## Non-goals

Samples (none ship with the project), trigger/gate outputs, a modular step sequencer, MIDI, song mode / pattern
chaining, per-step parameter locks, swing per voice, a shared transport with the Keyboard (later), playing drums
from the computer keys, stereo.

## Anti-goals

- A drum machine that starts by itself: new nodes have an empty pattern; the demo patch has none (see Demo).
- Copying a commercial product's look, name, or recorded beats from records: voices follow the well-known
  circuit recipes; presets are original grooves in generic styles; the node is called "Drum Machine".
- Clicks on edits or regressions in the "edits never click" rules; stuck or runaway voices.

## Approaches considered

1. **One Drum Machine node — chosen.** Sequencer + all voices inside; outputs Mix + one per voice.
2. Step Sequencer node + separate voice nodes with trigger inputs. Rejected: a kit is 8–10 nodes under one
   wide sequencer with per-node output picks; presets would have to rebuild a sub-patch.
3. Option 1 plus per-track trigger outputs. Deferred: doubles the output list; can be added later.

## The node

- Type `drums`, label **Drum Machine**, category source, **no input slots**, always **1 voice** (it is not part of
  Keyboard polyphony; the per-voice engine treats it like any mono source).
- **Outputs (12):** A Mix, B Kick, C Snare, D Low Tom, E Mid Tom, F High Tom, G Rimshot, H Clap, I Closed Hat,
  J Open Hat, K Cymbal, L Cowbell. Mix = sum of the voices at their levels (the per-voice outputs carry the same
  signal as their share of the mix).
- **Global parameters:** Run (on/off, default on), Model (808 / 909), Tempo 40–300 BPM (default 120), Shuffle 0–100 %, Flam 0–30 ms,
  Accent amount 0–1, Length 1–32 steps (default 16), Volume, Preset (0 = none, 1..N; menu only — see Presets).
- **Run / Stop (my call, after the builder check):** Run off stops the sequencer (no new steps) and lets
  sounding voices ring out — no cut, no click; Run on restarts at step 1. Picking a preset also switches Run on.
  A **new Drum Machine starts with an empty pattern** (silent until a preset is picked or steps are set), so
  dropping one onto the grid while audio runs makes no sound by itself. The grid label shows "stopped" when
  Run is off.
- **Per-voice parameters** (11 voices): Tune, Decay, Tone (where the archetype has one; otherwise absent or
  inert), Level. Ranges and defaults per voice are the builder's, chosen so the defaults sound like the archetype
  for the selected model.

## Voices (synthesized in Rust)

Follow the known circuit recipes, per model:

- **Kick:** 808 — bridged-T style sine with a pitch drop and long decay (boom); 909 — shorter, pitch sweep plus
  a click/noise transient (punch).
- **Snare:** two tuned oscillators (body) + filtered noise (snappy); 909 noisier, Tone mixes body vs snap.
- **Toms (L/M/H):** pitched sine/resonator with a short pitch drop; 909 adds a little noise.
- **Rimshot:** short, bright resonant click (two partials).
- **Clap:** filtered noise with 3–4 rapid re-triggered bursts and a reverberant tail.
- **Closed / Open Hat:** 808 — six detuned square oscillators through band-pass/high-pass (metallic); 909-model
  hats may use filtered noise + metallic partials (the original used samples; synthesis is fine). Closed hat
  **chokes** the open hat (cuts it with a fast fade, not a click).
- **Cymbal:** metallic square cluster, long decay, high-passed.
- **Cowbell:** two square oscillators (≈ 540 / 800 Hz on 808) through a band-pass, short decay.

Each voice: retriggering a sounding voice restarts it without a click (fast fade or phase-continuous restart).
Accent raises that step's level (and on kick/snare a bit of brightness) by the Accent amount. Flam (909 style)
plays an accented-step echo a few ms earlier/later, per the Flam time. Shuffle delays every second 16th by up to
a 16th-triplet amount. All DSP follows the engine's rules: no allocation in process, NaN guard, subnormal flush,
param smoothing, limiter behind.

## Sequencer

- 16th-note steps, Length 1–32, loops forever while audio runs. Steps fire on the exact sample (same timing
  approach as the Keyboard loop sequencer: position in f64, rebased on tempo change; tempo change keeps
  position).
- Each step per voice: off / on / accent.
- Starts at step 1 when audio starts; the Keyboard loop also restarts at audio-on, so equal tempos stay locked
  (no shared clock this round).
- Pattern change (preset pick or edit) takes effect at once without restarting the position; a preset pick
  restarts at step 1.

## Pattern data

- Stored on the node in the saved patch. (Plan decision: packed into 44 hidden integer params, 2 bits per step,
  so it rides the existing param/graph paths; JS helpers read and write single steps.)
- Reaches the engine through a path the builder chooses (extra node data in the graph buffer, or its own
  message like the loop table) — it must survive graph rewires and the 30 ms intermediate graph, and an edit
  must not restart or click.

## Presets (~16, JS data like `SynthCore.LOOPS`)

Original grooves in generic styles, each with model, tempo, shuffle, length and pattern:
house (four-on-the-floor), techno, electro, boom-bap, trap (hat rolls via 32nds — use Flam/ratchet-like fills
within the 16th grid, or 32-step length at double tempo, builder's call), breakbeat, disco, dembow, drum & bass,
Miami-bass/electro-funk, a slow ballad, a shuffle/swing groove. Test patterns: **Sound check** (each voice in
turn), **Accent ladder**, **Hat choke**, **Shuffle test**.

Picking a preset copies its pattern, model, tempo, shuffle and length into the node (edits are then the user's;
the menu shows the preset name until the pattern is edited, then "Custom" or similar).

## Inspector

- Run/Stop button, Preset menu (groups: Grooves / Tests), Model 808|909, Tempo, Shuffle, Flam, Accent, Length, Volume.
- **Step grid:** one row per voice, Length columns, beat groups of 4 visibly separated; click cycles
  off → on → accent; a playhead shows the current step while audio runs. Must fit the inspector at its normal
  width (520 px window checks as before) — compact cells, no overlap.
- Per-voice knobs (Tune / Decay / Tone / Level) beside or under each row; may be collapsed per voice. Builder's
  layout, but all 11 voices must be reachable without the inspector becoming unusably long.
- Scope works on any output (A–L).

## Editor and grid

- Add menu gets Drum Machine. Default size wide enough for its label. Its output picker on nodes below lists all
  12 outputs; the letter tab shows non-A picks as today.
- Grid label: `Drum Machine · <preset name>` (ellipsis).

## Demo patch

Unchanged by default (the drum machine is not in the demo, so nothing starts by itself). Optional builder's
call: a third column with a Drum Machine (preset chosen) into a Compressor and Output, which only sounds once
audio is on — acceptable only if the owner's demo layout stays tidy.

## Testing

- **cargo:** each voice renders finite, non-silent with its default params at 44.1/48/96 kHz; decay param
  changes measured decay time; tune changes measured pitch (kick/toms/cowbell); choke cuts open hat within a few
  ms without a step; retrigger without a step; step timing exact to the sample at several tempos/sample rates;
  shuffle offset; flam echo; accent raises level; per-voice outputs sum to Mix; bench (all voices busy, < 10 %
  real time natively).
- **node test.mjs:** presets valid (count, names unique, pattern shape, lengths, tempos in range); pattern
  encoding; wasm seam: each preset renders a beat (peak at Output tap in range, onsets near the expected step
  times), pattern edit mid-play doesn't restart or click.
- **Browser:** Chromium worklet / `?fallback` / file://; pick presets, edit steps, switch model; Firefox if it
  can be launched.

## Left to the builder

Exact DSP per voice and model, parameter ranges/defaults, how the pattern reaches the engine, preset content
within the list above, inspector layout of the step grid and per-voice knobs, the optional demo column.
