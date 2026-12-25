// Runs the ShoggothTests embedded in index.html, with its shared-code and sound-code script blocks.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`));
  if (!m) { console.error(`${id} block not found`); process.exit(1); }
  return m[1];
};
const ok = new Function(`${block("shared-code")}; ${block("sound-code")}; return ShoggothTests.run();`)();
process.exit(ok ? 0 : 1);
