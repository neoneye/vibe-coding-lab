# DAG LAB - Synth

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
| Keyboard | - | A Pitch (Hz), B Gate, C Velocity | octave, glide, velocity |
| Oscillator | Pitch, Pitch mod | A Audio | wave (sine, saw, square, noise), duty, frequency (used when Pitch is empty, so it doubles as an LFO), octave, semitone, fine, mod depth, level |
| Microphone | - | A Audio | enabled (off by default), gain |
| Envelope | Gate | A Level | attack, decay, sustain, release, amount; triggers on a rising edge through 0.5 |
| Amp | Audio, Level | A Audio | gain; with Level connected: audio x level x gain |
| Mixer | Audio 1-4 | A Audio | level 1-4 |
| Filter | Audio, Cutoff mod | A Low-pass, B High-pass, C Band-pass, D Notch | cutoff, resonance, mod depth |
| Compressor | Audio, Sidechain | A Audio, B Gain reduction | threshold, ratio, knee, attack, release, makeup; detects on Sidechain when connected |
| Reverb | Audio | A Mix, B Wet | size, damping, pre-delay, mix |
| Output | Audio | - | volume; several Outputs are summed |

Every connection carries one stream of samples; any output may feed any input. The kinds shown in the
inspector (audio, pitch, gate, level) are a guide, not a rule. Oscillators use PolyBLEP saw and square, the
filter is a state-variable filter (all four responses at once), the compressor has a soft knee, and the
reverb is an 8-line feedback delay network. The engine is mono, played on both channels.

The output always goes through a 5 Hz DC blocker, a limiter at -1 dBFS and a hard clip, so no patch can
blast. Parameters are smoothed (about 10 ms), rewiring crossfades (20 ms), a new Output fades in (20 ms),
and a node that leaves the graph (deleted, or no longer reaching an Output) keeps running for 30 ms while
everything that read it fades out, so edits don't click. Nodes that don't reach an Output (and a
Microphone that is off) are drawn dimmed and not computed.

The demo patch has two columns: Keyboard into an oscillator and an envelope, through amp, filter and reverb;
and the Microphone (off) through compressor, filter and reverb. Reset patch brings it back.

## Playing

- Computer keys, tracker layout, one note at a time (last-note priority): lower octave
  `Z S X D C V G B H N J M`, upper octave `Q 2 W 3 E R 5 T 6 Y 7 U I`; `-` / `=` shift the octave.
- The Keyboard node's inspector has a clickable piano strip.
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
- The toolbar shows an output meter, DSP load (render time against the real-time budget) and the engine path.
- The patch autosaves to localStorage and reloads.

## Engine paths

Over http the engine runs in an AudioWorklet (128-frame blocks). Opened from `file://`, where the worklet
can't load, it falls back to a ScriptProcessor on the main thread (2048-frame blocks, so more latency; the
microphone lags noticeably). `?fallback` forces the fallback over http. The toolbar says which path is live.

## Building and testing

The wasm is embedded in `index.html` as base64 in `<script id="synth-wasm">`. After changing the Rust code:

    sh dag-lab/build.sh

(needs `rustup target add wasm32-unknown-unknown`). It replaces the whole block, so running it twice leaves
no diff.

Tests:

    cargo test --manifest-path dag-lab/rust/Cargo.toml   # DSP, graph swaps, limiter, timing
    node dag-lab/test.mjs                                 # layout wiring, encoding, keys, patch loading, wasm render

On macOS with only the Command Line Tools, `cargo test` may need `SDKROOT` pointing at the installed SDK.

## Notes for Future Phases (Phase 2)

Extract js, css, to separate files.
Make a backend using FastAPI + Flask.
Multi user login.

Data Structure: The nodes array is flat. For the backend (FastAPI), this JSON can be sent directly. The backend
would need to perform the same "Implicit Connection" logic to determine the execution order (topological sort
based on calculated edges).

Each output has a domain (`audio` today), so another kind of signal can be added later without connecting to
audio inputs.
