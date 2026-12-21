# Predict Next Bit

Train a Forward-Forward network, a Transformer and a Looped Transformer on the same text. Each model predicts one bit at a time. Compare how their continuations of a shared prompt change as they learn.

Rust handles training and sampling. The page runs the compiled WebAssembly in a separate browser worker for each model. The browser handles the controls and live display. Your files stay on your machine.

## Run on localhost

From the repository root (`vibe-coding-lab`), run the following command with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Predict Next Bit](http://localhost:8000/predict-next-bit/). Press **Ctrl+C** in the terminal to stop the server. If port 8000 is busy, change it in both the command and URL.

You can also open [index.html](index.html) directly in a modern browser. It includes the compiled engine and Frankenstein. No build step is required.

## First run

1. Start with **Frankenstein** or choose **Use Shakespeare** on localhost. When opening the HTML directly, pick [shakespeare.txt](train/shakespeare.txt) using the file picker. You can also drop your own files. Multiple files form a single byte stream.
2. Select the architectures to compare. Click **Train all** to start all three. Each worker uses the same seed and draws the same sequence of random chunks. The models run at different speeds, so compare step counts to see how much text each has processed.
3. Watch **Generated text**. Live samples reuse a fixed sampling seed so you can see the effect of training. **Generate** changes that seed. Lower the temperature to favor more likely bits. Zero always picks the more likely bit.
4. **Pause** retains the weights. **Resume** continues training. **Reset** discards the weights and unlocks the settings. Try enabling **Count** and rerun with the same seed and prompt.

Bit accuracy and loss cover the most recent training interval. Loss is measured in nats per bit. Lower mean absolute error (MAE) means more accurate auxiliary predictions. These are training metrics. A high bit accuracy can still produce garbled text.

## Input noise

Both sliders run from 0% to 100% and take effect without a reset. Each bit gets one chance to be replaced by an independent random 0 or 1 as it enters the model’s history. The replacement can match the original. At 5% noise, about 2.5% of the bits actually change.

- **Training** defaults to **5%**. The model learns from a noisy history while the original text supplies every target, including counts and transitions.
- **Generation** defaults to **0%**. Only the copy of the sampled bit fed back into the model can change. The prompt and bytes already generated stay intact.

To compare continuations, leave **Live samples** on, pause training, and adjust **Generation**. The weights and sampling seed stay fixed. Return the slider to zero to reproduce the clean sample. To compare training rates from scratch, reset between runs and keep the seed, training data and step count the same.

## How predictions work

Each byte consists of eight binary decisions, least significant bit first. The source for feedback is the actual bit during training and the sampled bit during generation. The noise setting applies before that bit enters history. Both paths use the partial byte as an input lookup. Samples are unrestricted bytes, so invalid UTF-8 is possible.

* Forward-Forward uses a rolling eight-bit lookup, position input, partial byte, and leaky recurrent activations. ReLU layers train locally on squared activation norms with a goodness threshold of 2.5. The summed goodness margins give the bit logit. This bit-stream adaptation uses Adam.
* The causal Transformer uses the preceding bit, position and partial byte embeddings, rotary attention, two heads, pre-normalization, GELU and AdamW. The looped variant applies the same block at each depth. Both keep independent key/value caches per depth and use the same chunk length for the attention window.

## Optional predictions

**T1–T4** count circular 0 → 1 transitions at distances 1–4 and divide by four. For `01010101`, T1 is 1 and T2 is 0.

**Count**, **Min ones** and **Max ones** all target the fraction of ones. For `11010011`, the target is 5/8. Min penalizes underestimates four times as heavily as overestimates. Max reverses this weighting.

With all features enabled, the 16 position labels are T1–T4, Min ones, Max ones, Count, bits 0–7 and Retry. Shuffle permutes input IDs once using the seed. It preserves prediction order. Each model sees earlier predicted hints, with no gradients through those estimates. The true counts are only loss targets.

**Retry** is a shared decision position reused per bit. Forward-Forward recomputes goodness with the proposed probability and attempt index as feedback. Transformers insert one causal Retry token per bit before revealing that bit. Its outputs supply three successive corrections to the bit logit and their gates. Gates learn from the reduction in squared error and a cost of 0.02 times the retry number. Only training can randomly override a stop. A retried bit counts once for accuracy and loss.

## Build and test

Run from this directory. The only Rust dependency is the repository's [NCM crate](../ncm/rust/).

```sh
rustup target add wasm32-unknown-unknown
./build.sh
node test.mjs
cargo test --manifest-path rust/Cargo.toml
cargo run --release --manifest-path rust/Cargo.toml --example sample -- 10000
```

The example trains all three models on Frankenstein, then prints samples and cumulative training statistics. Its first argument sets the number of updates per model. The optional second argument is a decimal mask. Bits 0 to 7 enable T1, T2, T3, T4, Min, Max, Count and Retry respectively. For example, 255 enables every option.

If the macOS linker reports an unknown `arm64e.x1` architecture in the macOS 27.2 SDK, these native checks also work with the installed 26.5 SDK. Set `export SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk` in the current terminal before the native Cargo commands. The browser build runs independently of that SDK.

## Testing recovery after a single error

The [recovery example](rust/examples/recovery.rs) trains on the first 90% of Frankenstein before the Gutenberg end marker. Each run compares the same 512 excerpts from the remaining 10%. In each excerpt, it flips one feedback bit in the ninth byte, then supplies correct bits again. It measures accuracy on the eight predictions immediately after the error. A clean pass scores those same positions without a flip.

Mean next-bit accuracy across seeds 42–44 after 1,500 updates each, with the default architectures and extra predictions disabled, was as follows.

| Model | Clean input, 0% training noise | Clean input, 5% | One error, 0% | One error, 5% |
| --- | ---: | ---: | ---: | ---: |
| Forward-Forward | 81.74% | 81.48% | 70.01% | 73.72% |
| Transformer | 82.03% | 81.32% | 72.04% | 74.18% |
| Looped Transformer | 83.11% | 80.74% | 72.36% | 74.00% |

Training with noise improved accuracy after an error for every model in all three runs. Average accuracy on clean input fell, especially for the looped model. This short test isolates one wrong bit. It leaves open whether noise improves longer passages where the model feeds back all its own predictions.

Reproduce the comparison from this directory with the following command.

```sh
for seed in 42 43 44; do
  cargo run --release --manifest-path rust/Cargo.toml --example recovery -- 1500 "$seed"
done
```
