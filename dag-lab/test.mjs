// Runs the SynthTests embedded in index.html's shared-code script block,
// then (if the wasm is embedded) renders the demo patch through it.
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
const core = new Function(`${m[1]}; return SynthCore;`)();
let ok = core.SynthTests.run();

const w = html.match(/<script id="synth-wasm">[\s\S]*?SYNTH_WASM_BASE64\s*=\s*["']([A-Za-z0-9+/=]*)["']/);
if (!w || !w[1]) {
  console.log("SKIP wasm smoke (SYNTH_WASM_BASE64 empty)");
} else {
  try {
    const { instance } = await WebAssembly.instantiate(Buffer.from(w[1], "base64"), {});
    const { EngineDriver, encodeGraph, resolveGraph, demoPatch } = core;
    const d = new EngineDriver(instance, 48000);
    const nodes = demoPatch();
    d.handle({ t: "graph", buf: encodeGraph(nodes, resolveGraph(nodes), null) });
    d.handle({ t: "on", note: 57, velocity: 1, retrigger: 1 });
    let peak = 0, finite = true;
    for (let i = 0; i < 188; i++) { // 188 * 128 / 48000 ~ 0.5 s
      for (const v of d.render(128, null)) { if (!Number.isFinite(v)) finite = false; peak = Math.max(peak, Math.abs(v)); }
    }
    const checks = [];
    checks.push(["finite", finite]);
    checks.push([`peak ${peak.toFixed(4)} in (0.01, 0.8913]`, peak > 0.01 && peak <= 0.8913 + 1e-6]);
    d.handle({ t: "off" });
    let tail = 0;
    for (let i = 0; i < 1875; i++) { // 5 s
      tail = 0;
      for (const v of d.render(128, null)) tail = Math.max(tail, Math.abs(v));
    }
    if (tail >= 1e-3) { // ruling C: reverb tail may need up to 10 s
      for (let i = 0; i < 1875 && tail >= 1e-3; i++) {
        tail = 0;
        for (const v of d.render(128, null)) tail = Math.max(tail, Math.abs(v));
      }
    }
    checks.push([`tail ${tail.toExponential(2)} < 1e-3`, tail < 1e-3]);
    const s = d.stats();
    checks.push(["stats shape", typeof s.peak === "number" && Array.isArray(s.bad) && s.tap instanceof Float32Array]);
    checks.push(["no bad ids", s.bad.length === 0]);
    // Mic input must not leak into a later render that supplies none (Task 7 ruling).
    const { makeNode } = core;
    const mic = makeNode("mic", 0, 0, 1);
    mic.params.enabled = 1;
    const out = makeNode("output", 0, 1, 2);
    out.params.volume = 1;
    const mg = [mic, out];
    const dm = new EngineDriver(instance, 48000);
    dm.handle({ t: "graph", buf: encodeGraph(mg, resolveGraph(mg), null) });
    const sine = new Float32Array(128).map((_, i) => 0.5 * Math.sin(2 * Math.PI * i / 32));
    let micPeak = 0;
    for (let i = 0; i < 20; i++) for (const v of dm.render(128, sine)) micPeak = Math.max(micPeak, Math.abs(v));
    checks.push([`mic passes through (peak ${micPeak.toFixed(4)} > 0.1)`, micPeak > 0.1]);
    let stale = 0;
    for (let i = 0; i < 20; i++) for (const v of dm.render(128, null)) stale = Math.max(stale, Math.abs(v));
    checks.push([`null mic is silent (peak ${stale.toExponential(2)} < 1e-6)`, stale < 1e-6]);
    dm.render(128, sine);
    let shortTail = 0;
    for (const v of dm.render(128, sine.subarray(0, 64)).subarray(64)) shortTail = Math.max(shortTail, Math.abs(v));
    checks.push([`short mic is zero-filled (peak ${shortTail.toExponential(2)} < 1e-6)`, shortTail < 1e-6]);
    let big = null, bigErr = null;
    try { big = dm.render(5000, null); } catch (e) { bigErr = e; }
    checks.push([`render(5000) clamps (${big ? big.length : bigErr && bigErr.message} <= 4096)`, !bigErr && big.length <= 4096]);
    for (const [n, p] of checks) { console.log((p ? "PASS wasm " : "FAIL wasm ") + n); if (!p) ok = false; }
  } catch (e) {
    console.log("FAIL wasm smoke - " + e.message);
    ok = false;
  }
}
process.exit(ok ? 0 : 1);
