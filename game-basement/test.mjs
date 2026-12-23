// Runs the game's rules without a browser: the map, the doors, the guards, and a bot that plays the tape to its end.
// Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`)); assert.ok(m, id + ' block not found'); return m[1]; };
const rules = block('shared-code');

// a player who has read the map: walks, opens doors, shoots, hits, and stands on the things worth having
function makeBot() {
  const N = MW * MH; let path = null, target = null, think = 0, stuck = 0, dodge = 0, lx = 0, ly = 0;
  const free = (x, y) => {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return false;
    const d = doorAt(x, y); if (d) return !d.locked || !!player.keys[d.locked];
    return cellAt(x, y) === 0 && !props.some(p => p.solid && Math.floor(p.x) === x && Math.floor(p.y) === y);
  };
  const flood = () => {                          // steps to every cell from here; puddles cost extra
    const D = new Float32Array(N).fill(1e9), P = new Int32Array(N).fill(-1), s = Math.floor(player.y) * MW + Math.floor(player.x); let q = [s]; D[s] = 0;
    while (q.length) { const nq = []; for (const c of q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c % MW + a, y = (c / MW | 0) + b, n = y * MW + x; if (!free(x, y)) continue; const w = D[c] + 1 + (wasteSpots.some(o => dist2(o.x, o.y, x + 0.5, y + 0.5) < 1.2) ? 12 : 0); if (w < D[n]) { D[n] = w; P[n] = c; nq.push(n); } } q = nq; }
    return { D, P };
  };
  const face = (x, y) => { let d = Math.atan2(y - player.y, x - player.x) - Math.atan2(player.dirY, player.dirX); d = Math.atan2(Math.sin(d), Math.cos(d)); rotate(clamp(d, -0.16, 0.16)); return Math.abs(d); };
  const plan = () => {
    const { D, P } = flood(), at = o => D[Math.floor(o.y) * MW + Math.floor(o.x)], best = l => l.filter(o => at(o) < 1e8).sort((a, b) => at(a) - at(b))[0], left = items.filter(i => !i.taken);
    target = (!player.hasPipe && best(left.filter(i => i.kind === 'pipe'))) || best(left.filter(i => i.kind === 'slingshot' && !player.hasSling || i.kind === 'bolts' && player.bolts < 60 || i.kind.endsWith('key') || (i.kind === 'rations' && player.hp < 70))) || best(enemies.filter(e => e.state !== 'dead'));
    path = null; if (!target) return; path = []; for (let k = Math.floor(target.y) * MW + Math.floor(target.x); k >= 0; k = P[k]) path.unshift([k % MW + 0.5, (k / MW | 0) + 0.5]);
  };
  return dt => {
    for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) keysDown[k] = false;
    if (mode !== 'play') return;
    if (dodge > 0) { dodge -= dt; keysDown[Math.floor(gameTime * 2) % 2 ? 'KeyA' : 'KeyD'] = true; keysDown.KeyS = Math.floor(gameTime * 3) % 2 === 0; return; }
    const seen1 = e => e.state !== 'dead' && dist2(e.x, e.y, player.x, player.y) < 90 && lineOfSight(player.x, player.y, e.x, e.y), e = enemies.filter(seen1).sort((a, b) => dist2(a.x, a.y, player.x, player.y) - dist2(b.x, b.y, player.x, player.y))[0];
    if (e && (player.hasPipe || player.hasSling)) {
      const d = Math.sqrt(dist2(e.x, e.y, player.x, player.y)), sling = player.hasSling && player.bolts > 0 && d > 1.4;
      switchWeapon(sling ? 'sling' : player.hasPipe ? 'pipe' : 'fists');
      if (sling || d < 2.2) { const off = face(e.x, e.y); if (sling ? off < 0.1 : d < 1.35 && off < 0.3) tryAttack(); if (sling) keysDown[Math.sin(gameTime * 1.3) > 0 ? 'KeyA' : 'KeyD'] = true; else if (d > 0.9) keysDown.KeyW = true; think = 0; return; }
    }
    think -= dt; if (think <= 0 || !path) { think = 0.5; plan(); }
    if (!path || !path.length) return;
    while (path.length > 1 && dist2(path[0][0], path[0][1], player.x, player.y) < 0.05) path.shift();
    let [x, y] = path[0]; if (path.length === 1) { x = target.x; y = target.y; }
    const ahead = [path[0], path[1]].filter(Boolean).map(c => doorAt(Math.floor(c[0]), Math.floor(c[1]))).find(d => d && d.t < 0.9), off = face(x, y);
    if (ahead) { if (!ahead.opening && off < 0.3) tryUse(); if (doorAt(Math.floor(x), Math.floor(y)) === ahead) return; }
    if (off < 0.5) keysDown.KeyW = true;
    if (dist2(lx, ly, player.x, player.y) < 1e-6) { if ((stuck += dt) > 0.6) { stuck = 0; dodge = 0.5; } } else stuck = 0;
    lx = player.x; ly = player.y;
  };
}

// a world of its own for every test, with dice that always fall the same way
function world(seed = 1) {
  let s = seed; const M = Object.create(null);
  for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
  M.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  const c = vm.createContext({ console, Math: M }); vm.runInContext(rules, c);
  vm.runInContext(`function run(seconds, each) { for (let i = 0; i < seconds * 60 && mode === 'play'; i++) { if (each) each(1 / 60); gameTime += 1 / 60; if (msgT > 0) msgT -= 1 / 60; stepGame(1 / 60); } }
    function begin(d) { setDifficulty(d || 'standard'); resetGame(); mode = 'play'; }`, c);
  return code => vm.runInContext(code, c);
}
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

test('the map is closed and everything in it stands on a floor', () => {
  const g = world(); g('begin()');
  assert.equal(g('MW'), 40); assert.equal(g('MH'), 46);
  assert.ok(g('map.every((r, y) => r.every((v, x) => (x > 0 && y > 0 && x < MW - 1 && y < MH - 1) || v !== 0))'));
  assert.ok(g('[...items, ...enemies, ...props].every(o => cellAt(Math.floor(o.x), Math.floor(o.y)) === 0)'));
  assert.deepEqual([...g("['guard', 'elite', 'boss'].map(t => enemies.filter(e => e.type === t).length)")], [9, 7, 1]);
});
test('the two locked doors want their own keys', () => {
  const g = world(); g('begin()');
  assert.deepEqual([...g('Object.values(doors).map(d => d.locked).filter(Boolean).sort()')], ['brass', 'gold']);
  for (const [k, row, says] of [['brass', 27, 'BRASS'], ['gold', 8, 'GOLD']]) {
    g(`player.x = 19.5; player.y = ${row + 1.5}; player.dirX = 0; player.dirY = -1; player.keys.${k} = false; tryUse()`);
    assert.ok(!g(`doorAt(19, ${row}).opening`)); assert.match(g('msg'), new RegExp(says));
    g(`player.keys.${k} = true; tryUse()`); assert.ok(g(`doorAt(19, ${row}).opening`));
  }
});
test('a door opens, waits, closes, and spares the person in it', () => {
  const g = world(); g(`begin(); enemies.length = 0; player.x = 19.5; player.y = 37.6; player.dirX = 0; player.dirY = -1; tryUse(); run(2)`);
  assert.ok(g('doorAt(19, 36).t') > 0.99); g('player.y = 36.5; run(9)'); assert.ok(g('doorAt(19, 36).t') > 0.5); g('player.y = 40; run(12)'); assert.ok(g('doorAt(19, 36).t') < 0.01);
});
test('walls stop eyes and feet', () => {
  const g = world(); g('begin()'); assert.ok(!g('lineOfSight(19.5, 40, 19.5, 31)')); assert.ok(g('lineOfSight(14.5, 41, 19.5, 41)'));
  g(`enemies.length = 0; player.x = 14.5; player.y = 43.5; player.dirX = 0; player.dirY = 1; keysDown.KeyW = true; run(3)`); assert.ok(g('player.y') < 45 && g('player.y') > 44.5);
});
test('the objective only moves forward', () => {
  const g = world(); g("begin(); setObjective(3, 'C'); setObjective(1, 'A')"); assert.equal(g('objective'), 'C'); g('begin()'); assert.match(g('objective'), /FIND A WEAPON/);
});
test('difficulty: standard changes nothing, tourist cannot be hurt, cruel hurts more', () => {
  const g = world(); assert.deepEqual([...g("['damage', 'health', 'sight', 'pace'].map(k => DIFFICULTY.standard[k])")], [1, 1, 1, 1]);
  const left = d => { g(`begin('${d}'); hurtPlayer(20)`); return g('player.hp'); };
  assert.equal(left('tourist'), 100); assert.ok(left('gentle') > left('standard')); assert.ok(left('standard') > left('cruel'));
});
test('a shot shows its flash for more than one frame', () => {
  const g = world(3); g(`begin(); player.x = 12; player.y = 31.6; enemies.splice(1); Object.assign(enemies[0], { x: 15, y: 31.6, dirA: Math.PI, beamA: Math.PI }); alertEnemy(enemies[0]); let lit = 0; run(8, () => { player.hp = 100; if (enemies[0].fireFlash > 0) lit++; })`); assert.ok(g('lit') >= 3, 'frames with a flash: ' + g('lit'));
});
test('what is said is written down and goes away again', () => {
  const g = world(); g(`begin(); enemies.length = 0; speak('guard', Object.keys(LINES.guard)[0], 19, 40, 1)`); assert.equal(g('captions.length'), 1); assert.ok(g('captions[0].text.length') > 3); g('player.x = 12; player.y = 38.5; run(9)'); assert.ok(!g("captions.some(c => c.who === 'guard')"));
});
test('the bot plays the whole tape and wins', () => {
  for (const [d, seed] of [['tourist', 1], ['gentle', 7920], ['standard', 1]]) {
    const g = world(seed); g(makeBot.toString()); g(`begin('${d}'); const bot = makeBot(); run(480, bot)`);
    assert.equal(g('mode'), 'win', `${d}: ${g('mode')} after ${g('gameTime').toFixed(0)} s at ${g('player.x').toFixed(1)},${g('player.y').toFixed(1)}`); assert.ok(g('player.keys.brass && player.keys.gold'));
    console.log(`      ${d}: ${g('gameTime').toFixed(0)} s, ${g('player.kills')} down, ${g('Math.ceil(player.hp)')} left`);
  }
});
test('bodies: every vertex has a place, a direction and bones that add up', () => {
  const c = vm.createContext({ console, Math }); vm.runInContext([rules, block('mesh-code'), block('figure-code')].map(s => s.replace(/"use strict";/, '')).join('\n'), c);
  const o = vm.runInContext("buildFigures((n, f) => { if (n === 'servantBody' || n === 'handFist') f(); })", c);
  for (const k of ['servantBody', 'handFist']) { const f = new Float32Array(o[k].vert), u = new Uint8Array(o[k].vert), N = f.length / 12; assert.ok(N > 3000 && N < 60000, k + ' ' + N); for (let i = 0; i < N; i++) { assert.ok(Math.abs(Math.hypot(f[i * 12 + 3], f[i * 12 + 4], f[i * 12 + 5]) - 1) < 0.01); assert.ok(Math.abs(u[i * 48 + 44] + u[i * 48 + 45] + u[i * 48 + 46] + u[i * 48 + 47] - 255) < 4); } }
});
console.log(n + ' tests passed');
