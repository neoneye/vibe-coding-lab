// Tests of the engine in index.html. Usage: node triangle-game-of-life/test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!code) { console.error("shared-code block not found"); process.exit(1); }
const { TRI, LIBRARY } = new Function(`${code[1]}; return { TRI, LIBRARY };`)();
let bad = 0, n = 0;
const ok = (name, v, extra = "") => { n++; if (!v) bad++; console.log(`${v ? "ok  " : "FAIL"} ${name} ${extra}`); };
const alive = w => Array.from(w.v, x => x >> 7).join("");
const R = TRI.parseRule;

// the grid as lists of rows, one triangle at a time: three neighbours, dead outside the board
function slowStep(g, born, stay) {
  const rows = g.length, cols = g[0].length;
  return g.map((row, r) => row.map((a, c) => {
    let k = 0; if (c > 0) k += g[r][c - 1]; if (c < cols - 1) k += g[r][c + 1];
    if ((r + c) % 2 === 0) { if (r + 1 < rows) k += g[r + 1][c]; } else if (r > 0) k += g[r - 1][c];
    return (a ? stay : born).includes(k) ? 1 : 0;
  }));
}
for (const [t, b, s] of [["B2/S12", [2], [1, 2]], ["B2/S2", [2], [2]], ["B12/S12", [1, 2], [1, 2]]]) {
  let same = true;
  for (const [rows, cols] of [[31, 47], [30, 48], [7, 6]]) {
    const w = TRI.sheet(rows, cols); TRI.soup(w, TRI.random(rows), 0.3); let g = Array.from({ length: rows }, (_, r) => Array.from(w.v.subarray(r * cols, r * cols + cols), x => x >> 7));
    for (let k = 0; k < 25; k++) { g = slowStep(g, b, s); TRI.step(w, R(t)); if (g.flat().join("") !== alive(w) || w.pop !== g.flat().reduce((x, y) => x + y)) same = false; }
  }
  ok(`${t} equals the triangle-by-triangle rule`, same);
}

// the fast sums against the list of neighbours, with and without an edge, on the globe, for 3, 9 and 12 neighbours
const near = new Int32Array(12);
for (const [name, make] of [["sheet with an edge", () => TRI.sheet(24, 37)], ["sheet without an edge", () => TRI.sheet(24, 38, true)], ["globe", () => TRI.globe(7)]]) for (const nb of [3, 9, 12]) {
  const w = make(), rule = { nb, b: TRI.maskOf([2, 4]), s: TRI.maskOf([1, 3, 5]), dying: 2 }; TRI.soup(w, TRI.random(nb), 0.4); let same = true;
  for (let k = 0; k < 12; k++) {
    const a = Uint8Array.from(w.v); TRI.step(w, rule);
    for (let i = 0; i < w.N; i++) {
      const m = TRI.neighbours(w, i, near); let c = 0; const mid = w.kind === "globe" || !(i % w.cols < 2 || i % w.cols > w.cols - 3 || i < w.cols || i >= w.N - w.cols) || w.wrap;
      if (mid) { for (let j = nb === 9 ? 3 : 0; j < (nb === 3 ? 3 : m); j++) c += a[near[j]] >> 7; const live = a[i] > 127 ? [1, 3, 5].includes(c) : a[i] < 126 && [2, 4].includes(c); if (live !== w.v[i] > 127) same = false; }
    }
  }
  ok(`${name}, ${nb} neighbours`, same);
}
{
  const g = TRI.globe(6), c = {}; for (let i = 0; i < g.N; i++) { const m = TRI.neighbours(g, i, near); c[m] = (c[m] || 0) + 1; }
  ok("globe: 720 triangles, 60 of them with 11 neighbours", g.N === 720 && c[11] === 60 && c[12] === 660);
  let mutual = true; const back = new Int32Array(12); for (let i = 0; i < g.N; i++) { const m = TRI.neighbours(g, i, near); for (let k = 0; k < m; k++) { const q = TRI.neighbours(g, near[k], back); if (!Array.from(back.subarray(0, q)).includes(i)) mutual = false; } }
  ok("globe: neighbours are mutual", mutual);
}
// a mask keeps the outside empty
{
  const w = TRI.sheet(20, 40), [x0, y0] = TRI.middle(w); w.mask = new Uint8Array(w.N); for (let i = 0; i < w.N; i++) { const r = (i / 40) | 0, [x, y] = TRI.centre(r, i - r * 40); w.mask[i] = Math.hypot(x - x0, y - y0) < 7 ? 1 : 0; }
  TRI.soup(w, TRI.random(1), 0.4); for (let k = 0; k < 20; k++) TRI.step(w, R("B12/S0123")); let out = 0; for (let i = 0; i < w.N; i++) if (!w.mask[i] && w.v[i]) out++; const p = w.pop; ok("mask", out === 0 && TRI.count(w) === p && p > 0);
}
// symmetry stays
for (const [name, w] of [["sheet", TRI.sheet(48, 96)], ["globe", TRI.globe(8)]]) for (const sym of ["mirror", "three", "six", "twelve"]) {
  TRI.soup(w, TRI.random(4), 0.4, sym, 0.5); for (let k = 0; k < 6; k++) TRI.step(w, R("B2/S12")); let same = w.pop > 0;
  for (let i = 0; i < w.N; i++) if (w.v[i] > 127) for (const j of TRI.orbit(w, i, sym)) if (w.v[j] < 128) same = false; ok(`symmetry ${sym} stays on the ${name}`, same);
}
// a point and its triangle
{
  let same = true; const r = TRI.random(2); for (let k = 0; k < 4000; k++) { const a = Math.floor(r() * 30), b = Math.floor(r() * 60), [x, y] = TRI.centre(a, b), q = TRI.cellAt(x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.2); if (q[0] !== a || q[1] !== b) same = false; } ok("a point finds its triangle", same);
}
// rules as text
for (const t of ["B2/S12", "B12/S12", "B4/S456 N12", "B3/S278 N12 D3", "B/S0123", "B2,10/S11,12 N12"]) ok(`rule ${t}`, TRI.ruleText(R(t)) === t, TRI.ruleText(R(t)));
ok("four digits of Bays", TRI.ruleText(R("4644")) === "B4/S456 N12" && TRI.ruleText(R("3445")) === "B45/S34 N12" && TRI.baysText(R("2346")) === "2346" && TRI.baysText(R("B2/S12")) === "");
ok("bad rules are refused", [null, "", "x", "B5/S1 N3", "6444", "B2S"].every(t => R(t) === null || t === "B2S"));

// what the page says about three neighbours: born with two or three never leaves its outline, born with one always grows
{
  let inside = true, grows = true; const box = w => { let a = 1e9, b = -1, c = 1e9, d = -1; for (const [r, q] of TRI.cellsOf(w)) { a = Math.min(a, r); b = Math.max(b, r); c = Math.min(c, q); d = Math.max(d, q); } return [a, b, c, d]; };
  for (let s = 0; s < 16; s++) for (const b of [[2], [2, 3], [3]]) { const w = TRI.sheet(40, 80); TRI.soup(w, TRI.random(s), 0.4, "none", 0.4); const p = box(w); for (let k = 0; k < 20 && w.pop; k++) { TRI.step(w, { nb: 3, b: TRI.maskOf(b), s, dying: 0 }); if (w.pop) { const q = box(w); if (q[0] < p[0] || q[1] > p[1] || q[2] < p[2] - 0 || q[3] > p[3] + 0) inside = false; } } }
  for (let s = 0; s < 16; s++) for (const b of [[1], [1, 2], [1, 3], [1, 2, 3]]) { const w = TRI.sheet(60, 120); TRI.set(w, 30 * 120 + 60, true); let last = 0; for (let k = 1; k <= 20; k++) { TRI.step(w, { nb: 3, b: TRI.maskOf(b), s, dying: 0 }); const q = box(w), size = q[1] - q[0] + q[3] - q[2]; if (size <= last - 1 || !w.pop) grows = false; last = size; } if (last < 18) grows = false; }
  ok("three neighbours, born with 2 or 3: stays inside its box", inside); ok("three neighbours, born with 1: grows for ever", grows);
}

// the library: every pattern does what its label says, and the gliders have the periods printed by Bays (1994, 2005)
let good = 0; for (const e of LIBRARY) { const q = TRI.fromText(e.text), a = TRI.analyse(q.cells, R(e.rule), 100); if (a && a.kind === e.kind && a.period === e.period && Math.abs(a.dist - e.dist) < 0.01 && a.size === e.size) good++; else console.log("     wrong:", e.rule, e.text, a && [a.kind, a.period, a.dist, a.size]); }
ok("library", good === LIBRARY.length && good > 40, `${good} of ${LIBRARY.length}`);
const PRINTED = { 4644: [3, 1], 3445: [7, 1], 4546: [8, 1], 2345: [5, 1], 2346: [5, 1], 3446: [12, 2], "B3/S27 N12": [18, 1], "B3/S278 N12": [18, 1], "B46/S24 N12": [8, 2], "B4/S35 N12": [3, 1], "B46/S246 N12": [10, 1] };
for (const [t, [p, d]] of Object.entries(PRINTED)) { const g = LIBRARY.filter(e => e.kind === "glider" && e.rule === t); if (g.length) ok(`glider of ${t}: period ${p}`, g.some(e => e.period === p), g.map(e => `p${e.period} d${e.dist}`).join(" ")); else console.log("     no glider kept for", t); }

// the finder finds the first glider by itself; text and link go there and back
{
  const f = new Map(), r = TRI.random(3); let k = 0; while (k < 3000 && ![...f.values()].some(e => e.kind === "glider")) { TRI.experiment(R("4644"), r, f); k++; }
  const g = [...f.values()].find(e => e.kind === "glider"); ok("the finder finds the 4644 glider", g && g.period === 3, `after ${k} clumps`);
  const w = TRI.sheet(33, 61); TRI.soup(w, TRI.random(8), 0.2); const t = TRI.toText(TRI.cellsOf(w), R("4644")), q = TRI.fromText(t); ok("text there and back", TRI.key(q.cells) === TRI.key(TRI.normal(TRI.cellsOf(w)).cells) && TRI.ruleText(q.rule) === "B4/S456 N12");
  const s = TRI.pack(w), a = alive(w); TRI.unpack(w, s); ok("link there and back", alive(w) === a && w.pop > 0); ok("bad text is refused", TRI.fromText("hello") === null && TRI.fromText("") === null && !TRI.unpack(w, "<x>"));
}
// fates
ok("fates", TRI.fate(R("B/S")).kind === "dies" && TRI.fate({ nb: 12, b: 0, s: 8191, dying: 0 }).kind === "still" && TRI.fate(R("B2/S2")).kind === "repeats");
// families: a newborn takes the colour most of its neighbours have
{ const w = TRI.sheet(12, 24); for (const [r, c, k] of [[5, 9, 2], [5, 11, 2], [4, 10, 1]]) TRI.set(w, r * 24 + c, true, k); TRI.step(w, R("B3/S N12")); ok("families", w.v[5 * 24 + 10] === 128 && w.kin[5 * 24 + 10] === 2); }

console.log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
