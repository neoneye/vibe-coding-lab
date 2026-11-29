// Runs the SewTests embedded in the page's shared-code script block (parts/shared-*.js).
// Usage: node test.mjs
import { assemble } from "./assemble.mjs";

const html = assemble();
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const ok = new Function(`${m[1]}; return SewTests.run();`)();
process.exit(ok ? 0 : 1);
