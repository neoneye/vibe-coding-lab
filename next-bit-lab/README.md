# Next Bit Lab

Open [index.html](index.html) directly in a modern browser. Frankenstein and the Rust engine are embedded. Select one or more architectures, enable any extra predictions, then choose **Train**. Live samples reuse the same sampling seed. **Generate** changes that seed. **Pause** preserves the weights. **Reset** discards them.

The workers start from the same model seed and draw the same sequence of random, contiguous chunks. They train independently, so compare step counts when comparing data exposure. The accuracy and loss displays cover the most recent training interval. There is no held-out evaluation on this page.

## Run on localhost

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [Next Bit Lab](http://localhost:8000/next-bit-lab/). The same server hosts the [Predict Next Bit simulator](http://localhost:8000/predict-next-bit/). Press **Ctrl+C** in the terminal to stop it.

## Bit stream

Each byte consists of eight binary decisions, least significant bit first. For training, the actual bit enters the history immediately after its prediction. For generation, the sampled bit enters instead. Both paths use the partial byte as an input lookup. Samples are unrestricted bytes, so invalid UTF-8 is possible.

* Forward-Forward uses a rolling eight-bit lookup, position input, partial byte, and leaky recurrent activations. ReLU layers train locally on squared activation norms with a goodness threshold of 2.5. The summed goodness margins give the bit logit. This bit-stream adaptation uses Adam.
* The causal Transformer uses the preceding bit, position and partial byte embeddings, rotary attention, two heads, pre-normalization, GELU and AdamW. The looped variant applies the same block at each depth. Both keep independent key/value caches per depth and use the same chunk length for the attention window.
* With all features enabled, the 16 position labels are T1–T4, Min ones, Max ones, Count, bits 0–7 and Retry. Shuffle permutes input IDs once using the seed. It preserves prediction order. Each model sees earlier predicted hints, with no gradients through those estimates. The true counts are only loss targets.
* Retry is a shared decision position reused per bit. Forward-Forward recomputes goodness with the proposed probability and attempt index as feedback. Transformers insert one causal Retry token per bit before revealing that bit. Its outputs supply three successive corrections to the bit logit and their gates. Gates learn from the reduction in squared error and a cost of 0.02 times the retry number. Only training can randomly override a stop. A retried bit counts once for accuracy and loss.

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
