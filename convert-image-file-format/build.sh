#!/bin/sh
# Puts the WebP encoder (jsquash-webp-1.5.0/, libwebp compiled to WebAssembly) into index.html,
# so the page is one file that opens from disk. Needed only when the encoder is replaced.
set -e
cd "$(dirname "$0")"
node -e '
const fs = require("fs"), dir = "jsquash-webp-1.5.0/";
let html = fs.readFileSync("index.html", "utf8");
const put = (id, text) => {
  const re = new RegExp("(<script id=\"" + id + "\"[^>]*>)[\\s\\S]*?(</script>)");
  if (!re.test(html)) throw new Error("index.html has no " + id);
  if (text.includes("</" + "script")) throw new Error(id + " would end its own block");
  html = html.replace(re, (m, a, b) => a + "\n" + text + "\n" + b);
};
// The loader is an ES module; a worker made from a Blob in a page opened from disk needs a plain script.
const loader = fs.readFileSync(dir + "webp_enc_simd.js", "utf8").trim()
  .replace(/import\.meta/g, "({url:\"https://localhost/\"})")
  .replace("var Module=", "var WebPModule=").replace("export default Module;", "");
if (/import\.meta|export /.test(loader)) throw new Error("the loader is still a module");
put("webp-loader", loader);
put("webp-wasm", fs.readFileSync(dir + "webp_enc_simd.wasm").toString("base64"));
fs.writeFileSync("index.html", html);
'
