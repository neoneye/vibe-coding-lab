// Tests the voices, the argument, the neighbours, the skeleton and the settings in index.html's shared-code block.
// Usage: node audio-cat-synth/test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const X = new Function(`${m[1]}; return { makeRand, MOODS, MOOD_KEYS, generatePhrase, scheduleTurn, addRasp, planTurn, pauseAfter, contour, levelAt, Neighbours, THROWN, WINDOWS, flight, skeleton, postureFor, NEUTRAL, POSTURES, BONES, B, REST_POS, skinRows, bodyMesh, headMesh, surfaceNets, SPEC, PRESETS, defaults, preset, clean, encodeSettings, decodeSettings, surprise, HEARD };`)();

let bad = 0, n = 0;
const ok = (name, v, x = '') => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name + (x === '' ? '' : `  (${x})`)); };

// A stand-in for an audio context that writes down every call, so that a sound can be compared without hearing it.
function recorder(rate = 1000) {
  const log = [], num = v => typeof v === 'number' ? v.toPrecision(12) : v instanceof Float32Array ? 'f' + createHash('sha1').update(Buffer.from(v.buffer)).digest('hex') : v?.id ?? String(v); let id = 0;
  const param = (o, k) => { const p = { id: o + '.' + k }; let v = 0; Object.defineProperty(p, 'value', { get: () => v, set(x) { v = x; log.push(`${p.id}=${num(x)}`); } }); for (const f of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) p[f] = (a, t) => { if (!Number.isFinite(a) || !Number.isFinite(t) || (f[0] === 'e' && a <= 0)) throw new Error(`${f}(${a}, ${t})`); log.push(`${p.id}.${f}(${num(a)},${num(t)})`); }; return p; };
  const node = (kind, params, props) => () => { const o = { id: kind + id++ }; for (const k of params) o[k] = param(o.id, k); for (const k of props) { let v; Object.defineProperty(o, k, { get: () => v, set(x) { v = x; log.push(`${o.id}.${k}=${num(x)}`); } }); } o.connect = d => { log.push(`${o.id}>${d.id}`); return d; }; o.start = t => log.push(`${o.id} start ${num(t)}`); o.stop = t => log.push(`${o.id} stop ${num(t)}`); o.setPeriodicWave = w => log.push(`${o.id} wave ${w}`); return o; };
  return { log, sampleRate: rate, currentTime: 0, createGain: node('gain', ['gain'], []), createOscillator: node('osc', ['frequency'], ['type']), createBufferSource: node('src', [], ['buffer', 'loop']), createBiquadFilter: node('bq', ['frequency', 'Q', 'gain'], ['type']), createWaveShaper: node('ws', [], ['curve', 'oversample']), createPeriodicWave: (r, i) => num(r) + num(i),
    createBuffer: (c, len) => { const d = new Float32Array(len); return { get id() { return num(d); }, getChannelData: () => d }; }, digest: () => createHash('sha256').update(log.join('\n')).digest('hex').slice(0, 16) };
}
const params = { pitch: 800, intensity: 0.6, duration: 0.25, noise: 0.5, vibrato: 12, volume: 0.5, rasp: 0 };
function traceOf(mood, seed, p = params) { const c = recorder(), out = { id: 'out' }; const phrase = X.generatePhrase(mood, 0.5, X.makeRand(seed)); const r = X.scheduleTurn(c, out, { mood, phrase, params: p, seed }, 0.05, {}); return { c, phrase, r }; }

// --- the four first voices: fixed digests of every node, value and connection
const DIGEST = { 'hiss 1': 'a5d8d349db5ebc75', 'hiss 2': '23875abb1b3112e5', 'growl 1': 'b0d19366f9cb1a1e', 'growl 2': '15707f40482454d0', 'yowl 1': 'd79955b1a7516b00', 'yowl 2': 'aa6bde7534feacef', 'spit 1': 'a022baeefa6eb8ef', 'spit 2': '9e930062c0958430' };
for (const [k, want] of Object.entries(DIGEST)) { const [mood, seed] = k.split(' '); const d = traceOf(mood, +seed).c.digest(); ok(`voice ${mood} ${seed} makes the same graph`, d === want, d); }
ok('all four voices have digests', Object.keys(DIGEST).length === 8);
for (const mood of X.MOOD_KEYS) {
  let fine = true, long = 0; for (let s = 1; s < 40; s++) for (const p of [params, { ...params, volume: 0, duration: 0.05, intensity: 0.1, pitch: 200, noise: 0, vibrato: 0 }, { ...params, volume: 1, duration: 0.8, intensity: 1, pitch: 2000, noise: 1, vibrato: 40 }]) { try { const { r, phrase } = traceOf(mood, s, p); fine &&= r.notes.length === phrase.length && r.notes.every((a, i) => a.dur > 0 && (!i || a.time >= r.notes[i - 1].time + r.notes[i - 1].dur)); long = Math.max(long, r.end); } catch (e) { fine = false; console.log(mood, e.message); break; } }
  ok(`${mood}: schedules at every extreme, silence included`, fine, long.toFixed(1) + ' s at most');
}
{ // a purr beats 21 to 27.5 times a second
  const f = []; for (const pitch of [200, 800, 2000]) for (const line of traceOf('purr', 3, { ...params, pitch }).c.log) { const q = line.match(/^osc\d+\.frequency\.(?:set|lin)\w+\(([\d.]+)/); if (q) f.push(+q[1]); } ok('purring stays near 26 beats a second', f.length && f.every(v => v >= 21 && v <= 27.5), Math.min(...f).toFixed(1) + ' to ' + Math.max(...f).toFixed(1));
}
{ const c = recorder(), out = { id: 'out' }; ok('no rasp adds no node', X.addRasp(c, out, 0, 0, 1) === out && !c.log.length); ok('rasp adds a tremble', X.addRasp(c, out, 0.5, 0, 1) !== out && c.log.length > 5); }

// --- the argument
const O = { mood: ['hiss', 'growl'], turns: 8, pause: 0.4, aggro: 0.5, escalation: 0, interrupt: 0 };
{ const r = X.makeRand(5), t = Array.from({ length: 200 }, (_, i) => X.planTurn(i, O, params, r)); ok('the cats take turns', t.every((x, i) => x.cat === 1 + i % 2)); ok('they keep to their mood while calm', t.every(x => x.mood === O.mood[x.cat - 1]));
  const h = Array.from({ length: 4000 }, (_, i) => X.planTurn(i, { ...O, mood: ['growl', 'growl'], aggro: 1 }, params, r)).filter(x => x.mood !== 'growl').length / 4000; ok('at full aggression half the turns change to hiss, spit or yowl', Math.abs(h - 0.5) < 0.03, h);
  const e = k => Array.from({ length: 2000 }, () => X.planTurn(k, { ...O, mood: ['growl', 'growl'], escalation: 0.8 }, params, r)).filter(x => x.mood === 'yowl').length / 2000; ok('escalation grows with every turn', e(0) < e(3) && e(3) < e(7), [e(0), e(3), e(7)].join(' '));
  const p = Array.from({ length: 500 }, () => X.pauseAfter(O, 2, r)); ok('pauses lie between half and one and a half', p.every(v => v >= 0.4 * 0.5 * 0.8 - 1e-9 && v <= 0.4 * 1.5 * 0.8 + 1e-9)); ok('an interrupting cat starts early', X.pauseAfter({ ...O, interrupt: 1 }, 2, r) < -1); }
{ const a = X.planTurn(3, O, params, X.makeRand(9)), b = X.planTurn(3, O, params, X.makeRand(9)); ok('the same number gives the same argument', JSON.stringify(a) === JSON.stringify(b)); ok('contour has one sign per note', X.contour(a.phrase).length === a.phrase.length); }
ok('levels stay between 0 and 1', X.MOOD_KEYS.every(k => { for (let t = -0.1; t < 1.2; t += 0.01) { const v = X.levelAt([{ time: 0, dur: 1 }], k, t); if (!(v >= 0 && v <= 1)) return false; } return X.levelAt([{ time: 0, dur: 1 }], k, 1.1) === 0; }));

// --- the neighbours
{ const s = new X.Neighbours(1), ev = []; for (let t = 0; t < 40; t += 0.05) ev.push(...s.step(0.05, 0.8, 8).map(e => ({ ...e, t })));
  const first = k => ev.find(e => e.type === k)?.t; ok('a light comes on before anything flies', first('light') < first('throw'), `${first('light').toFixed(1)} s, ${first('throw').toFixed(1)} s`); ok('left and right take turns', ev.filter(e => e.type === 'throw').every((e, i) => e.foot === (i % 2 ? 'right' : 'left'))); ok('things come from lit windows', ev.filter(e => e.type === 'throw').every(e => ev.some(l => l.type === 'light' && l.window === e.window && l.t <= e.t)));
  for (let t = 0; t < 120; t += 0.05) s.step(0.05, 0, 8); ok('after two quiet minutes everybody is asleep again', s.awake.every(v => !v) && s.annoyed === 0);
  const q = new X.Neighbours(1); let c = 0; for (let t = 0; t < 60; t += 0.05) c += q.step(0.05, 1, 8, false).length; ok('nobody home, nothing happens', c === 0);
  const f = X.flight([10, 20, -100], [0, 0.3, 0], 1.05, 1.05); ok('a throw ends where it should', Math.hypot(f[0], f[1] - 0.3, f[2]) < 1e-9); }

// --- the skeleton
{ const R = X.skinRows({ pos: X.REST_POS, rot: X.REST_POS.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]) }); let e = 0; for (let i = 0; i < R.length; i += 12) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) e = Math.max(e, Math.abs(R[i + r * 4 + c] - (r === c ? 1 : 0))); ok('at rest nothing moves', e < 1e-6, e); }
for (const mood of X.MOOD_KEYS) { let far = 1, fine = true, low = 9, feet = []; for (const v of [0, 0.5, 1]) for (const d of [0.2, 1, 1.3]) { const k = X.skeleton(X.postureFor(mood, v, d), 1.3, 0); far = Math.max(far, k.stretch); fine &&= k.pos.length === X.BONES.length && k.pos.flat().every(Number.isFinite) && k.rot.flat().every(Number.isFinite); feet.push(...k.feet.filter(f => !f.lift).map(f => f.at[1])); low = Math.min(low, ...k.pos.slice(0, 11).map(p => p[1])); }
  ok(`${mood}: feet on the rail, legs within reach, body above it`, fine && far < 1.12 && feet.every(y => Math.abs(y - 0.13) < 1e-9) && low > 0.8, `stretch ${far.toFixed(3)}, lowest ${low.toFixed(2)}`); }
ok('a hiss arches, a growl crouches', X.skeleton(X.postureFor('hiss', 1)).pos[2][1] > X.skeleton(X.NEUTRAL).pos[2][1] + 0.5 && X.skeleton(X.postureFor('growl', 1)).pos[4][1] < X.skeleton(X.NEUTRAL).pos[4][1] - 0.3);
for (const [name, mesh] of [['body', X.bodyMesh(0.07)], ['head', X.headMesh(0.03)]]) { const V = mesh.pos.length / 3, edge = new Map(); for (let i = 0; i < mesh.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = mesh.idx[i + k], b = mesh.idx[i + (k + 1) % 3], q = a < b ? a * V + b : b * V + a; edge.set(q, (edge.get(q) || 0) + 1); } let open = 0; for (const c of edge.values()) if (c === 1) open++;
  ok(`${name}: closed skin, finite numbers`, !open && [mesh.pos, mesh.nrm, mesh.flow, mesh.info, mesh.ao].every(a => a.every(Number.isFinite)), `${V} points`); let w = true; for (let i = 0; i < V; i++) w &&= mesh.bw[i * 4] + mesh.bw[i * 4 + 1] + mesh.bw[i * 4 + 2] + mesh.bw[i * 4 + 3] === 255; ok(`${name}: every point is held by its bones`, w); }

// --- settings
{ const d = X.defaults(); ok('nothing changed, nothing in the link', X.encodeSettings(d) === ''); ok('the first evening is the start', JSON.stringify(X.preset('Two cats, one fence')) === JSON.stringify(d));
  ok('start values of the first controls', [d.mood1, d.mood2, d.c1Pitch, d.c1Intensity, d.c1Duration, d.c1Noise, d.c1Vibrato, d.c1Volume, d.c2Pitch, d.c2Intensity, d.c2Duration, d.c2Noise, d.c2Vibrato, d.c2Volume, d.turns, d.pause, d.aggro].join() === 'hiss,growl,800,0.6,0.25,0.5,12,0.5,500,0.7,0.35,0.6,8,0.5,8,0.4,0.5'); ok('nothing is added to the sound at the start', !d.c1Rasp && !d.c2Rasp && !d.echo && !d.width && !d.escalation && !d.interrupt && !d.house && d.heard === X.HEARD[0]);
  for (const [k, o] of Object.entries(X.PRESETS)) { const p = X.preset(k); ok(`evening "${k}" is within range and survives a link`, Object.keys(o).every(q => p[q] === o[q]) && JSON.stringify(X.decodeSettings(X.encodeSettings(p))) === JSON.stringify(p)); }
  const r = X.makeRand(3); let fine = true; for (let i = 0; i < 300; i++) { const s = X.surprise(r, d); fine &&= JSON.stringify(X.clean(s)) === JSON.stringify(s) && s.c1Coat !== s.c2Coat && JSON.stringify(X.decodeSettings(X.encodeSettings(s))) === JSON.stringify(s); } ok('300 surprises are all valid', fine);
  ok('nonsense is repaired', JSON.stringify(X.clean({ c1Pitch: 'x', turns: 1e9, mood1: 'bark', constructor: 1 })) === JSON.stringify({ ...d, turns: 20 })); ok('a broken link still opens', JSON.stringify(X.decodeSettings('#mood1=99&foo=1&c1Pitch=NaN&&=')) === JSON.stringify(d)); }

console.log(`${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
