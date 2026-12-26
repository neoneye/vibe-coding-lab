// Runs the SynthTests embedded in index.html's shared-code script block,
// then (if the wasm is embedded) renders the demo patch through it.
// The look has short tests of its own in look.test.mjs, which run first.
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
const { default: lookOk } = await import("./look.test.mjs");
let ok = core.SynthTests.run() && lookOk;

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
    d.handle({ t: "on", note: 57, velocity: 1 });
    let peak = 0, finite = true;
    for (let i = 0; i < 188; i++) { // 188 * 128 / 48000 ~ 0.5 s
      for (const v of d.render(128, null)) { if (!Number.isFinite(v)) finite = false; peak = Math.max(peak, Math.abs(v)); }
    }
    const checks = [];
    checks.push(["finite", finite]);
    checks.push([`peak ${peak.toFixed(4)} in (0.01, 0.8913]`, peak > 0.01 && peak <= 0.8913 + 1e-6]);
    d.handle({ t: "off", note: 57 });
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
    checks.push(["stats shape", typeof s.peak === "number" && Array.isArray(s.bad) && s.tap instanceof Float32Array && s.step === -1]);
    checks.push(["no bad ids", s.bad.length === 0]);
    // Scope tap: a rolling 2048-sample window across blocks, cleared when the tap changes.
    d.handle({ t: "tap", id: 2, out: 0 }); // demo Osc (saw)
    d.handle({ t: "on", note: 48, velocity: 1 });
    for (let i = 0; i < 20; i++) d.render(128, null);
    const blk = new Float32Array(instance.exports.memory.buffer, instance.exports.engine_tap_ptr(), 128).slice();
    const t1 = d.stats().tap;
    const last = t1.subarray(2048 - 128);
    checks.push([`tap ring is 2048 long (${t1.length})`, t1.length === 2048]);
    checks.push(["tap ring ends with the last block", last.every((v, i) => v === blk[i])]);
    checks.push(["tap ring spans blocks", t1.subarray(0, 1920).some((v) => v !== 0)]);
    d.handle({ t: "tap", id: -1, out: 0 });
    d.render(128, null);
    const t2 = d.stats().tap;
    checks.push(["tap reset to an absent id gives zeros", t2.every((v) => v === 0)]);
    d.handle({ t: "tap", id: 2, out: 0 });
    d.render(128, null);
    const t3 = d.stats().tap;
    checks.push(["tap change clears older samples", t3.subarray(0, 1920).every((v) => v === 0) && t3.subarray(1920).some((v) => v !== 0)]);
    d.handle({ t: "off", note: 48 });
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
    // Observed on the Mic node's tap: the master bus has a DC blocker whose decay is a tail, not a leak.
    dm.handle({ t: "tap", id: 1, out: 0 });
    const micTap = (n) => new Float32Array(instance.exports.memory.buffer, instance.exports.engine_tap_ptr(), n);
    let stale = 0;
    for (let i = 0; i < 20; i++) { dm.render(128, null); for (const v of micTap(128)) stale = Math.max(stale, Math.abs(v)); }
    checks.push([`null mic is silent (peak ${stale.toExponential(2)} < 1e-6)`, stale < 1e-6]);
    dm.render(128, sine);
    let shortTail = 0;
    dm.render(128, sine.subarray(0, 64));
    for (const v of micTap(128).subarray(64)) shortTail = Math.max(shortTail, Math.abs(v));
    checks.push([`short mic is zero-filled (peak ${shortTail.toExponential(2)} < 1e-6)`, shortTail < 1e-6]);
    let big = null, bigErr = null;
    try { big = dm.render(5000, null); } catch (e) { bigErr = e; }
    checks.push([`render(5000) clamps (${big ? big.length : bigErr && bigErr.message} <= 4096)`, !bigErr && big.length <= 4096]);
    // Disconnect/delete with a note held: nodes that leave the graph keep running in an intermediate graph
    // until the consumers' 20 ms crossfades (and a deleted Output's fade-out) are done, so nothing clicks.
    const cutTrial = (edit) => {
      const dc = new EngineDriver(instance, 48000);
      const ns = demoPatch();
      dc.handle({ t: "graph", buf: encodeGraph(ns, resolveGraph(ns), null) });
      dc.handle({ t: "on", note: 57, velocity: 1 });
      let prev = 0, steady = 0;
      for (let i = 0; i < 100; i++) for (const v of dc.render(128, null)) { steady = Math.max(steady, Math.abs(v - prev)); prev = v; }
      const { nodes: n2, tap } = edit(ns);
      const fin = encodeGraph(n2, resolveGraph(n2), tap);
      dc.handle({ t: "graph", buf: fin });
      let step = 0;
      for (let i = 0; i < 40; i++) for (const v of dc.render(128, null)) { step = Math.max(step, Math.abs(v - prev)); prev = v; }
      return { steady, step, settled: dc.cur === fin };
    };
    for (const [name, edit] of [
      ["move Output away", (ns) => { ns.find((n) => n.id === 7).x += 20; return { nodes: ns, tap: 7 }; }],
      ["delete Reverb", (ns) => ({ nodes: ns.filter((n) => n.id !== 6), tap: null })],
      ["move Reverb away while tapped", (ns) => { ns.find((n) => n.id === 6).x += 20; return { nodes: ns, tap: 6 }; }],
      ["delete Output", (ns) => ({ nodes: ns.filter((n) => n.id !== 7), tap: null })],
    ]) {
      const r = cutTrial(edit);
      checks.push([`${name}: max step ${r.step.toFixed(4)} <= 0.05 (steady ${r.steady.toFixed(4)}), final graph applied`, r.step <= 0.05 && r.settled]);
    }
    // A second Output under the sounding chain fades in (engine), no jump.
    {
      const dn = new EngineDriver(instance, 48000);
      const ns = demoPatch();
      ns.find((n) => n.id === 7).w = 4;
      dn.handle({ t: "graph", buf: encodeGraph(ns, resolveGraph(ns), null) });
      dn.handle({ t: "on", note: 57, velocity: 1 });
      let prev = 0;
      for (let i = 0; i < 100; i++) for (const v of dn.render(128, null)) prev = v;
      ns.push(makeNode("output", 6, 7, 99));
      dn.handle({ t: "graph", buf: encodeGraph(ns, resolveGraph(ns), null) });
      let step = 0;
      for (let i = 0; i < 20; i++) for (const v of dn.render(128, null)) { step = Math.max(step, Math.abs(v - prev)); prev = v; }
      checks.push([`new Output fades in: max step ${step.toFixed(4)} <= 0.05`, step <= 0.05]);
    }
    // First note after load: on+off queued before the engine is ready still give one block with the gate high.
    {
      const df = new EngineDriver(instance, 48000);
      const ns = demoPatch();
      const q = [];
      EngineDriver.enqueue(q, { t: "graph", buf: encodeGraph(ns, resolveGraph(ns), null) });
      EngineDriver.enqueue(q, { t: "on", note: 57, velocity: 1 });
      EngineDriver.enqueue(q, { t: "off", note: 57 });
      let firstPeak = 0;
      for (let i = 0; i < 188; i++) { EngineDriver.drain(q, (m) => df.handle(m)); for (const v of df.render(128, null)) firstPeak = Math.max(firstPeak, Math.abs(v)); }
      checks.push([`quick first note sounds (peak ${firstPeak.toFixed(4)} > 0.01), queue drained`, firstPeak > 0.01 && q.length === 0]);
    }
    // ---- polyphony, raw notes, loops and the held-graph param patching (graph v2)
    const { encodeLoops, LOOPS } = core;
    const tapNow = (n) => new Float32Array(instance.exports.memory.buffer, instance.exports.engine_tap_ptr(), n);
    const graphOf = (ns, tap) => encodeGraph(ns, resolveGraph(ns), tap == null ? null : tap);
    const LOOPS_MSG = { t: "loops", buf: encodeLoops(LOOPS) };
    // Renders `blocks` x 128 frames; returns the master and tap peaks, the largest tap step and finiteness.
    const run = (d, blocks, prev = { tap: 0 }) => {
      let master = 0, tap = 0, step = 0, finite = true;
      for (let i = 0; i < blocks; i++) {
        for (const v of d.render(128, null)) { if (!Number.isFinite(v)) finite = false; master = Math.max(master, Math.abs(v)); }
        for (const v of tapNow(128)) { if (!Number.isFinite(v)) finite = false; tap = Math.max(tap, Math.abs(v)); step = Math.max(step, Math.abs(v - prev.tap)); prev.tap = v; }
      }
      return { master, tap, step, finite };
    };
    // A demo patch playing raw notes, measured at the demo Output's tap (id 7) over 0.5 s.
    const demoPeak = (notes, velocity = 1, edit) => {
      const d = new EngineDriver(instance, 48000);
      const ns = demoPatch();
      if (edit) edit(ns);
      d.handle(LOOPS_MSG);
      d.handle({ t: "graph", buf: graphOf(ns) });
      d.handle({ t: "tap", id: 7, out: 0 });
      for (const note of notes) d.handle({ t: "on", note, velocity });
      return run(d, 188).tap;
    };
    {
      const one = demoPeak([60]), chord = demoPeak([60, 64, 67]);
      checks.push([`chord_sums: 3-note chord ${chord.toFixed(4)} > 2 x single note ${one.toFixed(4)}`, chord > 2 * one]);
    }
    {
      // Voices 1: two held notes give one pitch, the last pressed (Keyboard pitch tap, Hz).
      const d = new EngineDriver(instance, 48000);
      const ns = demoPatch();
      ns[0].params.voices = 1;
      d.handle({ t: "graph", buf: graphOf(ns) });
      d.handle({ t: "tap", id: 1, out: 0 });
      d.handle({ t: "on", note: 60, velocity: 1 });
      run(d, 10);
      d.handle({ t: "on", note: 64, velocity: 1 });
      run(d, 10);
      const pitch = tapNow(128).slice(), want = 440 * 2 ** ((64 - 69) / 12);
      const one = pitch.every((v) => v === pitch[0]) && Math.abs(pitch[0] / want - 1) < 1e-3;
      checks.push([`mono_still_mono: voices 1 pitch ${pitch[0].toFixed(2)} Hz is one pitch, note 64 (${want.toFixed(2)})`, one]);
    }
    {
      // Loop 1 via param messages (the loop table sent first, as the host does).
      const d = new EngineDriver(instance, 48000);
      d.handle(LOOPS_MSG);
      d.handle({ t: "graph", buf: graphOf(demoPatch()) });
      d.handle({ t: "param", id: 1, index: 4, value: 1 });
      d.handle({ t: "param", id: 1, index: 5, value: 120 });
      const r = run(d, 188);
      const s = d.stats();
      checks.push([`loop_plays: loop 1 peak ${r.master.toFixed(4)} > 0.01 within 0.5 s, no bad ids (${s.bad})`, r.master > 0.01 && s.bad.length === 0]);
    }
    {
      // Every loop for 4 s at its own tempo through the demo voice chain (Keyboard → … → Output).
      const fails = [], peaks = [];
      for (let k = 1; k <= LOOPS.length; k++) {
        const d = new EngineDriver(instance, 48000);
        const ns = demoPatch().filter((n) => n.id <= 7);
        Object.assign(ns[0].params, { loop: k, tempo: LOOPS[k - 1].bpm });
        d.handle(LOOPS_MSG);
        d.handle({ t: "graph", buf: graphOf(ns) });
        // the Output node (before the master limiter, which would hide an overload): sounding, below its ceiling
        d.handle({ t: "tap", id: 7, out: 0 });
        const r = run(d, 1500);
        peaks.push(r.tap);
        if (!(r.finite && r.tap > 0.05 && r.tap < 0.8913)) fails.push(`${k}: finite ${r.finite} Output peak ${r.tap.toFixed(4)}`);
      }
      checks.push([`every_loop_renders: 20 loops x 4 s finite, Output (pre-limiter) peak in (0.05, 0.8913): ${Math.min(...peaks).toFixed(3)}..${Math.max(...peaks).toFixed(3)}${fails.length ? " - " + fails.join("; ") : ""}`, fails.length === 0]);
    }
    {
      // Stale parameters: two Osc → Output chains muted by param, one Output deleted: the intermediate graph
      // and the held final graph must carry the slider values, so nothing blips.
      const mk = (type, x, y, id) => makeNode(type, x, y, id);
      const ns = [mk("osc", 0, 0, 1), mk("output", 0, 1, 2), mk("osc", 5, 0, 3), mk("output", 5, 1, 4)];
      const d = new EngineDriver(instance, 48000);
      d.handle({ t: "graph", buf: graphOf(ns) });
      const loud = run(d, 20).master;
      d.handle({ t: "param", id: 2, index: 0, value: 0 });
      d.handle({ t: "param", id: 4, index: 0, value: 0 });
      ns[1].params.volume = 0;
      ns[3].params.volume = 0;
      run(d, 20); // the volume smoothing settles
      const muted = run(d, 20).master;
      d.handle({ t: "graph", buf: graphOf(ns.filter((n) => n.id !== 2)) });
      const after = run(d, 38).master;
      checks.push([`stale_param_regression: muted ${muted.toExponential(2)}, after delete ${after.toExponential(2)} < 0.01 (loud ${loud.toFixed(3)})`, loud > 0.1 && muted < 0.01 && after < 0.01]);
    }
    {
      // A chord tap queued before the engine is ready: the first block has both gates high.
      const q = [];
      for (const m of [{ t: "graph", buf: graphOf(demoPatch()) }, { t: "tap", id: 1, out: 1 }, { t: "on", note: 60, velocity: 1 }, { t: "on", note: 64, velocity: 1 }, { t: "off", note: 60 }, { t: "off", note: 64 }]) EngineDriver.enqueue(q, m);
      const d = new EngineDriver(instance, 48000);
      EngineDriver.drain(q, (m) => d.handle(m));
      d.render(128, null);
      const gates = Math.max(...tapNow(128));
      d.handle({ t: "tap", id: 7, out: 0 });
      let peak = 0;
      for (let i = 0; i < 188; i++) { EngineDriver.drain(q, (m) => d.handle(m)); peak = Math.max(peak, run(d, 1).tap); }
      checks.push([`quick_chord_tap: first block gates ${gates} = 2, peak ${peak.toFixed(4)} > 0.01, queue drained`, gates === 2 && peak > 0.01 && q.length === 0]);
    }
    {
      // Deleting a Keyboard that plays loop 10 mid-note: its consumers fade, no click, silence soon after.
      // 8 voices: the delete drops its consumers to 1 voice, and their removed voices fade out over 20 ms.
      const kb = makeNode("keyboard", 0, 0, 1); kb.w = 8;
      Object.assign(kb.params, { loop: 10, tempo: LOOPS[9].bpm, voices: 8 });
      const osc = makeNode("osc", 0, 1, 2); osc.params.wave = 0; osc.params.level = 0.2;
      const env = makeNode("env", 4, 1, 3); env.pick[1] = 1; env.params.release = 0.02;
      const amp = makeNode("amp", 0, 2, 4); amp.w = 8;
      const out = makeNode("output", 0, 3, 5); out.w = 8;
      const ns = [kb, osc, env, amp, out];
      const d = new EngineDriver(instance, 48000);
      d.handle(LOOPS_MSG);
      d.handle({ t: "graph", buf: graphOf(ns) });
      d.handle({ t: "tap", id: 5, out: 0 });
      const prev = { tap: 0 };
      const before = run(d, 113, prev); // 0.3 s: the loop's first bass note (4 beats) is still held
      d.handle({ t: "graph", buf: graphOf(ns.filter((n) => n.id !== 1)) });
      const fade = run(d, 38, prev); // ~100 ms
      const tail = run(d, 19, prev); // the next ~50 ms
      checks.push([`delete_looping_keyboard: sounding ${before.tap.toFixed(4)}, max step ${fade.step.toFixed(4)} <= 0.05 (steady ${before.step.toFixed(4)}), after 100 ms ${tail.tap.toExponential(2)} < 1e-3`,
        before.tap > 0.05 && fade.step <= 0.05 && tail.step <= 0.05 && tail.tap < 1e-3]);
    }
    {
      // Voices edits with a note held (demo patch, A4): the consumers' added voices must not pick up the held
      // note (raising) and their draining voices must not retrigger (lowering): the Output's level holds.
      const level = [];
      for (const [from, to] of [[1, 8], [1, 2], [8, 1]]) {
        const d = new EngineDriver(instance, 48000);
        const ns = demoPatch();
        ns[0].params.voices = from;
        d.handle({ t: "graph", buf: graphOf(ns) });
        d.handle({ t: "tap", id: 7, out: 0 });
        d.handle({ t: "on", note: 69, velocity: 0.8 });
        const rms = () => { d.render(480, null); let s = 0; for (const v of tapNow(480)) s += v * v; return Math.sqrt(s / 480); }; // 10 ms
        for (let i = 0; i < 100; i++) rms(); // 1 s: the reverb has built up
        let lo = Infinity, hi = 0;
        for (let i = 0; i < 30; i++) { const r = rms(); lo = Math.min(lo, r); hi = Math.max(hi, r); }
        ns[0].params.voices = to;
        d.handle({ t: "graph", buf: graphOf(ns) });
        let elo = Infinity, ehi = 0;
        for (let i = 0; i < 40; i++) { const r = rms(); elo = Math.min(elo, r); ehi = Math.max(ehi, r); }
        level.push([`${from}->${to} ${elo.toFixed(3)}..${ehi.toFixed(3)} (steady ${lo.toFixed(3)}..${hi.toFixed(3)})`, ehi <= hi * 1.05 && elo >= lo * 0.95]);
      }
      checks.push([`voices_edit_level: Output RMS (10 ms) holds within 5 % while Voices change under a held note: ${level.map((l) => l[0]).join("; ")}`, level.every((l) => l[1])]);
    }
    {
      // The demo patch level: a four-note chord at the keys' velocity peaks between 0.35 and 0.7 at the Output.
      const chord = demoPeak([57, 60, 64, 67], 0.8);
      checks.push([`demo_chord_level: four-note chord peak ${chord.toFixed(4)} in [0.35, 0.7]`, chord >= 0.35 && chord <= 0.7]);
    }
    {
      // Drum Machine seam: a kick on every beat through an Output; the tapped node reports its step.
      const { setDrumStep } = core;
      const dr = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
      for (const s of [0, 4, 8, 12]) setDrumStep(dr, 0, s, 1);
      const ns = [dr, o];
      const d = new EngineDriver(instance, 48000);
      d.handle({ t: "graph", buf: graphOf(ns) });
      d.handle({ t: "tap", id: 1, out: 1 });
      const r = run(d, 100); // 12800 samples: steps 0..2 at 6000 each
      const step = d.stats().step;
      d.handle({ t: "param", id: 1, index: 0, value: 0 });
      d.render(128, null);
      const off = d.stats().step;
      checks.push([`drums_seam: kick tap peak ${r.tap.toFixed(4)} > 0.1, finite, step ${step} = 2, Run off step ${off} = -1`, r.finite && r.tap > 0.1 && step === 2 && off === -1]);
    }
    {
      // Preset pick mid-play through the message queue (enqueue + drain, as the worklet and the fallback do):
      // the preset's params (Run 1 among them), then a restart; also with a graph message in the same batch.
      // The next block plays step 0 from its first sample: step 2 (unshuffled) lands at round(2 x 16th).
      const { drumPresetParams, DRUM_PRESETS, NODE_TYPES, setDrumStep } = core;
      const keys = NODE_TYPES.drums.params.map((p) => p.key);
      const trial = (graphAt) => {
        const dr = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
        for (let s = 0; s < 16; s++) setDrumStep(dr, 7, s, 1);
        const ns = [dr, o];
        const d = new EngineDriver(instance, 48000), q = [];
        const send = (m) => EngineDriver.enqueue(q, m);
        send({ t: "graph", buf: graphOf(ns) });
        send({ t: "tap", id: 1, out: 0 });
        const block = () => { EngineDriver.drain(q, (m) => d.handle(m)); d.render(128, null); return d.stats().step; };
        for (let i = 0; i < 333; i++) block(); // mid-pass
        const before = d.stats().step;
        const idx = 1, preset = DRUM_PRESETS[idx], pp = drumPresetParams(preset, idx);
        Object.assign(dr.params, pp);
        const batch = [];
        for (const [k, v] of Object.entries(pp)) batch.push({ t: "param", id: 1, index: keys.indexOf(k), value: v });
        batch.unshift({ t: "param", id: 1, index: 0, value: 0 }); // a Run 0 before the preset's Run 1: merged away
        if (graphAt === "before") batch.push({ t: "graph", buf: graphOf(ns) });
        batch.push({ t: "restart", id: 1 });
        if (graphAt === "after") batch.push({ t: "graph", buf: graphOf(ns) });
        for (const m of batch) send(m);
        const first = block();
        const at2 = Math.round(2 * 15 * 48000 / preset.bpm);
        let j = 0, st = first;
        while (st < 2 && j < 1000) { st = block(); j++; }
        const lo = 128 * j, hi = lo + 127;
        return { before, first, ok: before > 0 && first === 0 && lo <= at2 && at2 <= hi, txt: `${graphAt}: step ${before} -> ${first}, step 2 in [${lo}, ${hi}] vs ${at2}` };
      };
      const r = ["none", "before", "after"].map(trial);
      checks.push([`drum_restart_queue: preset pick restarts at step 0 on the next block (${r.map((x) => x.txt).join("; ")})`, r.every((x) => x.ok)]);
    }
    {
      // Rewires mid-pass through the driver (intermediate graph for 30 ms, then the final one): a new Output on
      // a drum output, then the Output re-picked. Drum Mix and step stay identical to an untouched machine.
      const { setDrumStep } = core;
      const mk = () => {
        const dr = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
        for (const s of [0, 4, 8, 12]) setDrumStep(dr, 0, s, 1);
        for (const s of [2, 6, 10, 14]) setDrumStep(dr, 8, s, 2);
        return [dr, o];
      };
      // one engine per wasm instance: the untouched reference runs on a second instance
      const { instance: i2 } = await WebAssembly.instantiate(Buffer.from(w[1], "base64"), {});
      const a = new EngineDriver(instance, 48000), b2 = new EngineDriver(i2, 48000);
      const na = mk();
      a.handle({ t: "graph", buf: graphOf(na) }); a.handle({ t: "tap", id: 1, out: 0 });
      b2.handle({ t: "graph", buf: graphOf(mk()) }); b2.handle({ t: "tap", id: 1, out: 0 });
      const o3 = makeNode("output", 2, 1, 3);
      o3.pick[1] = 2; // the new Output reads the Snare output
      let same = true, why = "";
      for (let blk = 0; blk < 1200 && same; blk++) {
        if (blk === 300) a.handle({ t: "graph", buf: graphOf([...na, o3]) });
        if (blk === 600) { na[1].pick[1] = 1; a.handle({ t: "graph", buf: graphOf(na) }); }
        if (blk === 900) a.handle({ t: "graph", buf: graphOf(na) });
        a.render(128, null);
        const ta = new Float32Array(instance.exports.memory.buffer, instance.exports.engine_tap_ptr(), 128).slice();
        b2.render(128, null);
        const tb = new Float32Array(i2.exports.memory.buffer, i2.exports.engine_tap_ptr(), 128);
        const sa = a.stats().step, sb = b2.stats().step;
        if (sa !== sb || ta.some((v, i) => v !== tb[i])) { same = false; why = ` (block ${blk}: step ${sa} vs ${sb})`; }
      }
      checks.push([`drum_rewire_keeps_beat: new Output, re-picked Output and the same graph mid-pass leave the drum Mix and step unchanged${why}`, same]);
    }
    {
      // ---- Drum Machine wasm checks (Task 5): presets on the grid, edits and picks mid-play, delete fade, two machines.
      const { drumPresetParams, DRUM_PRESETS, NODE_TYPES, setDrumStep } = core;
      const dkeys = NODE_TYPES.drums.params.map((p) => p.key);
      const pi = (k) => dkeys.indexOf(k);
      // A Drum Machine (id 1) with a preset applied, into an Output (id 2). Returns [dr, o].
      const drumRig = (presetIdx, tweak) => {
        const dr = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
        if (presetIdx != null) Object.assign(dr.params, drumPresetParams(DRUM_PRESETS[presetIdx], presetIdx));
        if (tweak) tweak(dr);
        return [dr, o];
      };
      const bank = () => new Float32Array(instance.exports.memory.buffer, instance.exports.engine_tap_ptr(), 128);
      // Renders `blocks`, returning every tap sample and the per-block step readout.
      const grab = (d, blocks) => {
        const x = new Float32Array(blocks * 128), steps = [];
        for (let i = 0; i < blocks; i++) { d.render(128, null); x.set(bank(), i * 128); steps.push(d.stats().step); }
        return { x, steps };
      };
      const maxStep = (x, from = 0, to = x.length, prev = 0) => { let m = 0; for (let i = from; i < to; i++) { m = Math.max(m, Math.abs(x[i] - (i ? x[i - 1] : prev))); } return m; };
      const peakOf = (x, from = 0, to = x.length) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(x[i])); return m; };

      const rms = (x, from, n = 48) => { let a = 0; const e = Math.min(x.length, from + n); for (let i = from; i < e; i++) a += x[i] * x[i]; return Math.sqrt(a / Math.max(1, e - from)); };

      // drum_presets_render: every preset, Output tap (id 2), 4 s.
      {
        const rows = [], bad = [];
        for (let idx = 0; idx < DRUM_PRESETS.length; idx++) {
          const ns = drumRig(idx), d = new EngineDriver(instance, 48000);
          d.handle({ t: "graph", buf: graphOf(ns) });
          d.handle({ t: "tap", id: 2, out: 0 });
          const { x } = grab(d, 1500); // 4 s
          const finite = x.every(Number.isFinite), peak = peakOf(x);
          // onset: a 64-sample window whose peak is > 0.02 and > 2x the window before it, within the first 2 s
          let onsets = 0, prevW = 0;
          for (let i = 0; i + 64 <= 96000; i += 64) { const w = peakOf(x, i, i + 64); if (w > 0.02 && w > 2 * prevW) onsets++; prevW = w; }
          const good = finite && peak > 0.05 && peak < 0.8913 && onsets >= 1;
          rows.push(`${DRUM_PRESETS[idx].name} ${peak.toFixed(3)}`);
          if (!good) bad.push(`${DRUM_PRESETS[idx].name}: peak ${peak.toFixed(4)} finite ${finite} onsets ${onsets}`);
        }
        if (process.env.DRUM_PEAKS) console.log("drum preset peaks: " + rows.join("; "));
        checks.push([`drum_presets_render: all ${DRUM_PRESETS.length} presets finite, Output-tap peak in (0.05, 0.8913), an onset within 2 s${bad.length ? " BAD " + bad.join(" | ") : ""}`, DRUM_PRESETS.length === 16 && bad.length === 0]);
      }

      // drum_onsets_on_grid: House's pattern at 120 BPM (the preset itself is 124), kick onsets on the 24000 n grid.
      // A kick tail never falls silent between beats, so onset n is where the tap first differs from a reference
      // run whose kick pattern stops before step 4n (n = 0: the first non-zero sample).
      {
        const kickRun = (keep) => {
          const ns = drumRig(0, (dr) => { dr.params.tempo = 120; for (let s = 0; s < 16; s++) if (s >= keep) setDrumStep(dr, 0, s, 0); });
          const d = new EngineDriver(instance, 48000);
          d.handle({ t: "graph", buf: graphOf(ns) });
          d.handle({ t: "tap", id: 1, out: 1 }); // Kick
          return { x: grab(d, 800).x, ns }; // 102400 samples: the first bar is 96000
        };
        const full = kickRun(16), isHouse = DRUM_PRESETS[0].name === "House" && full.ns[0].params.shuffle === 0 && [0, 4, 8, 12].every((s) => core.drumStep(full.ns[0], 0, s) > 0);
        const ons = [full.x.findIndex((v) => Math.abs(v) > 1e-9)];
        for (let n = 1; n <= 3; n++) {
          const ref = kickRun(4 * n).x;
          let i = 24000 * n - 200;
          while (i < full.x.length && Math.abs(full.x[i] - ref[i]) <= 1e-9) i++;
          ons.push(i);
        }
        checks.push([`drum_onsets_on_grid: House (shuffle ${full.ns[0].params.shuffle}) at 120 BPM, kick onsets ${ons.join(",")} within +-1 of 24000 n`, isHouse && ons.every((o, n) => Math.abs(o - 24000 * n) <= 1)]);
      }

      // drum_edit_mid_play: at step 9 of a House pass (124 BPM, 16 steps), pattern words go through the driver queue:
      // kick word 0 with step 0 demoted from accent to hit (audible at the next bar's step 0), open-hat word 1 cleared
      // (steps 10 and 14 vanish) and closed-hat word 1 cleared (step 15 vanishes). Pass A taps the Output (samples),
      // pass B taps the drum (step readout); base passes are the same run without the edits. Everything is
      // deterministic, so: the edited audio is bit-identical to base until the first changed hit (no click from the
      // edit itself), then differs (the edit is audible), and the step readout never deviates from the base run.
      {
        const idxs = ["pw0_0", "pw8_1", "pw7_1"].map(pi);
        const edits = [
          { t: "param", id: 1, index: pi("pw0_0"), value: 0x101 },   // kick: step 0 hit (was accent), step 4 hit
          { t: "param", id: 1, index: pi("pw8_1"), value: 0 },       // open hat steps 8..15 cleared (10, 14 ahead)
          { t: "param", id: 1, index: pi("pw7_1"), value: 0 },       // closed hat steps 8..15 cleared (15 ahead)
        ];
        const N = 800;
        const pass = (tapId, editBlock) => {
          const ns = drumRig(0), d = new EngineDriver(instance, 48000), q = [];
          const send = (m) => EngineDriver.enqueue(q, m);
          send({ t: "graph", buf: graphOf(ns) }); send({ t: "tap", id: tapId, out: 0 });
          const x = new Float32Array(N * 128), steps = [];
          for (let i = 0; i < N; i++) {
            if (i === editBlock) for (const m of edits) send(m);
            EngineDriver.drain(q, (m) => d.handle(m));
            d.render(128, null); x.set(bank(), i * 128); steps.push(d.stats().step);
          }
          return { x, steps };
        };
        const probe = pass(1, -1);
        const eb = probe.steps.findIndex((v) => v >= 9);
        const A = pass(2, eb), B = pass(1, eb), base = pass(2, -1);
        const diff = (i) => Math.abs(A.x[i] - base.x[i]);
        const firstDiff = (from) => { let i = from; while (i < A.x.length && diff(i) <= 1e-9) i++; return i; };
        // blocks where the step readout first shows 10 and then 0 (next bar) after the edit
        const b10 = probe.steps.findIndex((v, i) => i >= eb && v === 10), b0 = probe.steps.findIndex((v, i) => i > eb && v === 0);
        const d1 = firstDiff(eb * 128);                 // first changed sample: the missing open hat at step 10
        const hatGone = d1 >= (b10 - 1) * 128 && d1 <= b10 * 128 + 128 && peakOf(Float32Array.from(A.x.map((v, i) => v - base.x[i])), d1, d1 + 3000) > 0.005;
        const kickDiffPeak = (() => { let m = 0; for (let i = (b0 - 1) * 128; i < Math.min(A.x.length, b0 * 128 + 4000); i++) m = Math.max(m, diff(i)); return m; })();
        // step bound: edited audio between the edit and the next bar's kick attack (the one deliberate new attack)
        // (the House pattern has its own attacks at step 12, so the bound is on what the edit changes: edited - base)
        // (a) the edit itself: d1 is the first sample where edited and base differ, so everything from the edit to the
        // first removed hit is bit-identical (the edit cannot click); the check is that d1 lands on that hit (hatGone).
        // (b) after that the House pattern has its own noisy hat/clap attacks (steps above 0.05 are natural there), so
        // the bound is relative: the edited signal never steps harder than base does over the same samples (up to the
        // next-bar kick, the one new attack).
        const hi = (b0 - 1) * 128;
        const editedStep = maxStep(A.x, d1, hi), baseStep = maxStep(base.x, d1, hi);
        let jump = false;
        for (let i = 1; i < B.steps.length; i++) { const dd = (B.steps[i] - B.steps[i - 1] + 16) % 16; if (dd > 1 || B.steps[i] < 0) jump = true; }
        const same = B.steps.every((v, i) => v === probe.steps[i]);
        checks.push([`drum_edit_mid_play: indices ${idxs.join(",")} valid, edit at block ${eb} (step ${probe.steps[eb]}); audio bit-identical to base until sample ${d1} (hat at step 10 ~ block ${b10}), hat gone ${hatGone}, next-bar kick differs by ${kickDiffPeak.toFixed(3)}; step readout = base (${same}), never skips/rewinds (${!jump}); edited max step ${editedStep.toFixed(4)} <= base ${baseStep.toFixed(4)} afterwards`,
          idxs.every((v) => v >= 0) && eb > 0 && b10 > eb && b0 > b10 && hatGone && kickDiffPeak > 0.01 && same && !jump && editedStep <= baseStep + 1e-9]);
      }

      // drum_preset_restart: a Low Tom rings from the old pattern (a smooth tail, unlike a cymbal whose own
      // sample-to-sample step is above 0.05); picking a preset with no Low Tom sends its params through the driver
      // queue, then {t:'restart'}. Step is 0 on the next block, and the Low Tom output (whose ringing tail the new
      // preset never retriggers) shows no step > 0.05 across the pick and is not cut.
      {
        const idx = DRUM_PRESETS.findIndex((pr) => !/[xX]/.test(pr.rows.ltom || ""));
        const pp = drumPresetParams(DRUM_PRESETS[idx], idx);
        const ns = drumRig(null, (dr) => { Object.assign(dr.params, { tempo: 60, length: 16, ltomLevel: 1, ltomDecay: 1 }); setDrumStep(dr, 2, 0, 2); });
        const d = new EngineDriver(instance, 48000), q = [];
        const send = (m) => EngineDriver.enqueue(q, m);
        const block = () => { EngineDriver.drain(q, (m) => d.handle(m)); d.render(128, null); return { st: d.stats().step, t: Array.from(bank()) }; };
        send({ t: "graph", buf: graphOf(ns) }); send({ t: "tap", id: 1, out: 3 }); // Low Tom voice output
        const cym = [];
        let st = -2;
        for (let i = 0; i < 100; i++) { const r = block(); st = r.st; cym.push(...r.t); } // 0.27 s: the tom rings
        const ringBefore = peakOf(Float32Array.from(cym), cym.length - 256);
        for (const [k, v] of Object.entries(pp)) send({ t: "param", id: 1, index: pi(k), value: v });
        send({ t: "restart", id: 1 });
        const r1 = block(); cym.push(...r1.t);
        for (let j = 0; j < 20; j++) cym.push(...block().t);
        const x = Float32Array.from(cym);
        const ringAfter = peakOf(x, x.length - 128);
        const steadyStep = maxStep(x, 30 * 128, 99 * 128); // the tom's own sample-to-sample step before the pick
        const stepAround = maxStep(x, x.length - 21 * 128 - 400, x.length);
        checks.push([`drum_preset_restart: ${DRUM_PRESETS[idx].name} (no Low Tom): step ${st} -> ${r1.st} = 0, Low Tom tail ${ringBefore.toFixed(3)} -> ${ringAfter.toFixed(3)} not cut, max step ${stepAround.toFixed(4)} <= 0.05 (steady ${steadyStep.toFixed(4)})`, idx >= 0 && st > 0 && r1.st === 0 && ringBefore > 0.02 && ringAfter > 0.5 * ringBefore && stepAround <= 0.05]);
      }

      // drum_preset_restart (cymbal): the same pick with a ringing Cymbal tapped. The new preset (picked so it has no
      // cymbal hit at all) does not retrigger it, so its tail must run through the restart: RMS in 1 ms windows
      // around the restart stays on the decay curve (no window < 40 % of the one before it, and the 20 ms after is
      // within 50-110 % of the 20 ms before).
      {
        const idx = DRUM_PRESETS.findIndex((pr) => !/[xX]/.test(pr.rows.cym || ""));
        const pp = drumPresetParams(DRUM_PRESETS[idx], idx);
        const ns = drumRig(null, (dr) => { Object.assign(dr.params, { tempo: 60, length: 16, cymLevel: 1, cymDecay: 1 }); setDrumStep(dr, 9, 0, 2); });
        const d = new EngineDriver(instance, 48000), q = [];
        const send = (m) => EngineDriver.enqueue(q, m);
        const block = () => { EngineDriver.drain(q, (m) => d.handle(m)); d.render(128, null); return { st: d.stats().step, t: Array.from(bank()) }; };
        send({ t: "graph", buf: graphOf(ns) }); send({ t: "tap", id: 1, out: 10 });
        const cym = [];
        let st = -2;
        for (let i = 0; i < 100; i++) { const r = block(); st = r.st; cym.push(...r.t); }
        const at = cym.length;
        for (const [k, v] of Object.entries(pp)) send({ t: "param", id: 1, index: pi(k), value: v });
        send({ t: "restart", id: 1 });
        const r1 = block(); cym.push(...r1.t);
        for (let j = 0; j < 40; j++) cym.push(...block().t);
        const x = Float32Array.from(cym);
        let worst = 1;
        for (let k = at - 480; k < at + 40 * 128 - 96; k += 48) worst = Math.min(worst, rms(x, k + 48) / Math.max(1e-9, rms(x, k)));
        const ratio = rms(x, at, 960) / rms(x, at - 960, 960);
        checks.push([`drum_preset_restart_cymbal: ${DRUM_PRESETS[idx].name} (no cymbal): step ${st} -> ${r1.st}; Cymbal RMS worst 1 ms window ratio ${worst.toFixed(2)} >= 0.4, 20 ms after / 20 ms before ${ratio.toFixed(2)} in [0.5, 1.1]`, idx >= 0 && r1.st === 0 && worst >= 0.4 && ratio >= 0.5 && ratio <= 1.1]);
      }

      // drum_delete_fades: delete the machine under a ringing voice; master (render output) max step, silent in 100 ms.
      // A Low Tom (smooth tail) is held to the brief's absolute < 0.05. A cymbal's own sample-to-sample step at
      // full level is far above 0.05 (broadband noise), so the cymbal is held to its own steady-state step AND to a
      // level envelope: RMS in 1 ms windows right after the delete stays up (a hard cut would drop to 0 in one window)
      // and then falls over the ~20 ms fade to silence.
      {
        const trial = (setup, ring) => {
          const dr = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
          Object.assign(dr.params, { tempo: 60, volume: 1 }, setup);
          setDrumStep(dr, ring, 0, 2);
          const ns = [dr, o], d = new EngineDriver(instance, 48000);
          d.handle({ t: "graph", buf: graphOf(ns) });
          let prev = 0;
          const all = [];
          const rend = (blocks) => { let step = 0, peak = 0; for (let i = 0; i < blocks; i++) for (const v of d.render(128, null)) { all.push(v); step = Math.max(step, Math.abs(v - prev)); peak = Math.max(peak, Math.abs(v)); prev = v; } return { step, peak }; };
          rend(40);
          const pre = rend(20);
          const at = all.length;
          d.handle({ t: "graph", buf: graphOf(ns.filter((n) => n.id !== 1)) });
          const fade = rend(38), tail = rend(19);
          const x = Float32Array.from(all);
          const env = []; for (let k = 0; k < 12; k++) env.push(rms(x, at + 48 * k, 48)); // 12 x 1 ms
          return { pre, fade, tail, env, preRms: rms(x, at - 2400, 2400) };
        };
        const tom = trial({ ltomLevel: 1, ltomDecay: 1 }, 2), cy = trial({ cymLevel: 1, cymDecay: 1 }, 9);
        const f = (r) => `ringing ${r.pre.peak.toFixed(3)}, steady step ${r.pre.step.toFixed(4)}, fade step ${r.fade.step.toFixed(4)}, 100 ms later ${r.tail.peak.toExponential(2)}`;
        const e = cy.env, e0 = cy.preRms;
        // still sounding for the first 2 ms (>= 30 % of the steady RMS), and clearly falling by 10-12 ms
        const up = e.slice(0, 2).every((v) => v >= 0.3 * e0), falling = (e[10] + e[11]) / 2 < 0.6 * (e[0] + e[1]) / 2;
        checks.push([`drum_delete_fades: Low Tom (${f(tom)}) max step < 0.05; Cymbal (${f(cy)}) fade step <= steady; cymbal 1 ms RMS after delete [${e.slice(0, 12).map((v) => (v / e0).toFixed(2)).join(" ")}] x steady: up 2 ms ${up}, falling ${falling}`,
          tom.pre.peak > 0.05 && tom.fade.step < 0.05 && tom.tail.step < 0.05 && tom.tail.peak < 1e-3
          && cy.pre.peak > 0.05 && cy.fade.step <= cy.pre.step && cy.tail.peak < 1e-3 && up && falling]);
      }

      // two_drum_machines: different tempos through a Mixer into one Output; the readouts advance independently.
      {
        const a = makeNode("drums", 0, 0, 1), b = makeNode("drums", 1, 0, 2), mx = makeNode("mix", 0, 1, 3), o = makeNode("output", 0, 2, 4);
        mx.w = 2; o.w = 2;
        a.params.tempo = 60; b.params.tempo = 240;
        for (const dr of [a, b]) for (const s of [0, 4, 8, 12]) setDrumStep(dr, 0, s, 1);
        const ns = [a, b, mx, o];
        const d = new EngineDriver(instance, 48000);
        d.handle({ t: "graph", buf: graphOf(ns) });
        const ser = { 1: [], 2: [] };
        for (let i = 0; i < 700; i++) { // alternate the tap each block; 700 blocks = 1.87 s
          const id = 1 + (i & 1);
          d.handle({ t: "tap", id, out: 0 });
          d.render(128, null);
          ser[id].push([i, d.stats().step]);
        }
        // a at 60 BPM: 12000 samples/step; b at 240 BPM: 3000 samples/step (length 16). End of block i = 128 (i + 1).
        const near = (id, per, len) => ser[id].slice(2).every(([i, v]) => { const e = Math.floor(128 * (i + 1) / per) % len; return Math.abs(v - e) <= 1 || Math.abs(v - e) === len - 1; });
        const la = ser[1][ser[1].length - 1][1], lb = ser[2][ser[2].length - 1][1];
        checks.push([`two_drum_machines: after 1.87 s step a ${la} (60 BPM, expect ~7), b ${lb} (240 BPM, expect ~${Math.floor(128 * 700 / 3000) % 16}) follow their own tempos`, near(1, 12000, 16) && near(2, 3000, 16) && la !== lb]);
      }

      // drum_readout_stats: stats().step follows the tapped node; -1 for a non-drum tap (the Output). Expected step
      // is the step of the last rendered sample: floor((samples - 1) / 6000) at 120 BPM, unshuffled, length 16.
      {
        const a = makeNode("drums", 0, 0, 1), o = makeNode("output", 0, 1, 2);
        for (const s of [0, 4, 8, 12]) setDrumStep(a, 0, s, 1);
        const d = new EngineDriver(instance, 48000);
        d.handle({ t: "graph", buf: graphOf([a, o]) });
        let n = 0;
        const go = (blocks) => { for (let i = 0; i < blocks; i++) { d.render(128, null); n += 128; } return d.stats().step; };
        const exp = () => Math.floor((n - 1) / 6000) % 16;
        const none = go(150);                                   // 19200 samples, no tap
        d.handle({ t: "tap", id: 1, out: 0 }); const onDrum = go(1); const e1 = exp();
        const onDrum2 = go(100); const e2 = exp();              // 32128 -> 5
        d.handle({ t: "tap", id: 2, out: 0 }); const onOut = go(30);
        d.handle({ t: "tap", id: 1, out: 0 }); const back = go(1); const e3 = exp(); // 36096 -> 6
        const back2 = go(300); const e4 = exp();                // 74496 -> 12
        checks.push([`drum_readout_stats: no tap ${none}; drum ${onDrum}/${e1}, ${onDrum2}/${e2}; Output ${onOut} = -1; drum again ${back}/${e3}, ${back2}/${e4}`, none === -1 && onDrum === e1 && onDrum2 === e2 && onOut === -1 && back === e3 && back2 === e4]);
      }

      // drums_poly_mixer: a Keyboard (Voices 1, 2, 8) and a Drum Machine into one Mixer (Keyboard level 0) -> Output.
      // The Mixer runs at the Keyboard's voice count; the drums reach its voice 0 only (never broadcast), so the Mixer
      // tap (sum of its voices) and the Output are the same at every voice count (within 1 %). Then the Voices edit
      // 1 -> 8 -> 2 -> 1 mid-play (graph messages, as the editor sends them): the master stays on the steady 1-voice
      // run, by 1 ms RMS windows (level) and sample difference (click).
      {
        const rig = (voices) => {
          const kb = makeNode("keyboard", 0, 0, 1), dr = makeNode("drums", 4, 0, 2), mx = makeNode("mix", 0, 1, 3), o = makeNode("output", 0, 2, 4);
          kb.params.voices = voices; mx.w = 8; o.w = 8; mx.params.level1 = 0;
          for (const s of [0, 4, 8, 12]) setDrumStep(dr, 0, s, 1);
          return [kb, dr, mx, o];
        };
        const rows = [];
        for (const v of [1, 2, 8]) {
          const ns = rig(v), d = new EngineDriver(instance, 48000);
          d.handle({ t: "graph", buf: graphOf(ns) });
          d.handle({ t: "tap", id: 3, out: 0 });
          let outPeak = 0, tapPeak = 0;
          for (let i = 0; i < 300; i++) { for (const x of d.render(128, null)) outPeak = Math.max(outPeak, Math.abs(x)); tapPeak = Math.max(tapPeak, peakOf(bank())); }
          rows.push({ v, mixV: resolveGraph(ns).voices[3], outPeak, tapPeak });
        }
        const r1 = rows[0], within = (a, b) => Math.abs(a - b) <= 0.01 * b;
        const flat = rows.every((r) => within(r.tapPeak, r1.tapPeak) && within(r.outPeak, r1.outPeak)) && rows[2].mixV === 8 && r1.tapPeak > 0.05;
        checks.push([`drums_poly_mixer: Voices ${rows.map((r) => `${r.v} (Mixer x${r.mixV}) tap ${r.tapPeak.toFixed(3)} out ${r.outPeak.toFixed(3)}`).join("; ")} equal within 1 %`, flat]);
        const render = (edits) => {
          const ns = rig(1), d = new EngineDriver(instance, 48000), x = new Float32Array(900 * 128);
          d.handle({ t: "graph", buf: graphOf(ns) });
          for (let i = 0; i < 900; i++) {
            if (edits[i] != null) { ns[0].params.voices = edits[i]; d.handle({ t: "graph", buf: graphOf(ns) }); }
            x.set(d.render(128, null), i * 128);
          }
          return x;
        };
        const steady = render({}), edited = render({ 200: 8, 450: 2, 600: 1 });
        let diff = 0, worstRatio = 1;
        for (let i = 0; i < steady.length; i++) diff = Math.max(diff, Math.abs(edited[i] - steady[i]));
        for (let k = 0; k + 48 <= steady.length; k += 48) { const a = rms(steady, k), b = rms(edited, k); if (a > 1e-3) worstRatio = Math.max(worstRatio, Math.max(a / b, b / a)); }
        checks.push([`drums_poly_voice_edit: Voices 1 -> 8 -> 2 -> 1 while the drums play: master differs from steady by ${diff.toExponential(2)} (< 1e-4), worst 1 ms RMS ratio ${worstRatio.toFixed(4)} (<= 1.01)`, diff < 1e-4 && worstRatio <= 1.01]);
      }

      // drum_audio_on_restart: audio off then on again. SynthHost.start() on the existing engine sends a fresh loop
      // table ({t:'loops'}); every Keyboard restarts its loop at beat 0 and the Drum Machine must restart at step 0 on
      // the same block, so equal tempos stay locked. The same deterministic run twice (one engine at a time): tapping
      // the drum (step readout), then the Keyboard's Pitch (loop 1 starts on C4 at beat 0, E4 at beat 0.25 = 6000
      // samples at 120 BPM = drum step 1).
      {
        const { encodeLoops, LOOPS } = core;
        const run = (tapId, read) => {
          const dr = makeNode("drums", 0, 0, 1), kb = makeNode("keyboard", 4, 0, 3), o = makeNode("output", 0, 1, 2), ko = makeNode("output", 4, 1, 4);
          for (const s of [0, 4, 8, 12]) setDrumStep(dr, 0, s, 1);
          Object.assign(kb.params, { loop: 1, tempo: 120, voices: 1 });
          ko.params.volume = 0; // the Keyboard's own Output (its Pitch is in Hz), muted
          const ns = [dr, kb, o, ko], d = new EngineDriver(instance, 48000);
          d.handle({ t: "loops", buf: encodeLoops(LOOPS) });
          d.handle({ t: "graph", buf: graphOf(ns) });
          d.handle({ t: "tap", id: tapId, out: 0 });
          for (let i = 0; i < 333; i++) d.render(128, null);
          const before = read(d), seq = [];
          d.handle({ t: "loops", buf: encodeLoops(LOOPS) }); // SynthHost.start(), audio on
          for (let i = 0; i < 60; i++) { d.render(128, null); seq.push(read(d)); }
          return { before, seq };
        };
        const A = run(1, (d) => d.stats().step), B = run(3, (d) => d.stats().tap[2047]);
        const firstDrum1 = A.seq.indexOf(1), firstE4 = B.seq.findIndex((v) => Math.abs(v - 329.63) < 0.5);
        checks.push([`drum_audio_on_restart: step ${A.before} before the audio-on loop table, ${A.seq[0]} on the next block (Keyboard pitch ${B.before.toFixed(2)} -> ${B.seq[0].toFixed(2)} Hz = C4); drum step 1 at block ${firstDrum1}, Keyboard E4 at block ${firstE4} (both 46: sample 6000)`,
          A.before === 7 && A.seq[0] === 0 && Math.abs(B.seq[0] - 261.63) < 0.5 && firstDrum1 === 46 && firstE4 === 46]);
      }
      // Math node (two inputs, one operation; B falls back to the B-value knob when its slot is empty).
      {
        const OSC = (id, x, y, w, freq, level) => { const n = makeNode("osc", x, y, id); n.w = w; Object.assign(n.params, { wave: 0, freq, level }); return n; };
        const tapRun = (d, blocks) => { const x = new Float32Array(blocks * 128); for (let i = 0; i < blocks; i++) { d.render(128, null); x.set(bank(), i * 128); } return x; };
        const mag = (x, f, sr = 48000) => { let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const ph = 2 * Math.PI * f * i / sr; re += x[i] * Math.cos(ph); im -= x[i] * Math.sin(ph); } return 2 * Math.hypot(re, im) / x.length; };
        // math_ring_mod: sines 300 Hz x 200 Hz (level 0.5 each) -> sum and difference tones at 500 and 100 Hz (0.125 each).
        {
          const a = OSC(1, 0, 0, 4, 300, 0.5), b = OSC(2, 4, 0, 4, 200, 0.5), m = makeNode("math", 0, 1, 3), o = makeNode("output", 0, 2, 4);
          m.w = 8; o.w = 8;
          const ns = [a, b, m, o], d = new EngineDriver(instance, 48000);
          d.handle({ t: "graph", buf: graphOf(ns) }); d.handle({ t: "tap", id: 3, out: 0 });
          tapRun(d, 40);
          const x = tapRun(d, 375); // 1 s
          const [m100, m500, m200, m300] = [100, 500, 200, 300].map((f) => mag(x, f));
          checks.push([`math_ring_mod: 100 Hz ${m100.toFixed(4)}, 500 Hz ${m500.toFixed(4)} (~0.125); 200 Hz ${m200.toExponential(1)}, 300 Hz ${m300.toExponential(1)} (< 1e-3)`,
            Math.abs(m100 - 0.125) < 0.005 && Math.abs(m500 - 0.125) < 0.005 && m200 < 1e-3 && m300 < 1e-3]);
        }
        // math_pitch_double: Keyboard Pitch -> Math (Multiply, B empty, knob 2) -> Oscillator Pitch slot: the oscillator
        // plays an octave above the same chain with knob 1.
        {
          const freqOf = (bKnob) => {
            const kb = makeNode("keyboard", 0, 0, 1), m = makeNode("math", 0, 1, 2), os = makeNode("osc", 0, 2, 3), o = makeNode("output", 0, 3, 4);
            kb.params.voices = 1; m.params.b = bKnob; Object.assign(os.params, { wave: 0, level: 0.5 });
            const ns = [kb, m, os, o], d = new EngineDriver(instance, 48000);
            d.handle({ t: "graph", buf: graphOf(ns) }); d.handle({ t: "tap", id: 3, out: 0 });
            d.handle({ t: "on", note: 57, velocity: 1 });
            tapRun(d, 40);
            const x = tapRun(d, 375);
            let up = 0; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) up++;
            return up; // crossings in 1 s ~ Hz
          };
          const f1 = freqOf(1), f2 = freqOf(2);
          checks.push([`math_pitch_double: knob 1 -> ${f1} Hz, knob 2 -> ${f2} Hz (A3 220 -> 440)`, Math.abs(f1 - 220) <= 1 && Math.abs(f2 - 440) <= 1]);
        }
        // math_op_switch_seam: Multiply -> Max -> Subtract on two sines through the driver queue while playing:
        // the Math tap never steps more than 0.05 (the 10 ms crossfade).
        {
          const a = OSC(1, 0, 0, 4, 220, 0.45), b = OSC(2, 4, 0, 4, 330, 0.4), m = makeNode("math", 0, 1, 3), o = makeNode("output", 0, 2, 4);
          m.w = 8; o.w = 8;
          const ns = [a, b, m, o], d = new EngineDriver(instance, 48000), q = [];
          d.handle({ t: "graph", buf: graphOf(ns) }); d.handle({ t: "tap", id: 3, out: 0 });
          let prev = 0, step = 0, peak = 0;
          for (let i = 0; i < 300; i++) {
            if (i === 100) EngineDriver.enqueue(q, { t: "param", id: 3, index: 0, value: 5 });
            if (i === 200) EngineDriver.enqueue(q, { t: "param", id: 3, index: 0, value: 1 });
            EngineDriver.drain(q, (msg) => d.handle(msg));
            d.render(128, null);
            for (const v of bank()) { if (i > 0) step = Math.max(step, Math.abs(v - prev)); prev = v; peak = Math.max(peak, Math.abs(v)); }
          }
          checks.push([`math_op_switch_seam: max step ${step.toFixed(4)} < 0.05 across two switches (peak ${peak.toFixed(3)})`, step < 0.05 && peak > 0.3]);
        }
        // math_poly: Keyboard (Voices 1 / 4) -> [Osc on Pitch | Math "Gate x 1" on Gate] -> Math "Osc x Gate" -> Output, one
        // held note: both Math nodes run per voice (x4) and the master is the same as with one voice.
        {
          const master = (voices) => {
            const kb = makeNode("keyboard", 0, 0, 1), os = makeNode("osc", 0, 1, 2), g = makeNode("math", 4, 1, 5), m = makeNode("math", 0, 2, 3), o = makeNode("output", 0, 3, 4);
            kb.w = 8; m.w = 8; o.w = 8; kb.params.voices = voices; g.pick[1] = 1; Object.assign(os.params, { wave: 0, level: 0.5 });
            const ns = [kb, os, g, m, o], d = new EngineDriver(instance, 48000);
            d.handle({ t: "graph", buf: graphOf(ns) });
            d.handle({ t: "on", note: 57, velocity: 1 });
            const x = new Float32Array(200 * 128);
            for (let i = 0; i < 200; i++) x.set(d.render(128, null), i * 128);
            const r = resolveGraph(ns);
            return { x, mv: r.voices[3], gv: r.voices[5], gateIn: r.links[3][1] && r.links[3][1].srcId === 5 };
          };
          const one = master(1), four = master(4);
          let diff = 0; for (let i = 0; i < one.x.length; i++) diff = Math.max(diff, Math.abs(one.x[i] - four.x[i]));
          checks.push([`math_poly: both Math nodes run x${four.mv}/x${four.gv} under Voices 4; master differs from Voices 1 by ${diff.toExponential(2)} (< 1e-5), peak ${peakOf(one.x).toFixed(3)}`,
            four.mv === 4 && four.gv === 4 && one.gateIn && diff < 1e-5 && peakOf(one.x) > 0.05]);
        }
      }
      // Delay, Step Sequencer, Sample & Hold, Quantizer, Distortion, Slew.
      {
        const NODE = (type, id, x, y, w, params) => { const n = makeNode(type, x, y, id); n.w = w; Object.assign(n.params, params || {}); return n; };
        const OSC = (id, x, y, w, params) => NODE("osc", id, x, y, w, Object.assign({ wave: 0, freq: 220, level: 0.5 }, params));
        const tapRun = (d, blocks) => { const x = new Float32Array(blocks * 128); for (let i = 0; i < blocks; i++) { d.render(128, null); x.set(bank(), i * 128); } return x; };
        const maxStep = (x, from = 1) => { let m = 0; for (let i = Math.max(1, from); i < x.length; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
        const driver = (ns, tapId, out = 0) => { const d = new EngineDriver(instance, 48000); d.handle({ t: "graph", buf: graphOf(ns) }); d.handle({ t: "tap", id: tapId, out }); return d; };
        // slew_rounds_steps: a 2 Hz square (0.5) steps by 1.0; through Slew 100/100 ms it never moves more than 0.002 a sample.
        {
          const sq = () => OSC(1, 0, 0, 4, { wave: 2, freq: 2, level: 0.5 });
          const raw = tapRun(driver([sq(), NODE("output", 3, 0, 1, 4)], 1), 375);
          const slewed = tapRun(driver([sq(), NODE("slew", 2, 0, 1, 4, { rise: 100, fall: 100 }), NODE("output", 3, 0, 2, 4)], 2), 375);
          const pk = slewed.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
          checks.push([`slew_rounds_steps: square steps ${maxStep(raw).toFixed(3)} raw (band-limited edge), ${maxStep(slewed).toExponential(2)} through Slew 100/100 ms (< 0.002), peak ${pk.toFixed(3)}`,
            maxStep(raw) > 0.5 && maxStep(slewed) < 0.002 && pk > 0.45]);
        }
        // sh_steps: a 1 Hz saw sampled at 8 Hz holds at most 9 distinct values in 1 s, all inside the saw's range.
        {
          const ns = [OSC(1, 0, 0, 4, { wave: 1, freq: 1, level: 0.5 }), NODE("sh", 2, 0, 1, 4, { rate: 8 }), NODE("output", 3, 0, 2, 4)];
          const d = driver(ns, 2); tapRun(d, 4);
          const x = tapRun(d, 375), vals = new Set(x);
          const inRange = [...vals].every((v) => Math.abs(v) <= 0.5001);
          checks.push([`sh_steps: ${vals.size} distinct held values in 1 s at 8 Hz (<= 9, >= 7), all within the saw's ±0.5: ${inRange}`, vals.size <= 9 && vals.size >= 7 && inRange]);
        }
        // quant_random_melody: noise -> S&H (8 Hz) -> Quantizer (Control, C pentatonic minor) -> every held pitch is a scale note.
        {
          const ns = [OSC(1, 0, 0, 4, { wave: 3, level: 1 }), NODE("sh", 2, 0, 1, 4, { rate: 8 }), NODE("quant", 3, 0, 2, 4, { input: 1, scale: 6 }), NODE("output", 4, 0, 3, 4)];
          const d = driver(ns, 3); tapRun(d, 4);
          const x = tapRun(d, 750), notes = new Set();
          let off = 0, silent = 0;
          for (const v of x) {
            if (!(v > 0)) { silent++; continue; }
            const m = 69 + 12 * Math.log2(v / 440), r = Math.round(m);
            if (Math.abs(m - r) > 0.01 || ![0, 3, 5, 7, 10].includes(((r % 12) + 12) % 12)) off++;
            notes.add(r);
          }
          checks.push([`quant_random_melody: ${notes.size} different notes in 2 s, ${off} samples off the C pentatonic minor scale, ${silent} silent (want >= 5, 0, 0)`, notes.size >= 5 && off === 0 && silent === 0]);
        }
        // dist_harmonics: a 200 Hz sine through Hard 24 dB is rich in odd harmonics and has almost no 2nd; Tube adds a 2nd.
        {
          const mag = (x, f) => { let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const ph = 2 * Math.PI * f * i / 48000; re += x[i] * Math.cos(ph); im -= x[i] * Math.sin(ph); } return 2 * Math.hypot(re, im) / x.length; };
          const run = (mode) => { const d = driver([OSC(1, 0, 0, 4, { freq: 200, level: 0.5 }), NODE("dist", 2, 0, 1, 4, { mode, drive: 24, tone: 20000 }), NODE("output", 3, 0, 2, 4)], 2); tapRun(d, 40); return tapRun(d, 375); };
          const hard = run(1), tube = run(3);
          const [h1, h2, h3] = [200, 400, 600].map((f) => mag(hard, f)), [t1, t2] = [200, 400].map((f) => mag(tube, f));
          checks.push([`dist_harmonics: Hard 3rd/1st ${(h3 / h1).toFixed(3)} (>= 0.1), 2nd/1st ${(h2 / h1).toExponential(1)} (< 0.01); Tube 2nd/1st ${(t2 / t1).toFixed(3)} (>= 0.02)`,
            h1 > 0.05 && h3 >= 0.1 * h1 && h2 < 0.01 * h1 && t2 >= 0.02 * t1]);
        }
        // delay_echo: a Keyboard Gate through Delay (Sync 1/4 at 120 BPM): the Wet output rises 0.5 s after the note.
        {
          const kb = NODE("keyboard", 1, 0, 0, 4, { voices: 1 }), dl = NODE("delay", 2, 0, 1, 4, { sync: 3, tempo: 120, feedback: 0, mix: 1 }), o = NODE("output", 3, 0, 2, 4);
          dl.pick[1] = 1;
          const d = new EngineDriver(instance, 48000); d.handle({ t: "graph", buf: graphOf([kb, dl, o]) });
          d.handle({ t: "tap", id: 1, out: 1 }); d.handle({ t: "on", note: 60, velocity: 1 });
          const gate = tapRun(d, 1), on = gate.findIndex((v) => v > 0.5);
          d.handle({ t: "tap", id: 2, out: 1 });
          const wet = tapRun(d, 250), echo = wet.findIndex((v) => v > 0.5) + 128;
          checks.push([`delay_echo: note at sample ${on}, echo at ${echo}: ${((echo - on) / 48).toFixed(2)} ms (500 ± 2)`, on >= 0 && Math.abs(echo - on - 24000) <= 96]);
        }
        // seq_plays_notes: Starter at 120 BPM, 1/16 (6000 samples a step): mid-step, the Pitch output is each preset note's
        // frequency, in order, and the Osc it drives runs at that frequency (zero crossings, ±1 Hz).
        {
          const { SEQ_PRESETS } = core, notes = SEQ_PRESETS[0].notes, hz = (m) => 440 * 2 ** ((m - 69) / 12);
          const ns = [NODE("seq", 1, 0, 0, 4), OSC(2, 0, 1, 4, { wave: 0, level: 0.5 }), NODE("output", 3, 0, 2, 4)];
          const pitch = tapRun(driver(ns, 1, 0), 750), audio = tapRun(driver(ns, 2, 0), 750);
          let worstPitch = 0, worstOsc = 0;
          for (let k = 0; k < 16; k++) {
            worstPitch = Math.max(worstPitch, Math.abs(pitch[6000 * k + 3000] - hz(notes[k])) / hz(notes[k]));
            // rising zero crossings in the second half of the step (any glide or retrigger is long over)
            const ups = [];
            for (let i = 6000 * k + 2500; i < 6000 * k + 5900; i++) if (audio[i - 1] < 0 && audio[i] >= 0) ups.push(i - 1 + -audio[i - 1] / (audio[i] - audio[i - 1]));
            const f = ups.length > 2 ? 48000 * (ups.length - 1) / (ups[ups.length - 1] - ups[0]) : 0;
            worstOsc = Math.max(worstOsc, Math.abs(f - hz(notes[k])));
          }
          checks.push([`seq_plays_notes: Starter's 16 notes in order, Pitch off by ${worstPitch.toExponential(1)} (relative, < 1e-4), Osc off by ${worstOsc.toFixed(3)} Hz (<= 1)`, worstPitch < 1e-4 && worstOsc <= 1]);
        }
        // seq_poly: a Sequencer clocked by a Keyboard Gate inside a Voices 4 column runs once: the master output equals
        // the Voices 1 build's (the Keyboard's 4 voice gates sum into the Sequencer's one Clock).
        {
          const build = (voices) => {
            const kb = NODE("keyboard", 1, 0, 0, 4, { voices }), sq = NODE("seq", 2, 0, 1, 4), o = OSC(3, 0, 2, 4), out = NODE("output", 4, 0, 3, 4);
            sq.pick[1] = 1;
            const d = new EngineDriver(instance, 48000); d.handle({ t: "graph", buf: graphOf([kb, sq, o, out]) });
            const x = new Float32Array(400 * 128);
            for (let b = 0; b < 400; b++) {
              const note = 60 + Math.floor(b / 40);
              if (b % 40 === 0) d.handle({ t: "on", note, velocity: 1 });
              if (b % 40 === 20) d.handle({ t: "off", note });
              x.set(d.render(128, null), b * 128);
            }
            return { x, voices: resolveGraph([kb, sq, o, out]).voices };
          };
          const a = build(4), b = build(1);
          let diff = 0, peak = 0;
          for (let i = 0; i < a.x.length; i++) { diff = Math.max(diff, Math.abs(a.x[i] - b.x[i])); peak = Math.max(peak, Math.abs(b.x[i])); }
          checks.push([`seq_poly: voices ${a.voices[1]}/${a.voices[2]}/${a.voices[3]} (Keyboard/Seq/Osc), master differs from the Voices 1 build by ${diff.toExponential(1)} (<= 1e-5), peak ${peak.toFixed(3)}`,
            a.voices[1] === 4 && a.voices[2] === 1 && a.voices[3] === 1 && diff <= 1e-5 && peak > 0.05]);
        }
        // seq_drums_lock: a Drum Machine (rim on the quarters) and a Sequencer, both at 120 BPM from the same start: over
        // 4 bars every rim onset falls within 1 sample of a Sequencer gate rise.
        {
          // the Sequencer's Gate goes into a Mixer next to the drums so it is live
          const dr = NODE("drums", 1, 0, 0, 4, { tempo: 120 }), sq = NODE("seq", 2, 4, 0, 4), mx = NODE("mix", 3, 0, 1, 8, { level2: 0 }), o = NODE("output", 4, 0, 2, 8);
          mx.pick[2] = 1;
          for (const st of [0, 4, 8, 12]) core.setDrumStep(dr, 5, st, 1);
          const ns = [dr, sq, mx, o], blocks = 3000;
          const rim = tapRun(driver(ns, 1, 6), blocks), gate = tapRun(driver(ns, 2, 1), blocks);
          const rises = [];
          for (let i = 1; i < gate.length; i++) if (gate[i - 1] < 0.5 && gate[i] >= 0.5) rises.push(i);
          if (gate[0] >= 0.5) rises.unshift(0);
          const onsets = [];
          let quiet = 1e9;
          for (let i = 0; i < rim.length; i++) { if (Math.abs(rim[i]) > 1e-4) { if (quiet > 2000) onsets.push(i); quiet = 0; } else quiet++; }
          const off = onsets.map((t) => Math.min(...rises.map((r) => Math.abs(r - t))));
          checks.push([`seq_drums_lock: ${onsets.length} rim onsets (16), ${rises.length} gate rises (64), worst onset-to-rise ${Math.max(...off)} samples (<= 1)`,
            onsets.length === 16 && rises.length === 64 && Math.max(...off) <= 1]);
        }
        // (six-nodes checks end)
        // Tracker: the projects play through, a .mod file plays, and a typed note sounds.
        {
          const SR = 48000;
          const open = (nodes) => {
            const d = new EngineDriver(instance, SR), m = nodes.find((n) => n.type === "mod");
            d.handle({ t: "graph", buf: graphOf(nodes) });
            d.handle({ t: "song", id: m.id, buf: core.encodeSong(m.song) });
            d.handle({ t: "bank", id: m.id, buf: core.encodeBank(m.song) });
            d.handle({ t: "watch", id: m.id });
            d.handle({ t: "moves", ...core.encodeMoves(nodes) });
            return { d, m };
          };
          const pitchOf = (x) => { // Hz from upward zero crossings
            const ups = [];
            for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) ups.push(i - x[i] / (x[i] - x[i - 1]));
            return ups.length > 2 ? SR * (ups.length - 1) / (ups[ups.length - 1] - ups[0]) : 0;
          };
          const run = (d, secs) => { const n = Math.ceil(secs * SR / 128), x = new Float32Array(n * 128); for (let b = 0; b < n; b++) x.set(d.render(128, null), b * 128); return x; };
          for (const p of core.PROJECTS.slice(1)) {
            const { d, m } = open(p.build());
            const quiet = [], seen = [];
            let peak = 0, at = -1, sum = 0, n = 0;
            const close = () => { if (at >= 0 && Math.sqrt(sum / n) < 0.01) quiet.push(at); };
            // a row is `speed` ticks of 2.5 / tempo seconds, and effect F changes either on the way; stops just short of the repeat
            let secs = -0.05, speed = m.params.speed, tempo = m.params.tempo, side = 0, all = 0;
            for (const o of m.song.order) for (let row = 0; row < m.song.patterns[o].rows; row++) {
              for (let t = 0; t < m.params.tracks; t++) { const c = core.getCell(m.song.patterns[o], row, t); if (c[3] === 15 && c[4]) { if (c[4] < 32) speed = c[4]; else tempo = c[4]; } }
              secs += speed * 2.5 / tempo;
            }
            for (let b = 0; b < secs * SR / 128; b++) {
              const y = d.render(128, null), z = d.right, o = d.pos >> 8;
              if (o !== at) { close(); at = o; sum = n = 0; seen.push(o); }
              for (let i = 0; i < y.length; i++) { const v = y[i], w = z[i]; peak = Math.max(peak, Math.abs(v), Math.abs(w)); sum += v * v; n++; side += (v - w) ** 2; all += (v + w) ** 2; }
            }
            close();
            const wide = 10 * Math.log10(side / all + 1e-12), stereo = p.build().some((n) => n.type === "desk");
            checks.push([`project ${p.key} is ${stereo ? "stereo" : "mono"}: sides ${wide.toFixed(0)} dB against the middle`, stereo ? wide > -20 && wide < -6 : side === 0]);
            checks.push([`project ${p.key}: ${secs.toFixed(0)} s, positions in order ${JSON.stringify(seen) === JSON.stringify(m.song.order.map((_, i) => i))}, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS (-12 to -0.9), near-silent positions [${quiet}]`,
              JSON.stringify(seen) === JSON.stringify(m.song.order.map((_, i) => i)) && peak > 0.25 && peak <= 0.8913 + 1e-6 && !quiet.length && !d.bad.size]);
          }
          // A parameter the song moves: an oscillator from 220 to 440 Hz, until a hand turns it; starting the song gives it back.
          {
            const m = NODE("mod", 1, 0, 0, 8), o = OSC(2, 0, 1, 8), out = NODE("output", 3, 0, 2, 8);
            m.song.order = [0, 0];
            o.moves = { freq: [[0, 0, 220], [0, 32, 220], [0, 48, 440]] };
            const { d } = open([m, o, out]), row = 6 * 2.5 / m.params.tempo;
            const low = pitchOf(run(d, 30 * row)), mid = pitchOf((run(d, 9.5 * row), run(d, row))), high = pitchOf((run(d, 10 * row), run(d, 5 * row)));
            d.handle({ t: "param", id: 2, index: core.NODE_TYPES.osc.params.findIndex((p) => p.key === "freq"), value: 300 });
            const hand = pitchOf((run(d, row), run(d, 4 * row)));
            d.handle({ t: "cmd", id: 1, cmd: 0, a: 0, b: 0 });
            const again = pitchOf((run(d, row), run(d, 8 * row)));
            checks.push([`moved_parameter: ${[low, mid, high, hand, again].map((v) => v.toFixed(0)).join(", ")} Hz (want 220, 311, 440, 300, 220)`,
              Math.abs(low - 220) < 1 && Math.abs(mid - 311) < 6 && Math.abs(high - 440) < 1 && Math.abs(hand - 300) < 1 && Math.abs(again - 220) < 1]);
          }
          // A song as a .wav file: once through, no second round, and it ends when the sound has died away.
          {
            const m = NODE("mod", 1, 0, 0, 8), o = OSC(2, 0, 1, 8), out = NODE("output", 3, 0, 2, 8);
            o.moves = { level: [[0, 0, 0.5], [0, 60, 0]] };
            const it = core.renderSong(instance, [m, o, out], SR), song = 64 * 6 * 2.5 / m.params.tempo;
            let r = it.next(), steps = 0, last = 0, rising = true;
            while (!r.done) { rising = rising && r.value >= last && r.value <= 1; last = r.value; steps++; r = it.next(); }
            const { left, right, rate } = r.value, secs = left.length / rate, wav = core.encodeWav(left, right, rate), v = new DataView(wav.buffer);
            const peakOf = (x, a, b) => { let p = 0; for (let i = Math.round(a * rate); i < Math.round(b * rate) && i < x.length; i++) p = Math.max(p, Math.abs(x[i])); return p; };
            const head = String.fromCharCode(...wav.subarray(0, 4), ...wav.subarray(8, 16), ...wav.subarray(36, 40));
            checks.push([`song_as_wav: ${secs.toFixed(2)} s for a song of ${song.toFixed(2)} s, ${steps} steps of progress to ${last.toFixed(2)}, starts at ${peakOf(left, 0, 1).toFixed(2)} and ends at ${peakOf(left, secs - 0.2, secs).toExponential(1)}`,
              secs > song && secs < song + 1 && steps > 10 && rising && last > 0.9 && peakOf(left, 0, 1) > 0.1 && peakOf(right, 0, 1) > 0.1 && peakOf(left, secs - 0.2, secs) < 1e-4]);
            checks.push([`song_as_wav: a file of ${wav.length} bytes, 16 bits, two channels at ${v.getUint32(24, true)} Hz`,
              head === "RIFFWAVEfmt data" && wav.length === 44 + 4 * left.length && v.getUint32(4, true) === wav.length - 8 && v.getUint16(22, true) === 2 && v.getUint32(24, true) === SR && v.getUint16(34, true) === 16 && v.getUint32(40, true) === 4 * left.length
              && v.getInt16(44 + 4 * 1000, true) === Math.round(32767 * left[1000]) && v.getInt16(46 + 4 * 1000, true) === Math.round(32767 * right[1000])]);
            checks.push(["song_as_wav: a patch without a song says so", (() => { try { core.renderSong(instance, [o, out], SR).next(); return false; } catch (e) { return /no song/.test(e.message); } })()]);
          }
          // A .mod made here: one looped triangle wave of 32 samples, C-2 (period 428) on row 0 and C-3 (214) on row 8, then C00.
          const mod = new Uint8Array(1084 + 1024 + 64), put = (at, ...v) => mod.set(v, at);
          mod.set(Buffer.from("test song"), 0);
          mod.set(Buffer.from("triangle"), 20);
          put(42, 0, 32, 0, 64, 0, 0, 0, 32); // 64 bytes, finetune 0, volume 64, loop 0 + 64 bytes
          put(950, 1, 127, 0);
          mod.set(Buffer.from("M.K."), 1080);
          const ev = (row, tr, per, ins, fx, par) => put(1084 + (row * 4 + tr) * 4, (ins & 240) | (per >> 8), per & 255, ((ins & 15) << 4) | fx, par);
          ev(0, 0, 428, 1, 0, 0);
          ev(8, 0, 214, 1, 0, 0);
          ev(16, 0, 0, 0, 12, 0);
          for (let i = 0; i < 64; i++) { const ph = (i % 32) / 32; mod[2108 + i] = Math.round(100 * (ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph)) & 255; }
          const song = core.parseMod(mod);
          checks.push([`parse_mod: '${song.name}', ${song.tracks} tracks, notes ${core.getCell(song.song.patterns[0], 0, 0)[0]} and ${core.getCell(song.song.patterns[0], 8, 0)[0]}, sample '${song.song.samples[1].name}'`,
            song.name === "test song" && song.tracks === 4 && core.getCell(song.song.patterns[0], 0, 0)[0] === 60 && core.getCell(song.song.patterns[0], 8, 0)[0] === 72
            && song.song.samples[1].name === "triangle" && song.song.samples[1].pcm.length === 64 && song.song.order.length === 1 && core.getCell(song.song.patterns[0], 16, 0)[2] === 1]);
          let refused = 0;
          for (const bad of [new Uint8Array(10), new Uint8Array(3000), mod.slice(0, 1500)]) try { core.parseMod(bad); } catch (e) { refused++; }
          checks.push([`parse_mod refuses a short, an untagged and a cut file (${refused} of 3)`, refused === 3]);
          {
            const { d } = open(core.modFilePatch(song)), x = run(d, 2.2), s = (t) => Math.round(t * SR); // a row is 0.12 s
            const lo = pitchOf(x.subarray(s(0.3), s(0.9))), hi = pitchOf(x.subarray(s(1.1), s(1.8)));
            const tail = Math.max(...x.subarray(s(2.05), s(2.2)).map(Math.abs)), want = 8363 / 32;
            checks.push([`mod_plays: ${lo.toFixed(1)} and ${hi.toFixed(1)} Hz (want ${want.toFixed(1)} and ${(2 * want).toFixed(1)}), ${tail.toExponential(1)} after volume 0`, Math.abs(lo / want - 1) < 0.003 && Math.abs(hi / want / 2 - 1) < 0.003 && tail < 1e-3]);
          }
          // The editor's typed note: song stopped, one note on track 2 sounds and stops.
          {
            const m = NODE("mod", 1, 0, 0, 4, { run: 0 }), t = NODE("track", 2, 0, 1, 4, { track: 2 }), o = OSC(3, 0, 2, 4), a = NODE("env", 4, 4, 2, 4), v = NODE("amp", 5, 0, 3, 8), out = NODE("output", 6, 0, 4, 8);
            t.w = 8; m.w = 8;
            const { d } = open([m, t, o, a, v, out]);
            const peakOf = (x) => Math.max(...x.map(Math.abs));
            const before = peakOf(run(d, 0.2));
            d.handle({ t: "cmd", id: 1, cmd: 1, a: 1, b: 69, c: 1 });
            const x = run(d, 0.4), hz = pitchOf(x.subarray(4800));
            d.handle({ t: "cmd", id: 1, cmd: 2, a: 1 });
            run(d, 3);
            const after = peakOf(run(d, 0.2));
            checks.push([`typed_note: ${before.toExponential(1)} before, ${hz.toFixed(1)} Hz (440) at peak ${peakOf(x).toFixed(2)}, ${after.toExponential(1)} after, position ${d.pos} (-1)`, before < 1e-5 && Math.abs(hz - 440) < 1 && peakOf(x) > 0.05 && after < 1e-3 && d.pos === -1]);
          }
        }
      }
    }
    for (const [n, p] of checks) { console.log((p ? "PASS wasm " : "FAIL wasm ") + n); if (!p) ok = false; }
  } catch (e) {
    console.log("FAIL wasm smoke - " + e.message);
    ok = false;
  }
}
process.exit(ok ? 0 : 1);
