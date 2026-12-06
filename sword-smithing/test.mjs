// Runs the ForgeTests embedded in index.html's shared-code script block.
// Usage: node test.mjs [filter]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const filter = process.argv[2] || "";
const ok = new Function("filter", `${m[1]}; return ForgeTests.run(filter);`)(filter);
process.exit(ok ? 0 : 1);
