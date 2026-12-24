// node torus-shooter/test.mjs : takes the shared code out of the page and tests it
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const names = 'TR Tr CUBE_H SURFACES SHAPES RULES POWERS POWER_IDS SKILLS GRID SHAPE_RADIUS SPEC LOOKS LOOK_KEYS torusSDF rawSDF surfDist surfNormal surfPoint surfFrame newGame fire step hurt powerPos predictShot newMind shooterMind walkerMind walkerView layoutRects fillGrid defaults cleanValue cleanSettings toQuery fromQuery lookSettings surprise verdict rX rY m4 xfm invRotOf fwdRotOf'.split(' ');
const ctx = vm.createContext({ Math, URLSearchParams, console }); vm.runInContext(code + `\n;this.S={${names}};`, ctx); const S = ctx.S;
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} and ${b}`);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const test = (name, f) => { f(); console.log('ok', name); };

// The rules written out a second time, plainly. Both must play the same game.
function reference(rnd) {
  const o = { cubes: [], stuck: [], carves: [], score: 0, hits: 0, nextType: 0, nextShape: 0, mode: -1, th: 0, ph: Math.PI / 2, yaw: 0, t: 0 }, { torusSDF, m4, rX, rY, xfm } = S;
  o.fire = () => { if (o.cubes.length > 50) return; const type = o.mode >= 0 ? o.mode : o.nextType; if (o.mode < 0) o.nextType = (o.nextType + 1) % 3; const shape = o.nextShape; o.nextShape = (shape + 1) % 10; o.cubes.push({ x: 0, y: 0, z: 6, vx: (rnd() - .5) * .5, vy: (rnd() - .5) * .5, vz: -6, type, shape, spin: rnd() * 6.28 }); };
  const nrm = (x, y, z) => { const e = .01, g = [torusSDF(x + e, y, z) - torusSDF(x - e, y, z), torusSDF(x, y + e, z) - torusSDF(x, y - e, z), torusSDF(x, y, z + e) - torusSDF(x, y, z - e)], l = Math.hypot(...g); return g.map(v => v / l); };
  o.step = (dt, k) => {
    o.t += dt; const inv = m4(rY(-o.t * 1.1), rX(-o.t * .7)), fwd = m4(rX(o.t * .7), rY(o.t * 1.1)), q = 1 + .4 * Math.cos(o.ph), P = [q * Math.cos(o.th), q * Math.sin(o.th), .4 * Math.sin(o.ph)];
    const hit = l => { if ((l[0] - P[0]) ** 2 + (l[1] - P[1]) ** 2 + (l[2] - P[2]) ** 2 < .35 ** 2) o.hits++; };
    for (let i = o.cubes.length - 1; i >= 0; i--) {
      const c = o.cubes[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.b) c.vy -= 5 * dt;
      if (!c.b && !c.p) {
        const l = xfm(inv, c.x, c.y, c.z), d = torusSDF(...l); if (Math.hypot(l[0], l[1]) < .475 && Math.abs(l[2]) < .525) c.h = true;
        if (d < .125) {
          if (c.type === 0) { o.stuck.push([...l]); if (o.stuck.length > 32) o.stuck.shift(); o.cubes.splice(i, 1); hit(l); continue; }
          if (c.type === 2) { o.carves.push([...l]); if (o.carves.length > 32) o.carves.shift(); o.stuck = o.stuck.filter(s => Math.max(...s.map((v, j) => Math.abs(v - l[j]))) >= .2); o.cubes.splice(i, 1); hit(l); continue; }
          c.b = true; const w = xfm(fwd, ...nrm(...l)), dot = c.vx * w[0] + c.vy * w[1] + c.vz * w[2]; c.vx = (c.vx - 2 * dot * w[0]) * .5; c.vy = (c.vy - 2 * dot * w[1]) * .5; c.vz = (c.vz - 2 * dot * w[2]) * .5; c.x += w[0] * .2; c.y += w[1] * .2; c.z += w[2] * .2; hit(l);
        }
      }
      if (!c.b && !c.p && c.z < -1.9) { c.p = true; if (c.h) o.score++; }
      if (c.z > 12 || c.z < -12 || Math.abs(c.x) > 10 || Math.abs(c.y) > 10) o.cubes.splice(i, 1);
    }
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw);
    if (k.w) { o.th += cy * 2 * dt; o.ph -= sy * 2 * dt; } if (k.s) { o.th -= cy * 2 * dt; o.ph += sy * 2 * dt; } if (k.a) { o.th += sy * 2 * dt; o.ph += cy * 2 * dt; } if (k.d) { o.th -= sy * 2 * dt; o.ph -= cy * 2 * dt; }
  };
  return o;
}

test('the normal game follows the rules, shot for shot', () => {
  let score = 0, hits = 0, carved = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = S.newGame({}, rng(seed)), o = reference(rng(seed)), r = rng(seed + 99);
    for (let i = 0; i < 2400; i++) {
      if (r() < .05) { S.fire(g); o.fire(); } if (r() < .004) g.fireMode = o.mode = Math.floor(r() * 4) - 1;
      const k = { w: r() < .4, a: r() < .2, s: r() < .1, d: r() < .2 }; if (r() < .02) g.yaw = o.yaw = r() * 6;
      const dt = .008 + r() * .02; S.step(g, dt, k); o.step(dt, k);
    }
    assert.deepEqual([g.score, g.hits, g.cubes.length, g.stuck.length, g.carves.length, g.nextShape], [o.score, o.hits, o.cubes.length, o.stuck.length, o.carves.length, o.nextShape]); n++;
    near(g.theta, o.th, 1e-9, 'theta'); near(g.phi, o.ph, 1e-9, 'phi');
    g.carves.forEach((c, i) => near(Math.hypot(c.lx - o.carves[i][0], c.ly - o.carves[i][1], c.lz - o.carves[i][2]), 0, 1e-6, 'carve'));
    score += g.score; hits += g.hits; carved += g.carves.length;
  }
  ok(score > 20 && hits > 5 && carved > 100, `the runs were eventful: ${score} ${hits} ${carved}`);
});
test('limits: 51 shots in the air, 32 shapes, colours and shapes take turns', () => {
  const g = S.newGame({}, rng(3)); for (let i = 0; i < 80; i++) S.fire(g); ok(g.cubes.length === 51); ok(g.cubes.slice(0, 6).map(c => c.type).join('') === '012012'); ok(g.cubes[11].shape === 1);
  for (let r = 0; r < 4; r++) { for (let i = 0; i < 200; i++) S.step(g, 1 / 60); g.fireMode = r % 2 ? 2 : 0; for (let i = 0; i < 50; i++) S.fire(g); } ok(g.stuck.length <= 32 && g.carves.length <= 32 && g.carves.length > 20);
});
test('every surface: points lie on it, frames are square, the hole stays open', () => {
  for (const s of S.SURFACES) {
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      const th = r() * 30 - 15, ph = s.clamp ? (r() * 2 - 1) * s.clamp : r() * 20 - 10, F = S.surfFrame(s, th, ph), rho = Math.hypot(Math.hypot(F.p[0], F.p[1]) - 1, F.p[2]);
      near(S.rawSDF(s, ...F.p), 0, 1e-6, s.id); ok(rho < .4201, s.id + ' stays in its envelope ' + rho);
      const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; near(d(F.n, F.f), 0, 1e-6, 'n f'); near(d(F.n, F.r), 0, 1e-6, 'n r'); near(d(F.r, F.r), 1, 1e-6, 'r'); near(d(F.n, F.n), 1, 1e-6, 'n');
      const out = F.p.map((v, j) => v + .05 * F.n[j]); ok(S.surfDist(s, ...out) > 0, s.id + ' the normal points outward');
      const q = S.surfPoint(s, th + 1e-4, ph); ok(Math.hypot(...q.map((v, j) => v - F.p[j])) < 1e-3, 'no jumps');
    }
    // the shader divides by lip: a step may never be longer than the way to the surface
    const cloud = []; for (let a = 0; a < 240 * (s.n > 1 ? s.n : 1); a++) for (let b = 0; b < 40; b++) { const ph = b / 40 * 2 * Math.PI; cloud.push(S.surfPoint(s, a / 240 * 2 * Math.PI, ph)); }
    let worst = 0; for (let i = 0; i < 160; i++) { const p = [r() * 3 - 1.5, r() * 3 - 1.5, r() - .5], f = S.rawSDF(s, ...p); if (f < .02) continue; const rho = Math.hypot(Math.hypot(p[0], p[1]) - 1, p[2]), stp = s.id === 'ring' || rho > .55 ? f : Math.max(f / s.lip, rho - .42); let m = 9; for (const c of cloud) m = Math.min(m, Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2])); worst = Math.max(worst, stp - m); }
    ok(worst < .012, `${s.id}: a ray would step ${worst.toFixed(3)} too far`);
  }
});
test('shots hit, carve and pass on every surface', () => {
  S.SURFACES.forEach((s, i) => { const g = S.newGame({ surface: i }, rng(i + 5)); for (let k = 0; k < 6000; k++) { if (k % 30 === 0) S.fire(g); S.step(g, 1 / 60, { w: true }); } ok(g.score > 5, s.id + ' score ' + g.score); ok(g.carves.length > 10 && g.stuck.length > 5, s.id); for (const c of [...g.carves, ...g.stuck]) { const d = S.surfDist(s, c.lx, c.ly, c.lz); ok(d < .126 && d > -.12, `${s.id} ${d}`); } });
});
test('the grid of bits knows every shape that is near', () => {
  const g = S.newGame({}, rng(2)); for (let k = 0; k < 6000; k++) { if (k % 20 === 0) S.fire(g); S.step(g, 1 / 60); }
  const [a, b, c] = S.GRID.n, out = S.fillGrid(new Uint32Array(a * b * c * 2), g.stuck, g.carves), r = rng(4); let seen = 0;
  for (let i = 0; i < 20000; i++) { const p = [r() * 3.6 - 1.8, r() * 3.6 - 1.8, r() * 1.9 - .95], q = p.map((v, j) => Math.floor((v - S.GRID.min[j]) / S.GRID.size)), k = (q[0] + a * (q[1] + b * q[2])) * 2;
    for (const [list, off, f] of [[g.stuck, 0, 1], [g.carves, 1, 1.12]]) list.forEach((s, j) => { if (Math.hypot(p[0] - s.lx, p[1] - s.ly, p[2] - s.lz) < S.SHAPE_RADIUS[s.shape] * f + .125) { seen++; if (!(out[k + off] >>> j & 1)) assert.fail('a shape is missing from its cell'); } }); }
  ok(seen > 1000); ok(g.stuck.length === 32 || g.carves.length === 32);
});
test('the forecast agrees with the flight', () => {
  let right = 0, all = 0; for (let i = 0; i < 80; i++) { const g = S.newGame({}, rng(i)); g.ax = i * .37; g.ay = i * .71; S.fire(g); const p = S.predictShot(g, g.cubes[0], .01), before = g.cubes[0].type; g.cubes[0].type = 2; let land = null, sc = 0; for (let k = 0; k < 300 && !land && !sc; k++) { S.step(g, 1 / 120); for (const e of g.events) { if (e.k === 'carved') land = e.l; if (e.k === 'score') sc = 1; } g.events = []; if (!g.cubes.length) break; } all++; if (p.hit ? land && Math.hypot(...land.map((v, j) => v - p.l[j])) < .12 : !land && !!sc === p.through) right++; ok(before === 0); }
  ok(right / all > .92, `${right} of ${all}`);
});
test('the computer players get better with skill', () => {
  const play = (p1, p2, seed) => { const g = S.newGame({}, rng(seed)), a = S.newMind(), b = S.newMind(); for (let i = 0; i < 60 * 90; i++) { if (S.shooterMind(g, a, 1 / 60, p1)) S.fire(g); S.step(g, 1 / 60, p2 ? S.walkerMind(g, b, 1 / 60, p2) : {}); g.events = []; } return [g.fired, g.score, g.hits]; };
  const sum = (a, b) => [1, 2, 3].map(s => play(a, b, s)).reduce((x, y) => x.map((v, i) => v + y[i]), [0, 0, 0]);
  const T = {}; for (const a of ['sleepy', 'fair', 'sharp']) for (const b of ['sleepy', 'fair', 'sharp']) T[a + b] = sum(a, b);
  console.log('   shots, through the hole, damage in 4.5 minutes', JSON.stringify(T));
  ok(T.sharpsleepy[1] + T.sharpsleepy[2] > 1.5 * (T.sleepysleepy[1] + T.sleepysleepy[2]), 'a sharp shooter scores more'); ok(T.sharpsharp[2] < .6 * T.sharpsleepy[2], 'a sharp walker is hit less'); ok(T.fairfair[2] > 2 && T.fairfair[1] > 2, 'something happens');
  S.SURFACES.forEach((s, i) => { const g = S.newGame({ surface: i, powers: true }, rng(9)), m = S.newMind(), q = S.newMind(); for (let k = 0; k < 2400; k++) { if (S.shooterMind(g, q, 1 / 60)) S.fire(g); S.step(g, 1 / 60, S.walkerMind(g, m, 1 / 60)); } ok(Number.isFinite(g.theta + g.phi), s.id); if (s.clamp) ok(Math.abs(g.phi) <= s.clamp); });
});
test('power-ups are off by default and do what they say', () => {
  const g = S.newGame({}, rng(1)); for (let i = 0; i < 3000; i++) S.step(g, 1 / 60); ok(!g.powers.length);
  const h = S.newGame({ powers: true }, rng(1)); for (let i = 0; i < 700; i++) S.step(h, 1 / 60); ok(h.powers.length > 0); h.powers = [];
  h.effect.triple = 2; S.fire(h); ok(h.cubes.length === 3); S.fire(h); S.fire(h); ok(h.cubes.length === 7); h.effect.aim = 1; h.cubes = []; S.fire(h); ok(h.cubes[0].vx === 0 && h.cubes[0].vy === 0);
  const me = S.surfPoint(S.SURFACES[0], h.theta, h.phi); h.effect.shield = 1; ok(S.hurt(h, me) === 0 && h.hits === 0); h.effect.shield = 0; ok(S.hurt(h, me) === 1 && h.hits === 1);
  h.powers = [{ kind: 'plaster', side: 2, age: 0, phase: 0, theta: h.theta, phi: h.phi }]; h.nextPower = 99; S.step(h, 1 / 60); ok(h.hits === 0 && !h.powers.length); h.powers = [{ kind: 'boots', side: 2, age: 0, phase: 0, theta: h.theta, phi: h.phi }]; S.step(h, 1 / 60); const t = h.theta; S.step(h, .01, { w: true }); near(h.theta - t, .034, 1e-6, 'boots');
});
test('a timed round ends, an endless one does not', () => {
  const g = S.newGame({ round: 60 }, rng(1)); for (let i = 0; i < 3700; i++) S.step(g, 1 / 60); ok(g.over && g.left === 0 && !S.fire(g) && g.events.some(e => e.k === 'over')); for (const [a, b] of [[0, 0], [3, 0], [0, 12], [5, 1], [1, 4]]) ok(S.verdict(a, b).length > 10);
});
test('the walker camera is a rotation, and both pictures fit the window', () => {
  S.SURFACES.forEach((s, i) => { const g = S.newGame({ surface: i }); g.theta = 1.1; g.phi = .7; g.yaw = 2; g.pitch = .3; g.ax = 1; g.ay = 2; const v = S.walkerView(g), m = v.mat; near(m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4]), 1, 1e-5, s.id); const w = S.xfm(S.fwdRotOf(g), ...v.pos), V = v.view; for (let k = 0; k < 3; k++) near(V[k] * w[0] + V[4 + k] * w[1] + V[8 + k] * w[2] + V[12 + k], 0, 1e-5, 'the eye is the origin of its view'); });
  for (const mode of ['split', 'shooter', 'walker']) for (const [w, h] of [[1440, 900], [1280, 720], [375, 812], [812, 375], [601, 601]]) for (const r of S.layoutRects(mode, w, h)) ok(r.x >= 0 && r.y >= 0 && r.w > 60 && r.h > 60 && r.x + r.w <= w && r.y + r.h <= h, mode + w);
});
test('settings survive the link, nonsense does not', () => {
  const d = S.defaults(); ok(S.toQuery(d) === ''); ok(d.p1 === 'person' && d.p2 === 'person' && !d.powers && d.surface === 'ring' && d.tumble === 1 && d.scatter === 1 && d.shot === 1 && d.round === '0' && d.lens === 65);
  for (let i = 0; i < 40; i++) { const st = { ...d, ...S.surprise(rng(i)), p2: 'computer', mirror: false, powers: true, lens: 80 }; assert.deepEqual({ ...d, ...S.fromQuery(S.toQuery(st)) }, st); n++; }
  assert.deepEqual({ ...S.fromQuery('surface=cube&lens=900&glow=&colA=zz&powers=2&hole=lava&evil=1') }, { lens: 100, hole: 'lava' }); n++;
  S.LOOKS.forEach((l, i) => { const o = S.lookSettings(i); ok(S.LOOK_KEYS.every(k => S.cleanValue(k, o[k]) === o[k]), l[0]); }); ok(new Set(S.LOOKS.map(l => l[0])).size === S.LOOKS.length);
});
console.log(n + ' checks passed');
