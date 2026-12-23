// Tests for the kitchen (rules, days, scores, settings) and the painter. Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); if (!m) throw new Error(id + ' not found'); return m[1]; };
const { Burger: B, Show, Art } = new Function(`${block('shared-code')}\n${block('art-code')}; return { Burger, Show, Art };`)();
let n = 0, bad = 0;
const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL', what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const fresh = (o = {}) => new B.Game(Object.assign({ mode: 'arcade', seed: 5 }, o));
const put = (g, key, dx = 0) => { g.items = [{ key, x: g.plateX - 20 + dx, y: g.zone - 2.2, speed: 0.5, wobble: 0, ws: 0 }]; g.spawnT = 0; };
const wrongKey = g => [...B.CLASSIC, 'top_bun', 'bottom_bun'].find(k => k !== g.need);

{ // arcade: recipe, points, levels
  const g = fresh();
  eq([g.recipe[0], g.recipe.at(-1), g.recipe.length], ['bottom_bun', 'top_bun', 5], 'level 1 has three fillings between the buns');
  ok(new Set(g.recipe).size === 5 && g.recipe.slice(1, -1).every(k => B.CLASSIC.includes(k)), 'five classic fillings, none twice');
  let score = 0; const len = g.recipe.length;
  for (let i = 0; i < len; i++) { put(g, g.need); g.tick(); score += 10 * (i + 1); if (i < len - 1) eq(g.score, score, 'combo points, catch ' + i); }
  eq(g.score, score + 150, 'a finished burger is worth 100 + 50 times the level'); eq([g.burgers, g.made, g.level], [1, 1, 1], 'one of three');
  for (let i = 0; i < 29; i++) { g.items = []; g.spawnT = 0; g.tick(); } ok(g.idx === len, 'the finished burger rests half a second'); g.tick(); eq(g.idx, 0, 'then the next order comes');
  for (let k = 0; k < 2; k++) { while (g.idx < g.recipe.length) { put(g, g.need); g.tick(); } while (g.wait) { g.items = []; g.spawnT = 0; g.tick(); } }
  eq([g.level, g.burgers, g.total, g.recipe.length], [2, 0, 5, 6], 'after three burgers level 2 wants five, one layer taller');
  g.level = 9; g.order(); eq(g.recipe.length, 7, 'never more than five fillings in the classic kitchen');
}
{ // complaints
  const g = fresh(); put(g, g.need); g.tick(); eq(g.combo, 1, 'combo 1');
  put(g, wrongKey(g)); g.tick(); eq([g.lives, g.combo, g.idx], [2, 0, 1], 'a wrong catch costs a life and the combo, not the burger');
  put(g, wrongKey(g), 26); g.tick(); eq(g.lives, 2, 'beside the plate is no catch'); put(g, wrongKey(g), 24); g.tick(); eq(g.lives, 1, 'the edge of the plate is');
  put(g, wrongKey(g)); g.tick(); eq([g.lives, g.phase], [0, 'over'], 'three complaints end it'); ok(g.events.some(e => e.type === 'over' && e.why === 'wrong'), 'and it says why'); const t = g.t; g.tick(); eq(g.t, t, 'nothing moves after that');
}
{ // dropping what is needed
  const g = fresh(); g.combo = 4; g.items = [{ key: g.need, x: 0, y: 209.8, speed: 1, wobble: 0, ws: 0 }]; g.plateX = 280; g.spawnT = 0; g.tick(); eq([g.combo, g.lives, g.mess.length], [0, 3, 1], 'a drop ends the combo, costs no life and lies on the floor');
  g.combo = 4; g.items = [{ key: wrongKey(g), x: 0, y: 209.8, speed: 1, wobble: 0, ws: 0 }]; g.tick(); eq([g.combo, g.mess.length], [4, 1], 'other things may fall');
}
{ // deliveries: how often and how fast
  const g = fresh(); let first = 0; while (!g.items.length) { g.tick(); first++; } eq(first, 90, 'first delivery after 90 ticks'); eq(g.interval, 82, 'then every 82 at level 1');
  ok(g.items[0].speed >= 0.65 && g.items[0].speed <= 0.95, 'speed at level 1'); g.level = 20; g.items = []; g.spawnT = g.interval; g.tick(); eq(g.interval, 30, 'never faster than every 30'); ok(g.items[0].x >= 20 && g.items[0].x <= 280, 'inside the kitchen');
  let need = 0; for (let i = 0; i < 4000; i++) { g.items = []; g.spawn(); need += g.items[0].key === g.need; } ok(Math.abs(need / 4000 - (0.5 + 0.5 / 7)) < 0.03, 'about 57 % are the needed one: ' + need / 4000);
}
{ // the plate
  const g = fresh(); g.tick({ right: true }); eq(g.plateX, 163, 'a key moves it three pixels'); g.tick({ target: 60 }); ok(Math.abs(g.plateX - (163 - 103 * 0.15)) < 1e-9, 'a pointer pulls it'); const x = g.plateX; g.tick({ right: true }); g.tick({ right: true }); eq(g.plateX, x + 6, 'a key lets go of the pointer'); for (let i = 0; i < 200; i++) g.tick({ left: true }); eq(g.plateX, 25, 'it stops at the wall');
}
{ // same seed, same game
  const play = seed => { const g = fresh({ seed }); for (let i = 0; i < 6000; i++) g.tick(B.bot(g)); return [g.score, g.level, g.lives, g.items.length]; }; eq(play(11), play(11), 'a seed repeats'); ok(JSON.stringify(play(11)) !== JSON.stringify(play(12)), 'another seed does not');
}
{ // the working week
  const g = fresh({ mode: 'week', seed: 2 }); eq([g.spec.name, g.dayN, g.recipe.length], ['MONDAY', 4, 4], 'Monday');
  const who = g.queue[0]; const secs = who.secs; let t = 0; while (g.queue[0] === who && t < 1e5) { g.items = []; g.spawnT = 0; g.tick(); t++; } ok(Math.abs(t / 60 - secs) < 0.1, 'patience lasts what it says: ' + secs.toFixed(1)); eq([g.lives, g.log.walked, g.dayDone], [2, 1, 1], 'then he leaves, and that is a complaint');
  let days = 0, best = 0; for (let s = 1; s < 9; s++) { const w = fresh({ mode: 'week', seed: s, kitchen: { lives: 9 } }); let i = 0; while (w.phase !== 'over' && w.day < 9 && i++ < 2e5) { w.tick(B.bot(w)); if (w.phase === 'dayend') { days++; ok(w.log.served + w.log.walked === w.dayN, 'everybody is served or gone, ' + w.spec.name); eq(w.log.total, w.score - w.log.start, 'takings'); ok(w.log.verdict.length > 9, 'a verdict'); w.nextDay(); } } best = Math.max(best, w.day); } ok(days > 20 && best >= 8, `the robot cook gets through a week (${days} days, day ${best})`);
  eq([B.dayOf(8).name, B.weekOf(8), B.weekOf(7)], ['MONDAY', 2, 1], 'after Sunday comes Monday');
  ok(B.DAYS.every((d, i) => { const w = fresh({ mode: 'week', day: i + 1 }); return w.queue.length >= 3 && w.recipe.length >= 4; }), 'every day opens');
}
{ // the inspector and the rat
  const visit = (mess, bell) => { const g = fresh({ mode: 'week', day: 2, seed: 3, kitchen: { patience: 100000 } }); g.dayDone = 2; let looks = 0, end = null; for (let i = 0; i < 1500; i++) { g.items = []; g.spawnT = 0; if (mess && g.visit && g.visit.t === B.COMING + 100) g.mess.push({ key: 'patty', x: 200, t: 0 }, { key: 'patty', x: 150, t: 0 }); if (mess === 'once') { if (g.visit && g.visit.t === B.COMING + 140) g.mess = []; } else if (mess && i % 60 === 0 && g.visit) for (const m of g.mess) m.x = 200; g.tick({ bell: bell && g.rat.out }); for (const e of g.events.splice(0)) { if (e.type === 'look') looks++; if (e.type === 'verdict') end = e; } } return { looks, end, g }; };
  const clean = visit(false); eq([clean.looks, clean.end.found, clean.end.bonus, clean.g.score], [3, 0, 250, 250], 'a clean kitchen earns 250'); const dirty = visit(true); ok(dirty.end.found > 0 && dirty.end.fine >= 0 && dirty.end.bonus === 0, 'dirt is found'); eq(dirty.g.score, 0, 'a fine never goes below nothing');
  const g = fresh({ mode: 'week', day: 1 }); g.mess.push({ key: 'patty', x: 160, t: 0 }); let i = 0; while (g.mess.length && i++ < 2000) { g.items = []; g.spawnT = 0; g.tick(); } ok(i < 700 && g.events.some(e => e.type === 'eaten'), 'Gerald eats what is on the floor');
  g.mess.push({ key: 'patty', x: 20, t: 0 }); for (let k = 0; k < 90; k++) { g.items = []; g.spawnT = 0; g.tick(); } ok(g.rat.out, 'he comes out'); g.tick({ bell: true }); for (let k = 0; k < 90; k++) { g.items = []; g.spawnT = 0; g.tick(); } ok(!g.rat.out && g.mess.length === 1, 'the bell sends him home, hungry');
}
{ // customers and the night shift
  for (let s = 0; s < 300; s++) { const g = fresh({ mode: 'week', day: 7, seed: s }); g.queue[0] = g.guest('cow'); g.order(); if (g.recipe.some(k => ['patty', 'bacon', 'cheese'].includes(k)) || !g.recipe.includes('tofu')) { ok(false, 'the cow does not eat her family'); break; } } ok(true, 'cow');
  const g = fresh({ mode: 'zen' }); put(g, wrongKey(g)); g.tick(); eq([g.lives, g.phase], [3, 'play'], 'no complaints at night'); for (let i = 0; i < 20000; i++) g.tick(B.bot(g)); ok(g.made > 5 && g.phase === 'play', 'burgers are made at night');
  const c = fresh({ mode: 'week', day: 7, seed: 4 }); while (c.phase === 'play' && c.dayDone < c.dayN - 1) { c.queue[0].patience = 1; put(c, c.need || 'patty'); if (!c.need) c.items = []; c.tick(); } eq(c.queue[0].type, 'critic', 'the last guest on Sunday is the critic');
}
{ // settings
  const d = B.defaults(); eq(B.parseSettings(null), d, 'nothing saved'); eq(B.parseSettings('rubbish{'), d, 'rubbish saved'); const s = B.parseSettings('{"fall":9999,"plate":"x","palette":"amber","ghost":"no","unknown":1}'); eq([s.fall, s.plate, s.palette, s.ghost, 'unknown' in s], [200, 50, 'amber', true, false], 'values are cleaned');
  for (const k in B.F) ok(B.clean(k, B.F[k].def) === B.F[k].def, 'default is valid: ' + k); for (const k in B.KITCHENS) { const q = B.change(B.defaults(), 'kitchen', k); eq(B.matching(B.KITCHENS, q), k, 'kitchen ' + k); for (const v in B.KITCHENS[k]) eq(B.clean(v, B.KITCHENS[k][v]), B.KITCHENS[k][v], 'kitchen value ' + k + ' ' + v); } for (const k in B.TUBES) eq(B.matching(B.TUBES, B.change(B.defaults(), 'tube', k)), k, 'screen ' + k);
  const q = B.change(B.defaults(), 'fall', 150); eq(q.kitchen, 'own', 'a changed kitchen is your own'); eq(B.change(q, 'fall', 100).kitchen, 'cook', 'and changed back it is the cook\u2019s'); const r = B.rng(3); for (let i = 0; i < 50; i++) { const x = B.surprise(B.defaults(), r); for (const k in x) ok(B.clean(k, x[k]) === x[k], 'surprise ' + k); eq(x.kitchen, 'cook', 'a surprise leaves the rules alone'); }
  eq(['fall', 'rate', 'help', 'plate', 'lives', 'layers'].map(k => d[k]), [100, 100, 50, 50, 3, 5], 'the cook\u2019s kitchen is the standard game');
}
{ // options reach the kitchen
  const sp = k => { const g = fresh({ kitchen: k }); let s = 0; for (let i = 0; i < 500; i++) { g.items = []; g.spawn(); s += g.items[0].speed; } return s / 500; }; ok(Math.abs(sp({ fall: 200 }) / sp({}) - 2) < 0.05, 'falling speed'); const g = fresh({ kitchen: { rate: 200, plate: 80, menu: 'all', layers: 9 } }); g.spawnT = 90; g.tick(); eq(g.interval, 41, 'deliveries'); put(g, wrongKey(g), 38); g.tick(); eq(g.lives, 2, 'a wide plate catches more'); g.level = 9; g.order(); eq(g.recipe.length, 11, 'tall burgers'); ok(g.larder().length === 13, 'full larder');
}
{ // the table
  const t = B.parseTables(null, 2600); eq(t.arcade[2].name + t.arcade[2].score, 'YOU2600', 'an old high score finds its place'); ok(B.ranks(t.arcade, 101) && !B.ranks(t.arcade, 0), 'who gets in'); const e = { name: B.cleanName('  m\u00f8 v<b> 12345678 '), score: 999999, at: 9, kitchen: 'chef' }; eq(e.name, 'M VB 12345', 'names are cleaned'); eq(B.cleanName(''), 'NOBODY', 'no name'); eq(B.insertScore(t.arcade, e), 0, 'first place'); eq(t.arcade.length, 8, 'eight places'); const u = B.parseTables(B.saveTables(t), 0); eq(u.arcade[0], e, 'saved and read back'); eq(u.arcade.map(x => x.score), t.arcade.map(x => x.score), 'same table'); eq(B.insertScore(t.arcade, { score: 1 }), -1, 'too low');
  ok(B.parseTables('{"arcade":[{"score":"x"},null,{"score":-5}]}', 0).arcade.length === 7, 'rubbish in the table is dropped');
}
{ // letters and texts
  const all = new Set(); const add = s => [...s].forEach(c => all.add(c)); Object.values(B.ING).forEach(add); Object.values(B.FOLK).forEach(f => f.lines.forEach(add)); Object.values(B.SAY).flat().forEach(add); B.DAYS.forEach(d => add(d.name + d.note)); add(Show.SCROLL);
  for (const c of all) ok(B.G8[c] && B.small[c], 'letter ' + c); for (const c in B.G8) ok(B.G8[c].length === 14 || B.G8[c].length === 16 || c === ',', 'glyph size ' + c + B.G8[c].length); for (const f of Object.values(B.FOLK)) for (const l of f.lines) ok(B.wrap(l, 98).length <= 4, 'fits the balloon: ' + l); for (const k in B.ING) ok(B.width5(B.ING[k]) <= 50, 'fits the ticket: ' + k); eq(B.wrap('AB CD EF', 24), ['AB CD', 'EF'], 'wrapping');
}
{ // colours: 16 of them, ramps go from dark to light
  for (const p of ['vivid', 'worn', 'muted', 'green', 'amber', 'paper']) { const c = B.palette(p); ok(c.length === 16 && c.flat().every(v => v >= 0 && v <= 255 && Number.isInteger(v)), 'palette ' + p); } for (const m of ['fine', 'wide', 'lines', 'none']) { const t = B.mixTable(m); ok(t.every(c => c < 16), 'only 16 colours, ' + m); for (const k in B.RAMPS) { const r = B.RAMP[k] * 1024; ok(t[r] === B.RAMPS[k][0] && t[r + 63 * 16] === B.RAMPS[k].at(-1), 'ends of ' + k + ' ' + m); } }
}
{ // the painter draws every screen
  for (const k in B.ING) for (const w of [40, 148]) { const s = Art.food(k, w); let q = 0; for (const r of s.r) q += r !== 255; ok(q > w * 3 * (w > 60 ? 3 : 1), `${k} is visible at ${w}: ${q}`); } ok(Object.keys(B.FOLK).concat('inspector').every(k => Art.person(k).face), 'everybody has a face');
  const s = B.defaults(), base = { s, tables: B.house(), table: 'arcade', menu: { at: 0, items: [{ label: 'ARCADE', note: 'X' }] }, high: 1, fresh: ['egg'], st: 3 }, seen = {};
  for (const screen of ['title', 'day', 'play', 'receipt', 'over', 'scores']) { const g = fresh({ mode: screen === 'title' ? 'arcade' : 'week', day: 2 }), v = Object.assign({ screen, g }, base); g.log && Object.assign(g.log, { total: 5, verdict: 'X' }); Show.reset(); for (let i = 0; i < 90; i++) { g.tick(B.bot(g)); for (const e of g.events.splice(0)) Show.react(e, g, s); Show.step(v); } const fb = Show.draw(v), used = new Set(fb); ok(used.size >= 9 && Math.max(...used) < 16, `${screen} uses ${used.size} colours`); let h = 0; for (const c of fb) h = (h * 31 + c) >>> 0; seen[screen] = h; } eq(new Set(Object.values(seen)).size, 6, 'six different pictures');
}
console.log(bad ? `${bad} of ${n} checks failed` : `${n} checks passed`);
process.exit(bad ? 1 : 0);
