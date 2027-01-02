#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 - <<'PY'
from pathlib import Path
import base64, os, subprocess, tempfile
sysroot = subprocess.check_output(['rustc','--print','sysroot'],text=True).strip()
cargo_home = Path(os.environ.get('CARGO_HOME', Path.home()/'.cargo')).resolve()
os.environ['CARGO_ENCODED_RUSTFLAGS'] = '\x1f'.join([
    '-Ctarget-feature=+simd128',
    f'--remap-path-prefix={sysroot}=/rust',
    f'--remap-path-prefix={cargo_home}=/cargo',
    f'--remap-path-prefix={Path.cwd()}=.',
])
with tempfile.TemporaryDirectory() as tmp:
    target = 'wasm32-unknown-unknown'
    subprocess.run(['cargo','build','--release','--locked','--target',target,
                    '--target-dir',tmp],check=True)
    data = (Path(tmp)/target/'release/ikeaht.wasm').read_bytes()
page = Path('index.html')
html = page.read_text()
tag = '<script type="application/octet-stream" id="engine">'
start = html.index(tag)+len(tag)
end = html.index('</script>',start)
page.write_text(html[:start]+base64.b64encode(data).decode()+html[end:])
print(len(data),'bytes embedded')
PY
