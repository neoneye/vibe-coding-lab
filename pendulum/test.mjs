// Tests the physics and the settings in index.html's shared-code block.
// Usage: node pendulum/test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error("shared-code block not found"); process.exit(1); }
const X = new Function(`${m[1]}; return { SETTINGS, PRESETS, NOTES, FIRST, PRESET_RESETS, defaults, clean, encodeSettings, decodeSettings, Chain, Lyapunov, Row, Foucault, Magnets, canFlip, sectionStart, waveLengths, swingFactor, makeModel, surprise, normAngle, magnetRing, TAU, DEG };`)();
const { Chain, Lyapunov, Row, Foucault, Magnets, TAU, DEG } = X;

let bad = 0, n = 0;
const ok = (name, v, x = "") => { n++; if (!v) bad++; console.log((v ? "ok   " : "FAIL ") + name + (x === "" ? "" : `  (${x})`)); };
const near = (name, a, b, tol) => ok(name, Math.abs(a - b) <= tol, `${+a.toPrecision(7)} against ${+b.toPrecision(7)}`);
const chain = (o = {}) => new Chain({ n: 2, m: [2, 2, 2, 2, 2, 2], L: [1, 1, 1, 1, 1, 1], a: [120 * DEG, 150 * DEG, Math.PI, Math.PI, Math.PI, Math.PI], g: 9.81, ...o });
const total = c => c.energy()[0] + c.energy()[1];
const drift = (c, T, h = 0.001) => { const e = total(c); let w = 0; for (let i = 0; i < T / h; i++) { c.step(h); w = Math.max(w, Math.abs(total(c) - e) / c.lift); } return w; };
const crossings = (c, T, h, get) => { const t = []; let a = get(c); for (let i = 0; i < T / h; i++) { const t0 = c.t; c.step(h); const b = get(c); if (a < 0 && b >= 0) t.push(t0 + h * -a / (b - a)); a = b; } return t; };
const period = t => (t[t.length - 1] - t[0]) / (t.length - 1);

// --- a chain
{ // the equations written out by the textbook for two links
  const c = chain({ m: [1.7, 0.6], L: [0.9, 1.3], a: [0, 0] }), y = [0.7, -1.9, 1.1, -2.3], d = new Float64Array(4); c.deriv(0, y, d);
  const [t1, t2, w1, w2] = y, [m1, m2] = [1.7, 0.6], [l1, l2] = [0.9, 1.3], g = 9.81, D = 2 * m1 + m2 - m2 * Math.cos(2 * t1 - 2 * t2);
  near("two links: upper acceleration as in the textbook", d[2], (-g * (2 * m1 + m2) * Math.sin(t1) - m2 * g * Math.sin(t1 - 2 * t2) - 2 * Math.sin(t1 - t2) * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * Math.cos(t1 - t2))) / (l1 * D), 1e-9);
  near("two links: lower acceleration as in the textbook", d[3], 2 * Math.sin(t1 - t2) * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * l2 * m2 * Math.cos(t1 - t2)) / (l2 * D), 1e-9);
}
near("one link, small swing: 2 pi sqrt(L/g)", period(crossings(chain({ n: 1, a: [0.01] }), 20, 0.001, c => c.th[0])), TAU / Math.sqrt(9.81), 1e-4);
near("one link, 120 degrees: longer by the elliptic factor", period(crossings(chain({ n: 1, a: [120 * DEG] }), 20, 0.001, c => c.th[0])), TAU / Math.sqrt(9.81) * X.swingFactor(120 * DEG), 1e-4);
for (const s of [-1, 1]) near(`two links, slow and fast mode ${s < 0 ? 1 : 2}: w^2 = g/L (2 -+ sqrt 2)`, period(crossings(chain({ m: [1, 1], a: [0.002, -s * Math.SQRT2 * 0.002] }), 20, 0.0005, c => c.th[0])), TAU / Math.sqrt(9.81 * (2 + s * Math.SQRT2)), 2e-4);
for (const [name, o, lim] of [["double", {}, 1e-8], ["triple", { n: 3 }, 1e-7], ["six links", { n: 6, a: Array(6).fill(2.9), L: [1, .85, .7, .6, .5, .4], m: [3, 2.5, 2, 1.5, 1, .5] }, 2e-5], ["springs", { spring: true, ks: 160 }, 1e-7], ["joint springs", { n: 3, kt: 9 }, 1e-7]]) { const d = drift(chain(o), 60); ok(`energy of ${name} over one minute`, d < lim, d.toExponential(1)); }
{ const r = [0.004, 0.002].map(h => { const c = chain(); const e = total(c); for (let i = 0; i < 2 / h; i++) c.step(h); return Math.abs(total(c) - e); }); ok("half the step: at least 12 times less drift (fourth order)", r[0] / r[1] > 12, (r[0] / r[1]).toFixed(1)); }
ok("Euler gains energy, as the page says", drift(chain({ integ: "euler" }), 20) > 0.01);
{ const c = chain({ damp: 1.5 }); let e = total(c), up = 0; for (let i = 0; i < 60; i++) { for (let j = 0; j < 1000; j++) c.step(0.001); if (total(c) > e + 1e-9) up++; e = total(c); } ok("damping only takes energy, down to hanging still", !up && c.energy()[0] < 0.01 && Math.abs(Math.sin(c.th[0])) < 0.01); }
{ const c = chain({ g: 0, m: [1.3, 0.7] }); c.y[2] = 2; c.y[3] = -1; c.read(); const J = () => { let s = 0, U = 0, V = 0; for (let i = 0; i < 2; i++) { U += c.L[i] * c.w[i] * Math.cos(c.th[i]); V -= c.L[i] * c.w[i] * Math.sin(c.th[i]); s += c.m[i] * (c.px[i + 1] * V - c.py[i + 1] * U); } return s; }; const a = J(); for (let i = 0; i < 10000; i++) c.step(0.001); near("without gravity the angular momentum stays", J(), a, 1e-8); }
{ const a = chain({ spring: true, ks: 2e5, a: [0.5, 0.2] }), b = chain({ a: [0.5, 0.2] }); for (let i = 0; i < 20000; i++) { a.step(0.0001); b.step(0.0001); } near("very stiff springs move like rods", a.th[1], b.th[1], 5e-3); }
{ const c = chain({ n: 1, spring: true, ks: 200, a: [0], damp: 2 }); for (let i = 0; i < 30000; i++) c.step(0.001); near("a hanging spring stretches by m g / k", c.py[1], 1 + 2 * 9.81 / 200, 1e-4); }
{ const c = chain({ n: 1, a: [0.3], drive: "side", amp: 0.2, freq: 0.8 }), f = c.gravity(0.3); near("a moving support: the push is minus its acceleration", f[0], 0.2 * (TAU * 0.8) ** 2 * Math.sin(TAU * 0.8 * 0.3), 1e-12); }
{ const stand = f => { const c = chain({ n: 1, m: [2], a: [168 * DEG], drive: "updown", amp: 0.12, freq: f, damp: 0.12 }); for (let i = 0; i < 40000; i++) c.step(0.001); return Math.abs(Math.cos(c.th[0]) + 1) < 0.02; }; ok("Kapitza: stands at 9 per second, falls at 4 (limit 5.9)", stand(9) && !stand(4)); }
{ const c = chain({ a: [170 * DEG, 0] }); for (let i = 0; i < 20000 && c.firstLink < 0; i++) c.step(0.001); ok("flips are counted, the first one with its time", c.firstFlip > 0 && c.flips[c.firstLink] === 1); }

// --- the flip map's empty middle
{ let wrong = 0, runs = 0; const r = (i, k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1; for (let i = 0; i < 60; i++) { const a = r(i, 1) * TAU, b = r(i, 2) * TAU, m = [0.5 + 4 * r(i, 3), 0.5 + 4 * r(i, 4)], L = [0.4 + r(i, 5), 0.4 + r(i, 6)]; if (X.canFlip(a, b, m[0], m[1], L[0], L[1])) continue; runs++; const c = chain({ m, L, a: [a > Math.PI ? a - TAU : a, b > Math.PI ? b - TAU : b] }); for (let k = 0; k < 15000; k++) c.step(0.002); if (c.firstLink >= 0) wrong++; } ok("starts with too little energy never flip", runs > 8 && !wrong, `${runs} runs of 30 s`); }

// --- chaos
{ const lam = (a, T) => { const c = chain({ a }), l = new Lyapunov(c); for (let i = 0; i < T * 1000; i++) { l.step(0.001); c.step(0.001); l.settle(); } return l.value; }; const hot = lam([120 * DEG, 150 * DEG], 150), calm = lam([12 * DEG, 17 * DEG], 150); ok("Lyapunov exponent: clearly above 0 for a wild start", hot > 0.8 && hot < 2, hot.toFixed(2)); ok("and near 0 for a gentle one", Math.abs(calm) < 0.05, calm.toFixed(3)); }
{ const c = chain(), E = total(c), w1 = X.sectionStart(E, 0.8, -1.5, c.m, c.L, 9.81); c.y.set([0, 0.8, w1, -1.5]); near("section: the solved start has the asked energy", total(c), E, 1e-9); ok("section: null where the energy does not reach", X.sectionStart(-1000, 0, 0, c.m, c.L, 9.81) === null); }

// --- rows
{ const L = X.waveLengths(15, 60, 51, 9.81); near("wave: the longest is 34.4 cm", L[0], 0.344, 5e-4); const a = 25 * DEG, r = new Row({ L, g: 9.81, a: Array(15).fill(a) }), T = 60 * X.swingFactor(a); for (let i = 0; i < Math.round(T / 0.001); i++) r.step(0.001); ok("wave: all back together after one cycle, wide swings included", Math.min(...r.th) > a * 0.995, `after ${T.toFixed(2)} s`); }
{ const mk = a => new Row({ L: [1, 1], g: 9.81, a, k: 6, arm: 0.5 }); near("coupled, in step: the spring does nothing", period(crossings(mk([0.01, 0.01]), 20, 0.001, r => r.th[0])), TAU / Math.sqrt(9.81), 1e-4); near("coupled, opposed: w^2 = g/L + 2 k h^2 / m L^2", period(crossings(mk([0.01, -0.01]), 20, 0.001, r => r.th[0])), TAU / Math.sqrt(9.81 + 3), 1e-4); const r = mk([0.01, 0]); for (let i = 0; i < Math.round(Math.PI / (Math.sqrt(12.81) - Math.sqrt(9.81)) * 1000); i++) r.step(0.001); const e = i => r.w[i] ** 2 + 9.81 * r.th[i] ** 2; ok("coupled: after half a beat the second one has it all", e(1) > 50 * e(0)); const q = new Row({ L: [1, 1, 1], g: 9.81, a: [1, 0, -0.4], k: 9, arm: 0.7 }); ok("coupled: energy stays", drift(q, 30) < 1e-8); }

// --- Foucault
{ const f = new Foucault({ L: 67, g: 9.81, lat: 48.85, spin: 1, amp: 3 }); near("Foucault: 67 m swings in 16.4 s", f.period, 16.42, 0.01); near("Foucault: Paris turns once in 31.8 h", f.fullTurn / 3600, 31.79, 0.02); const g = new Foucault({ L: 67, g: 9.81, lat: 48.85, spin: 300, amp: 3 }); const T = g.period * 10; for (let i = 0; i < Math.round(T / 0.01); i++) g.step(0.01); near("Foucault: ten swings later the plane has turned clockwise by Omega sin(lat) t", Math.atan2(g.y[0], g.y[1]), g.oz * T, 1e-3); ok("Foucault: the other way in the south, not at all on the equator", new Foucault({ L: 67, g: 9.81, lat: -30, spin: 1, amp: 1 }).oz < 0 && new Foucault({ L: 67, g: 9.81, lat: 0, spin: 1, amp: 1 }).oz === 0); }

// --- magnets
{ const mk = o => new Magnets({ n: 3, s: 1, h: 0.3, pull: 0.5, fric: 0, x: 1.1, y: 0.4, ...o }); const c = mk(), e = total(c); let w = 0; for (let i = 0; i < 30000; i++) { c.step(0.001); w = Math.max(w, Math.abs(total(c) - e)); } ok("magnets: without friction the energy stays", w < 1e-6, w.toExponential(1)); const d = mk({ fric: 0.2 }); for (let i = 0; i < 80000; i++) d.step(0.001); ok("magnets: with friction it ends at one of them", d.nearest()[1] < 0.1 && Math.hypot(d.y[2], d.y[3]) < 0.01); ok("magnets: the first one is at the far side", X.magnetRing(3)[0][1] === 1); }

// --- settings
{ const s = X.defaults(); ok("nothing in the link when all is default", X.encodeSettings(s) === ""); Object.assign(s, { n: 5, a1: 33.3, exp: "map", pins: false, mapx: -12.5, charts: "energy,parting" }); const b = { ...X.defaults(), ...X.decodeSettings("#" + X.encodeSettings(s)) }; ok("a link brings every setting back", JSON.stringify(b) === JSON.stringify(s)); }
ok("nonsense in a link is ignored or limited", JSON.stringify(X.decodeSettings("n=99&g=abc&place=moon&foo=1&swn=5000&trail=0&wvn=15.6&charts=%3Cb%3E&hw=%")) === '{"n":6,"trail":false,"wvn":16}');
for (const k in X.PRESETS) for (const p in X.PRESETS[k]) { const v = X.PRESETS[k][p], wrong = Object.keys(v).filter(q => X.clean(q, v[q]) !== v[q]); if (wrong.length) ok(`preset ${p}`, false, wrong.join()); }
ok("notes belong to presets that exist", Object.keys(X.NOTES).every(q => Object.values(X.PRESETS).some(p => q in p)));
{ let wrong = 0; for (const k of X.SETTINGS.exp[1]) for (let i = 0; i < 300; i++) { const s = X.surprise(k, i * 7919); for (const q in s) if (X.clean(q, s[q]) !== s[q]) { if (!wrong) console.log("   ", k, q, s[q]); wrong++; } const c = X.makeModel({ ...X.defaults(), exp: k, ...s }); if (i < 12) { for (let j = 0; j < 3000; j++) c.step(0.001); if (![...c.y].every(Number.isFinite)) { wrong++; console.log("    blew up", k, i); } } } ok("surprises stay in range and do not blow up", !wrong); ok("the same seed gives the same surprise", JSON.stringify(X.surprise("chain", 5)) === JSON.stringify(X.surprise("chain", 5))); }

console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`);
process.exit(bad ? 1 : 0);
