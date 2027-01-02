# IkeaHT

Open [index.html](index.html) directly in a browser with WebAssembly SIMD.
The embedded module runs both the explorer and the Rust benchmarks.
The benchmark uses a separate worker and a fresh table for each run.

[ikeaht.rs](ikeaht.rs) ports the single-threaded integer storage path from
[Ashton Six’s IkeaHT](https://github.com/consurgent/IkeaHT/tree/76fd6225bc62f7d1ca8028d8f7967443435d630b).
It implements the seed-42 permutation and inverse, 32-lane SIMD control
blocks, three-byte slots, insertion, replacement, erasure, batched reads
and per-region overflow tables with 15-entry probe groups. Keys are u32
and values are u16. The front yard has a fixed power-of-two bucket count.
Overflow grows synchronously with deterministic seeds. Adaptive packing,
worker coordination, incremental migration and the general C++ API are
outside this demo. The JavaScript table uses a Map for overflow.

The benchmark compares three standard Rust HashMaps with the same keys,
values and requested capacity. One uses the default hasher. The others use
[FxHash](https://crates.io/crates/rustc-hash/2.1.5) and
[AHash](https://crates.io/crates/ahash/0.8.12). The hash-only loops reuse the
custom maps’ hash builders. AHash uses fixed seeds (1, 2, 3, 4) and its
portable implementation. FxHash uses its 32-bit implementation on wasm32.

To rebuild with Rust and Cargo (tested with 1.100.0), Python 3 and Node.js 22 or later,
run these commands from the repository root.

```sh
rustup target add wasm32-unknown-unknown
./ikeaht/build.sh
node ikeaht/test.mjs
```

The test suite runs the embedded module and shared JavaScript, including
reference vectors from the upstream C++ permutation. See [NOTICE](NOTICE)
and [LICENSE](LICENSE) for attribution and Apache 2.0 terms.
