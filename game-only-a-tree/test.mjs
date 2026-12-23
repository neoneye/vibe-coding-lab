// node game-only-a-tree/test.mjs -- takes the shared-code block out of the page and runs it without a browser.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const X = new Function(code + `;buildStatic(); buildTables(); buildLitTables(); buildTitle('ONLY A TREE', 149, 18, 19);
return { W, H, WIN, PARAMS, NIGHT, NIGHTS, THINGS, LENGTHS, RULES, FONT, PRESETS, usePresets, blendParams, mulberry32, defaultNight, readNight, nightQuery, randomNight, nightPart,
  sleepStep, watchStep, clockString, newRoom, moveThing, morningReport, randomFigure, renderPlain, renderLit, out, text, textWidth, treeMask, nearMask, startThicket, growThicket, thick: () => thick };`)();
let bad = 0, n = 0;
function ok(name, v, extra = '') { n++; if (!v) { bad++; console.log('FAIL', name, extra); } }
const mean = (a, x0 = 0, y0 = 0, x1 = 320, y1 = 180) => { let s = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += a[y * 320 + x]; return s / ((x1 - x0) * (y1 - y0)); };

// ---- the rules on an ordinary night are these numbers ----
{
  const g = { depth: 0.5, hour: 2, surgeT: 5, surge: 0, creep: 0.2 }, dt = 0.02;
  X.sleepStep(g, dt, X.RULES.usual, 'usual', () => 0.5);
  const depth = 0.5 + dt / 7, hour = 2 + dt * (0.004 + 0.085 * depth);
  ok('sleep gets deeper', Math.abs(g.depth - depth) < 1e-12);
  ok('time passes while asleep', Math.abs(g.hour - hour) < 1e-12);
  ok('the tree comes nearer', Math.abs(g.creep - (0.2 + dt * (0.03 + 0.012 * hour) * (0.6 + 0.8 * depth))) < 1e-12);
  const s = { depth: 0, hour: 2, surgeT: 0.01, surge: 0, creep: 0 };
  ok('a surge begins', X.sleepStep(s, 0.02, X.RULES.usual, 'usual', () => 0.5) === true && s.surge > 1.4 && Math.abs(s.surgeT - (5 + 0.5 * (11 - s.hour))) < 1e-9);
  const w = { depth: 1, hour: 2, creep: 0.5 }; X.watchStep(w, 0.1, X.RULES.usual);
  ok('watching calms it', Math.abs(w.creep - 0.491) < 1e-12 && w.depth === 0 && Math.abs(w.hour - 2.0004) < 1e-12);
}
// a careful sleeper, who opens the eyes at a certain dread and shuts them again when it is quiet, reaches the morning
function night(difficulty, length, wake, rnd) {
  const g = { depth: 0, hour: X.LENGTHS[length].from, surgeT: 9, surge: 0, creep: 0 }, r = X.RULES[difficulty]; let shut = true, t = 0;
  for (; t < 3600 && g.hour < X.LENGTHS[length].to; t += 1 / 30) {
    if (shut) { X.sleepStep(g, 1 / 30, r, length, rnd); if (g.creep >= 1) return { lost: true, t, hour: g.hour }; if (g.creep > wake) shut = false; }
    else { X.watchStep(g, 1 / 30, r); if (g.creep < 0.05) shut = true; }
  }
  return { lost: false, t, hour: g.hour };
}
for (const d of Object.keys(X.RULES)) for (const l of ['short', 'usual', 'long']) { const r = night(d, l, 0.55, X.mulberry32(5)); ok(`${d}, ${l}: morning can be reached`, !r.lost && r.hour >= 6, JSON.stringify(r)); }
ok('whoever never looks is lost', night('usual', 'usual', 2, X.mulberry32(5)).lost);
{ const a = ['gentle', 'usual', 'restless', 'nightmare'].map(d => night(d, 'endless', 2, X.mulberry32(9)).t); ok('each difficulty comes quicker than the one before', a.every((t, i) => !i || t < a[i - 1]), a.join()); }
ok('how far into the night', X.nightPart(0, 'usual') === 0 && X.nightPart(6, 'usual') === 6 && X.nightPart(4.5, 'short') === 3 && X.nightPart(-3, 'long') === 0 && X.nightPart(40, 'endless') === 6);
ok('clock', X.clockString(0) === '00:00' && X.clockString(-3) === '21:00' && X.clockString(6) === '06:00' && X.clockString(25.5) === '01:30');

// ---- settings ----
{
  const d = X.defaultNight();
  ok('nothing to say about the usual night', X.nightQuery(d) === '');
  ok('bad values are ignored', JSON.stringify(X.readNight({ wind: 'x', moonlight: null, weather: 'frogs', captions: 'maybe', greys: 7, beams: '' })) === JSON.stringify(d));
  ok('values are kept in range', X.readNight({ wind: 99 }).wind === 2 && X.readNight({ moonlight: -4 }).moonlight === 0.2);
  for (const [name, s] of X.NIGHTS) { const v = X.readNight(s); for (const k in s) ok(`${name}: ${k} is known`, v[k] === s[k]); }
  const rnd = X.mulberry32(3), keep = X.readNight({ captions: true, flashes: 'none', volume: 0.3, difficulty: 'gentle' });
  for (let k = 0; k < 60; k++) {
    const r = X.randomNight(rnd, keep), back = X.readNight(Object.fromEntries(new URLSearchParams(X.nightQuery(r))));
    ok('a surprise survives a link', X.nightQuery(back) === X.nightQuery(r), X.nightQuery(r));
    ok('a surprise leaves the easier settings alone', r.captions && r.flashes === 'none' && r.volume === 0.3 && r.difficulty === 'gentle');
  }
  const was = X.PRESETS.night.gnarl; X.usePresets({ calm: { seed: 12, forks: 'a' }, night: { gnarl: 99 } });
  ok('saved trees are checked', X.PRESETS.calm.seed === 12 && X.PRESETS.calm.forks === 2 && X.PRESETS.night.gnarl === 1.5); X.PRESETS.calm.seed = 7; X.PRESETS.night.gnarl = was;
}
// ---- the things in the room ----
{
  const rnd = X.mulberry32(11), room = X.newRoom(); let m = 0;
  for (let k = 0; k < 400; k++) { const before = { ...room }, c = X.moveThing(room, 0.1, 1, rnd); if (!c) continue; m++;
    ok('exactly one thing moves', Object.keys(room).filter(k => room[k] !== before[k]).length === 1 && room[c.key] === c.to && before[c.key] === c.from);
    ok('nothing worse than the hour allows', X.THINGS[c.key].states[c.to] <= 0.1); }
  ok('about half the time nothing has moved', m > 120 && m < 320, m);
  ok('off is off', X.moveThing(room, 1, 0, rnd) === null);
  const seen = new Set(), r2 = X.newRoom(); for (let k = 0; k < 4000; k++) { const c = X.moveThing(r2, 1, 1, rnd, 'toy'); if (c) seen.add(c.key + c.to); }
  ok('every state turns up', seen.size === Object.entries(X.THINGS).filter(e => e[0] !== 'toy').reduce((s, e) => s + e[1].states.length, 0), seen.size);
  for (const rep of [[], ['door'], ['sitter', 'sitter', 'door'], ['toy', 'toy', 'toy']]) for (const l of X.morningReport(rep, 'bear')) ok('report fits and can be written', X.textWidth(l) < 300 && [...l].every(c => c === ' ' || X.FONT[c]), l);
}
// ---- pictures ----
const S0 = X.readNight({ grain: 0 });
const view = (o = {}, k = 0) => ({ p: X.blendParams(k), time: 12, dt: 0.016, S: S0, lid: 0, wind: 0.15, gust: 0, tap: 0, tapFinger: 1, fl: 0, rain: 0, room: X.newRoom(), hour: 1, full: true, cloudT: 20, ...o });
const shot = (o, k) => { X.renderLit(view(o, k)); return X.out.slice(); };
{
  const a = shot(), b = shot();
  ok('the same night twice gives the same picture', a.every((v, i) => v === b[i]));
  ok('neither black nor burnt out', mean(a) > 14 && mean(a) < 90, mean(a).toFixed(1));
  ok('the moon is the brightest thing', a.indexOf(255) < 0 && mean(a, 197, 42, 205, 50) > 170, mean(a, 197, 42, 205, 50).toFixed(0));
  ok('brighter by day', mean(shot({ dawn: 1 })) > 1.8 * mean(a)); ok('brighter by lightning', mean(shot({ fl: 1 })) > 1.5 * mean(a));
  const change = (name, o, box = [0, 0, 320, 180]) => { const c = shot(o); let s = 0; for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) s += Math.abs(c[y * 320 + x] - a[y * 320 + x]); s /= (box[2] - box[0]) * (box[3] - box[1]); ok(name + ' can be seen', s > 0.8, s.toFixed(2)); };
  const set = s => ({ S: X.readNight({ grain: 0, ...s }) }), room = r => ({ room: { ...X.newRoom(), ...r } });
  for (const [s, box] of [[{ moonlight: 1.5 }], [{ beams: 2 }], [{ night: 1.8 }], [{ mist: 1 }, [70, 18, 250, 104]], [{ curtains: 0.5 }], [{ vignette: 1 }], [{ greys: '4' }], [{ feet: 'socks' }, [70, 115, 180, 150]], [{ feet: 'hole' }, [70, 115, 125, 150]], [{ duvet: 'stripes' }, [40, 146, 260, 180]], [{ duvet: 'checks' }, [40, 146, 260, 180]], [{ duvet: 'plain' }, [40, 146, 260, 180]], [{ toy: 'none' }, [205, 80, 228, 108]], [{ toy: 'bear' }, [205, 80, 228, 108]]]) change(JSON.stringify(s), set(s), box);
  const where = { door: [0, 12, 38, 136], picture: [276, 20, 320, 70], sitter: [286, 28, 310, 62], chair: [270, 85, 316, 150], coat: [280, 70, 316, 130], house: [84, 56, 112, 84] };
  for (const k in where) for (let s = 1; s < X.THINGS[k].states.length; s++) { if (k === 'house') continue; change(k + ' ' + s, room({ [k]: s }), where[k]); }
  for (let s = 1; s < 5; s++) change('toy ' + s, room({ toy: s }), s === 3 ? [80, 80, 102, 108] : s === 4 ? [198, 124, 226, 160] : [205, 80, 228, 108]);
  change('snow', { snow: 1, lie: 1 }, [70, 18, 250, 104]); change('rain', { rain: 1 }, [70, 18, 250, 104]); change('fog', { fog: 1 }, [70, 18, 250, 104]);
  change('the title', { title: 1 }, [40, 146, 260, 180]); change('an empty bed', { empty: true }, [60, 110, 200, 180]);
  change('breath', { puffs: [{ x: 146, y: 130, r: 16, a: 1.4 }] }, [130, 114, 162, 146]);
  const f = Object.assign(X.randomFigure(), { x: 290, h: 98, lean: 0 }), wall = [284, 66, 296, 86];                // above the coat, which is dark itself
  const lone = mean(shot({ fl: 0.9 }), ...wall), met = mean(shot({ fl: 0.9, figure: f }), ...wall);
  ok('somebody in the lightning', met < 0.7 * lone, met.toFixed(0) + ' ' + lone.toFixed(0));
  for (const g of ['2', '4', '8', '16']) ok(g + ' greys', new Set(shot(set({ greys: g }))).size <= +g, new Set(X.out).size);
  ok('eyes shut is dark', mean(shot({ lid: 1 })) < 14, mean(X.out));
  for (const k of [0, 0.3, 0.7, 1]) { X.renderPlain(view({}, k)); const m = mean(X.out); ok('plain picture at ' + k, m > 6 && m < 60, m.toFixed(1)); shot({}, k); ok('no holes in the numbers at ' + k, X.out.every(v => v >= 0)); }
}
// growing the thicket a few bushes at a time ends in the same thicket
{
  const p = X.blendParams(0.5); X.startThicket(p, 3, { wind: 0.2 }); X.growThicket(1e9); const a = X.thick().m.slice(), l = X.thick().l.slice();
  X.startThicket(p, 3, { wind: 0.2 }); let k = 0; while (!X.growThicket(2)) k++;
  ok('thicket in pieces', k > 3 && a.every((v, i) => v === X.thick().m[i]) && l.every((v, i) => v === X.thick().l[i]));
}
console.log(bad ? `${bad} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(bad ? 1 : 0);
