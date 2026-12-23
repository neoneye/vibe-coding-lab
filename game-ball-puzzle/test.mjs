// node game-ball-puzzle/test.mjs
// Runs the shared-code block of the page: one tick of physics, the traps, every level, ghosts.
import fs from 'fs';
import assert from 'assert/strict';
const page = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'), code = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const T = new Function(code + ';return { TICK, BALL_R, FALL_Y, HOUSE, LEVELS, makeLevel, platformAt, hammerAt, stampAt, STAMP_LIFT, lensAt, newSim, stepTraps, step, pilot, runWay, packTrack, unpackTrack, trackAt, isHouse, clockText, openEdges };')();
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };
const drive = (s, inp, k) => { let r = null; for (let i = 0; i < k && !r; i++) r = T.step(s, typeof inp === 'function' ? inp(i, s) : inp); return r; };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('tilting: 0.02 rad a tick, 0.40 at most, and it eases back by 8 % a tick', () => {
  const s = T.newSim(T.makeLevel(0)); drive(s, { up: true }, 1); near(s.tiltX, -.02); drive(s, { up: true }, 30); near(s.tiltX, -.4); drive(s, {}, 1); near(s.tiltX, -.4 * .92);
  const q = T.newSim(T.makeLevel(0)); drive(q, { right: true }, 10); near(q.tiltZ, -.2); assert.ok(q.vx > 0 && q.x > 0);
});
test('keys and a full stick give the same path', () => {
  const a = T.newSim(T.makeLevel(0)), b = T.newSim(T.makeLevel(0)); drive(a, { left: true }, 30); drive(b, { ax: -1, az: 0 }, 30); near(a.x, b.x); near(a.vx, b.vx);
});
test('the feel of the first level is pinned: a recorded handful of keys ends where it always did', () => {
  const s = T.newSim(T.makeLevel(0)), want = { 29: [-.3109047090150496, .75, .2514298075339572, .9211416602697591], 59: [-.7513559346409401, 2.85, -.8284941330611102, .4806404910206886], 149: [-1.9356108187418901, .75, -2.27445498993733, -.5441335625286312] };
  for (let i = 0; i < 150; i++) { T.step(s, { left: i % 50 < 9, right: i % 70 > 60, up: i > 10, down: i < 10, jump: i === 48 || i === 49 }); if (want[i]) [s.x, s.y, s.z, s.q[3]].forEach((v, k) => near(v, want[i][k], 1e-9)); }
});
test('a jump rises as the physics says and lands where it started', () => {
  const s = T.newSim(T.makeLevel(0)); drive(s, {}, 2); assert.ok(s.grounded); let top = 0, air = 0; T.step(s, { jump: true }); while (!s.grounded) { top = Math.max(top, s.y); air++; T.step(s, {}); }
  near(s.y, .75); assert.ok(top - .75 > 2.1 && top - .75 < 2.3, String(top)); assert.ok(air > 28 && air < 35); assert.ok(s.ev.some(e => e.k === 'land'));
});
test('cushions send the ball back with 60 % of its speed', () => {
  const s = T.newSim(T.makeLevel(0)); drive(s, {}, 2); s.x = 2.25; s.vx = 5; T.step(s, {}); near(s.x, 2.3); near(s.vx, -5 * .98 * .6, 1e-6); assert.ok(s.ev.some(e => e.k === 'bump'));
});
test('the first rail must be jumped', () => { const s = T.newSim(T.makeLevel(0)); assert.equal(drive(s, { up: true }, 400), null); near(s.z, -2.3, .4); });
test('over the edge means falling to the floor', () => { const s = T.newSim(T.makeLevel(1)); s.x = 4; assert.equal(drive(s, {}, 200), 'fell'); assert.ok(s.y < T.FALL_Y); });
test('gears squash from above and beside, but not from far below', () => {
  const s = T.newSim(T.makeLevel(0)); s.x = -1.4; s.z = -14.5; assert.equal(drive(s, {}, 5), 'splat'); assert.equal(s.by, 'gear');
  const f = T.newSim(T.makeLevel(0)); f.x = -1.4; f.z = -14.5; f.y = -8; assert.equal(drive(f, {}, 100), 'fell');
});
test('the pistons rest five seconds, strike, and only then squash', () => {
  const L = T.makeLevel(0), s = T.newSim(L); s.z = -12.8; assert.equal(drive(s, {}, 296), null); assert.equal(drive(s, {}, 20), 'splat'); assert.equal(s.by, 'piston'); near(s.tick / 60, 5.15, .05);
});
test('a hammer knocks the ball its own way and does not kill', () => {
  const L = T.makeLevel(1), s = T.newSim(L); s.z = -6.5; let hit = null, sign = 0; for (let i = 0; i < 400 && !hit; i++) { T.step(s, {}); s.x = hit ? s.x : 0; if (s.ev.some(e => e.k === 'tock')) { hit = s.vx; sign = Math.sign(T.hammerAt(L.hammers[0], s.t).vx); } s.ev.length = 0; }
  assert.ok(hit && Math.abs(hit) > 5 && Math.sign(hit) === sign); assert.equal(s.result, null);
});
test('hammer speed is the derivative of its position', () => { const h = T.LEVELS[1].hammers[0], e = 1e-5; for (const t of [.1, .7, 1.9]) near((T.hammerAt(h, t + e).x - T.hammerAt(h, t - e).x) / 2 / e, T.hammerAt(h, t).vx, 1e-5); });
test('the press trembles before it falls and kills only when it is down', () => {
  const p = T.LEVELS[4].stamps[0]; let warn = 0, down = 0; for (let t = 0; t < p.period; t += .01) { const q = T.stampAt(p, t); assert.ok(q.up >= 0 && q.up <= 1.0001); if (q.up === 1 && q.warn > 0) warn++; if (q.up === 0) down++; } assert.ok(warn > 45 && warn < 55); assert.ok(down > 30 && down < 40);
  const s = T.newSim(T.makeLevel(4)); s.z = p.z; const r = drive(s, {}, 400); assert.equal(r, 'splat'); assert.equal(s.by, 'stamp');
});
test('the burning glass needs half a second', () => {
  const L = T.makeLevel(5), s = T.newSim(L); let r = null; while (!r && s.tick < 200) { const c = T.lensAt(L.lenses[0], s.t); s.x = c[0]; s.z = c[1]; s.vx = s.vz = 0; r = T.step(s, {}); } assert.equal(r, 'burnt'); near(s.tick / 60, .55, .04);
});
test('tears are slippery', () => { const go = x => { const s = T.newSim(T.makeLevel(2)); s.x = x[0]; s.z = x[1]; drive(s, {}, 3); s.vx = 1; s.vz = 0; drive(s, {}, 20); return s.vx; }; assert.ok(go([-.6, -7.6]) > .95); assert.ok(go([0, 0]) < .7); });
test('a moving stone carries the ball', () => { const L = T.makeLevel(3), s = T.newSim(L), c = T.platformAt(L.platforms[1], 0); s.x = c[0]; s.z = c[2]; drive(s, {}, 90); const d = T.platformAt(L.platforms[1], s.t); near(s.z - d[2], 0, .1); assert.ok(Math.abs(d[2] - c[2]) > 1); });
test('safety rails stop a rolling ball, soft traps only push', () => {
  const s = T.newSim(T.makeLevel(1), { rails: true }); assert.equal(drive(s, { left: true, up: true }, 700), null); assert.ok(s.y > 0);
  const g = T.newSim(T.makeLevel(0), { soft: true }); g.x = -1.4; g.z = -14; assert.equal(drive(g, {}, 5), null); assert.ok(g.ev.some(e => e.k === 'knock'));
});
test('the house eye solves all eight levels, and their mirror images just as fast', () => {
  assert.equal(T.LEVELS.length, 8);
  T.LEVELS.forEach((l, i) => { const a = T.runWay(T.makeLevel(i), {}, T.makeLevel(i).way), b = T.runWay(T.makeLevel(i, true), {}, T.makeLevel(i, true).way); assert.equal(a.result, 'goal', l.name); assert.equal(b.result, 'goal', l.name + ' mirrored'); assert.equal(a.ticks, b.ticks); console.log('      ' + l.name + ': ' + T.clockText(a.ticks)); });
});
test('the levels can be done with the arrow keys alone', () => {
  T.LEVELS.forEach((l, i) => { let ok = false; for (const e of [.012, .016, .008, .02, .01, .014, .024]) { const L = T.makeLevel(i), s = T.newSim(L), st = {}; let r = null; while (!r && s.tick < 5400) { const a = T.pilot(s, L.way, st), z = -a.ax * .4, x = a.az * .4; r = T.step(s, { left: z > s.tiltZ + e, right: z < s.tiltZ - e, up: x < s.tiltX - e, down: x > s.tiltX + e, jump: a.jump }); } if (r === 'goal') { ok = true; break; } } assert.ok(ok, l.name); });
});
test('levels are well formed', () => {
  for (let i = 0; i < 8; i++) { const L = T.makeLevel(i), on = p => L.platforms.some(q => Math.abs(p.x - q.x) < q.w / 2 && Math.abs(p.z - q.z) < q.d / 2 && p.y > q.y); assert.ok(on(L.start) && on(L.goal), L.name); assert.ok(L.gears.length <= 4 && L.lenses.length <= 3 && L.tears.length <= 3); assert.equal(L.chart.length, L.platforms.length, L.name); assert.ok(L.note.length > 20);
    for (const g of [...L.gears, ...L.stamps]) assert.ok(Math.hypot(g.x - L.goal.x, g.z - L.goal.z) > 1.2, L.name); }
  const m = T.makeLevel(0, true); near(m.goal.x, -6); near(m.gears[2].x, -4.5); assert.deepEqual(m.platforms[0].bumpers, ['right', 'left', 'front', 'back']);
});
test('a run is repeatable, and packs into a string', () => {
  const L = T.makeLevel(7), a = T.runWay(L, {}, L.way), b = T.runWay(L, {}, L.way); assert.deepEqual(a.track, b.track); const s = T.packTrack(a.track), u = T.unpackTrack(s); assert.equal(u.length, a.track.length); u.forEach((v, i) => near(v, a.track[i], .0051)); assert.ok(s.length < 6000);
  assert.equal(T.unpackTrack(''), null); assert.equal(T.unpackTrack('zz %% 1'), null); assert.equal(T.unpackTrack(undefined), null); near(T.trackAt([0, 0, 0, 3, 0, 6], 1.5)[2], 3); near(T.trackAt([0, 0, 0, 3, 0, 6], 99)[0], 3);
});
test('only house rules are timed', () => { assert.ok(T.isHouse({})); assert.ok(T.isHouse({ friction: .98 })); assert.ok(!T.isHouse({ friction: .99 })); assert.ok(!T.isHouse({ rails: true })); assert.equal(T.clockText(90), '1.50 s'); });
test('open edges leave the doorways free', () => { const e = T.openEdges(T.makeLevel(1)), b = e.filter(x => x.k === 0 && x.sz === -1); assert.equal(b.length, 2); assert.ok(b.every(x => x.b - x.a > 1.5)); });
console.log(n + ' tests passed');
