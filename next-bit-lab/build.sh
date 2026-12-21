#!/bin/sh
# Refresh the embedded engine and corpus. index.html itself is the page source.
set -eu
cd "$(dirname "$0")"
RUSTFLAGS="-C target-feature=+simd128" cargo build --release --locked --target wasm32-unknown-unknown --manifest-path rust/Cargo.toml
python3 - <<'PY'
from pathlib import Path
import base64, gzip
page = Path('index.html')
html = page.read_text()
for key, data in [
    ('engine', Path('rust/target/wasm32-unknown-unknown/release/next_bit.wasm').read_bytes()),
    ('book', gzip.compress(Path('../predict-next-bit/train/frankenstein.txt').read_bytes(), mtime=0)),
]:
    tag = f'<script type="application/octet-stream" id="{key}">'
    start = html.index(tag) + len(tag)
    end = html.index('</script>', start)
    html = html[:start] + base64.b64encode(data).decode() + html[end:]
    print(key, len(data), 'bytes')
page.write_text(html)
PY
