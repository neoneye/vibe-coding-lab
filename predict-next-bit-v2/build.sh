#!/bin/sh
# Refresh both embedded engines and the corpus. index.html is the page source.
set -eu
cd "$(dirname "$0")"
python3 - <<'PY'
from pathlib import Path
import base64, gzip, os, subprocess

# Keep local paths out of the panic messages embedded in the public page.
sysroot = subprocess.check_output(['rustc', '--print', 'sysroot'], text=True).strip()
os.environ['CARGO_ENCODED_RUSTFLAGS'] = '\x1f'.join([
    '-Ctarget-feature=+simd128',
    f'--remap-path-prefix={Path.cwd().parent}=.',
    f'--remap-path-prefix={sysroot}=/rust',
])

def engine(*options):
    subprocess.run(['cargo', 'build', '--release', '--locked', '--target', 'wasm32-unknown-unknown',
                    '--manifest-path', 'rust/Cargo.toml', *options], check=True)
    return Path('rust/target/wasm32-unknown-unknown/release/next_bit.wasm').read_bytes()

page = Path('index.html')
html = page.read_text()
for key, data in [
    ('engine64', engine('--features', 'f64')),
    ('engine', engine()),
    ('book', gzip.compress(Path('train/frankenstein.txt').read_bytes(), mtime=0)),
]:
    tag = f'<script type="application/octet-stream" id="{key}">'
    start = html.index(tag) + len(tag)
    end = html.index('</script>', start)
    html = html[:start] + base64.b64encode(data).decode() + html[end:]
    print(key, len(data), 'bytes')
page.write_text(html)
PY
