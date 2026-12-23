// Runs the FaradayTests embedded in index.html's shared-code script block, with the WebAssembly engine the page uses.
// Usage: node test.mjs          (under a minute)
//        node test.mjs --slow   (adds the reference model's own travelling waves and a pattern grown from noise, a few minutes)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) { console.error(`${id} block not found`); process.exit(1); }
  return m[1];
};
const slow = process.argv.includes("--slow");
const wasm = Buffer.from(block("faraday-wasm").match(/BASE64 = "([^"]+)"/)[1], "base64");
const { exports } = (await WebAssembly.instantiate(wasm)).instance;
const ok = new Function("exports", `${block("shared-code")}; return FaradayTests.run({ slow: ${slow}, engine: new FaradayEngine(exports) });`)(exports);
process.exit(ok ? 0 : 1);
