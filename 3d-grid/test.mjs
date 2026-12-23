// node 3d-grid/test.mjs: takes the shared code and the solids out of the page and tests them.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const page = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const solids = page.slice(page.indexOf('const PHI ='), page.indexOf('// ---------------------------------------------------------------- colour'));
const { DICE, SOLIDS, mul3, rotX, rotY } = new Function(`${shared}\n${solids}\nreturn { DICE, SOLIDS, mul3, rotX, rotY };`)();
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
let passed = 0, failed = 0;
const test = (name, f) => { try { f(); passed++; } catch (e) { failed++; console.log('FAILED', name, '\n ', e.message); } };

for (const [name, faces] of Object.entries(SOLIDS)) {
  test(name + ': every number once, opposite faces add up', () => {
    const v = DICE.numbering(faces), n = faces.length, first = n === 10 ? 0 : 1;
    assert.deepEqual([...v].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + first));
    if (n > 4) faces.forEach((f, i) => { const j = faces.findIndex(g => dot(g.normal, f.normal) < -0.9999); assert.equal(v[i] + v[j], n === 10 ? 9 : n + 1); });
  });
  for (const seg of [2, 4]) test(`${name}: the rounded solid is closed, inside the sharp one, and faces outwards (${seg})`, () => {
    const d = dot(faces[0].normal, faces[0].verts[0]), m = DICE.rounded(faces, d * 0.085, seg), edges = new Map();
    const key = p => p.map(x => Math.round(x * 1e4) + 0).join(','); let volume = 0;
    for (let i = 0; i < m.count; i += 3) {
      const p = [0, 1, 2].map(k => at(m.P, i + k));
      volume += (p[0][0] * (p[1][1] * p[2][2] - p[1][2] * p[2][1]) - p[0][1] * (p[1][0] * p[2][2] - p[1][2] * p[2][0]) + p[0][2] * (p[1][0] * p[2][1] - p[1][1] * p[2][0])) / 6;
      for (let k = 0; k < 3; k++) { const a = key(p[k]), b = key(p[(k + 1) % 3]); if (a === b) continue; edges.set(a + '|' + b, (edges.get(a + '|' + b) || 0) + 1); }
      for (const q of p) for (const f of faces) assert.ok(dot(f.normal, q) < d + 1e-5);
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(Math.hypot(...at(m.N, i + k)) - 1) < 1e-5);
    }
    assert.ok(volume > 0);
    for (const [e, c] of edges) { const [a, b] = e.split('|'); assert.equal(edges.get(b + '|' + a), c, 'an open edge'); }
  });
}
const I = [0, 0, 0, 1], N = (o = {}) => DICE.nodes({ n: 5, size: 0.3, dice: I, waves: [], sigma: 0.9, viz: null, ...o }), M = 5 * 5 * 5 * 4;
const texel = (x, y, z) => ((y * 5 + z) * 5 + x) * 4;
test('at rest every node is in its place, at full size and dark', () => {
  const a = N(), i = texel(4, 0, 2);
  assert.deepEqual([...a.slice(i, i + 3)], [2, -2, 0]); assert.ok(Math.abs(a[i + 3] - 0.3) < 1e-6);
  assert.deepEqual([...a.slice(M + i, M + i + 4)], I); assert.equal(a[2 * M + i], 0);
});
const wave = (kind, r) => ({ kind, origin: [0, 0, 0], axis: [0, 0, 1], r });
test('a grow wave swells the node under its front, a shrink wave takes it away', () => {
  const i = texel(4, 2, 2); assert.ok(Math.abs(N({ waves: [wave(3, 2)] })[i + 3] - 0.3 * 2.6) < 1e-5); assert.ok(Math.abs(N({ waves: [wave(4, 2)] })[i + 3]) < 1e-6);
});
test('a displacement wave pushes outwards by half a step', () => assert.ok(Math.abs(N({ waves: [wave(2, 2)] })[texel(4, 2, 2)] - 2.5) < 1e-5));
test('a rotation wave leaves every die as it found it', () => {
  const i = M + texel(4, 2, 2), before = N({ waves: [wave(1, -3)] }), mid = N({ waves: [wave(1, 2)] }), after = N({ waves: [wave(1, 9)] });
  assert.deepEqual([...before.slice(i, i + 4)], I); assert.ok(Math.abs(mid[i + 2]) > 0.9); assert.deepEqual([...after.slice(i, i + 4)], I);
});
test('a light wave gives light and moves nothing', () => {
  const a = N(), b = N({ waves: [wave(5, 2)] }), i = texel(4, 2, 2); assert.deepEqual([...a.slice(0, 2 * M)], [...b.slice(0, 2 * M)]); assert.ok(b[2 * M + i] > 1.2);
  assert.ok(N({ waves: [wave(5, 30)] })[2 * M + i] < 1e-6);
});
test('the visualizer sets the size', () => { const viz = new Float32Array(250); viz[texel(1, 2, 3) / 2] = 0.5; assert.ok(Math.abs(N({ viz })[texel(1, 2, 3) + 3] - 0.15) < 1e-6); assert.equal(N({ viz })[texel(1, 2, 4) + 3], 0); });
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
