// node browser-boundaries/test.mjs: takes the shared-code block out of the page and tests it. No browser, no network.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const BD = new Function(code + '\nreturn BD;')();
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };

test('the gates stand in the middle of the shared edges, and their normals point to this page', () => {
  for (const k of ['A', 'B']) { const g = BD.GATES[k], c = BD.CENTRES[k]; assert.ok(Math.hypot(g.x - c[0] / 2, g.z - c[1] / 2) < 1e-9); assert.ok(Math.abs(Math.hypot(...g.n) - 1) < 1e-9); assert.ok(g.n[0] * -g.x + g.n[1] * -g.z > 0); const shared = BD.hexVerts(0, 0).filter((v) => BD.hexVerts(...c).some((w) => Math.hypot(v[0] - w[0], v[1] - w[1]) < 1e-6)); assert.equal(shared.length, 2); assert.ok(Math.abs((shared[0][0] + shared[1][0]) / 2 - g.x) < 1e-6); }
});
test('every question has a label, code, a way and remarks for each verdict it can get', () => {
  assert.equal(new Set(BD.ASKS.map((a) => a.id)).size, BD.ASKS.length); assert.equal(BD.ASKS.length, 14);
  for (const a of BD.ASKS) { assert.ok(a.label && a.code && a.say.yes, a.id); assert.ok(a.say.no || a.say.none, a.id); if (a.from === 'C') assert.ok(a.say.none, a.id); }
});
test('the remark is about the wall; without walls the official is out', () => {
  const r = BD.askById('read'); assert.equal(BD.remark(r, 'yes', 'no', false, true), r.say.no); assert.equal(BD.remark(r, 'no', 'yes', true, false), r.say.no); assert.match(BD.remark(r, 'yes', 'yes', false, false), /lunch/);
  const b = BD.askById('busy'); assert.equal(BD.remark(b, 'no', 'no', false, false), b.say.no);
});
test('a refused courier never gets past the gate, an allowed one does', () => {
  for (const a of BD.ASKS) for (const v of ['yes', 'no', 'none']) {
    const r = BD.route(a.way, v, true), p = r.map((q) => q[0]); for (let i = 1; i < r.length; i++) assert.ok(r[i][1] > r[i - 1][1], a.id);
    assert.ok(BD.verdictAt(r) >= 0 && BD.verdictAt(r) <= r[r.length - 1][1]);
    if (a.way === 'fetch') assert.equal(p.includes('child'), v === 'yes'); if (a.way === 'back') assert.equal(p.includes('home'), v === 'yes');
    if (a.way === 'post' && v === 'none') assert.equal(p[p.length - 1], 'bin'); if (a.way === 'over') assert.ok(!p.includes('gate') && !p.includes('child'));
  }
});
test('the light is finite and never jumps, day or night', () => {
  let last = null; for (let h = 0; h <= 24; h += 0.02) { const s = BD.sky(h), v = [...s.zen, ...s.hor, ...s.ambT, s.lamp]; assert.ok(v.every((x) => Number.isFinite(x) && x >= 0)); assert.ok(Math.abs(Math.hypot(...s.dir) - 1) < 1e-9 && s.dir[1] > 0.05); const e = s.sun[0]; if (last) { for (let i = 0; i < v.length; i++) assert.ok(Math.abs(v[i] - last.v[i]) < 0.05); assert.ok(Math.abs(e - last.e) < 0.35, 'sun at ' + h); if (last.moon !== s.moon) assert.ok(e < 0.35 && last.e < 0.35); } last = { v, e, moon: s.moon }; }
  assert.deepEqual(BD.sky(0).zen, BD.sky(24).zen);
});
test('settings survive a link, and nonsense is cut to size', () => {
  const s = { ...BD.DEF, hour: 7.25, kindB: 'data', text: 'a & b = c?', frames: 5, season: 'winter' }; assert.deepEqual(BD.decode(BD.encode(s)), s); assert.equal(BD.encode(BD.DEF), '');
  const c = BD.clean({ hour: 99, kindA: 'evil', frames: 2.7, wall: 'x', text: 'y'.repeat(200) }); assert.equal(c.hour, 24); assert.equal(c.kindA, 'srcdoc'); assert.equal(c.frames, 3); assert.equal(c.wall, BD.DEF.wall); assert.equal(c.text.length, 80); assert.deepEqual(BD.clean(null), BD.DEF);
});
test('presets and surprises stay inside the limits and leave the experiments alone', () => {
  const sets = Object.values(BD.PRESETS).map((p) => p.set), r = BD.rng(5); for (let i = 0; i < 300; i++) sets.push(BD.surprise(r));
  for (const s of sets) for (const k in s) { assert.ok(BD.LOOKS.includes(k), k); if (BD.LIMITS[k]) assert.ok(s[k] >= BD.LIMITS[k][0] && s[k] <= BD.LIMITS[k][1], k); else assert.ok(BD.CHOICES[k].includes(s[k]), k); }
});
test('surface nets make a closed mesh with outward triangles', () => {
  const { pos, tri } = BD.surfaceNets((x, y, z) => Math.min(Math.hypot(x, y, z) - 1, Math.hypot(x - 0.9, y, z) - 0.6), [-1.3, -1.3, -1.3], [1.8, 1.3, 1.3], 0.07), e = new Set(); let vol = 0;
  for (let i = 0; i < tri.length; i += 3) { for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = tri[i + a] + '_' + tri[i + b]; assert.ok(!e.has(k)); e.add(k); } const [a, b, c] = [0, 1, 2].map((j) => pos.slice(tri[i + j] * 3, tri[i + j] * 3 + 3)); vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
  for (const k of e) assert.ok(e.has(k.split('_').reverse().join('_'))); assert.ok(vol > 4.1 && vol < 5.0, 'volume ' + vol);
});
test('a refused preflight stops after the answer', () => { assert.deepEqual(BD.preflightSteps(true), [0, 1, 2, 3, 4]); assert.deepEqual(BD.preflightSteps(false), [0, 1, 2]); });
test('the page still starts with the script the CSP demo needs, and loads no library for the picture', () => {
  assert.ok(html.indexOf("location.search === '?csp-self-child'") < html.indexOf('<title>')); assert.ok(!/<script[^>]+\bsrc=/.test(html.replace(/<(pre|script)[\s\S]*?<\/\1>/g, '').replace(/&lt;[\s\S]*?&gt;/g, '')));
});
console.log(n + ' tests passed');
