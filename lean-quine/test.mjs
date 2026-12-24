// Runs the tests embedded in index.html's shared-code script block, and checks that the interpreter's
// answers for a fixed set of programs are the recorded ones, byte for byte.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";

const file = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "index.html");
const html = readFileSync(file, "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const { L, quine, trace } = new Function(`${m[1]}; return { L: LeanQuine, quine: LeanQuineTests, trace: typeof LeanTraceTests === "undefined" ? null : LeanTraceTests };`)();
let ok = quine.run();
if (trace) ok = trace.run() && ok;

// 4000 programs: the three quines with up to three characters changed, removed or added.
// For each: the output, the pieces and their origins, or the error and its place, and what Repair makes of it.
{
  const three = [L.QUINE, L.ONE_LINE, L.EVAL_QUINE], pool = [..." \"\\()s.+n:=;1\n#λ😀-qtlabe"], sum = createHash("sha256");
  let seed = 20261224, ran = 0;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 4000; k++) {
    const cs = [...three[k % 3]];
    for (let j = 0; j < k % 4; j++) { const at = Math.floor(rnd() * cs.length), c = pool[Math.floor(rnd() * pool.length)]; cs.splice(at, rnd() < 0.7 ? 1 : 0, ...(rnd() < 0.8 ? [c] : [])); }
    const src = cs.join("");
    let r;
    try { const o = L.run(src); r = [o.text, o.segs, o.hasMain]; ran++; } catch (e) { r = [e.message, e.pos]; }
    sum.update(JSON.stringify([r, L.repair(src)]) + "\n");
  }
  const got = sum.digest("hex"), want = "feccded67909ada1aa63e56be2646a4a791f768bb50923bedfdffaafe99fa2d6";
  const same = got === want;
  console.log(`recorded answers: ${same ? "identical" : "DIFFERENT, " + got} (4000 programs, ${ran} of them run)`);
  ok = ok && same;
}
process.exit(ok ? 0 : 1);
