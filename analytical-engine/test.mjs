// node analytical-engine/test.mjs: runs the tests of the page's shared code
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error("shared-code block not found"); process.exit(1); }
const ok = new Function(`${m[1]}; return AETests.run();`)();
process.exit(ok ? 0 : 1);
