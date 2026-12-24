// Tests of the shared-code block in index.html: the song generator, the sound graph and the birds.
// Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const block = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!block) { console.error('shared-code block not found'); process.exit(1); }
const { BirdCore: B, BirdForm: F } = new Function(block[1] + '; return { BirdCore, BirdForm };')();

let bad = 0, good = 0;
const ok = (name, pass, more = '') => { if (pass) good++; else { bad++; console.error('FAIL ' + name + ' ' + more); } };
const near = (a, b, e) => Math.abs(a - b) <= e;
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 16);

// Stands in for an AudioContext and writes down every call.
function recorder(currentTime) {
  const log = []; let id = 0;
  const param = o => ({ set value(v) { log.push(`${o}.value=${v}`); }, ...Object.fromEntries(['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime'].map(f => [f, (v, t) => { if (!isFinite(v) || !isFinite(t) || t < 0) throw new Error(`${o}.${f}(${v}, ${t})`); log.push(`${o}.${f}(${v},${t})`); }])) });
  const node = (kind, ps) => { const n = { __id: kind + (id++) }; log.push('new ' + n.__id); for (const p of ps) n[p] = param(n.__id + '.' + p); n.connect = x => log.push(`${n.__id}->${x.__id || 'param'}`); n.start = t => log.push(`${n.__id}.start(${t})`); n.stop = t => log.push(`${n.__id}.stop(${t})`); Object.defineProperty(n, 'type', { set(v) { log.push(`${n.__id}.type=${v}`); } }); return n; };
  return { log, currentTime, sampleRate: 8000, createOscillator: () => node('osc', ['frequency', 'detune']), createGain: () => node('gain', ['gain']), createBiquadFilter: () => node('biquad', ['frequency', 'Q']), createBufferSource: () => node('source', []), createConvolver: () => node('convolver', []), createStereoPanner: () => node('panner', ['pan']), createBuffer: (c, n) => { const d = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: i => d[i] }; }, out: { __id: 'OUT' } };
}
const voice = name => ({ ...B.presets[name], ...B.NEUTRAL, ...B.PLACE, ...B.presets[name].more });

// The tone generator and its four first voices: digests of 20 seeded phrases with their
// mutations, and of every call each of them makes to the audio system.
const DIGEST = {
  blackbird: ['39d4ec0789657d4b', 'ae5bd6c4be7d08c4'],
  robin: ['b75944de1bc5687c', 'a8787b35430eeb2a'],
  beeper: ['8e0085d9eac96bb2', 'd21f3a1d43297ede'],
  nightingale: ['f52e61ad1fa55e6c', '2a81c2c14191c13f']
};
for (const name in DIGEST) {
  let phrases = '', calls = '';
  for (let s = 1; s <= 20; s++) {
    const rnd = B.seeded(s), p = B.generatePhrase(name, rnd), m = B.mutatePhrase(p, 0.2, rnd), c = recorder(s * 0.37), P = voice(name);
    phrases += JSON.stringify(p) + JSON.stringify(m);
    B.scheduleSong(c, B.placeSong(c, c.out, P, 0.5), m, P, P.wave); calls += c.log.join('\n');
  }
  ok(name + ' phrases', sha(phrases) === DIGEST[name][0]); ok(name + ' sound', sha(calls) === DIGEST[name][1]);
}

// A slider can only hold its own steps, so a preset must lie on them.
for (const [, id, a, b, st] of html.matchAll(/<input type="range" id="(\w+)" min="([\d.]+)" max="([\d.]+)" value="[\d.]+" step="([\d.]+)"/g)) for (const name in B.presets) { const v = B.presets[name][id], k = (v - a) / st; ok(`${name} ${id} on the slider`, v >= +a && v <= +b && near(k, Math.round(k), 1e-6), String(v)); }

for (const name in B.presets) {
  const P = voice(name);
  for (let s = 1; s <= 30; s++) {
    const rnd = B.seeded(s * 31), p = B.generatePhrase(name, rnd);
    ok(name + ' notes in range', p.length > 1 && p.every(n => n.pitch >= 0 && n.pitch <= 1 && n.durMul > 0 && n.glide >= 0 && n.glide <= 1));
    const r = B.replyTo(p, 0.2, rnd); ok(name + ' reply length', Math.abs(r.length - p.length) <= 1);
    const line = B.timeline(p, P), c = recorder(0), song = B.scheduleSong(c, c.out, p, P, P.wave);
    ok(name + ' picture and sound end together', near(song.end - song.start, line.total, 1e-9));
    const starts = c.log.filter(x => /^osc\d+\.start/.test(x)).map(x => +x.match(/\((.*)\)/)[1]);
    ok(name + ' every note starts on the line', line.notes.every(n => starts.some(t => near(t - song.start, n.t, 1e-9))));
    ok(name + ' frequencies can be heard', line.notes.every(n => n.freq > 100 && n.freq < 12000));
  }
}
{ // the cuckoo's two notes, a falling minor third
  const line = B.timeline(B.generatePhrase('cuckoo', B.seeded(1)), voice('cuckoo')).notes; ok('minor third', near(12 * Math.log2(line[0].freq / line[1].freq), 3, 1e-6)); ok('repeats two notes', line.length % 2 === 0 && near(line[0].freq, line[2].freq, 1e-9));
}
{ // the song thrush says each motif two to four times
  for (let s = 1; s < 40; s++) { const p = B.generatePhrase('songthrush', B.seeded(s)).map(n => n.pitch), runs = []; let i = 0; while (i < p.length) { let L = 2; while (p[i + L] !== undefined && p[i + L] !== p[i]) L++; if (p[i + L] === undefined) { ok('motif repeats', false, 'seed ' + s); break; } let k = 1; while (p[i + k * L] === p[i]) k++; runs.push(k); i += k * L; } ok('two to four times', runs.length >= 2 && runs.every(k => k >= 2 && k <= 4), runs.join()); }
}
{ // the added stages, all at once and at their limits
  const p = B.generatePhrase('nightingale', B.seeded(9));
  for (const more of [{ trill: 45 }, { voice2: 1, interval: -12 }, { air: 1 }, { repeats: 5 }, { speed: 0.1 }, { speed: 1.5 }, { decay: 0.3, duration: 0.03 }, { trill: 20, voice2: 0.5, air: 0.4, repeats: 3, speed: 0.3, distance: 200, echo: 1, stereo: 1 }]) {
    const P = { ...voice('nightingale'), ...more }, c = recorder(0); let err = ''; try { B.scheduleSong(c, B.placeSong(c, c.out, P, 0.5), p, P, 'sine'); } catch (e) { err = e.message; } ok('stages ' + JSON.stringify(more), !err, err);
  }
  const P = voice('blackbird'), slow = B.timeline(p, { ...P, speed: 0.25 }), fast = B.timeline(p, P); ok('slow motion: four times longer, two octaves lower', near(slow.total, fast.total * 4, 1e-9) && near(slow.notes[0].freq, fast.notes[0].freq / 4, 1e-9));
  ok('said three times', B.timeline(p, { ...P, repeats: 3 }).notes.length === 3 * p.length);
  const n = fast.notes.find(q => q.startFreq !== q.freq); ok('glide', near(B.freqAt(n, 0, { ...P, vibDepth: 0 }), n.startFreq, 1e-6) && near(B.freqAt(n, n.dur, { ...P, vibDepth: 0 }), n.freq, 1e-6));
  ok('level', B.levelAt(n, -1, P) === 0 && B.levelAt(n, n.dur * 0.5, P) > 0.5 && B.levelAt(n, n.dur + 1, P) === 0);
  ok('far is softer and duller', B.distanceEffect(100).gain < 0.2 && B.distanceEffect(100).cutoff < B.distanceEffect(10).cutoff && B.distanceEffect(1).gain === 1);
}
{ // settings in a link
  const def = { a: 1, b: 'x', c: true }, st = { a: 2.5, b: 'y', c: false }, ph = B.generatePhrase('robin', B.seeded(2)), t = B.packState(st, def, ph), r = B.unpackState(t, def, { a: [0, 5], b: ['x', 'y'] });
  ok('round trip', r && r.state.a === 2.5 && r.state.b === 'y' && r.state.c === false && r.phrase.length === ph.length && near(r.phrase[0].pitch, ph[0].pitch, 1e-4)); ok('link characters', /^[\w-]+$/.test(t));
  const evil = B.unpackState(B.packState({ a: 99, b: '<img>', c: true }, def, []), def, { a: [0, 5], b: ['x', 'y'] }); ok('limits', evil.state.a === 5 && !('b' in evil.state)); ok('rubbish', B.unpackState('!!!', def) === null && B.unpackState('', def) === null);
}
// ---- the birds ----
const { vec: V } = F, SP = Object.keys(F.SPECIES);
ok('every voice has a bird', Object.keys(B.presets).every(n => SP.includes(n)));
for (const [name, mod] of [...SP.map(n => [n, {}]), ['robin', { seed: 17, crest: 1.5, bill: 3, tail: 2.4, girth: 1.35, head: 1.35 }], ['wren', { seed: 3, bill: 0.5, tail: 0.4, girth: 0.8, head: 0.8 }]]) {
  const b = F.build(name, mod), tag = name + (mod.seed ? ' invented' : ''), S = b.surface;
  ok(tag + ' numbers', b.feathers.every(isFinite) && b.verts.every(isFinite)); ok(tag + ' index', b.index.every(i => i < b.verts.length / F.VERT));
  ok(tag + ' plumage', b.count > 1500 && b.count < 7000, String(b.count));
  let even = true; for (let i = 0; i < b.eyes.length; i++) even = even && b.eyes.length === 2 && near(b.eyes[0].c[2], -b.eyes[1].c[2], 1e-9); ok(tag + ' two eyes, one a side', even);
  ok(tag + ' eyes stand in the head and look out of it', b.eyes.every(e => S.f(e.c) < 0 && S.f(V.add(e.c, e.ax, e.r)) > 0));
  ok(tag + ' bill in front of the eyes', b.bill.tip[0] > b.eyes[0].c[0] + b.headR * 0.5);
  { // each toe ends on the bark; three forward and one back, or two and two
    const bd = V.norm([0.8, 0, 0.6]), axis = [b.ground[0], b.ground[1] - b.branchR, 0]; let on = true, fwd = [];
    for (const f of b.feet) { let k = 0; for (const e of f.toes) { const rel = V.sub(e, axis), d = V.len(V.sub(rel, V.mul(bd, V.dot(rel, bd)))); on = on && d > b.branchR && d < b.branchR + 0.05; if (e[0] > f.foot[0]) k++; } fwd.push(k); }
    ok(tag + ' toes on the branch', on); ok(tag + ' toes forward', fwd.every(k => k === (b.zygo ? 2 : 3)), fwd.join()); ok(tag + ' four toes', b.feet.every(f => f.toes.length === 4));
  }
}
ok('only the cuckoo has two toes behind', SP.filter(n => F.build(n).zygo).join() === 'cuckoo');
{ const a = F.build('beeper'), b = F.build('beeper'); ok('same bird twice', a.feathers.every((v, i) => v === b.feathers[i])); }

console.log(`${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
