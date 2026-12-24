// Runs the shared code embedded in index.html (<script id="shared-code">) in Node: the pose
// classifier, the questions that explain it, the stand-in's movements, posing by hand, the trainer.
// Usage: node test.mjs [-v]
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
assert.ok(m, 'shared-code script block found');
const module = { exports: {} };
new Function('module', m[1])(module);
const PoseLogic = module.exports, S = PoseLogic.Stage, V = S.V;

const { total, failures } = PoseLogic.PoseTests.run();
for (const f of failures) console.log('FAIL', f);
console.log(`${total - failures.length}/${total} pose checks passed`);

let good = 0, bad = failures.length;
const check = (label, ok, info = '') => { if (ok) good++; else { bad++; console.log('FAIL', label, info); } };
const nameOf = (spec, opt) => { const p = PoseLogic.buildPose(spec, opt); return PoseLogic.classify(p.lm2, p.lm3).name; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r2 = () => rnd() * 2 - 1;

// The questions always end at the name the classifier gives.
{
  let wrong = 0; const seen = new Set();
  const look = (p) => { const c = PoseLogic.classify(p.lm2, p.lm3), e = S.explain(c.f); seen.add(c.name); if (e.at(-1).name !== c.name || !e.at(-1).ok !== (c.name === 'Unknown')) wrong++; if (e.slice(0, -1).some((q) => q.ok && q.name !== c.name)) wrong++; };
  for (let i = 0; i < 20000; i++) {
    const s = {}; for (const k of PoseLogic.SEGMENTS) if (i % 3 || !/Thigh|Shin/.test(k)) s[k] = [r2(), r2(), r2()];
    if (i % 4 === 0) s.tilt = r2() * 180; if (i % 5 === 0) s.tiltUpper = r2() * 60;
    look(PoseLogic.buildPose(s, { hideLegs: i % 7 === 0 }));
  }
  for (const [, s] of PoseLogic.POSES) look(PoseLogic.buildPose(s));
  check('explain agrees with classify on 20,024 poses', wrong === 0, wrong);
  check('nearly every name was met', seen.size >= 26, [...seen].join());
}
// A held pose that breathes keeps its name.
for (const [name, spec] of PoseLogic.POSES) {
  const lost = []; for (let t = 0; t < 60; t += 0.17) for (const a of [0.6, 1.6]) if (nameOf(S.sway(spec, t, a, 1)) !== name) lost.push(a);
  check('unsteady ' + name, !lost.includes(0.6) && lost.length < 80, lost.length);
}
// Movements: start and end where they should, never jump, no broken numbers, also through opposite directions.
for (const [key, p] of Object.entries(S.PROGRAMS)) {
  check('programme figures exist: ' + key, p.list.every((n) => S.figure(n)));
  let last = null, jump = 0;
  for (let t = 0; t < p.list.length * 2.4; t += 1 / 60) {
    const q = S.perform(p.list, t, 1.5, 0.9), d = PoseLogic.SEGMENTS.map((k) => V.norm(q.spec[k]));
    if (d.flat().some((v) => !Number.isFinite(v)) || !Number.isFinite(q.lift) || q.lift < 0) jump = 99;
    if (last) d.forEach((v, i) => { jump = Math.max(jump, V.len(V.sub(v, last[i]))); });
    last = d;
  }
  check('programme moves smoothly: ' + key, jump < 0.35, jump);
}
check('a time before the start is harmless', S.perform(S.PROGRAMS.dance.list, -5, 1.5, 0.9).name === S.PROGRAMS.dance.list[0]);
check('the dance shows all 24 poses', PoseLogic.POSES.every(([n]) => S.PROGRAMS.dance.list.some((x) => x.replace('~', '') === n)));
// Skeleton: stands on the floor, limbs keep their length, both ways round; the solid parts are finite.
for (const [name, spec] of [...PoseLogic.POSES, ...S.EXTRA]) for (const mirror of [false, true]) {
  const sk = S.skeleton(PoseLogic.buildPose(spec).lm3, { mirror, synthetic: true }), J = sk.J;
  check('floor ' + name, Math.min(...[29, 30, 31, 32, 15, 16, 0].map((i) => J[i][1])) > 0.005, name);
  check('chest faces the audience ' + name, V.dot(sk.F, [0, 0, 1]) > 0.9);
  check('arm length ' + name, Math.abs(V.len(V.sub(J[13], J[11])) - 0.3) < 1e-6);
  check('left side ' + name, (V.dot(V.sub(J[11], J[12]), [1, 0, 0]) > 0) === (mirror === (sk.D[1] > 0.5)) || Math.abs(sk.D[0]) > 0.5);
  const parts = S.bodyParts(sk); check('parts ' + name, parts.length === 29 && parts.every((p) => [...p.o, ...p.X, ...p.Y, ...p.Z].every(Number.isFinite) && V.len(p.X) > 0.005 && V.len(p.Y) > 0.005 && V.len(p.Z) > 0.005), parts.length);
}
{ const sk = S.skeleton(PoseLogic.buildPose({}).lm3, { legs: false }), parts = S.bodyParts(sk); check('without legs: on a stand', parts.some((p) => p.mesh === 'pole') && !parts.some((p) => p.mesh === 'thigh') && sk.mH[1] === 0.98); }
// Posing by hand: a segment ends up where it was pointed, also when tipped over and mirrored.
for (let i = 0; i < 400; i++) {
  const key = PoseLogic.SEGMENTS[i % 8], [j, [, from]] = Object.entries(S.DRAG).find(([, d]) => d[0] === key), dir = V.norm([r2(), r2(), r2()]), mirror = i % 2 === 1;
  const s = S.aim({ tilt: r2() * 180, tiltUpper: r2() * 60 }, key, dir, mirror), J = S.skeleton(PoseLogic.buildPose(s).lm3, { mirror }).J;
  if (V.dot(V.norm(V.sub(J[j], J[from])), dir) < 0.9999) { check('aim ' + key, false, i); break; } if (i === 399) check('aim', true);
}
// Links: a pose survives the round trip and nonsense is refused.
for (const [name, spec] of PoseLogic.POSES) check('link ' + name, nameOf(S.decodeSpec(S.encodeSpec(spec))) === name);
check('bad links are refused', [null, '', '1.2.3', 'a'.repeat(50), Array(26).fill('0').join('.'), Array(26).fill('9999').join('.')].every((t) => S.decodeSpec(t) === null));
check('flip twice', S.encodeSpec(S.flipSpec(S.flipSpec(S.FIGURE['Tree pose']))) === S.encodeSpec(S.FIGURE['Tree pose']));
// Trainer: no tips at the goal, a useful one away from it, holds and goes on, a wobble costs little.
for (const [key, l] of Object.entries(S.LESSONS)) for (const n of l.list) {
  const f = S.featuresOf(S.figure(n));
  check(`lesson ${key} knows ${n}`, S.samePose(nameOf(S.figure(n)), n));
  check('no tips at the goal ' + n, S.tips(f, n).length === 0, JSON.stringify(S.tips(f, n)));
  check('tips from standing ' + n, S.tips(S.featuresOf({}), n).length > 0);
}
check('a raised foot is put down again', S.tips(S.featuresOf(S.FIGURE['Tree pose']), 'Hands up').some((t) => t.text === 'put your left foot down') && !S.tips(S.featuresOf(S.FIGURE['Tree pose']), 'Hands up').some((t) => /^lift your right foot/.test(t.text)));
check('either leg will do', S.tips(S.featuresOf(S.flipSpec(S.FIGURE['Tree pose'])), 'Tree pose').length === 0);
{
  const t = new S.Trainer(['T-pose', 'Left hand raised'], 1); let log = '';
  for (let i = 0; i < 9; i++) t.update('T-pose', 0.1);
  const before = t.held; t.update('Standing', 0.1); check('a wobble costs little', t.held > before - 0.06 && t.i === 0);
  for (let i = 0; i < 3 && !log; i++) if (t.update('T-pose', 0.1) === 'held') log = 'held'; check('goes on when held', log === 'held' && t.target === 'Left hand raised');
  for (let i = 0; i < 12; i++) log = t.update('Right hand raised', 0.1); check('ends', log === 'done' && t.done && t.target === null);
}
// Uncertain points: repeatable, about as large as asked, and enough of it breaks a name.
{
  const p = PoseLogic.buildPose({}).lm3; let s = 0, n = 0; for (let t = 0; t < 40; t += 0.1) S.shake(p, 5, t).forEach((q, i) => { s += (q.x - p[i].x) ** 2; n++; });
  check('error size', Math.abs(Math.sqrt(s / n) - 0.05) < 0.02, Math.sqrt(s / n)); check('error repeats', JSON.stringify(S.shake(p, 5, 3)) === JSON.stringify(S.shake(p, 5, 3))); check('no error by default', S.shake(p, 0, 3) === p);
}
console.log(`${good} stage checks passed, ${bad} failed`);

// Readout of the demo poses, handy when tuning thresholds.
if (process.argv.includes('-v')) {
  for (const [name, spec] of PoseLogic.POSES) {
    const { lm2, lm3 } = PoseLogic.buildPose(spec);
    const { f } = PoseLogic.classify(lm2, lm3);
    const a = f.arms, g = f.legs, r = Math.round;
    console.log(name.padEnd(20), `elbow ${r(a.left.elbow)}/${r(a.right.elbow)} elev ${r(a.left.elev)}/${r(a.right.elev)} ${a.left.cls}/${a.right.cls}`,
      `knee ${r(g.left.knee)}/${r(g.right.knee)} footY ${g.left.footY.toFixed(2)}/${g.right.footY.toFixed(2)} toOther ${g.left.footToOther.toFixed(2)}`,
      `wristGap ${f.wristGap.toFixed(2)} wristNose ${a.left.wristNose.toFixed(2)}/${a.right.wristNose.toFixed(2)} tilt ${r(f.tilt)} spread ${r(f.legSpread)}`);
  }
}
process.exit(bad ? 1 : 0);
