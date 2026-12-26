#!/bin/sh
# Builds the Rust engine to wasm and puts it into index.html together with everything in src/ and
# pictures/, so the page is one file that opens from disk. Run ../build_gallery.py afterwards
# only when the title or description changed. "build.sh page" skips the Rust part.
set -e
cd "$(dirname "$0")"
WASM=rust/target/wasm32-unknown-unknown/release/dag_visual.wasm
if [ "$1" != page ]; then
  # four numbers at a time (Chrome 91, Firefox 89, Safari 16.4 and later), and no folder names of this computer inside
  RUSTFLAGS="-C target-feature=+simd128 --remap-path-prefix=$HOME=/home" cargo build --release --lib --target wasm32-unknown-unknown --manifest-path rust/Cargo.toml
fi
node -e '
const fs = require("fs"), read = (f) => fs.readFileSync(f, "utf8").trim();
let html = fs.readFileSync("index.html", "utf8");
const put = (tag, id, text) => {
  const re = new RegExp("(<" + tag + " id=\"" + id + "\"[^>]*>)[\\s\\S]*?(</" + tag + ">)");
  if (!re.test(html)) throw new Error("index.html has no " + id);
  if (text.includes("</" + "script")) throw new Error(id + " would end its own block");
  html = html.replace(re, (m, a, b) => a + "\n" + text + "\n" + b);
};
put("style", "css", read("src/style.css"));
put("script", "catalog", read("src/catalog.json"));
const examples = JSON.parse(read("src/examples.json"));
put("script", "example-data", JSON.stringify({ list: examples.map(({ doc, ...e }) => e), docs: require("zlib").deflateRawSync(JSON.stringify(examples.map((e) => e.doc)), { level: 9 }).toString("base64") }).replace(/<\//g, "<\\/"));
put("script", "sample-pictures", JSON.stringify(Object.fromEntries(fs.readdirSync("pictures").filter((f) => /\.jpg$/.test(f)).sort().map((f) => [f, "data:image/jpeg;base64," + fs.readFileSync("pictures/" + f).toString("base64")]))));
put("script", "shared-code", read("src/core.js"));
put("script", "worker-code", ["shaders", "gpu", "worker"].map((f) => read("src/" + f + ".js")).join("\n"));
put("script", "engine-wasm", "globalThis.ENGINE_WASM_BASE64 = \"" + fs.readFileSync(process.argv[1]).toString("base64") + "\";");
put("script", "app", read("src/app.js"));
html = html.replace(/(<!-- page: made by build.sh from src\/ -->)[\s\S]*?(<!-- \/page -->)/, (m, a, b) => a + "\n" + read("src/page.htm") + "\n" + b);
fs.writeFileSync("index.html", html);
console.log("index.html", Math.round(html.length / 1024), "KB, engine", Math.round(fs.statSync(process.argv[1]).size / 1024), "KB");
' "$WASM"
