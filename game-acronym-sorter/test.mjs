// Runs the logic of the page without a browser: words, rules, tables, letters, screens. Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const src = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const names = [...src.matchAll(/^(?:const|let|function|class) ([A-Za-z0-9_$]+)/gm)].map(m => m[1]);
const S = new Function(`${src}; return {${names.join(',')}}`)();
let bad = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { bad++; console.error('FAIL', what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);

// --- words
eq(S.LEVELS.length, 12, 'packs');
for (const lv of S.LEVELS) {
  const cats = lv.cats.map(c => c.cat); eq(new Set(cats).size, 3, lv.name + ' baskets'); ok(S.PLACES[lv.place], lv.name + ' place'); ok(lv.name.length <= 14, lv.name + ' fits its box');
  for (const c of cats) ok(lv.items.filter(i => i.cat === c).length >= 4, `${lv.name}: enough words for ${c}`);
  for (const c of lv.cats) { ok(S.RAMPS[c.key], c.label + ' has colours'); ok(S.width5(c.label) <= 36, c.label + ' fits its label'); }
  for (const i of lv.items) { ok(cats.includes(i.cat) && i.also.every(a => cats.includes(a) && a !== i.cat), i.text + ' basket'); ok(i.points && i.meaning, i.text + ' complete'); ok([...i.text + i.meaning].every(ch => ch === ' ' || S.glyph8[ch]), i.text + ' has letters'); ok(S.width5(`${i.text} = ${i.meaning} \u2192 ${lv.cats.find(c => c.cat === i.cat).label}`) < S.FW, i.text + ' fits the banner'); }
  const seen = new Map(); for (const i of lv.items) { const o = seen.get(i.text); if (o) ok(i.also.includes(o.cat) && o.also.includes(i.cat), `${i.text} twice, so both baskets are right`); seen.set(i.text, i); }
}

// --- rules: reference runs, checked tick by tick against a second, separate copy of the rules
const run = (seed, opt = {}) => {
  const g = new S.Game({ rng: S.mulberry(seed), ...opt }), k = S.mulberry(seed * 7); let L = false, R = false, t = 0;
  for (; t < 30000 && !g.over; t++) { if (seed % 2) { if (t % 23 === 0) { const q = k(); L = q < 0.35; R = q > 0.65; } } else { const m = S.pilot(g, 0.97, k); L = !!m.left; R = !!m.right; } g.tick({ left: L, right: R }); }
  return [t - 1, g.score, g.level, g.bestCombo, g.baskets.map(b => b.sx.toFixed(6)).join()];
};
eq(run(1), [1194,0,1,1,"424.257590,98.770512,257.902834"], 'reference run 1');
eq(run(2), [17189,2928,60,77,"283.974196,444.291944,129.696991"], 'reference run 2');
eq(run(3), [1284,10,1,1,"26.154673,183.325948,360.828434"], 'reference run 3');
eq(run(4), [9903,11302,36,90,"286.361814,447.669531,114.554658"], 'reference run 4');
eq(run(6), [10266,11857,44,74,"30.488334,196.506388,369.441969"], 'reference run 6');
const put = (g, item, basket) => { const b = g.baskets[basket]; g.falling = [{ x: b.sx + b.w / 2 - 25, y: 336 - 28, vy: 1, w: 50, h: 28, also: [], points: 50, text: 'X', meaning: 'x', ...item }]; g.spawnTimer = -1e6; g.events = []; g.tick(); };
{ const g = new S.Game({ rng: S.mulberry(1) }); put(g, { cat: 'laugh' }, 0); eq([g.score, g.combo, g.lives], [50, 1, 5], 'right basket'); put(g, { cat: 'laugh' }, 0); eq(g.score, 150, 'second in a row counts double'); eq(g.baskets[0].w, 106, 'basket shrinks');
  put(g, { cat: 'rude', points: -20 }, 1); eq([g.score, g.combo, g.lives], [130, 0, 4], 'wrong basket'); g.falling = [{ x: 0, y: 500, vy: 1, w: 50, h: 28, also: [], points: 1, cat: 'laugh', text: 'X', meaning: 'x' }]; g.tick(); eq([g.score, g.lives, g.missed], [65, 4, 1], 'a miss halves the score');
  put(g, { cat: 'laugh', also: ['other'] }, 1); eq(g.lives, 4, 'the second right basket'); eq(g.mistakes.length, 2, 'mistakes are kept'); }
{ const g = new S.Game({ rng: S.mulberry(1), mode: 'relaxed' }); g.score = 100; put(g, { cat: 'rude' }, 0); g.falling = [{ x: 0, y: 500, vy: 1, w: 50, h: 28, also: [], cat: 'laugh', text: 'X', meaning: 'x' }]; g.tick(); eq([g.score, g.over, g.level], [100, false, 1], 'relaxed loses nothing'); }
{ const g = new S.Game({ rng: S.mulberry(1), mode: 'tour', pack: 11 }); g.score = 499; put(g, { cat: 'chip' }, 0); eq([g.level, g.pack, g.falling.length], [2, 0, 0], 'the tour moves on, round the end'); }
{ const g = new S.Game({ rng: S.mulberry(1), mode: 'rush' }); for (let i = 0; i < 7300; i++) g.tick(); eq([g.over, g.ticks], [true, 7200], 'two minutes are two minutes'); }
{ const g = new S.Game({ rng: S.mulberry(1), mode: 'endless' }); for (let i = 0; i < 9000; i++) g.tick(); ok(!g.over && g.wrong + g.missed > 8, 'endless goes on'); }
{ const slow = new S.Game({ rng: S.mulberry(1), speed: 0.5 }), fast = new S.Game({ rng: S.mulberry(1), speed: 2 }); for (let i = 0; i < 300; i++) { slow.tick(); fast.tick(); } ok(fast.serial > slow.serial * 3, 'speed'); }
for (const pack of S.LEVELS.keys()) { const g = new S.Game({ pack, rng: S.mulberry(pack + 1) }); for (let i = 0; i < 7200 && !g.over; i++) g.tick(S.pilot(g, 1)); ok(g.right > 40 && g.right > 4 * (g.wrong + g.missed), `${S.LEVELS[pack].name} can be played: ${g.right} right, ${g.wrong + g.missed} not`); }
for (const [diff, belt, rope, size] of [['easy', 2, 3, 1.25], ['hard', 0.5, 0.3, 0.6], ['normal', 2, 0.3, 1.25]]) { const g = new S.Game({ diff, belt, rope, size, mode: 'endless', rng: S.mulberry(4) }), k = S.mulberry(2); for (let i = 0; i < 20000; i++) { g.tick({ left: k() < 0.5, right: k() < 0.5 }); } ok(g.baskets.every(b => b.sx >= 0 && b.sx < S.W && b.w >= 32 && b.w <= 140), `${diff} wagons stay sane`); }

// --- tables
eq(S.table({}, 'classic').length, 6, 'house table'); eq(S.rankOf({}, 'classic', 0), -1, 'nothing is no rank'); eq(S.rankOf({}, 'classic', 99999), 0, 'top'); eq(S.rankOf({}, 'relaxed', 500), -1, 'relaxed has no table');
eq(S.table({ classic: [{ n: 'zzzz', s: '1' }, null, { n: 'abcd', s: 5000.7, d: 'nope' }] }, 'classic')[0], { n: 'ABC', s: 5000, p: 0, d: 'normal', x: false }, 'broken rows are dropped');

// --- letters
{ const glyphs = { A: { w: 8, bits: S.glyph8.A.concat(0, 0).slice(0, 9).map(r => Array.from({ length: 8 }, (_, i) => r >> (7 - i) & 1)) } }, t = S.buildTTF({ name: 'T', cellW: 8, cellH: 9, base: 7, glyphs }); let sum = 0; for (let i = 0; i < t.length; i += 4) sum = (sum + ((t[i] << 24 | t[i + 1] << 16 | t[i + 2] << 8 | t[i + 3]) >>> 0)) >>> 0; eq(sum, 0xB1B0AFBA, 'font checksum'); }
for (const k in S.glyph8) ok(S.glyph8[k].length <= 8 && S.glyph8[k].every(v => v >= 0 && v < 256), 'letter ' + k);

// --- every screen draws, with sixteen colours, and keys lead where they should
const legal = f => f.d.every(v => v < 16), cab = (o = {}, x = {}) => new S.Cabinet({ loading: false, ...o }, { rng: S.mulberry(5), ...x }), go = (c, k, i) => { while (k--) c.tick(i); };
{ const c = cab({ loading: true }); eq(c.screen, 'boot', 'starts by loading'); for (let i = 0; i < 12; i++) { go(c, 28); ok(legal(c.render()), 'loading picture'); } eq(c.screen, 'title', 'then the title'); c.press('x'); eq(c.screen, 'pick', 'any key'); }
{ const c = cab(); go(c, 800); ok(legal(c.render()), 'table on the title'); go(c, 800); eq([c.screen, c.demo], ['play', true], 'plays by itself'); go(c, 600); ok(legal(c.render()), 'demo'); c.press('x'); eq(c.screen, 'pick', 'a key ends the demo'); }
{ const c = cab(); c.press('x'); c.press('ArrowDown'); c.press('ArrowRight'); eq(c.opt.pack, 4, 'arrows'); c.press('ArrowUp'); c.press('ArrowLeft'); c.press('ArrowLeft'); eq(c.opt.pack, 11, 'round the corner'); c.press('e'); eq(c.opt.expert, true, 'expert'); c.press('g'); eq(c.opt.mode, 'tour', 'mode'); c.press('d'); eq(c.opt.diff, 'hard', 'difficulty'); c.press('s'); eq(c.opt.speed, 1.25, 'speed'); ok(legal(c.render()), 'picker'); c.press('3'); eq([c.screen, c.game.pack], ['play', 2], 'digit starts'); c.press('p'); const t = c.game.ticks; go(c, 50); eq(c.game.ticks, t, 'pause'); ok(legal(c.render()), 'pause picture'); c.press('p'); go(c, 5); eq(c.game.ticks, t + 5, 'and on'); c.press('Escape'); eq(c.screen, 'pick', 'escape'); }
{ const c = cab({ explain: 'stop' }); c.press('x'); c.press('1'); go(c, 4000, { left: true }); ok(c.card, 'a card explains a mistake'); ok(legal(c.render()), 'card'); c.press('Enter'); ok(!c.card, 'and goes away'); }
for (const place of Object.keys(S.PLACES)) { const c = cab({ place, symbols: true, big: true, flashes: 'full' }); c.press('x'); c.press('1'); let draws = true; for (let i = 0; i < 40; i++) { go(c, 31, i & 1 ? { left: true } : S.pilot(c.game)); if (c.screen === 'over') break; draws &&= legal(c.render()); } ok(draws, place); }
{ const scores = {}, c = cab({}, { scores }); c.press('x'); c.press('1'); go(c, 400); c.game.score = 5000; c.end(); ok(c.initials && c.rank === 0 && c.hi === 5000, 'a place on the table'); c.press('a'); ok(c.initials[0] === 'A', 'too early to type'); go(c, 60); for (const k of 'xyz') c.press(k); ok(legal(c.render()), 'game over'); c.press('Enter'); eq([c.screen, scores.classic[0].n, scores.classic[0].s, scores.packs[0]], ['table', 'XYZ', 5000, 5000], 'written down'); ok(legal(c.render()), 'hall of fame'); }
{ const c = cab({ size: 1.2 }); c.press('x'); c.press('1'); go(c, 10); c.game.score = 9000; c.end(); ok(!c.initials && c.hi === 0, 'practice settings stay off the table'); }
{ const a = cab({ shift: 7 }), b = cab({ shift: 7 }, { rng: S.mulberry(99) }); for (const c of [a, b]) { c.press('x'); c.press('1'); go(c, 1200); } eq(a.game.falling.map(i => i.text + i.x), b.game.falling.map(i => i.text + i.x), 'a shift number repeats the shift'); }
{ // every choice of the shift changes the game or its picture
  const film = o => { const c = cab({ shift: 9, ...o }); c.press('x'); c.press('Enter'); let h = 7; for (let i = 0; i < 1500; i++) { if (i === 700 && c.game.falling.length) c.game.falling[0].y = 500; c.tick(i % 200 < 60 ? { left: true } : {}); if (i % 10 === 0 || c.stage.shake > 0) { const d = c.render().d; for (let j = 0; j < d.length; j += 3) h = (h * 31 + d[j]) | 0; h = (h * 31 + Math.round((c.dx || 0) * 8)) | 0; } } return h + ',' + c.game.missed; };
  const ref = film({}); ok(!ref.endsWith(',0'), 'the film has an explosion'); eq(film({}), ref, 'the same shift gives the same film');
  for (const [k, v] of Object.entries({ size: 0.6, belt: 0.5, rope: 2.5, speed: 1.5, diff: 'hard', expert: true, symbols: true, big: true, place: 'docks', explain: 'off', debris: 0, shake: 0, flashes: 'full', mode: 'relaxed', pack: 3 })) ok(film({ [k]: v }) !== ref, k + ' does something');
}
console.log(bad ? `${bad} of ${n} checks failed` : `${n} checks passed`);
process.exit(bad ? 1 : 0);
