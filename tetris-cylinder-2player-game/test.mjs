// Runs the game logic from index.html's shared-code block without a browser.
// Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const TC = new Function(`${m[1]}; return TC;`)();
let bad = 0, n = 0;
const check = (name, ok, x = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, x); } };

// --- The rules written out a second time, compactly, one player: the engine must agree with it
// cell for cell, score for score, over long random games.
function reference(rnd) {
  const SEGS = 32, ROWS = 18, P = TC.PIECES.map(p => p.c), rp = () => Math.floor(rnd() * 7);
  const p = { grid: Array.from({ length: ROWS }, () => new Array(SEGS).fill(0)), score: 0, level: 1, lines: 0, over: false, dropT: 0, dropInt: 1, flashR: [], flashT: 0, nextT: rp() };
  const cells = pc => pc.cells.map(([r, s]) => [pc.row + r, ((pc.seg + s) % SEGS + SEGS) % SEGS]);
  const hit = pc => cells(pc).some(([r, s]) => r < 0 || r >= ROWS || p.grid[r][s]);
  const spawn = () => { const k = p.nextT; p.nextT = rp(); p.cur = { cells: P[k].map(c => [...c]), k, row: ROWS - 2, seg: Math.floor(rnd() * SEGS) }; if (hit(p.cur)) { p.over = true; p.cur = null; } };
  const move = (dr, ds) => { if (!p.cur || p.over || p.flashR.length) return false; const t = { ...p.cur, row: p.cur.row + dr, seg: ((p.cur.seg + ds) % SEGS + SEGS) % SEGS }; if (hit(t)) return false; p.cur.row = t.row; p.cur.seg = t.seg; return true; };
  const rotate = () => { if (!p.cur || p.over || p.flashR.length) return; const rot = p.cur.cells.map(([r, s]) => [s, -r]), mr = Math.min(...rot.map(c => c[0])), ms = Math.min(...rot.map(c => c[1])), norm = rot.map(([r, s]) => [r - mr, s - ms]), t = { ...p.cur, cells: norm }; if (!hit(t)) { p.cur.cells = norm; return; } for (const ds of [1, -1, 2, -2]) { const k = { ...t, seg: ((t.seg + ds) % SEGS + SEGS) % SEGS }; if (!hit(k)) { p.cur.cells = norm; p.cur.seg = k.seg; return; } } };
  const lock = () => { if (!p.cur) return; for (const [r, s] of cells(p.cur)) p.grid[r][s] = p.cur.k + 1; p.cur = null; const full = []; for (let r = 0; r < ROWS; r++) if (p.grid[r].every(c => c !== 0)) full.push(r); if (full.length) { p.flashR = full; p.flashT = 0.5; } else spawn(); };
  const clear = () => { const full = [...p.flashR].sort((a, b) => b - a), sc = [0, 100, 300, 500, 800]; p.score += (sc[full.length] || full.length * 200) * p.level; p.lines += full.length; p.level = Math.floor(p.lines / 10) + 1; p.dropInt = Math.max(0.1, 1.0 - (p.level - 1) * 0.08); for (const r of full) { p.grid.splice(r, 1); p.grid.push(new Array(SEGS).fill(0)); } p.flashR = []; spawn(); };
  spawn();
  return { p, act(a) { if (a === 'left') move(0, -1); if (a === 'right') move(0, 1); if (a === 'down' && move(-1, 0)) { p.score++; p.dropT = 0; } if (a === 'rotate') rotate(); if (a === 'drop' && p.cur && !p.over && !p.flashR.length) { let k = 0; while (move(-1, 0)) k++; p.score += k * 2; lock(); } },
    step(dt) { if (p.over) return; if (p.flashR.length) { p.flashT -= dt; if (p.flashT <= 0) clear(); } else if (p.cur) { p.dropT += dt; if (p.dropT >= p.dropInt) { p.dropT = 0; if (!move(-1, 0)) lock(); } } } };
}
let steps = 0, totalLines = 0;
for (let seed = 1; seed <= 8; seed++) {
  const g = TC.newGame({ mode: 'alone' }, seed), p = g.players[0], ref = reference(TC.rng(seed)), r = TC.rng(seed + 999), acts = ['left', 'right', 'rotate', 'down', 'drop'];
  let same = true, todo = [], v = -1;
  for (let i = 0; i < 40000 && !g.over && same; i++) {
    const now = [];
    if (seed % 2) { if (r() < 0.15) now.push(acts[Math.floor(r() * 5)]); } // odd seeds: random keys
    else if (p.cur) { // even seeds: play well, so that rows really clear
      if (p.pieces !== v) { v = p.pieces; const b = TC.plan(g, p); todo = { b, wait: 0 }; }
      const d = TC.wrap(todo.b.seg - p.cur.seg + 16, 32) - 16;
      if (todo.b.rot > 0) { if (p.cur.row <= 14) { now.push('rotate'); todo.b.rot--; } else now.push('down'); } else if (d) now.push(d > 0 ? 'right' : 'left'); else now.push('drop');
    }
    for (const a of now) { TC.press(g, 0, a); ref.act(a); }
    TC.step(g, 1 / 60); ref.step(1 / 60); steps++;
    if (i % 30 === 0 || now.length) same = p.score === ref.p.score && p.lines === ref.p.lines && p.level === ref.p.level && p.dropInt === ref.p.dropInt && p.over === ref.p.over && p.nextQ[0] === ref.p.nextT && JSON.stringify(p.grid) === JSON.stringify(ref.p.grid) && JSON.stringify(p.cur && [p.cur.row, p.cur.seg, p.cur.cells]) === JSON.stringify(ref.p.cur && [ref.p.cur.row, ref.p.cur.seg, ref.p.cur.cells]);
  }
  totalLines += p.lines;
  check('same game as the rules, seed ' + seed, same && p.over === ref.p.over, `score ${p.score} / ${ref.p.score}`);
}
check('the comparison really cleared rows', totalLines > 100, totalLines);

// --- Presses
{
  const g = TC.newGame({}, 5), [a, b] = g.players; const s = a.cur.seg;
  for (let i = 0; i < 5; i++) { TC.hold(g, 0, 'left', true); TC.hold(g, 0, 'left', false); } // five taps shorter than a step
  check('taps wait in the queue', a.cur.seg === s && a.q.length === 5);
  TC.step(g); check('no tap is lost', TC.wrap(s - a.cur.seg, 32) === 5, a.cur.seg);
  const s1 = a.cur.seg, s2 = b.cur.seg;
  TC.hold(g, 0, 'left', true); TC.hold(g, 1, 'right', true);
  for (let i = 0; i < 30; i++) TC.step(g); // half a second
  const da = TC.wrap(s1 - a.cur.seg, 32), db = TC.wrap(b.cur.seg - s2, 32);
  check('both players can hold a key at the same time', da === db && da >= 5 && da <= 7, da + ' ' + db);
  TC.hold(g, 0, 'right', true); const s3 = a.cur.seg; for (let i = 0; i < 30; i++) TC.step(g);
  check('the last direction wins', TC.wrap(a.cur.seg - s3 + 16, 32) - 16 > 3);
  TC.releaseAll(g); const s4 = a.cur.seg; for (let i = 0; i < 30; i++) TC.step(g); check('release stops it', a.cur.seg === s4);
  const pc = a.pieces; TC.hold(g, 0, 'drop', true); for (let i = 0; i < 120; i++) TC.step(g); check('a held drop key drops one piece', a.pieces === pc + 1, a.pieces - pc);
}
// --- Ring wrap, turns, the ceiling
{
  const g = TC.newGame({ mode: 'alone' }, 2), p = g.players[0]; const s = p.cur.seg; for (let i = 0; i < 32; i++) TC.move(g, p, 0, 1); check('once round the ring', p.cur.seg === s);
  for (const P of TC.PIECES) { let c = P.c; for (let i = 0; i < 4; i++) c = TC.turned(c); const k = c => c.map(String).sort().join('|'); check('four turns, ' + P.n, k(c) === k(P.c)); }
  for (let i = 0; i < 400 && !g.over; i++) { TC.hardDrop(g, p); TC.step(g); } check('a full ring ends the game', g.over && g.result.why === 'full' && g.result.full === 0);
}
// --- Rule sets
const nearlyFull = (g, p, rows) => { for (let r = 0; r < rows; r++) p.grid[r] = p.grid[r].map((_, s) => s < 4 ? 0 : 1); };
const dropBar = (g, p) => { p.cur = { cells: TC.PIECES[0].c.map(c => [...c]), k: 0, row: 16, seg: 0 }; TC.hardDrop(g, p); };
{
  const g = TC.newGame({ rules: 'rubble' }, 3), [a, b] = g.players; nearlyFull(g, a, 2); dropBar(g, a); for (let i = 0; i < 40; i++) TC.step(g);
  check('a cleared row pays 100', a.score >= 100 && a.lines === 1); check('and is on its way to the other ring', b.pending === 1);
  TC.hardDrop(g, b); check('rubble row with one opening', b.grid[0].filter(c => c === TC.RUBBLE).length === 28 && b.pending === 0);
  b.grid = b.grid.map(r => r.map((_, i) => i ? 1 : 0)); b.pending = 2; TC.spawn(g, b); check('rubble under a full ring buries it', b.over);
  TC.step(g); check('and the other one wins', g.over && g.result.winner === 0 && g.result.full === 1);
}
{
  const g = TC.newGame({ rules: 'race', target: 1 }, 3), b = g.players[1]; nearlyFull(g, b, 1); dropBar(g, b); for (let i = 0; i < 40; i++) TC.step(g);
  check('race: first to the target', g.over && g.result.why === 'race' && g.result.winner === 1);
  const h = TC.newGame({ rules: 'clock', minutes: 1 }, 3); h.players[0].score = 5; for (let i = 0; i < 3650 && !h.over; i++) TC.step(h); check('clock: points decide', h.over && h.result.why === 'clock' && Math.abs(h.time - 60) < 0.1 && h.result.winner === 0);
}
{
  const g = TC.newGame({ start1: 4, speed: 'frantic' }, 3); check('start level and speed', g.players[0].level === 4 && Math.abs(g.players[0].dropInt - 0.38) < 1e-9 && g.players[1].level === 1);
  const h = TC.newGame({ same: true, next: 3 }, 8); check('same pieces for both', h.players[0].nextQ.join() === h.players[1].nextQ.join() && h.players[0].cur.seg === h.players[1].cur.seg && h.players[0].nextQ.length === 3);
  const b = TC.newGame({ order: 'bag', mode: 'alone' }, 4), p = b.players[0], seen = []; for (let i = 0; i < 14; i++) { seen.push(p.cur.k); TC.spawn(b, p); } check('a bag holds every shape once', new Set(seen.slice(0, 7)).size === 7 && new Set(seen.slice(7)).size === 7, seen);
  for (const segs of ['16', '20', '24', '32']) { const q = TC.newGame({ segs, mode: 'watch', skill: 'sharp' }, 6); for (let i = 0; i < 6000; i++) TC.step(q); check('ring of ' + segs, q.players[0].grid[0].length === +segs && q.players[0].lines > 0, q.players[0].lines); }
}
// --- Computer player
{
  const run = (skill, seed, sec) => { const g = TC.newGame({ mode: 'watch', skill }, seed); for (let i = 0; i < sec * 60 && !g.over; i++) TC.step(g); return g; };
  const s = run('sharp', 11, 240), f = run('fair', 11, 240), z = run('sleepy', 11, 240);
  console.log('computer, 4 minutes: lines', [s, f, z].map(g => g.players.map(p => p.lines).join('+')).join('  '), ' pieces', [s, f, z].map(g => g.players[0].pieces).join(' '));
  check('sharp plays on and clears rows', !s.over && s.players[0].lines > 20); check('fair clears rows', f.players[0].lines + f.players[1].lines > 3); check('the skills differ', s.players[0].pieces > f.players[0].pieces && f.players[0].pieces > z.players[0].pieces);
  const g = TC.newGame({ mode: 'computer' }, 2), t = performance.now(); for (let i = 0; i < 100; i++) TC.plan(g, g.players[1]); console.log('one decision', ((performance.now() - t) / 100).toFixed(2), 'ms');
  TC.press(g, 1, 'drop'); check('keys do not reach the computer', g.players[1].q.length === 0);
}
// --- Settings
{
  const d = TC.defaults(); check('defaults give an empty link', TC.toQuery(d) === '');
  const s = { ...d, mode: 'computer', place: 'orbit', lampY: 7.5, marks: true, map: false, segs: '20' };
  check('link round trip', JSON.stringify(TC.cleanSettings(TC.fromQuery(TC.toQuery(s)))) === JSON.stringify(s), TC.toQuery(s));
  check('nonsense is refused', TC.cleanValue('lampY', 'abc') === 5 && TC.cleanValue('lampY', 999) === 20 && TC.cleanValue('place', 'moon') === 'hall' && TC.cleanSettings({ __proto__: 1, evil: 2 }).evil === undefined && TC.cleanSettings(null).mode === 'two');
}
console.log(`${n - bad} of ${n} checks passed, ${steps} steps compared, ${totalLines} rows cleared in the comparison`);
process.exit(bad ? 1 : 0);
