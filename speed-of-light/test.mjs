// node speed-of-light/test.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const C = new Function(code + '\nreturn SolCore;')();

let bad = 0, count = 0;
const ok = (name, v, more = '') => { count++; if (!v) { bad++; console.log('FAIL', name, more); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));

// --- The three presets, for every place of the velocity slider --------------------------
// A second, written-out version of the page's arithmetic, compared bit for bit.
const ref = {
  gamma: v => 1 / Math.sqrt(1 - v * v),
  lorentz(t, x, v) { const g = ref.gamma(v); return { t: g * (t - v * x), x: g * (x - v * t) }; },
  interval(a, b) { const dx = b.x - a.x, dt = b.t - a.t; return dx * dx - dt * dt; },
  order: dt => Math.abs(dt) < 1e-9 ? 'Simultaneous' : dt > 0 ? 'A then B' : 'B then A',
};
const presets = {
  simultaneous: { a: { x: -2, t: 3 }, b: { x: 2, t: 3 }, v: 0 },
  causal: { a: { x: 0, t: 1 }, b: { x: 1, t: 4 }, v: 0 },
  spacelike: { a: { x: -2, t: 2 }, b: { x: 2, t: 3 }, v: 50 },
};
ok('presets', JSON.stringify(C.PRESETS) === JSON.stringify(presets));
for (const name in presets) for (let s = -90; s <= 90; s++) {
  const { a, b } = presets[name], v = s / 100, f = C.facts(a, b, v), A = ref.lorentz(a.t, a.x, v), B = ref.lorentz(b.t, b.x, v), s2 = ref.interval(a, b);
  ok('lorentz ' + name + s, JSON.stringify([C.lorentz(a.t, a.x, v), C.lorentz(b.t, b.x, v)]) === JSON.stringify([A, B]));
  ok('facts ' + name + s, f.s2 === s2 && f.rest === ref.order(b.t - a.t) && f.moving === ref.order(B.t - A.t) && f.reversible === (s2 > 0) && f.separation === (s2 > 0 ? 'Spacelike' : 'Timelike'));
  ok('film length ' + name + s, C.filmLength(a, b, v) === Math.max(6, Math.max(A.t, B.t) + 1));
}
ok('interval 16, -8, 15', C.facts(presets.simultaneous.a, presets.simultaneous.b, 0).s2 === 16 && C.facts(presets.causal.a, presets.causal.b, 0).s2 === -8 && C.facts(presets.spacelike.a, presets.spacelike.b, 0).s2 === 15);
ok('spacelike preset is reversed at 0.5', C.facts(presets.spacelike.a, presets.spacelike.b, 0.5).moving === 'B then A' && C.facts(presets.spacelike.a, presets.spacelike.b, 0.25).moving === 'Simultaneous');
ok('lightlike', C.facts({ x: 0, t: 0 }, { x: 2, t: 2 }, 0.3).separation === 'Lightlike');

// The film of the plain view, step for step.
for (const [name, v] of [['simultaneous', 0], ['spacelike', 0.5], ['causal', -0.7], ['simultaneous', 0.9]]) {
  const { a, b } = presets[name], st = { v, eventA: a, eventB: b, animTime: 0, flashA: 0, flashB: 0 }; let t = 0, fa = 0, fb = 0, same = true;
  const A = ref.lorentz(a.t, a.x, v), B = ref.lorentz(b.t, b.x, v), total = Math.max(6, Math.max(A.t, B.t) + 1);
  for (let i = 0; i < 2000; i++) {
    const dt = 0.016 + 0.004 * (i % 3); C.plainStep(st, dt);
    t += dt; if (t > total) { t = 0; fa = 0; fb = 0; } const p = t - dt; if (p < A.t && t >= A.t) fa = 0.3; if (p < B.t && t >= B.t) fb = 0.3; if (fa > 0) fa = Math.max(0, fa - dt); if (fb > 0) fb = Math.max(0, fb - dt);
    if (st.animTime !== t || st.flashA !== fa || st.flashB !== fb) same = false;
  }
  ok('film ' + name, same);
}

// --- Bodies: place, shortening and clocks against the Lorentz transformation ------------
for (const w of [-0.9, -0.3, 0, 0.6, 0.85]) for (const u of [-0.8, 0, 0.45, 0.6]) for (const X of [-2, 0, 1.7]) for (const tau of [-3, 0, 2.2]) {
  const b = C.bodyAt(w, X, u, tau);
  const S = C.lorentz(tau, b.x, -u);              // the event on the platform
  const M = C.lorentz(S.t, S.x, w);               // and on the body
  ok('body at rest on its own rod', near(M.x, X) && near(M.t, b.clock), [w, u, X, tau, M.x, M.t, b.clock].join());
}
{ const a = C.bodyAt(0.6, -2, 0, 1), b = C.bodyAt(0.6, 2, 0, 1); ok('a train of 4 at 0.6 c is 3.2 long', near(b.x - a.x, 3.2)); ok('its front clock is behind by v L', near(a.clock - b.clock, 2.4)); }
ok('velocities', near(C.relV(-0.6, 0.6), -1.2 / 1.36) && C.relV(0.5, 0.5) === 0);
{ const L = [[-2, 3], [2, 1], [0.5, 4]]; for (const [x, t] of L) for (const w of [-0.7, 0, 0.4]) { const T = C.lightReach({ x, t }, w); ok('light travels at c', near(Math.abs(w * T - x), T - t)); } }

// --- Scenes -----------------------------------------------------------------------------
const P = (o = {}) => ({ ...C.DEFAULTS, ...o });
for (const v of [-85, -40, 30, 60, 90]) {
  const g = C.gamma(v / 100); let e = C.events('einstein', P({ v }));
  const M = e.map(q => C.lorentz(q.t, q.x, v / 100)); ok('Einstein: the strikes are at the ends of the train', near(Math.abs(M[0].x), 2) && near(Math.abs(M[1].x), 2)); ok('Einstein: together for S', e[0].t === 0 && e[1].t === 0); ok('Einstein: M is v L apart', near(M[1].t - M[0].t, -v / 100 * 4));
  e = C.events('lamp', P({ v })); const N = e.map(q => C.lorentz(q.t, q.x, v / 100)); ok('lamp: together for M at t = L/2', near(N[0].t, 2) && near(N[1].t, 2) && near(N[0].x, -2) && near(N[1].x, 2)); ok('lamp: light speed for S', near(Math.abs(e[0].x), e[0].t) && near(Math.abs(e[1].x), e[1].t));
  e = C.events('clock', P({ v })); ok('light clock: ticks are stretched by gamma', near(e[1].t, 2.4 * g) && near(C.lorentz(e[1].t, e[1].x, v / 100).t, 2.4) && near(C.lorentz(e[1].t, e[1].x, v / 100).x, 0));
  const p = P({ v }), tw = C.events('twins', p); ok('twins: proper time', near(C.traveller(p, 0, tw[1].t).age, tw[1].t / g)); ok('twins: home again', near(C.traveller(p, 0, tw[1].t).x, 0));
  for (const u of [-v / 100, 0, v / 100, 0.2]) { const R = C.lorentz(tw[1].t, 0, u), q = C.traveller(p, u, R.t); ok('twins: the same age for everybody', near(q.age, tw[1].t / g, 1e-7) && near(q.x, R.x, 1e-7)); ok('twins: a year passes', near(C.traveller(p, u, R.t + 1).age - q.age, 1 / C.gamma(u), 1e-7)); }
}
ok('twins: 3 light-years at 0.6 c is 10 and 8 years', near(C.events('twins', P())[1].t, 10) && near(C.traveller(P(), 0, 10).age, 8));
{ // the doors never touch the ladder, in the frame of either
  for (const v of [62, 75, -88]) for (const Lb of [3.2, 4.5]) { const p = P({ v, Lb }); if (!C.barn(p).fits) continue; for (const u of [0, v / 100, v / 200]) for (let i = -900; i <= 900; i++) { const tau = i / 150; for (const s of [-1, 1]) { const d = C.bodyAt(0, s * Lb / 2, u, tau); if (C.door(p, d.clock) === 0) continue; const a = C.bodyAt(v / 100, -p.Ll / 2, u, tau).x, b = C.bodyAt(v / 100, p.Ll / 2, u, tau).x; if (d.x > Math.min(a, b) + 1e-9 && d.x < Math.max(a, b) - 1e-9) { ok('door through the ladder', false, [v, Lb, u, tau, s].join()); i = 1e9; break; } } } }
  ok('barn: 4 at 0.6 c does not go into 3.2', !C.barn(P({ v: 60 })).fits || near(C.barn(P({ v: 60 })).room, 0)); ok('barn: goes in at 0.75 c', C.barn(P({ v: 75 })).fits && C.door(P({ v: 75 }), 0) === 1); ok('barn: too slow, the doors stop halfway', C.door(P({ v: 30 }), 0) < 0.4);
}
{ const q = C.photon(1.2, 0.6), r = C.photon(1.2, 1.8), n = C.photon(1.2, 5); ok('photon', near(q.pos, 0.5) && near(r.pos, 0.5) && near(C.photon(1.2, 1.2).pos, 1) && n.ticks === 2); }

// What M sees first is not always what M says came first.
{ const p = P({ v: 20 }); ok('seeing and being', C.eyes('spacelike', p).M === 'B first' && C.facts(presets.spacelike.a, presets.spacelike.b, 0.2).moving === 'A then B'); }

for (const s of C.SCENES) for (const v of [-90, -35, 0, 60, 90]) for (const r of [0, 1]) { const p = P({ v }), [a, b] = C.range(s, p, r * v / 100), t = C.story(s, p); ok('range ' + s + v, isFinite(a) && isFinite(b) && b - a > 1.5 && b - a < 60, [a, b].join()); ok('story ' + s + v, t.length > 40 && !/NaN|undefined|Infinity/.test(t), t); for (const e of C.events(s, p)) if (s !== 'custom') { const T = C.lorentz(e.t, e.x, r * v / 100).t; ok('events are within the film ' + s + v, T >= a - 1e-9 && T <= b + 1e-9); } }

// A large area may light up at most twice a second, also when somebody shakes the time slider.
{ const g = C.flashGuard(); let ups = [], was = false; for (let i = 0; i < 600; i++) { const now = i / 60, y = g(i % 4 < 2 ? 1 : 0, now); if (y > 0.12 && !was) ups.push(now); was = y > 0.12; } let worst = 0; for (const t of ups) worst = Math.max(worst, ups.filter(q => q >= t && q < t + 1).length); ok('flashes a second', worst <= 2 && ups.length > 5, worst); }

console.log(bad ? `${bad} of ${count} failed` : `all ${count} checks passed`);
process.exit(bad ? 1 : 0);
