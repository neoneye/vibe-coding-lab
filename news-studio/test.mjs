// Runs the tests embedded in index.html's shared-code script block.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const ok = new Function(`${m[1]}; return [HMTests.run(), NSTests.run(), NLTests.run()].every(Boolean);`)();   // the robots, the bulletin, the studio
console.log(ok ? "all tests passed" : "SOME TESTS FAILED");
process.exit(ok ? 0 : 1);
