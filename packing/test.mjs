// node packing/test.mjs  -- takes the shared-code block out of the page and checks it.
import fs from 'fs';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const names = ['SHAPES', 'makeRng', 'gaussOf', 'Pile', 'strictBox', 'enclosing', 'Annealer', 'Squeezer', 'KNOWN_SQUARE', 'KNOWN_LIST', 'bestKnown', 'contactsOf', 'pressed', 'Crew', 'stepsForSpeed', 'fringeColours', 'stressAt', 'packBits', 'unpackBits', 'svgOf', 'readLayout', 'matchPieces', 'squareCorners', 'satPenetration', 'computeEnergy', 'runTests'];
const L = new Function(`${code}\nreturn { ${names.join(', ')} };`)();
const FOUND = new Function(`${html.match(/const FOUND = \{[\s\S]*?\n\};/)[0]}\nreturn FOUND;`)();
const START = new Function(`${html.match(/const START = \{[\s\S]*?\n\};/)[0]}\nreturn START;`)();
let good = 0, bad = 0;
const ok = (c, msg) => { if (c) { good++; if (process.argv.includes('-v')) console.log('ok   ' + msg); } else { bad++; console.log('FAIL ' + msg); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const part = s => console.log(s);

part('The overlap measure');
L.runTests((c, msg) => ok(c, msg));
{
  const r = L.makeRng(3); let worst = 0, worstMove = 0;
  for (let k = 0; k < 60; k++) {
    const n = 2 + Math.floor(r() * 12), w = 2 + r() * 4, h = 2 + r() * 4, list = Array.from({ length: n }, () => ({ x: r() * w, y: r() * h, theta: r() * 7 - 3 }));
    const P = new L.Pile('square', n, { kind: 'rect', w, h }); P.load(list, { w, h }); worst = Math.max(worst, Math.abs(P.energy() - L.computeEnergy(list, { w, h })));
  }
  ok(worst < 1e-12, `table of overlaps equals the plain computation for 60 random piles (${worst.toExponential(1)})`);
  const A = new L.Annealer({ mode: 'min', shape: 'square', kind: 'square', n: 9, seed: 5 }); for (let i = 0; i < 40000; i++) { A.step(); if (i % 500 === 0) { let e = 0; const P = A.pile; for (let a = 0; a < P.n; a++) { e += P.B[a]; for (let b = a + 1; b < P.n; b++) e += P.P[a * P.cap + b]; } worstMove = Math.max(worstMove, Math.abs(e - L.computeEnergy(P.layout(), P.box))); } }
  ok(worstMove < 1e-12, `and stays equal while 40000 moves are made one piece at a time (${worstMove.toExponential(1)})`);
}
for (const id of ['domino', 'triangle', 'pentagon', 'hexagon']) { // the depth must be the push that just separates two pieces
  const r = L.makeRng(9), S = L.SHAPES[id], o = {}; let hits = 0, wrong = 0;
  for (let k = 0; k < 400; k++) { const P = new L.Pile(id, 2, { kind: 'rect', w: 99, h: 99 }), list = [{ x: 9, y: 9, theta: r() * 7 }, { x: 9 + (r() - 0.5) * 3 * S.R, y: 9 + (r() - 0.5) * 3 * S.R, theta: r() * 7 }]; P.load(list); const d = P.depth(0, 1, o); if (d <= 0) continue; hits++; list[1].x += o.nx * (d + 1e-9); list[1].y += o.ny * (d + 1e-9); P.load(list); if (P.depth(0, 1) > 0) wrong++; list[1].x -= o.nx * 1e-6; list[1].y -= o.ny * 1e-6; P.load(list); if (P.depth(0, 1) <= 0) wrong++; }
  ok(hits > 80 && !wrong, `${id}: pushing by the depth just separates two pieces (${hits} overlaps)`);
}
{ const P = new L.Pile('disc', 2, { kind: 'round', w: 9, h: 9 }); P.load([{ x: 3, y: 3, theta: 0 }, { x: 4.5, y: 3, theta: 0 }]); ok(near(P.depth(0, 1), 0.5), 'discs 1.5 apart overlap by 0.5'); }
for (const id in L.SHAPES) { const S = L.SHAPES[id]; ok(near(S.area, { square: 1, domino: 2, triangle: Math.sqrt(3) / 4, pentagon: 1.720477400588967, hexagon: 1.5 * Math.sqrt(3), disc: Math.PI }[id], 1e-9), `area of one ${S.word}`); }

part('The size of the box');
{
  const g = [0, 1, 2, 3].map(i => ({ x: 0.5 + i % 2, y: 0.5 + (i >> 1), theta: 0 })); let b = L.strictBox('square', 'square', g); ok(near(b.w, 2) && near(b.h, 2), 'four squares in a grid need side 2');
  b = L.strictBox('square', 'round', g); ok(near(b.w, 2 * Math.SQRT2, 1e-9), 'and a round box of diameter 2 * sqrt 2');
  b = L.strictBox('square', 'square', [{ x: 5, y: 7, theta: Math.PI / 4 }]); ok(near(b.w, Math.SQRT2) && near(b.list[0].x, Math.SQRT1_2), 'one square on its corner needs sqrt 2, and the pile is moved to the corner of the box');
  b = L.strictBox('square', 'rect', [{ x: 0, y: 0, theta: 0 }, { x: 1, y: 0, theta: 0 }, { x: 2, y: 0, theta: 0 }]); ok(near(b.w, 3) && near(b.h, 1), 'three in a row: 3 by 1');
  b = L.strictBox('square', 'square', [{ x: 0.5, y: 0.5, theta: 0 }, { x: 1.4, y: 0.5, theta: 0 }]); ok(b.w >= 2 - 1e-12 && L.computeEnergy(b.list, { w: b.w, h: b.h }) < 1e-22, 'overlapping pieces are spread until they do not overlap, and the box grows');
  b = L.strictBox('disc', 'round', [{ x: 0, y: 0, theta: 0 }, { x: 2, y: 0, theta: 0 }]); ok(near(b.w, 4, 1e-9), 'two discs need diameter 4');
  ok(!isFinite(L.strictBox('square', 'square', [{ x: 1, y: 1, theta: 0 }, { x: 1, y: 1, theta: 0 }]).w), 'two pieces on the same spot have no honest size');
}

part('Method 1: simulated annealing');
{ // the same algorithm written out plainly, everything computed from nothing, fed with the same random numbers, compared after every single step
  const E = (s, w) => L.computeEnergy(s, { w, h: w });
  for (const [n, seed] of [[5, 1], [11, 2]]) {
    const src = L.makeRng(seed), tape = []; let at = 0; const rng = () => { if (at === tape.length) tape.push(src()); return tape[at++]; };
    const A = new L.Annealer({ mode: 'min', shape: 'square', kind: 'square', n, rng }), N = 40000; let stuck = 0, wrong = 0, ties = 0, kept = 0;
    ok(near(A.pile.box.w, Math.ceil(Math.sqrt(n)) + 0.3), `${n} squares start in a box of side ${Math.ceil(Math.sqrt(n)) + 0.3}`);
    for (let it = 1; it <= N; it++) {
      let w = A.pile.box.w, T = A.T, best = A.best, tie = false; const s = A.pile.layout(), was = at; stuck = A.stuck; A.step(); const after = at; at = was; const R = rng, g = () => { const u = 1 - R(), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }, pick = () => (R() * n) | 0;
      const e0 = E(s, w), old = s.map(q => ({ ...q })), r = R();
      if (r < 0.45) { const i = pick(), k = r < 0.3 ? 0.1 : 0.5; s[i].x += g() * k; s[i].y += g() * k; } else if (r < 0.65) { const i = pick(); s[i].theta += g() * 0.1; } else if (r < 0.75) { const i = pick(); s[i].theta = R() * Math.PI / 2; }
      else if (r < 0.9) { const i = pick(); let j = pick(); while (j === i) j = pick(); [s[i].x, s[j].x] = [s[j].x, s[i].x]; [s[i].y, s[j].y] = [s[j].y, s[i].y]; } else { const i = pick(); s[i].x = R() * w; s[i].y = R() * w; s[i].theta = R() * Math.PI / 2; }
      const dE = E(s, w) - e0; if (Math.abs(dE) < 1e-13) tie = true; if (dE > 0 && R() >= Math.exp(-dE / Math.max(T, 1e-4))) s.forEach((q, i) => Object.assign(q, old[i])); else kept++;
      T = Math.max(1e-4, T * 0.9995); if (it % 20000 === 0 && T < 0.3) T = 0.3;
      const e = E(s, w); if (Math.abs(e - 1e-9) < 1e-13) tie = true; if (e <= 1e-9) { if (!best || w * w < best.area) stuck = it; w *= 0.998; stuck = it; } else if (best && it - stuck > 10000) { w = best.w; s.forEach((q, i) => Object.assign(q, best.squares[i])); T = Math.max(T, 0.05); }
      const P = A.pile, same = near(P.box.w, w, 1e-12) && near(A.T, T, 1e-15) && s.every((q, i) => near(q.x, P.x[i], 1e-12) && near(q.y, P.y[i], 1e-12) && near(q.theta, P.t[i], 1e-12)); if (tie) ties++; else if (!same) wrong++; at = after;
    }
    ok(!wrong && kept > 1000, `${n} squares: each of ${N} steps does what the plainly written version does (${kept} changes kept, ${ties} ties of rounding left out, ${wrong} wrong)`);
  }
}
{ const a = new L.Annealer({ mode: 'min', shape: 'square', kind: 'square', n: 5, seed: 1 }); for (let i = 0; i < 300000; i++) a.step(); ok(a.best && a.best.w < 3 && a.best.w > 2.7071, `five squares get below the plain grid (${a.best.w.toFixed(4)})`); ok(L.computeEnergy(a.best.squares, a.best) <= 1e-9, 'and its best layout is valid'); }
{ const a = new L.Annealer({ mode: 'max', shape: 'square', kind: 'rect', w: 3.4, h: 2.4, seed: 2 }); for (let i = 0; i < 200000; i++) a.step(); ok(a.best && a.best.n >= 5 && a.best.n <= 8, `most squares in 3.4 by 2.4: ${a.best && a.best.n}`); }

part('Method 2: shuffle and squeeze');
{ // slope against finite differences
  let worst = 0; for (const [shape, kind] of [['square', 'square'], ['triangle', 'round'], ['hexagon', 'rect'], ['disc', 'round'], ['domino', 'square']]) { const q = new L.Squeezer({ mode: 'min', shape, kind, n: 6, seed: 4 }); q.pile.box.w *= 0.8; q.pile.box.h *= 0.8; const z = q.pack(), g = new Float64Array(z.length), t = new Float64Array(z.length); q.fg(z, g, 0.01); for (let i = 0; i < z.length; i++) { const h = 1e-6, a = z[i]; z[i] = a + h; const e1 = q.fg(z, t, 0.01); z[i] = a - h; const e0 = q.fg(z, t, 0.01); z[i] = a; worst = Math.max(worst, Math.abs((e1 - e0) / (2 * h) - g[i])); } }
  ok(worst < 1e-5, `the slope of the energy is right for five kinds of pile (${worst.toExponential(1)})`);
}
const search = (o, goal, ms) => { let best = null; for (let s = 0; s < 4; s++) { const q = new L.Squeezer({ mode: 'min', ...o, seed: o.seed + s }), t = Date.now(); while (Date.now() - t < ms && !(q.best && q.best.w <= goal)) q.step(); if (!best || q.best.w < best.w) best = q.best; if (best.w <= goal) break; } return best; };
for (const [shape, kind, n, ms] of [['square', 'square', 5, 4e3], ['square', 'square', 10, 6e3], ['square', 'square', 11, 12e3], ['square', 'round', 5, 6e3], ['triangle', 'square', 5, 8e3], ['disc', 'square', 7, 8e3], ['disc', 'round', 7, 8e3], ['hexagon', 'square', 7, 10e3], ['pentagon', 'square', 4, 8e3]]) {
  const k = L.bestKnown(shape, kind, n), tol = Math.max(1e-5, 2 * 10 ** -k.digits + 1e-6), b = search({ shape, kind, n, seed: 7 }, k.size + tol, ms); ok(b.w <= k.size + tol && b.w > k.size - 1e-5, `${n} ${L.SHAPES[shape].words}, ${kind} box: ${b.w.toFixed(6)} (best known ${k.size})`);
  const P = new L.Pile(shape, n, { kind, w: b.w, h: b.h }); P.load(b.squares, b); ok(P.energy() < 1e-22, '  and nothing overlaps');
}
{ const run = () => { const q = new L.Squeezer({ mode: 'min', shape: 'square', kind: 'square', n: 11, seed: 42 }); for (let i = 0; i < 30; i++) q.step(); return JSON.stringify(q.best); }; ok(run() === run(), 'the same seed gives the same result'); }
{ const q = new L.Squeezer({ mode: 'max', shape: 'square', kind: 'square', w: 2.71, h: 2.71, seed: 1 }); for (let i = 0; i < 400 && !(q.best && q.best.n === 5); i++) q.step(); ok(q.best.n === 5 && L.computeEnergy(q.best.squares, q.best) < 1e-9, 'most squares in a box of 2.71: five'); const p = new L.Squeezer({ mode: 'max', shape: 'square', kind: 'square', w: 2.70, h: 2.70, seed: 1 }); for (let i = 0; i < 300; i++) p.step(); ok(p.best.n === 4, 'and in a box of 2.70 only four'); }
for (const n of [10, 28, 40, 65]) { const q = new L.Squeezer({ mode: 'min', shape: 'square', kind: 'square', n, seed: 3 }); q.strip(); const l = q.pile.layout(); ok(l.length === n && l.every(s => isFinite(s.x + s.y + s.theta)), `a start with a strip at 45 degrees has all ${n} pieces`); }

part('A crew');
{ const out = [], c = new L.Crew(m => out.push(m)); let t = 0; c.cmd({ cmd: 'start', id: 1, run: 5, speed: 100, opt: { method: 'squeeze', mode: 'min', shape: 'square', kind: 'square', n: 5, seed: 1 } }); for (let i = 0; i < 40; i++) c.slice(20, () => (t += 5)); const b = out.filter(m => m.type === 'best'); ok(b.length && b.every(m => m.run === 5 && m.id === 1) && b[b.length - 1].best.w < 2.70712, 'reports its results with run and number'); ok(b[0].film && b[0].film.length > 3 && b[0].press, 'with a film of the squeeze and the pressed pile'); ok(b.every((m, i) => !i || m.best.w <= b[i - 1].best.w), 'and only better ones');
  out.length = 0; c.cmd({ cmd: 'idea', squares: b[b.length - 1].best.squares, w: 2.8, h: 2.8, shake: 0, seed: 3, opt: {} }); ok(out[0].type === 'idea' && out[0].best.w < 2.7072, 'squeezes an arrangement made by hand'); }
ok(L.stepsForSpeed(0) === 1 && L.stepsForSpeed(100) === 5000 && L.stepsForSpeed(50) === 71, 'speed 0, 50, 100 is 1, 71, 5000 changes a frame');

part('Pressure and its colours');
{ const b = { squares: L.unpackBits('square', { w: 3.877084, h: 3.877084 }, FOUND['square square 11'][1]), w: 3.877084, h: 3.877084 }, pr = L.pressed('square', 'square', b), P = new L.Pile('square', 11, { kind: 'square', w: pr.w, h: pr.h }); P.load(pr.squares, pr); const c = L.contactsOf(P, 1 / pr.load, 0); let worst = 0;
  for (let i = 0; i < 11; i++) { let x = 0, y = 0; for (const q of c.list) if (q[0] === i) { x += q[3]; y += q[4]; } if (c.load[i] > 0.05) worst = Math.max(worst, Math.hypot(x, y) / c.load[i]); } ok(c.list.length > 20 && worst < 0.01, `forces balance on every piece of the squeezed pile (worst ${(worst * 100).toFixed(1)} % of its load)`);
  ok(c.list.every(q => Math.max(Math.abs(q[1]), Math.abs(q[2])) < 0.52), 'and act on the edges'); }
{ const c = L.fringeColours(512, 6), at = o => { const i = Math.round(o / 6 * 511) * 4; return [c[i], c[i + 1], c[i + 2]]; }; ok(at(0).every(v => v < 1e-9), 'no stress is black'); const y = at(0.72), p = at(1), b = at(1.18); ok(y[0] > y[2] * 1.5 && y[1] > y[2], 'then yellow'); ok(p[1] < p[0] && p[1] < p[2], 'purple after one whole wave'); ok(b[2] > b[0], 'then blue'); }
{ const c = [[0, 0, -0.5, 0, 1, 1], [0, 0, 0.5, 0, -1, 1]]; ok(L.stressAt(c, 0, 0, 0) > L.stressAt(c, 0, 0.4, 0) && L.stressAt(c, 0, 0, -0.45) > L.stressAt(c, 0, 0, 0) && L.stressAt(c, 1, 0, 0) === 0, 'stress is highest under a force, lower beside it, none in another piece'); }

part('Lists of best known sizes');
{ const K = L.KNOWN_SQUARE; ok(K.every((k, i) => !i || k[0] > K[i - 1][0]), 'squares: in order'); let up = true, fits = true; for (let n = 1; n <= 200; n++) { const k = L.bestKnown('square', 'square', n); if (n > 1 && k.size < L.bestKnown('square', 'square', n - 1).size - 1e-9) up = false; if (k.size * k.size < n - 1e-6 || k.size > Math.ceil(Math.sqrt(n)) + 1e-9) fits = false; } ok(up, 'one more square never needs a smaller box'); ok(fits, 'never smaller than the area, never larger than the plain grid'); ok(near(L.bestKnown('square', 'square', 11).size, 3.877084, 1e-6) && !L.bestKnown('square', 'square', 11).proved && L.bestKnown('square', 'square', 10).proved, 'eleven: 3.877084 and not proved; ten: proved'); ok(L.bestKnown('square', 'square', 201) === null && L.bestKnown('square', 'rect', 5) === null, 'no entry where no list is used'); }
for (const key in L.KNOWN_LIST) { const [s, k] = key.split(' '), v = L.KNOWN_LIST[key].v; let fine = true; v.forEach((q, i) => { const A = k === 'round' ? Math.PI * q * q : q * q; if (A < (i + 1) * L.SHAPES[s].area * 0.998 || i && q < v[i - 1] - 1e-9) fine = false; }); ok(fine, `${key}: ${v.length} sizes, growing, and room for the area`); }
{ let n = 0, worst = 0; for (const key in FOUND) { const [s, k, m] = key.split(' '), [w, text] = FOUND[key], a = L.unpackBits(s, { w, h: w }, text), b = L.strictBox(s, k, a), kn = L.bestKnown(s, k, +m); if (a.length !== +m) { ok(false, `${key}: number of pieces`); continue; } n++; const over = b.w - kn.size - Math.max(3e-5, 2 * 10 ** -kn.digits); worst = Math.max(worst, over); if (over > 4e-5) ok(false, `${key}: drawn ${b.w}, listed ${kn.size}`); if (b.w < kn.size - 2e-5) ok(false, `${key}: smaller than the list?`); } ok(n > 60, `${n} stored drawings have the size they are shown for`); }
for (const key in START) { const [s, k, m] = key.split(' '), [w, text] = START[key], b = L.strictBox(s, k, L.unpackBits(s, { w, h: w }, text)), kn = L.bestKnown(s, k, +m), pr = L.pressed(s, k, { squares: b.list, w: b.w, h: b.h }), P = new L.Pile(s, +m, { kind: k, w: pr.w, h: pr.h }); P.load(pr.squares, pr); const load = L.contactsOf(P, 1 / pr.load, 0).load; ok(b.list.length === +m && b.w > kn.size * 1.0005 && b.w < kn.size * 1.01, `the opening layout, ${key}: ${b.w.toFixed(4)}, a little larger than the best known ${kn.size}`); ok(load.every(v => v > 0.05), `  and every piece is under pressure (least ${Math.min(...load).toFixed(2)})`); }
{ const out = [], c = new L.Crew(m => m.type === 'best' && out.push(m)); let slid = 0; for (const seed of [31 * 7919 + 104729, 7919 + 104729, 41 * 7919]) { c.cmd({ cmd: 'start', id: 0, run: 1, speed: 100, opt: { method: 'squeeze', mode: 'min', shape: 'square', kind: 'square', n: 11, seed } }); let t = 0; for (let i = 0; i < 12; i++) c.slice(20, () => (t += 5)); } for (const m of out) { const P = new L.Pile('square', 11, { kind: 'square', w: m.press.w, h: m.press.h }); P.load(m.press.squares, m.press); if (Math.max(...L.contactsOf(P, 1 / m.press.load, 0).load) < 0.05) slid++; } ok(out.length > 5 && slid === 0, `none of ${out.length} reported layouts slides away under the press`); }

part('Links, files, drawings');
{ const r = L.makeRng(8), box = { w: 4.2, h: 5.1 }, a = Array.from({ length: 13 }, () => ({ x: r() * 4.2, y: r() * 5.1, theta: r() * 9 - 4 })), b = L.unpackBits('square', box, L.packBits('square', box, a)); ok(b.length === 13 && b.every((q, i) => near(q.x, a[i].x, 1e-5) && near(q.y, a[i].y, 1e-5) && near(Math.cos(4 * (q.theta - a[i].theta)), 1, 1e-6)), 'a layout survives the trip through a link'); ok(L.unpackBits('square', box, 'a*b') === null, 'nonsense in a link gives nothing'); }
{ const b = { squares: [{ x: 0.5, y: 0.5, theta: 0 }, { x: 1.5, y: 0.5, theta: 0 }], w: 2, h: 2 }, s = L.svgOf('square', 'square', b); ok((s.match(/<polygon/g) || []).length === 2 && s.includes('width="100mm"'), 'the cutting plan has every piece, at 50 mm to the unit'); ok((L.svgOf('disc', 'round', { squares: [{ x: 1, y: 1, theta: 0 }], w: 2, h: 2 }).match(/<circle/g) || []).length === 2, 'and circles for discs'); const t = JSON.stringify({ shape: 'square', box: 'square', width: 2, height: 2, pieces: b.squares }), o = L.readLayout(t); ok(o && o.best.n === 2 && near(o.best.w, 2), 'a saved file is read back'); ok(!L.readLayout('{') && !L.readLayout('{"shape":"cow","box":"square","pieces":[]}') && !L.readLayout(t.replace('0.5', '"x"')), 'and a broken one refused'); }
{ const m = L.matchPieces([0, 1, 2], [0, 0, 0], [2.1, 0.1, 1.1, 9], [0, 0, 0, 0], 3); ok([...m].join() === '2,0,1,-1', 'pieces of a new layout are matched with the nearest old ones'); }

console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
