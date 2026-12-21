# Forward-Forward bit-level text model — design

Date: 2026-06-17

Moved 2026-12-21 from `neoneye_lab/binary_classifier/` to `forward-forward-goodness/`. The page later dropped the Web Worker for a requestAnimationFrame loop with a per-frame time budget; the Threading section below is the original plan.

A single self-contained HTML page implementing Geoffrey Hinton's Forward-Forward
(FF) algorithm, trained on text **one bit at a time** instead of on tokens.

## Goal

Demonstrate FF learning to predict text at the bit level. The user uploads a
text file (e.g. `train/frankenstein.txt`, `train/shakespeare.txt`). The model is
an order-1 next-byte predictor: given the current byte and a target bit-position,
it predicts a single bit of the *next* byte. Looping bit-positions `0..7`
assembles the next byte, enabling autoregressive text generation.

## Encoding

- **Input (264 dims)**: `onehot8(bit_position)` ++ `onehot256(current_byte)`.
- **Output**: a single bit.
- **Target** for example `(cur, next, p)`: `(next >> p) & 1`.

## Forward-Forward formulation: "goodness IS the classifier"

No label is embedded in the input. Instead:

- **Positive examples** = contexts whose true target bit is `1`.
- **Negative examples** = contexts whose true target bit is `0`.

The network learns "high goodness ⟺ target bit is 1." At inference the goodness
score is thresholded to emit the bit. This matches the 264→1 layout with no label
slot.

## Data pipeline

1. Read the file as raw bytes — the whole document (no length cap).
2. Compute, over the whole file, counts `(#bit1, #bit0)` per
   `(current_byte, bit_position)` to derive the alphabet and the order-1
   majority-vote baseline shown on the accuracy chart.

## Training loop (continuous, random chunks)

Training runs continuously, not in epochs: each step grabs a **random
contiguous chunk of `batch` bytes** from the document, processes it left-to-right
(carrying the recurrent state within the chunk, reset at the chunk start), and
applies one Adam update for the chunk. Stats are aggregated over a reporting
window and the charts redraw on a **user-selected time interval** ("Stats update
every": 1s/2s/5s/10s/20s/30s/1m/2m, default 2s), independent of chunk throughput.
Scalar/per-bit stats average over the interval; the goodness histogram is built
from a persistent ring buffer of the last ~20 000 samples (bounded memory even at
the 2m setting). Press **Pause** to halt (resumable) or **Reset** to discard.
There is no epoch count, max-bytes cap, or progress bar.

## Network

- Configurable **L hidden layers** × **W units** (UI knobs).
- Each layer: `Linear → ReLU`, then **L2-normalize** the activation vector before
  feeding the next layer (Hinton's normalization so later layers cannot cheat off
  raw activation magnitude).
- **Goodness** of a layer = sum of squared post-ReLU activations.
- **Local loss per layer** (no backprop across layers; each layer trains on the
  *detached* normalized output of the layer below): logistic loss pushing positive
  goodness above threshold `θ` and negative goodness below `θ`.
  - `loss_pos = softplus(θ − goodness)`, `loss_neg = softplus(goodness − θ)`.
- `θ` is a knob (default ≈ W).
- Optimizer: Adam, plain JS, Float32Array math.

## Inference, classification, generation

- **Classify bit**: forward the input through all layers, sum `(goodness − θ)`
  across layers → `score`. `score > 0` → bit `1`.
- **Probability / sampling**: `p1 = sigmoid(score / T)`, `T` = temperature knob.
- **Generate**: seed from typed text (uses its last byte); loop `p = 0..7` to
  assemble each next byte, append, repeat for *N* bytes; render text.

## Threading (Web Worker)

All heavy math — data prep, the network, the training loop, and generation — runs
in a **Web Worker**, so the UI thread never blocks (no "page is slowing down"
warning). The worker source lives in a `<script type="text/worker">` tag and is
launched from a Blob URL (works from `file://`). The main thread only touches the
DOM and Chart.js. They communicate by messages: main → worker `{data, params,
train, pause, reset, gen, export, import}`; worker → main `{data, started, report,
reset, gen, weights, imported}`. The worker holds the net and `seqBytes`; each
`report` carries the loss/accuracy/histogram/per-bit stats **and a freshly
generated text sample**, so the Generated-text area refreshes on every stats
interval.

## UI (single HTML file, vanilla JS + Chart.js via CDN)

- **Data loading**: file picker + drag-drop (works from `file://`); quick-load
  buttons for `train/frankenstein.txt` and `train/shakespeare.txt` that activate
  only when the page is served over HTTP (`fetch` of a relative path).
- **Knobs**: layer count, layer width, learning rate, θ (auto), recurrent
  neurons R, batch (chunk bytes), memory α, stats-update interval, temperature,
  generate-length.
- **Buttons**: Train · Pause · Reset · Generate.
- **Charts** (all redraw each reporting window, x-axis = KB seen): per-layer
  training loss; bit-classification accuracy vs the order-1 majority baseline;
  goodness histogram (positive vs negative); a per-bit heatmap table (8 rows)
  with each bit-position's accuracy and mean goodness for bit=1 vs bit=0.
- **Output**: generated-text box, live status/log.
- **Auto-generate**: a checkbox that, every 10 s, samples 20 bytes from the seed
  and appends a seed-prefixed line to the output box (last 40 kept) — runs during
  training so you watch samples evolve.
- **Weights export/import**: serialize the net (layer W/b, θ, R, alphabet) to a
  JSON file and reload it for inference without retraining (round-trip exact).
- **Responsiveness**: training runs in chunked batches that yield to the event
  loop so the page stays interactive (Web Worker is a possible future upgrade).

## Expectations

The classifier half works well: FF cleanly separates the positive/negative
goodness distributions and bit-classification accuracy approaches the
majority-vote ceiling (~74–78% on a 20–50 KB slice).

Generation is intrinsically weak — and the headless tests confirm it is worse
than "Markov-ish": predicting each of the 8 bits *independently* from a single
preceding byte discards the joint dependence between a byte's bits, so the
assembled byte is usually an off-distribution value (commonly `0x60` `` ` ``)
that never starts a context, and the autoregressive loop collapses. An optional
"reseed when context is unseen" toggle draws a byte from the training frequency
distribution to keep the loop alive, but cannot manufacture coherence. This
collapse is the genuine finding of the bit-decomposition experiment, not a
defect.

## Recurrent extension (added after initial build)

To give the model memory beyond a single byte, `R` neurons (default 20) from each
layer are carried into the next byte's input:

- Layer-0 input grows to `264 + R·L`; the extra slots hold the recurrent state.
- One "iteration" = one byte. The state stays constant across the 8 bit-position
  passes for the current byte; after the byte is committed, a snapshot = mean of
  the first `R` activations of each layer over those 8 passes is taken, and the
  state is updated by a **leaky carry**: `state = (1-α)·state + α·snapshot`
  (memory knob `α`, default 0.3). α=1 reproduces full per-byte overwrite (~1-byte
  memory); smaller α retains older context for many bytes. The state is
  **detached** (no backprop through time — still pure FF, the state is just input
  features). The state is zeroed at the start of each random chunk.
- Each training step processes one random `batch`-byte chunk and applies one Adam
  update (see the training loop above). `R = 0` runs the same loop with an empty
  state (order-1); `R > 0` adds the recurrent carry.
- Generation warms the state on the seed, then carries it across generated bytes.

### Continued training across files

Train always continues the current model: when a model exists and its
architecture (layers, width, R) matches the current knobs, it reuses the weights,
θ, and Adam state — so you can load a different file and keep training the same
model — and because chunks are read live from the loaded document, loading a new
file while training simply continues on the new data. A fresh model is built only
when none exists, the architecture changed, or the user clicks **Reset**. Reset
asks for confirmation, naming how much would be lost (cumulative training
wall-time, KB seen, and chunk count are tracked per model, e.g. "You will lose 2h
of training (1234 KB over 56789 chunks)"); if training is active it stops the loop
first, then clears the net, counters, and charts. The byte input is a full 256-way
one-hot, so a model trained on one file's alphabet handles another's without any
remapping.

### θ auto-calibration (important)

With He-init weights and L2-normalized activations, a layer's goodness at init is
≈ 0.2–0.3, so a fixed θ like "number of units" leaves every score negative and the
network produces no discriminative gradient (a long frozen-accuracy plateau). θ is
therefore auto-calibrated each run to the mean initial per-layer goodness, so
scores straddle 0 from epoch 1. This made both modes converge an order of
magnitude faster; the recurrent model then slightly exceeds the order-1 majority
baseline (~78% vs ~77.6%), confirming the carried state adds usable context.

## Out of scope (YAGNI)

- Wider explicit context windows (`N` previous bytes) — superseded by the
  recurrent state.
- Label-embedding FF variant or FF-features + linear readout.
- Web Worker / GPU acceleration.
- Persisting trained weights.
