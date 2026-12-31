# Fast Weight Attention

Open [index.html](index.html) directly in a browser. The page embeds the Rust engine and example sequences. Text stays in memory in the tab.

1. Press **Step** to reveal the character after the blue tile. Choose **Change** to see the last write. Point at a cell or use the arrow keys on the matrix to see its signed value.
2. In **Abracadabra**, compare context lengths 4 and 5. The extra character distinguishes the two occurrences of `ABRA` in each repetition.
3. Choose **Pattern switch** and run past step 72. The sixth character of each cycle changes from F to X. Compare rules or increase forgetting to see how fast the model adapts.
4. Choose **Edit text** to use up to 4,096 Unicode code points and 128 distinct characters. **Generate** accepts prompts from that alphabet and runs on a separate copy.

## Scope

The [paper](https://arxiv.org/pdf/2608.27763) by Zhang et al. and the [authors’ project](https://github.com/yifanzhang-pro/fast-weight-attention) describe Falcon. The Rust code implements the sequential updates from sections 3 and 4, including the first-step boundary. The **Same step** comparison changes the write key and retains that boundary.

This educational predictor has one head with a 32 × 16 state. A deterministic hash maps the last 1–6 characters to a unit sign vector for the key and query. Each character has a 16-dimensional unit sign vector as its value. Codes can interfere or collide. The decoder uses five times the dot product with each candidate and a softmax. The complete alphabet is known in advance. The model learns only by updating the fast weights. The large networks in the paper learn the projections and gates through outer training.

Falcon-1 uses a scalar gain. Falcon-2 uses a fixed linear ramp from 0.25β to β across channels. Falcon-3 recomputes residuals against the pre-write state and normalizes by the largest eigenvalue of the window’s mean key outer product. The engine diagonalizes the smaller Gram matrix with Jacobi rotations. Each A variant writes targets directly, with mean key energy for the sliding denominator. All use ε = 10⁻⁶.

## Rebuild and test

Run in this directory with Rust, Python 3 and Node.js installed. The build script replaces just the embedded binary in the HTML.

```sh
rustup target add wasm32-unknown-unknown
./build.sh
cargo test --manifest-path rust/Cargo.toml
node test.mjs
```
