// Tests of the look (the `look-code` block of index.html): light, clocks, camera, threads, song map. No long renders.
// Usage: node look.test.mjs (test.mjs runs it too)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
const C = new Function(`${block("shared-code")}; return SynthCore;`)();
const L = new Function(`${block("look-code")}; return globalThis.LookCore;`)();
let passed = 0, failed = 0;
const check = (name, ok, more = "") => { if (ok) passed++; else { failed++; console.log("FAIL " + name + " " + more); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// ---- settings
{
  const d = L.defaults();
  check("defaults are clean", JSON.stringify(L.clean(d)) === JSON.stringify(d));
  check("rubbish gives the defaults", JSON.stringify(L.clean({ theme: "x", depth: NaN, glow: null, more: 1 })) === JSON.stringify(d));
  check("too large is clamped", L.PARAMS.every((p) => p.on || p.options || L.clean({ [p.key]: 1e9 })[p.key] <= p.max));
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let good = true;
  for (let i = 0; i < 300; i++) { const s = L.surprise(d, rnd); if (JSON.stringify(L.clean(s)) !== JSON.stringify(s)) good = false; }
  check("300 surprises are valid", good);
  check("presets are different and valid", new Set(L.PRESETS.map((p) => JSON.stringify(L.applyPreset(d, p)))).size === L.PRESETS.length && L.PRESETS.every((p) => { const s = L.applyPreset(d, p); return JSON.stringify(L.clean(s)) === JSON.stringify(s); }));
}

// ---- threads and light, in every project
for (const p of C.PROJECTS) {
  const nodes = p.build(), r = C.resolveGraph(nodes), t = L.threads(nodes, r);
  const links = nodes.reduce((a, n) => a + (r.links[n.id] || []).filter(Boolean).length, 0);
  check(`${p.key}: every connection has a thread`, new Set(t.filter((q) => q.kind === 0).map((q) => q.from + ">" + q.to + ">" + q.out)).size >= Math.min(links, new Set(nodes.flatMap((n, i) => (r.links[n.id] || []).filter(Boolean).map((l) => l.srcId + ">" + n.id + ">" + l.out))).size));
  check(`${p.key}: threads stay in their modules`, t.every((q) => q.kind === 2 || (q.x0 >= nodes[q.to].x && q.x0 <= nodes[q.to].x + nodes[q.to].w && q.x1 >= nodes[q.to].x && q.x1 <= nodes[q.to].x + nodes[q.to].w)));
}
{
  const nodes = C.demoPatch(), r = C.resolveGraph(nodes), flow = new L.Flow(), at = (id) => flow.at(nodes.findIndex((n) => n.id === id), 0, [0, 0, 0, 0])[0];
  flow.setGraph(nodes, r);
  flow.frac = 1;
  flow.hit(1, 1, [1, 0, 0], { out: 60, hold: true, voice: 2 });
  const seen = [];
  for (let s = 0; s < 6; s++) { flow.step(0.045, 0.35); seen.push([1, 2, 4, 5, 6, 7].map((id) => at(id) > 0.01 ? 1 : 0).join("")); }
  check("light goes down one row a step", seen.join() === "100000,110000,111000,111100,111110,111111", seen.join());
  check("the microphone's chain stays dark", at(12) === 0);
  flow.release(1, 60);
  for (let s = 0; s < 80; s++) flow.step(0.045, 0.35);
  check("and goes out", flow.energy < 0.01, flow.energy);
}
{ // a song: muted tracks and the instrument of a Get Track
  const nodes = C.PROJECTS.find((p) => p.key === "choir").build(), r = C.resolveGraph(nodes), mod = nodes.find((n) => n.type === "mod"), flow = new L.Flow();
  flow.setGraph(nodes, r);
  const all = L.rowNotes(mod.song, mod.params, 24, 0, C.getCell, C.NOTE_OFF);
  check("a row has notes", all.some((e) => !e.off));
  const first = all.find((e) => !e.off);
  check("a muted track has none", !L.rowNotes(mod.song, { ...mod.params, mute: 1 << first.track - 1 }, 24, 0, C.getCell, C.NOTE_OFF).some((e) => e.track === first.track));
  L.lightRow(flow, nodes, r.links, mod, all, () => [1, 1, 1]);
  flow.step(0.045, 0.35); flow.step(0.045, 0.35);
  const lit = nodes.filter((n, i) => n.type === "track" && flow.nodes[i].own.size);
  check("the Get Tracks of those notes light, no others", lit.length > 0 && lit.every((n) => all.some((e) => !e.off && e.track >= n.params.track && e.track < n.params.track + n.params.count && (!n.params.inst || !e.inst || e.inst === n.params.inst))));
}

// ---- place in the song
{
  const song = C.PROJECTS.find((p) => p.key === "choir").build().find((n) => n.song).song, rows = song.patterns[song.order[0]].rows;
  check("rows passed between two reports", L.rowsBetween(song, 3, 6).join() === "4,5,6");
  check("over the end of a pattern", L.rowsBetween(song, rows - 1, 257).join() === "256,257");
  check("a jump lights only its row", L.rowsBetween(song, 3, 5 * 256).join() === String(5 * 256));
  check("standing still lights nothing", L.rowsBetween(song, 3, 3).length === 0);
  const spans = L.songSpans(song);
  check("the map covers the song", spans[0].from === 0 && near(spans.at(-1).to, 1));
  check("map and place agree", spans.every((s, k) => { const q = L.spanAt(spans, s.from + (s.to - s.from) * 10.5 / s.rows); return q.ord === k && q.row === 10; }));
  check("the ends of the map", L.spanAt(spans, 0).ord === 0 && L.spanAt(spans, 1).ord === spans.length - 1);
}

// ---- camera
{
  const desk = { x: 12, y: 7, s: 31, d: 40, yaw: 0, pitch: 0 }, m = L.cameraMatrix(desk, 900, 500, false);
  check("the desk view is the page's own grid", [[0, 0], [12, 7], [30, 11]].every(([x, y]) => { const q = L.project(m, 900, 500, x, y, 0); return near(q.x, 450 + (x - 12) * 31, 0.01) && near(q.y, 250 + (y - 7) * 31, 0.01); }));
  const side = L.cameraMatrix({ ...desk, yaw: -0.5, pitch: 0.12 }, 900, 500, false), v = L.planeCss(side, 900, 500, 20).match(/-?\d[\d.e-]*/g).slice(1).map(Number);
  check("labels lie on the modules", [[0, 0], [12, 7], [30, 11]].every(([x, y]) => { const X = 20 * x, Y = 20 * y, w = v[3] * X + v[7] * Y + v[15], q = L.project(side, 900, 500, x, y, 0); return near((v[0] * X + v[4] * Y + v[12]) / w, q.x, 0.05) && near((v[1] * X + v[5] * Y + v[13]) / w, q.y, 0.05); }));
}

// ---- spectrum
{
  const db = new Float32Array(1024).fill(-120), out = new Float32Array(128);
  db[Math.round(1000 / (24000 / 1024))] = -30;
  L.bands(db, 48000, 128, out);
  const top = out.indexOf(Math.max(...out)), hz = 40 * 400 ** ((top + 0.5) / 128);
  check("a tone of 1 kHz lights the band at 1 kHz", hz > 930 && hz < 1070, hz);
}

// ---- the clocks counted by the page against the sound of the engine
{
  const { instance } = await WebAssembly.instantiate(Buffer.from(html.match(/SYNTH_WASM_BASE64\s*=\s*["']([A-Za-z0-9+/=]+)["']/)[1], "base64"), {});
  const d = new C.EngineDriver(instance, 48000), n = C.makeNode("drums", 2, 2, 1), o = C.makeNode("output", 2, 3, 2);
  Object.assign(n.params, { run: 1, tempo: 100, length: 16, shuffle: 0 });
  for (let k = 0; k < C.DRUM_VOICES.length; k++) for (let s = 0; s < 16; s++) C.setDrumStep(n, k, s, k === 0 && [0, 4, 9, 13].includes(s) ? 2 : 0);
  const nodes = [n, o];
  d.handle({ t: "graph", buf: C.encodeGraph(nodes, C.resolveGraph(nodes), null) });
  const loud = [], sec = 4.2;
  for (let i = 0; i < sec * 48000 / 128; i++) { let p = 0; for (const v of d.render(128, null)) p = Math.max(p, Math.abs(v)); loud.push(p); }
  const heard = loud.map((v, i) => [v, i * 128 / 48000]).filter(([v], i) => v > 0.05 && Math.max(0, ...loud.slice(Math.max(0, i - 8), i)) < v * 0.45).map(([, t]) => t);
  const c = L.clockOf(n, {}, C), want = L.notesIn(L.clockNotes(n, C), c.beats, 0, sec * c.tempo / 60).map((e) => e.at * 60 / c.tempo);
  check("the drum clock keeps time with the engine", want.length > 5 && want.length === heard.length && want.every((t, i) => Math.abs(heard[i] - t) < 0.02), `want ${want.map((t) => t.toFixed(2))} heard ${heard.map((t) => t.toFixed(2))}`);
}

console.log(`look: ${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
export default failed === 0;
