// Runs the SewTests embedded in the page's shared-code script block (parts/shared-*.js), on several cores at once.
// Usage: node test.mjs                          everything
//        node test.mjs --garments=jeans,bikini  the tests that walk garments, on these only
//        node test.mjs --serial                 all in this one process
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism, cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { assemble } from "./assemble.mjs";

const load = (code, share, only) => { const T = new Function(`${code}; return SewTests;`)(); T.share = share; T.only = only; return T; };

if (!isMainThread) {
  const { code, share, only } = workerData;
  parentPort.postMessage(load(code, share, only).results());
} else {
  const arg = name => process.argv.slice(2).find(a => a === `--${name}` || a.startsWith(`--${name}=`));
  const m = assemble().match(/<script id="shared-code">([\s\S]*?)<\/script>/);
  if (!m) { console.error("shared-code block not found"); process.exit(1); }
  const code = m[1], only = arg("garments") ? arg("garments").split("=")[1].split(",").filter(Boolean) : null;
  const names = load(code, { k: 0, n: 1 }, null), all = names.cases.map(([name, , split]) => [name, split]), unknown = (only || []).filter(id => !names.garments().includes(id));
  if (unknown.length) { console.error(`no such garment: ${unknown.join(", ")}`); process.exit(1); }
  const t0 = Date.now(), n = arg("serial") ? 1 : Math.max(1, Math.min(8, (availableParallelism ? availableParallelism() : cpus().length) - 1));
  const share = k => n === 1 ? Promise.resolve(load(code, { k: 0, n: 1 }, only).results()) : new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { code, share: { k, n }, only } }); let got = null;
    w.on("message", r => { got = r; }); w.on("error", no); w.on("exit", c => got ? ok(got) : no(new Error(`a worker stopped with code ${c} and no results`)));
  });
  let runs;
  try { runs = await Promise.all([...Array(n).keys()].map(share)); } catch (e) { console.error(`FAIL the test run itself: ${e.stack || e}`); process.exit(1); }
  // A test passes only if every share that had to run it did, and none failed.
  let pass = 0, fail = 0;
  for (const [name, split] of all) {
    const got = runs.flatMap(r => r.filter(x => x[0] === name)), want = split ? n : 1, errs = got.filter(x => x[2] !== null), short = got.length !== want;
    if (!errs.length && !short) { pass++; console.log(`ok   ${name}`); }
    else { fail++; console.log(`FAIL ${name}: ${short ? `run ${got.length} of ${want} times` : errs.map(x => x[2]).join(" | ")}`); }
  }
  console.log(`${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(0)} s, ${n} ${n === 1 ? "process" : "threads"})`);
  process.exit(fail ? 1 : 0);
}
