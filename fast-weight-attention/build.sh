#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 - <<'PY'
from pathlib import Path
import base64, os, subprocess

sysroot = subprocess.check_output(['rustc', '--print', 'sysroot'], text=True).strip()
os.environ['CARGO_ENCODED_RUSTFLAGS'] = '\x1f'.join([
    f'--remap-path-prefix={Path.cwd().parent}=.',
    f'--remap-path-prefix={sysroot}=/rust',
])
subprocess.run(['cargo', 'build', '--locked', '--release', '--target', 'wasm32-unknown-unknown',
                '--manifest-path', 'rust/Cargo.toml'], check=True)
wasm = Path('rust/target/wasm32-unknown-unknown/release/falcon.wasm').read_bytes()
page = Path('index.html')
html = page.read_text()
tag = '<script type="application/octet-stream" id="engine">'
start = html.index(tag) + len(tag)
end = html.index('</script>', start)
page.write_text(html[:start] + base64.b64encode(wasm).decode() + html[end:])
print(len(wasm), 'bytes embedded')
PY
