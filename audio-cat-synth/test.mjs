// Tests the voices, the argument, the neighbours, the skeleton and the settings in index.html's shared-code block.
// Usage: node audio-cat-synth/test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const X = new Function(`${m[1]}; return { makeRand, MOODS, MOOD_KEYS, generatePhrase, scheduleTurn, addRasp, planTurn, pauseAfter, contour, levelAt, Neighbours, THROWN, WINDOWS, flight, skeleton, postureFor, NEUTRAL, POSTURES, BONES, B, REST_POS, skinRows, bodyMesh, headMesh, surfaceNets, SPEC, PRESETS, defaults, preset, clean, encodeSettings, decodeSettings, surprise, HEARD, renderCall, makeCall, Quarrel, track, callNotes, QUARRELS, ASIDE, TOUCH, HAND_LINES, Deck, Petting, heldCall, seamless };`)();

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

// --- the real voices, held to what Schötz (2015) measured: [shortest, longest, lowest pitch, highest pitch]
const P = [{ ...params, size: 1 }, { ...params, pitch: 500, intensity: 0.7, duration: 0.35, noise: 0.6, vibrato: 8, size: 1 }], RATE = 32000;
const HELD = { growl: [0.83, 4.46, 46, 482], yowl: [0.22, 8.79, 128, 960], howlgrowl: [1.3, 9.47, 56, 974], hiss: [0.42, 1.05], spit: [0.27, 0.7], snarl: [0.19, 0.64, 270, 620] };
function centroid(y, rate) { const n = 1024; let a = 0, b = 0; for (let o = 0; o + n <= y.length; o += n) for (let k = 1; k < n / 2; k += 3) { let c = 0, s = 0; for (let i = 0; i < n; i++) { const w = y[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), q = 2 * Math.PI * k * i / n; c += w * Math.cos(q); s += w * Math.sin(q); } const e = c * c + s * s; a += e * k * rate / n; b += e; } return a / b; }
// The strongest repeat of the wave, between 60 and 1100 a second, in a stretch around u.
function pitchAt(y, rate, u, near) { const n = Math.round(rate * 0.04), at = Math.round(u * (y.length - 2 * n)); let best = 0, lag = 0; for (let l = Math.round(rate / near / 1.25); l <= rate / near * 1.25; l++) { let a = 0, b = 0, c = 0; for (let i = at; i < at + n; i++) { a += y[i] * y[i + l]; b += y[i] ** 2; c += y[i + l] ** 2; } const v = a / Math.sqrt(b * c); if (v > best) { best = v; lag = l; } } return [rate / lag, best]; }
const cog = {};
for (const kind of ['growl', 'yowl', 'howlgrowl', 'hiss', 'spit', 'snarl', 'shriek', 'meow', 'purr', 'trill', 'chatter']) {
  const h = HELD[kind], r = X.makeRand(77), D = [], F = []; for (let i = 0; i < 400; i++) { const c = X.makeCall(kind, P[i & 1], r(), r); D.push(c.dur); if (h?.[2]) { const f = X.track(c.f0, true); for (let u = 0; u <= 1; u += 0.05) F.push(f(u)); } }
  const lo = a => a.reduce((x, y) => Math.min(x, y)), hi = a => a.reduce((x, y) => Math.max(x, y)); if (h) ok(`${kind}: length ${h[2] ? 'and pitch ' : ''}as measured`, lo(D) >= h[0] && hi(D) <= h[1] && (!F.length || (lo(F) >= h[2] && hi(F) <= h[3])), `${lo(D).toFixed(2)} to ${hi(D).toFixed(2)} s${F.length ? `, ${lo(F).toFixed(0)} to ${hi(F).toFixed(0)} Hz` : ''}`);
  let fine = true, peak = 0, sum = 0; for (let i = 0; i < 4; i++) { const wild = i === 2 ? { ...params, pitch: 200, intensity: 0.1, duration: 0.05, noise: 0, vibrato: 0, size: 1.15 } : i === 3 ? { ...params, pitch: 2000, intensity: 1, duration: 0.8, noise: 1, vibrato: 40, rasp: 1, size: 0.7 } : P[i], c = X.makeCall(kind, wild, 0.6, r), q = X.renderCall(c, RATE); for (const v of q.data) { fine &&= Number.isFinite(v); peak = Math.max(peak, Math.abs(v)); } fine &&= q.env.every(v => v >= 0 && v <= 1) && Math.abs(q.data[0]) < 0.02 && Math.abs(q.data[q.data.length - 1]) < 0.02; if (i < 2 && ['hiss', 'spit', 'growl'].includes(kind)) sum += centroid(q.data, RATE) / 2; const N = X.callNotes(c, q, 0); fine &&= N.notes.length === N.phrase.length && Math.abs(N.notes.at(-1).time + N.notes.at(-1).dur - c.dur) < 1e-9; }
  cog[kind] = sum; ok(`${kind}: sounds, stays finite, starts and ends in silence, at every extreme`, fine && peak > 0.05 && peak < 1, 'peak ' + peak.toFixed(2));
}
ok('a hiss is darker than a spit, a growl darker than both', cog.growl < cog.hiss && cog.hiss < cog.spit, Object.values(cog).filter(Boolean).map(v => v.toFixed(0) + ' Hz').join(', '));
{ const c = X.makeCall('yowl', P[0], 0.2, X.makeRand(4)); c.tremble = 0; c.breaks = 0; c.rough = [[0, 0], [1, 0]]; const y = X.renderCall(c, RATE).data, f = X.track(c.f0, true); let off = 0, low = 1; for (const u of [0.3, 0.5, 0.7]) { const at = (u * (y.length - 2 * Math.round(RATE * 0.04)) + RATE * 0.02) / y.length, [hz, v] = pitchAt(y, RATE, u, f(at)); off = Math.max(off, Math.abs(hz / f(at) - 1)); low = Math.min(low, v); } ok('a clear howl sounds at the pitch it is written in', off < 0.04 && low > 0.9, `${(off * 100).toFixed(1)} % off`); }

// --- the quarrel
{ const Q = { mood: ['yowl', 'growl'], turns: 18, pause: 0.4, aggro: 0.5, escalation: 0.6, interrupt: 0.7 }, all = (o, n = 200) => Array.from({ length: n }, (_, s) => { const q = new X.Quarrel(X.makeRand(s + 1)), L = []; for (let c; c = q.next(o, P);) L.push(c); return { q, L }; });
  const T = all(Q), calls = T.flatMap(t => t.L).filter(c => !c.fight), part = k => calls.filter(c => c.kind === k).length / calls.length, both = L => L.some((c, i) => L.some((d, j) => j > i && d.cat !== c.cat && d.at < c.end - 0.3 && c.at < d.end - 0.3));
  ok('howls are the most common call, then howls that sink into growls', part('yowl') > part('howlgrowl') && part('howlgrowl') > Math.max(part('hiss'), part('growl'), part('spit')), ['yowl', 'howlgrowl', 'growl', 'hiss', 'spit'].map(k => k + ' ' + Math.round(part(k) * 100) + ' %').join(', '));
  ok('no cat makes two calls at once', T.every(({ L }) => [1, 2].every(k => { const m = L.filter(c => c.cat === k).sort((a, b) => a.at - b.at); return m.every((c, i) => !i || c.at >= m[i - 1].end - 1e-9); }))); ok('they talk over each other in every quarrel', T.every(({ L }) => both(L)));
  ok('it comes to one short fight, near the end, and somebody has the last word', T.every(({ L }) => { const f = L.filter(c => c.fight), a = Math.min(...f.map(c => c.at)), b = Math.max(...f.map(c => c.end)); return f.length > 4 && b - a < 4.5 && L.at(-1).at > b && f.every(c => ['spit', 'snarl', 'shriek'].includes(c.kind)); }));
  ok('snarls belong to the fight', T.every(({ L }) => L.every(c => c.fight || !['snarl', 'shriek'].includes(c.kind)))); ok('calm cats do not fight', all({ ...Q, aggro: 0, escalation: 0 }, 60).every(({ q }) => !q.fought)); ok('friends do not either', all({ ...Q, mood: ['trill', 'purr'], aggro: 0, escalation: 0 }, 60).every(({ L }) => L.every(c => ['trill', 'purr'].includes(c.kind))));
  ok('every call has its line, and the quarrel goes to and fro', T.every(({ q, L }) => L.every(c => c.text) && q.words.at >= 4)); ok('all lines are short enough to read', [...Object.values(X.QUARRELS), ...Object.values(X.ASIDE)].flat().every(t => t.length <= 66));
  const u = all(Q, 3), v = all(Q, 3); ok('the same number gives the same quarrel', JSON.stringify(u.map(t => t.L)) === JSON.stringify(v.map(t => t.L))); ok('it lasts about a minute', T.every(({ L }) => { const e = Math.max(...L.map(c => c.end)); return e > 25 && e < 95; })); }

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

// --- a hand on a cat
{ const parts = ['head', 'back', 'belly', 'tail', 'paws'], known = ['growl', 'yowl', 'howlgrowl', 'hiss', 'spit', 'snarl', 'shriek', 'meow', 'purr', 'trill', 'chatter'], kinds = v => typeof v === 'string' ? [v] : Object.values(v).flatMap(kinds);
  ok('every place gets several known sounds', parts.every(p => new Set(X.TOUCH.click[p]).size >= 4 && new Set(X.TOUCH.cross[p]).size >= 4) && kinds(X.TOUCH).every(k => known.includes(k)));
  ok('there is something to say everywhere', parts.every(p => X.HAND_LINES.click[p].length > 2 && X.HAND_LINES.enough[p].length > 2)); const lines = kinds(X.HAND_LINES); ok('no line twice, none too long', new Set(lines).size === lines.length && lines.every(l => l.length < 62));
  const d = new X.Deck(X.makeRand(4)), got = Array.from({ length: 40 }, () => d.draw(X.TOUCH.click.head)); ok('nothing comes twice in a row, and all come', got.every((k, i) => k !== got[i - 1]) && [0, 4, 8, 12].every(i => new Set(got.slice(i, i + 4)).size === 4)); ok('the last sound is avoided', X.TOUCH.click.back.every(n => new X.Deck(X.makeRand(9)).draw(X.TOUCH.click.back, n) !== n));
  const stroke = (part, f, sec = 30) => { const p = new X.Petting(part, () => 0.5), out = []; for (let t = 0; t < sec; t += 0.025) { p.move(f(t) * 0.025, 0); const m = p.step(0.025); if (m !== out.at(-1)?.m) out.push({ m, t }); if (m === 'enough') break; } return out; }, names = o => o.map(q => q.m).filter(Boolean).join();
  const long = stroke('back', t => t % 0.8 < 0.6 ? 2 : -6); ok('stroke after stroke it purrs, until it has had enough', names(long) === 'purr,enough' && long.at(-1).t > 6 && long.at(-1).t < 16, long.at(-1).t.toFixed(1) + ' s');
  const wrong = stroke('back', () => -2); ok('against the fur it growls and soon has enough', names(wrong) === 'growl,enough' && wrong.at(-1).t < 3, wrong.at(-1).t.toFixed(1) + ' s'); ok('the head may be rubbed both ways', names(stroke('head', t => 3 * Math.sin(t * 9), 8)) === 'purr'); const belly = stroke('belly', t => 3 * Math.sin(t * 9)); ok('the belly is a trap', names(belly) === 'purr,enough' && belly.at(-1).t < 4); ok('a hand that lies still tires nobody', names(stroke('back', t => t < 0.5 ? 2 : 0, 25)) === 'purr');
  for (const kind of ['purr', 'yowl', 'growl']) { const sr = 22050, c = X.heldCall(kind, { ...params, size: 1 }, 0.6, X.makeRand(3)), q = X.renderCall(c, sr), raw = Float32Array.from(q.data), y = X.seamless(q.data, sr, c.loop), a = Math.round(c.loop[0] * sr), b = Math.min(y.length, Math.round(c.loop[1] * sr)); let step = 0, m = 0; for (let i = a + 1; i < b; i++) { step = Math.max(step, Math.abs(y[i] - y[i - 1])); m = Math.max(m, Math.abs(y[i])); } ok(`held ${kind}: finite, audible, no click where it starts over`, y.every(Number.isFinite) && m > 0.02 && m < 1 && Math.abs(y[a] - y[b - 1]) <= step && y.length === raw.length, `peak ${m.toFixed(2)}, seam ${Math.abs(y[a] - y[b - 1]).toFixed(3)} of ${step.toFixed(3)}`); }
  const env = new Float32Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); ok('the picture follows a held sound round', X.levelAt([{ time: 0, dur: 1e6, t0: 0, env, step: 1, loop: [2, 8] }], 'purr', 9.5) === 3 && X.levelAt([{ time: 0, dur: 1e6, t0: 0, env, step: 1, loop: [2, 8] }], 'purr', 1.5) === 1);
  const up = X.skeleton({ ...X.NEUTRAL, tailLong: 0.3 }), at = X.skeleton(X.NEUTRAL), far = k => Math.hypot(...[0, 1, 2].map(i => k.tip[i] - k.pos[X.B.t0][i])); ok('a pulled tail is a little longer', far(up) > far(at) * 1.25 && far(up) < far(at) * 1.35); }

// --- settings
{ const d = X.defaults(); ok('nothing changed, nothing in the link', X.encodeSettings(d) === ''); ok('the first evening is the start', JSON.stringify(X.preset('Two cats, one fence')) === JSON.stringify(d));
{ const q = X.preset('Simple tones'); ok('the simple tones keep their first settings', [q.voice, q.mood1, q.mood2, q.c1Pitch, q.c1Intensity, q.c1Duration, q.c1Noise, q.c1Vibrato, q.c1Volume, q.c2Pitch, q.c2Intensity, q.c2Duration, q.c2Noise, q.c2Vibrato, q.c2Volume, q.turns, q.pause, q.aggro].join() === 'Simple tones,hiss,growl,800,0.6,0.25,0.5,12,0.5,500,0.7,0.35,0.6,8,0.5,8,0.4,0.5' && !q.c1Rasp && !q.c2Rasp && !q.echo && !q.width && !q.escalation && !q.interrupt); }
  for (const [k, o] of Object.entries(X.PRESETS)) { const p = X.preset(k); ok(`evening "${k}" is within range and survives a link`, Object.keys(o).every(q => p[q] === o[q]) && JSON.stringify(X.decodeSettings(X.encodeSettings(p))) === JSON.stringify(p)); }
  const r = X.makeRand(3); let fine = true; for (let i = 0; i < 300; i++) { const s = X.surprise(r, d); fine &&= JSON.stringify(X.clean(s)) === JSON.stringify(s) && s.c1Coat !== s.c2Coat && JSON.stringify(X.decodeSettings(X.encodeSettings(s))) === JSON.stringify(s); } ok('300 surprises are all valid', fine);
  ok('nonsense is repaired', JSON.stringify(X.clean({ c1Pitch: 'x', turns: 1e9, mood1: 'bark', constructor: 1 })) === JSON.stringify({ ...d, turns: 40 })); ok('a broken link still opens', JSON.stringify(X.decodeSettings('#mood1=99&foo=1&c1Pitch=NaN&&=')) === JSON.stringify(d)); }

console.log(`${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
