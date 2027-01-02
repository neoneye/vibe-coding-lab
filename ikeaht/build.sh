#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 - <<'PY'
from pathlib import Path
import base64, subprocess, tempfile
sysroot = subprocess.check_output(['rustc','--print','sysroot'],text=True).strip()
with tempfile.TemporaryDirectory() as tmp:
    wasm = Path(tmp)/'ikeaht.wasm'
    subprocess.run(['rustc','--edition=2021','--crate-type=cdylib','--target=wasm32-unknown-unknown',
                    '-O','-Ctarget-feature=+simd128','-Cpanic=abort','-Cstrip=symbols',
                    f'--remap-path-prefix={sysroot}=/rust',f'--remap-path-prefix={Path.cwd()}=.',
                    'ikeaht.rs','-o',wasm],check=True)
    data = wasm.read_bytes()
page = Path('index.html')
html = page.read_text()
tag = '<script type="application/octet-stream" id="engine">'
start = html.index(tag)+len(tag)
end = html.index('</script>',start)
page.write_text(html[:start]+base64.b64encode(data).decode()+html[end:])
print(len(data),'bytes embedded')
PY
