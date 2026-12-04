# DAG LAB synth — design

Date: 2026-12-04. Project folder: `dag-lab/` (modified in place).

## Intent

`dag-lab/` is a Werkkzeug-inspired grid editor: one-unit-tall nodes snap to a 50×50 grid and connect by
adjacency instead of wires (a node's inputs are the nodes directly above it that overlap it horizontally).
Today it is only an editor — nodes have a name, position and width, there are no types, parameters or
evaluation, and the demo nodes are graphics-flavoured (Texture, Blur, ColorCorrect, Screen).

The owner wants it turned into a **live, audio-only modular synth**: the graph runs continuously, you play
notes on the computer keyboard and/or process the microphone live, and every edit is heard immediately.
Graphics may be added later as a separate signal domain, so nothing graphics-specific remains now, but the
design must not paint itself into an audio-only corner.

## Decisions made with the owner

- **Live graph**, not an offline render. A Microphone node makes live processing possible.
- **Building blocks requested:** waveform (sine | saw | square | noise, with duty cycle), compressor, reverb,
  filters, microphone, keyboard.
- **Keyboard node, monophonic** (one note at a time), played on the computer keyboard.
- **Multiple outputs per node.** A node X may have outputs A, B, C… A node Y below X consumes **output A by
  default**; a picker on Y switches it to another of X's outputs.
- **Inputs fill left to right.** Each node type has fixed, ordered input slots; the nodes above fill them in
  order of their x position. Swapping inputs means moving nodes.
- **Engine in Rust compiled to WASM**, our own DSP for every node (chosen over the browser's built-in audio
  nodes, accepting ~2–3× the work, for owning the sound, sample-accurate modulation, `cargo test`-able DSP and
  a reusable engine).

## Goals

- A playable synth in one page: build a patch by stacking nodes, hear it, tweak parameters live.
- Live mic processing through the same effects.
- Edits (move, resize, add, delete, parameter change, output pick) never click, pop or blast.
- The layout alone tells you the wiring; the inspector tells you the rest.

## Non-goals (for this round)

Polyphony, Web MIDI, stereo processing (engine is mono, played on both channels), graphics nodes,
recording / WAV export, patch file import/export, undo, feedback loops (the layout makes the graph acyclic
by construction), the README's phase-2 backend / multi-user.

## Anti-goals

- The microphone switching on by itself or feeding back through speakers.
- Sudden loud output (a safety limiter sits before the speakers, always).
- Any node or label that reads as graphics (Texture, Blur, Screen, ColorCorrect, "Generator", "Filter" as
  generic categories).
- Game-like additions.

## Approaches considered

1. **Browser's built-in Web Audio nodes** (Oscillator, Biquad, DynamicsCompressor, Convolver). Least code,
   runs from `file://`, C++ speed. Rejected by the owner in favour of owning the DSP.
2. **Rust/WASM engine — chosen.** One audio-thread processor hosts the whole graph in WASM; all DSP is ours.
   Performance is equal to or slightly below option 1; the gain is control, testability and reuse.
3. **Hybrid** (built-in nodes + one custom pulse oscillator). Rejected: little gain, still has the
   `file://` worklet problem.

## Architecture

```
 editor (JS, main thread)              audio thread
 ─────────────────────────            ───────────────────────────────
 nodes[] on the grid                    AudioWorkletProcessor
   │ resolveGraph() — pure JS,            └ WASM engine (Rust)
   │   tested by test.mjs                     nodes by id, state kept
   ▼                                          process(128 frames)
 resolved graph ── command buffer ──►   mic in ─► graph ─► limiter ─► out
 param changes  ── messages ────────►
 note on/off    ── messages ────────►
 scope / meters ◄── messages (~30 Hz) ──
```

- **Rust crate** in `dag-lab/rust/`, no dependencies, plain `extern "C"` FFI (no wasm-bindgen), same pattern as
  `swarm-genetic-programming/`. `dag-lab/build.sh` builds `wasm32-unknown-unknown --release` and embeds the
  wasm as base64 into `index.html` between marker comments, so the page stays one self-contained file
  (my call; swarm used a separate committed `.js`, either works from disk).
- **Worklet path:** the processor module is a Blob URL; the wasm bytes are sent to it and instantiated there.
- **Fallback path:** under `file://` `addModule` rejects (opaque origin), so a `ScriptProcessorNode` on the
  main thread runs the **same** wasm with the same render call. Higher latency; the mic lags noticeably.
  Meters, scope, params and notes must be routed to whichever engine is actually rendering. The toolbar shows
  which path is live. Both paths must be tested deliberately (force the fallback).
- **FFI surface (sketch):** `alloc/free`, `engine_new(sample_rate)`, `engine_set_graph(ptr, len)` (a flat
  u32/f32 command buffer: node id, type, params, and per input slot the upstream node id + output index),
  `engine_set_param(node_id, param_index, value)`, `engine_note_on(note, velocity)`, `engine_note_off(note)`,
  `engine_input_ptr()` (mic samples), `engine_process(frames)` → output pointer, `engine_tap(node_id, output)`
  for the scope, `engine_load()` for DSP-time statistics. Exact encoding is the builder's.
- **Graph swaps keep state.** Nodes are matched by id across `set_graph`, so oscillator phase, envelope stage
  and reverb tails survive re-wiring. Newly wired connections crossfade over ~20 ms to avoid clicks.
- **Evaluation:** topological order from the layout (rows top to bottom), one buffer per node output per block.
  Only nodes upstream of an Output node (plus the selected node, for the scope) are computed.
- **Parameter smoothing:** ~10 ms one-pole on continuous parameters to avoid zipper noise.
- **Safety:** Output nodes are summed, then a fixed brick-wall limiter at about −1 dBFS, then a hard clip at
  ±1. NaN/Inf in any buffer is zeroed and the node flagged.

## Signals and connections

- Every connection carries one f32 sample stream. Within the audio domain **any output may feed any slot**;
  outputs carry a *kind* label shown in the UI (audio, pitch Hz, gate 0/1, level 0–1) to help the user, not to
  forbid connections.
- Each output also has a **domain** (`audio` for now). A future graphics domain cannot connect to audio slots;
  mismatched domains show as not connected.
- **Inputs of a node** = nodes in the row directly above whose span overlaps it horizontally, sorted by x, and
  assigned to the node's slots in order. Extra nodes beyond the last slot are **not connected** (shown in red in
  the inspector, "no free input"). Missing inputs leave a slot empty (the node falls back to its parameter, e.g.
  Oscillator uses its own frequency).
- **Output picker:** stored on the lower node, keyed by the upstream node id (`node.pick[upstreamId] =
  outputIndex`), default output A (index 0). Kept if the nodes are moved apart and back. Duplicating nodes copies
  their picks.
- A node may feed several nodes below (fan-out).

## Node catalogue

Outputs are listed A, B, C… in order. Ranges are starting points; the builder may adjust.

| Node | Input slots (left → right) | Outputs | Parameters |
|---|---|---|---|
| **Keyboard** | — | A Pitch (Hz), B Gate (0/1), C Velocity (0–1) | octave −3…+3, glide 0–1000 ms, velocity 0–1 (computer keys have none) |
| **Oscillator** | 1 Pitch (Hz), 2 Pitch mod | A Audio | wave sine/saw/square/noise, duty 1–99 % (square only), frequency 0.01–20 000 Hz (used when slot 1 is empty — so it doubles as an LFO), octave, semitone, fine cents (transpose the incoming pitch), mod depth (octaves per unit of slot 2 — an LFO here gives vibrato), level |
| **Microphone** | — | A Audio | enabled (**off by default**), gain. Shows a headphones warning. Requests the mic only when enabled; echo cancellation / noise suppression / auto gain **off** (music use) |
| **Envelope** | 1 Gate | A Level (0–1) | attack, decay, sustain, release, amount. Triggers on a rising edge through 0.5, so an LFO into Gate retriggers it |
| **Amp** | 1 Audio, 2 Level | A Audio | gain. With slot 2 connected: out = in × level × gain |
| **Mix** | 1–4 Audio | A Audio | level 1–4 |
| **Filter** | 1 Audio, 2 Cutoff mod | A Low-pass, B High-pass, C Band-pass, D Notch | cutoff 20–20 000 Hz, resonance, mod depth (octaves per unit of slot 2). A state-variable filter gives all four at once — the second multi-output node |
| **Compressor** | 1 Audio, 2 Sidechain | A Audio, B Gain reduction (0–1) | threshold dB, ratio, knee dB, attack, release, makeup dB. Detects on slot 2 when connected, else slot 1. Output B allows ducking |
| **Reverb** | 1 Audio | A Mix (dry + wet), B Wet only | size/decay, damping, pre-delay, mix |
| **Output** | 1 Audio | — | volume. Several Output nodes are summed |

DSP choices (my calls, the builder may refine): PolyBLEP anti-aliasing for saw and square; white noise from a
fixed-seed PRNG; Simper/Cytomic TPT state-variable filter (stable under fast modulation); feed-forward
compressor with dB-domain gain computer and soft knee; an 8-line feedback delay network reverb with damping
in the loop. Velocity scales nothing by itself — route it where you want it (e.g. into Amp level).

## Keyboard (playing)

- Mono, **last-note priority**: pressing a key while another is held switches pitch (with glide) and
  retriggers the gate; releasing it returns to the still-held previous note.
- Computer keys, tracker style: lower octave `Z S X D C V G B H N J M` (C…B, black keys on the row above),
  upper octave `Q 2 W 3 E R 5 T 6 Y 7 U I`. Octave shift on `-` / `=` (mirrors the node's octave parameter).
- Notes are ignored while a text field/slider/select has focus. Backspace still deletes nodes as today.
- All Keyboard nodes receive the same notes.
- A small clickable piano strip in the Keyboard node's inspector (for mouse/touch, and testing).

## Editor changes

- **Toolbar:** title "DAG LAB" stays; "Add Node (Generator)" / "Add Node (Filter)" are replaced by an **Add ▾**
  menu listing the catalogue. An **Audio on/off** button (browsers need a gesture; the first note key also
  starts audio). An output level meter, a **DSP load %** readout (time spent per block vs the block's real-time
  budget — the owner's interest is performance), and the engine path (worklet / fallback). **Reset patch**.
- **Context menu on empty grid:** "Add ▸ <type>" places the node at the clicked cell. On a node: delete (as now).
- **Node look:** label is the type plus its key setting ("Osc saw 220 Hz", "Filter 800 Hz"); colour by category
  (sources: Keyboard/Oscillator/Microphone; control: Envelope/Amp/Mix; effects: Filter/Compressor/Reverb;
  Output). When a connection uses an output other than A, a small letter tab (e.g. "B") is drawn on the lower
  node's top edge over the overlap. A red tab marks an unconnected extra input. A muted/disabled Microphone and
  nodes not reaching any Output are drawn dimmed.
- **Inspector (single selection):** type and editable name; parameters as sliders with typed numeric fields and
  units (log scale for Hz and times); **Inputs**: one row per slot — slot name, the upstream node, and the
  output picker (dropdown "A Pitch / B Gate / C Velocity"); **Outputs**: list with kinds; a **scope** of the
  selected node's picked output (tabs per output), fed from the engine. Multi-selection shows the count as now.
- **Persistence:** the patch autosaves to `localStorage` (guarded — the Browser pane serves files without it)
  and reloads; Reset patch restores the demo.
- Existing editing (drag, snap, resize, box select, Option-drag duplicate, Backspace delete, zoom) keeps working.

## Demo patch (initial state)

Two columns that show both uses:

```
[ Keyboard                ]          [ Microphone (off)  ]
[ Osc saw  ][ Envelope    ]          [ Compressor        ]
[ Amp                     ]          [ Filter            ]   picks A Low-pass
[ Filter                  ]          [ Reverb            ]
[ Reverb                  ]          [ Output            ]
[ Output                  ]
```

Osc picks Keyboard A (Pitch), Envelope picks Keyboard B (Gate) — the picker is visible from the first load.

## Page and gallery

- `<title>` "DAG LAB - Synth"; new `<meta name="description">` (≤ 160 chars) about a Werkkzeug-style modular
  synth whose nodes connect by stacking; `dag-lab/README.md` rewritten for the synth (keep the phase-2 notes);
  the line in the root `README.md` updated; `gallery-tags.yaml`: `dag-lab: tool, audio`; new
  `screenshot1.*`; run `python3 build_gallery.py`.

## Testing

- **`cargo test`** (DSP): oscillator frequency and measured duty cycle; PolyBLEP output bounded; filter −3 dB
  near cutoff for LP/HP; envelope stage timings and retrigger on rising edge; compressor static curve matches
  threshold/ratio/knee; reverb decay roughly follows the size setting and stays finite; topological evaluation
  order; node state survives `set_graph` with the same ids; no NaN with extreme parameters; a whole demo patch
  well under the 128-frame real-time budget natively.
- **`node test.mjs`** (JS, no browser): `resolveGraph` — overlap rule, left-to-right slot order, extra inputs
  unconnected, default output A, stored picks, domain mismatch; command-buffer encoding; keyboard key→note map
  and last-note priority. Can also load the wasm in Node and render a block.
- **Browser:** Chromium and Firefox; worklet path over http and the forced fallback from `file://`; mic via a
  fake device; screenshots of the editor, inspector with picker and scope; no overlapping labels.

## Calls settled after the builder check (mine, owner may override)

- **Rewiring happens on drop**, and on each resize step — not continuously while a node is dragged. An invalid
  drop that animates back never changes the sound.
- **Oscillator slot 2 "Pitch mod"** (in octaves, with a depth parameter) so an LFO beside the Keyboard gives
  vibrato directly; slot 1 stays absolute Hz.
- **Microphone is forced off on page load**, even if the saved patch had it on.
- **Duplicating a group remaps picks**: a pick pointing at a node inside the copied group points at that node's
  copy, so a duplicated Envelope keeps reading Gate.

## Left to the builder

Exact DSP algorithms and parameter ranges within the choices above, command-buffer encoding, colours,
inspector layout details, crossfade length, scope rendering, how the wasm reaches the worklet (bytes vs
compiled module — check both browsers).
