// Run with: node skin-texture/test.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, id + " block missing"); return m[1]; };
const box = { exports: {} };
new Function("module", block("shared-code"))(box);
const K = box.exports;
let n = 0; const test = (name, f) => { f(); n++; console.log("ok  " + name); };
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const skin = o => K.skinRGB(Object.assign({ mel: 0.02, blood: 0.015, oxygen: 0.72, carot: 2 }, o));

test("a perfect white stays white", () => { for (let k = 0; k < 3; k++) assert.ok(Math.abs(K.WEIGHT.reduce((a, w) => a + w[k], 0) - 1) < 1e-9); });
test("blood: bright with oxygen in the red, equal near 500 and 584 nm", () => {
  const at = l => K.SPEC[(l - 400) / 10]; assert.ok(at(660).deoxy > 8 * at(660).oxy); assert.ok(Math.abs(at(500).oxy / at(500).deoxy - 1) < 0.02);
  assert.ok(Math.abs(at(540).oxy - 53236 * 2.303 * 150 / 64500) < 1e-9);
});
test("reflectance is a share between 0 and 1 for every skin and wavelength", () => {
  for (let m = 0; m <= 100; m += 10) for (let b = 0; b <= 100; b += 20) for (const s of K.SPEC) { const r = K.reflectance({ mel: K.melaninFraction(m), blood: K.bloodFraction(b), oxygen: 0.5, carot: 5, vein: 1, veinDepth: 0.05 }, s); assert.ok(r > 0 && r < 1, `${m} ${b} ${s.l} ${r}`); }
});
test("more melanin is darker, and the ten tones are even steps of lightness", () => {
  assert.equal(K.TONES.length, 10); assert.ok(Math.abs(K.melaninFraction(0) - 0.01) < 1e-9 && Math.abs(K.melaninFraction(100) - 0.43) < 1e-9);
  const L = K.TONES.map(t => 116 * Math.cbrt(lum(skin({ mel: K.melaninFraction(t.melanin), blood: K.bloodFraction(32) }))) - 16);
  for (let i = 1; i < 10; i++) { const d = L[i - 1] - L[i]; assert.ok(d > 3 && d < 9, "step " + i + ": " + d); }
});
test("skin of every tone is warm: red over green over blue", () => { for (let m = 0; m <= 100; m += 5) { const c = skin({ mel: K.melaninFraction(m) }); assert.ok(c[0] > c[1] && c[1] > c[2]); } });
test("a flush makes the skin redder", () => { const a = skin({ blood: K.bloodFraction(10) }), b = skin({ blood: K.bloodFraction(80) }); assert.ok(b[0] / b[1] > a[0] / a[1]); });
test("a vein takes away red and leaves blue, so it looks bluer, and fades with depth", () => {
  const plain = skin({}), at = z => skin({ vein: 1, veinDepth: z, veinOxygen: 0.6 }).map((v, k) => v / plain[k]);
  const c = at(0.08); assert.ok(c[0] < 0.95 && c[2] > 0.95 && c[0] < c[1] && c[1] < c[2], c.join()); assert.ok(at(0.05)[0] < c[0] && c[0] < at(0.2)[0]);
});
test("a bruise goes from blood to green to yellow and heals", () => {
  const peak = k => { let b = 0; for (let t = 0; t <= 30; t += 0.1) if (K.bruise(t)[k] > K.bruise(b)[k]) b = t; return b; };
  assert.equal(peak("blood"), 0); assert.ok(peak("verdin") < peak("rubin")); assert.ok(peak("rubin") > 2 && peak("rubin") < 8);
  for (let t = 0; t <= 40; t += 0.5) { const b = K.bruise(t); assert.ok(b.blood >= 0 && b.verdin >= 0 && b.rubin >= 0 && b.blood + b.verdin + b.rubin <= 1.0001); } assert.ok(K.bruise(30).rubin < 0.01);
  // against small steps of the same three rates
  let h = 1, v = 0, r = 0; const dt = 1e-3; for (let t = 0; t < 5 - 1e-9; t += dt) { const a = 0.32 * h, b = 1.1 * v, c = 0.3 * r; h -= a * dt; v += (a - b) * dt; r += (b - c) * dt; } const b = K.bruise(5); assert.ok(Math.abs(b.verdin - v) < 1e-3 && Math.abs(b.rubin - r) < 1e-3);
});
test("a picked colour finds its melanin and blood; a green one becomes paint", () => {
  for (const m of [0, 20, 48, 72, 96]) { const hex = K.hexOf(K.skinRGB({ mel: K.melaninFraction(m), blood: K.bloodFraction(30), oxygen: 0.72, carot: K.caroteneOf(12), pheo: 0.08 })), r = K.matchTone(hex); assert.ok(Math.abs(r.melanin - m) <= 4 && r.error < 0.02, `${m} ${JSON.stringify(r)}`); }
  assert.ok(K.matchTone("#3f8f3a").error > 0.05);
});
test("noise repeats at the edge of the tile", () => { for (let i = 0; i < 200; i++) { const x = i * 0.37, y = i * 0.61; assert.ok(Math.abs(K.gnoise(x, y, 7, 5) - K.gnoise(x + 7, y - 14, 7, 5)) < 1e-9); assert.ok(Math.abs(K.gnoise(x, y, 7, 5)) < 1.6); } });
test("crossings of the net wrap, and undo the bending exactly", () => {
  const p = K.clean({ tile: 24 }), nt = K.netSize(p); assert.equal(nt.ny % 2, 0);
  for (const [i, j] of [[0, 0], [3, 5], [nt.nx - 1, nt.ny - 1]]) { const a = K.crossing(i, j, nt, p), b = K.crossing(i + nt.nx, j + nt.ny, nt, p); assert.ok(K.tdist(a, b) < 1e-9); }
  const c = K.crossing(4, 6, nt, p), w = K.warpAt(c[0] * p.tile, c[1] * p.tile, nt, p), r = K.pcg(4, 6, p.seed + 11); assert.ok(Math.abs(c[0] * p.tile + w[0] - (4 + (r[0] - 0.5) * 0.62) * p.tile / nt.nx) < 1e-3);
});
test("marks: same seed same skin, another seed another skin, all on the tile", () => {
  const p = K.clean({ sweat: 60, goose: 40, freckles: 50, moles: 4, pimples: 30, warts: 40, striae: 40, spots: 30, mites: 50, stubble: 2 }), a = K.layout(p), b = K.layout(p), c = K.layout(Object.assign({}, p, { seed: 7 }));
  assert.deepEqual(a.marks, b.marks); assert.deepEqual(a.hairs, b.hairs); assert.notDeepEqual(a.marks, c.marks);
  const kinds = new Set(); for (let i = 0; i < a.marks.length; i += 8) { assert.ok(a.marks[i] >= 0 && a.marks[i] <= 1 && a.marks[i + 1] >= 0 && a.marks[i + 1] <= 1 && a.marks[i + 2] > 0); kinds.add(a.marks[i + 5]); } assert.equal(kinds.size, 9);
  for (const v of a.marks) assert.ok(Number.isFinite(v)); for (const v of a.hairs) assert.ok(Number.isFinite(v));
});
test("follicles come close to the wanted number and keep their distance", () => {
  for (const f of [10, 60, 200]) { const p = K.clean({ follicles: f, pores: 50, scale: 6 }), L = K.layout(p), want = f * p.tile * p.tile / 100; assert.ok(L.roots > want * 0.75 && L.roots <= want + 1, `${f}: ${L.roots} of ${want}`); }
});
test("nothing asked, nothing drawn", () => { const L = K.layout(K.clean({ pores: 0, vellus: 0, stubble: 0, goose: 0 })); assert.equal(L.marks.length, 0); assert.equal(L.hairs.length, 0); });
test("presets use known settings inside their limits", () => {
  const ids = new Set(); for (const q of K.PRESETS) { assert.ok(!ids.has(q.id)); ids.add(q.id); assert.ok(q.name && q.line); for (const k in q.set) { assert.ok(k in K.DEFAULTS, q.id + ": " + k); assert.equal(K.preset(q.id)[k], q.set[k], q.id + ": " + k); } }
  const m = K.PRESETS.filter(q => q.kind !== "creature").map(q => K.preset(q.id).melanin); assert.ok(m.filter(v => v < 33).length >= 5 && m.filter(v => v >= 33 && v < 66).length >= 5 && m.filter(v => v >= 66).length >= 5, "tones are spread evenly");
});
test("a link carries every setting, and rubbish does no harm", () => {
  for (const q of K.PRESETS) { const p = K.preset(q.id); assert.deepEqual(K.decode(K.encode(p)), p); } const R = K.rng(3); for (let i = 0; i < 200; i++) { const p = K.random(R); assert.deepEqual(K.decode(K.encode(p)), p); }
  const w = K.clean({ motif: "text", words: "A&B=C #1" }); assert.equal(K.decode(K.encode(w)).words, "A&B=C #1");
  assert.deepEqual(K.decode("melanin=abc&tile=1e9&lamp=<b>&tint=red&seed="), K.clean({ tile: 1e9, seed: 0 }));
});
test("the shapes are smooth enough to walk on", () => { for (const s of K.SHAPES) for (let i = 0; i < 400; i++) { const x = (i % 20) * 3 - 30, z = Math.floor(i / 20) * 2.7 - 27, a = K.shapePos(s, x, z, 1), b = K.shapePos(s, x + 0.01, z, 1); assert.ok(a.every(Number.isFinite)); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.03, s); } });
test("exposure helps dark skin a little and keeps it darker than light skin", () => { const e = m => K.exposure(K.clean({ melanin: m })), l = m => e(m) * lum(skin({ mel: K.melaninFraction(m), blood: K.bloodFraction(32) })); assert.ok(e(100) > e(50) && e(50) > e(0)); for (let m = 5; m <= 100; m += 5) assert.ok(l(m) < l(m - 5)); });
test("the plain drawing passes its own checks", () => { const log = console.log; let bad = []; console.log = s => { if (/^FAIL/.test(s)) bad.push(s); }; let ok; try { ok = new Function(block("engine-code") + "; return SkinTests.run();")(); } finally { console.log = log; } assert.ok(ok, bad.join("; ")); });
console.log(`\n${n} tests passed`);
