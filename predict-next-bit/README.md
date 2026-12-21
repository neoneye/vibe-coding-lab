# Predict Next Bit

Train a small recurrent Forward-Forward model in your browser and watch its generated text change. Try predicting the eight bits of a byte directly, or predict counts and infer the bits from those counts.

## Run on localhost

From the repository root (`vibe-coding-lab`), start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Predict Next Bit](http://localhost:8000/predict-next-bit/). Keep the terminal open while using the site. Press **Ctrl+C** there to stop the server. If port 8000 is busy, change it in both the command and the URL.

The page needs no build step. It loads Chart.js from jsDelivr, so allow internet access for that script. The server supplies the two bundled books over HTTP. Opening the HTML directly from disk can prevent the book buttons from working. Training and generation run in your browser.

The same server also hosts [Next Bit Lab](http://localhost:8000/next-bit-lab/). That [Rust/WASM experiment](../next-bit-lab/README.md) compares Forward-Forward, Transformer and Looped Transformer. It feeds each sampled bit back immediately. Predict Next Bit makes several predictions from the preceding byte and recurrent memory, then chooses a complete byte.

## First run

1. Under **Data**, click **train/frankenstein.txt**. You can also load Shakespeare or drop your own files. Multiple files form one continuous byte stream.
2. Select **8 bits** for a simple baseline. Leave the other settings unchanged and click **Train**.
3. Watch **Generated text** and the charts. They refresh every two seconds by default. Change the seed text, length or temperature and click **Generate** for another sample. Lower temperatures favor higher-scoring bytes.
4. **Pause** retains the weights. Use **Export JSON** to save them before **Reset**. Try **Normalized count → 8 bits** or the default **Triangle · 8 counts** and compare the results with the same seed text.

## What the model learns

Each training step draws a contiguous chunk of bytes. The model carries memory within that chunk and clears it at the next chunk. Each layer measures its own goodness by summing its squared activations. It learns locally to put that goodness above or below a threshold for a binary target, or to match a normalized count. There is no separate classifier.

Bit 0 is the least significant bit. When a later output uses an earlier count, it receives the model's estimate. The real count supplies the training target.

| Prediction mode | Outputs for one byte |
| --- | --- |
| 8 bits | Bits 0 through 7. |
| 8 bits + 1 parity bit | Eight bits followed by the parity of the preceding byte's low nibble and the predicted byte's high nibble together. |
| Normalized count → 8 bits | The fraction of bits set to one, then all eight bits. For `11010011`, the first target is 5/8 or 0.625. |
| 4 counts → 4 even bits | Counts over bits 0–7, 0–3, 0–1 and 4–5, followed by bits 0, 2, 4 and 6. Subtraction gives the odd bits. |
| Square · 8 counts | The same four counts, then pair averages for (0,2), (2,4), (4,6) and (6,0). Bytes `0x66` and `0x99` share a code. |
| Triangle · 8 counts | Replace the square's (4,6) pair with (4,0). All 256 bytes have distinct codes. |

### Optional outputs and positions

- **T1–T4** come first. They count circular 0 → 1 transitions at distances 1 through 4 and divide by four. For `01010101`, T1 is 1 and T2 is 0.
- **Min ones** and **Max ones** both target the fraction of ones. Min penalizes underestimates four times as heavily. Max penalizes overestimates four times as heavily.
- **Retry** comes last. It lets the model reconsider the same byte using its previous estimates. The three possible retries cost 0.02, 0.04 and 0.06 in squared error. The random retry setting overrides some stop decisions during training only.
- **Shuffle position encodings** assigns each enabled output a distinct input position for the run. The item order stays fixed. For N outputs, a float input uses the assigned position divided by N − 1. One-hot uses a separate input for each position.

## Reading the results

The accuracy chart compares the eight data bits against predicting the most frequent value at each bit position. Check whether the model beats that baseline and whether its samples become easier to read. A high bit accuracy can still produce garbled text.

Lower mean absolute error (MAE) means more accurate count predictions. The normalized column uses the 0–1 scale. Count MAE converts the error back to the original units. For a whole-byte count, a normalized MAE of 0.125 means an average error of one bit.

## Tests and benchmark

With Node.js installed, run these commands from the repository root.

```sh
node predict-next-bit/test.mjs
node predict-next-bit/benchmark.mjs 1 6000 triangle scalar
```

The benchmark uses seed 1 and 6,000 training updates, then evaluates the model on the held-out end of Frankenstein. See [benchmark results and additional commands](benchmark.md).
