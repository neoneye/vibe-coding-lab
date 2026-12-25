// Tests of the shared-code block in index.html: the voices, the ear, the conversation, the simple
// tones and the birds.
// Usage: node test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const block = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!block) { console.error('shared-code block not found'); process.exit(1); }
const { BirdCore: B, BirdForm: F, BirdVoices: V, BirdEar: E, BirdTalk: T, BirdTouch: H } = new Function(block[1] + '; return { BirdCore, BirdForm, BirdVoices, BirdEar, BirdTalk, BirdTouch };')();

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
// ---- The voices of real species, against published numbers ----
const SR = 44100, songs = (sp, n = 24) => Array.from({ length: n }, (_, k) => V.sing(sp, { bird: 1 + (k % 5), type: k, rnd: B.seeded(k * 13 + 5) })), median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const RULES = { // [lowest and highest Hz of the main tone], [shortest and longest song in s], where known from a source
  blackbird: [[1250, 11500], [1.4, 4]], robin: [[1300, 10800], [1.2, 4.2]], nightingale: [[900, 11000], [1, 7]], songthrush: [[1200, 10400], [3.5, 14]], greattit: [[2300, 8000], [1.4, 5]], wren: [[2300, 11000], [3.6, 10]],
  cuckoo: [[400, 900], [5, 11]], chiffchaff: [[2700, 7600], [3, 8]], chaffinch: [[1700, 7500], [1.7, 3.2]], bluetit: [[3200, 9000], [0.8, 1.7]], woodpigeon: [[230, 650], [5, 11]], tawnyowl: [[650, 950], [5, 8]]
};
ok('a rule for every species', V.NAMES.length === 12 && V.NAMES.every(n => RULES[n]));
for (const sp of V.NAMES) {
  const [[lo, hi], [a, b]] = RULES[sp], S = V.SP[sp], list = songs(sp); let min = 1e9, max = 0;
  for (const s of list) { for (const e of s.els) for (let i = 0; i <= 8; i++) { const f = V.hz(e, i / 8); min = Math.min(min, f); max = Math.max(max, f); } ok(sp + ' length', s.total >= a && s.total <= b, s.total.toFixed(2)); ok(sp + ' notes in order', s.els.every((e, i) => e.d > 0 && isFinite(e.t) && (!i || e.t >= s.els[i - 1].t))); }
  ok(sp + ' pitch', min >= lo && max <= hi, `${min | 0}…${max | 0}`);
  ok(sp + ' has a song, a call and an alarm', ['song', 'call', 'alarm'].every(kind => { const s = V.sing(sp, { kind, rnd: B.seeded(3) }); return s.els.length > 0 && (kind === 'song' || s.name.length > 3); }));
  ok(sp + ' pauses', S.pause[0] >= 0.5 && S.pause[1] > S.pause[0]);
  const one = V.sing(sp, { type: 0, rnd: B.seeded(1) }), same = V.sing(sp, { type: 0, rnd: B.seeded(1) }), again = V.sing(sp, { type: 0, rnd: B.seeded(2) }), other = V.sing(sp, { type: 0, bird: 9, rnd: B.seeded(1) });
  ok(sp + ' same numbers, same song', JSON.stringify(one) === JSON.stringify(same)); ok(sp + ' never quite the same twice', one.els[0].f[0] !== again.els[0].f[0]); ok(sp + ' individuals differ', JSON.stringify(one.els) !== JSON.stringify(other.els));
  for (const kind of ['song', 'call', 'alarm']) {
    const s = V.sing(sp, { kind, type: 1, rnd: B.seeded(4) }), x = V.render(s, SR); let peak = 0, jump = 0; for (let i = 1; i < x.length; i++) { peak = Math.max(peak, Math.abs(x[i])); jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); }
    ok(`${sp} ${kind} sound`, x.every(isFinite) && peak > 0.3 && peak <= 0.81 && near(x.length / SR, s.total + 0.03, 0.01), String(peak)); ok(`${sp} ${kind} starts and ends without a click`, Math.abs(x[0]) < 0.01 && Math.abs(x[x.length - 1]) < 0.01);
  }
}
{ // numbers of single species
  for (const s of songs('cuckoo')) { const cu = s.els.filter((e, i) => i % 2 === 0), m = 60 / ((cu[cu.length - 1].t - cu[0].t) / (cu.length - 1)); ok('cuckoo 36 to 48 calls a minute', m > 35 && m < 49.5, m.toFixed(1)); ok('cuckoo falls about a minor third', near(12 * Math.log2(V.hz(s.els[0], 0.5) / V.hz(s.els[1], 0.5)), 3.2, 0.7)); }
  for (const s of songs('songthrush')) { const f = s.els.filter(e => !e.v).map(e => Math.log2(V.hz(e, 0.5))), runs = []; let i = 0; while (i < f.length) { let L = 1, k = 1; for (let q = 1; q < 7 && i + 2 * q <= f.length; q++) if (Array.from({ length: q }, (_, j) => Math.abs(f[i + j] - f[i + q + j]) < 0.12).every(Boolean)) { L = q; break; } while (i + (k + 1) * L <= f.length && Array.from({ length: L }, (_, j) => Math.abs(f[i + j] - f[i + k * L + j]) < 0.14).every(Boolean)) k++; runs.push(k); i += k * L; } ok('song thrush says things again', runs.filter(k => k >= 2).length >= runs.length * 0.6, runs.join()); }
  for (const s of songs('greattit')) { const t = s.els.map(e => e.t), n = s.els.length, per = (t[n - 1] - t[0]) / (n / 2); ok('great tit: a pair of notes in a quarter to three quarters of a second', per > 0.22 && per < 0.8, per.toFixed(2)); }
  let fastest = 0; for (const s of songs('wren')) { ok('wren: many notes', s.els.length >= 60, String(s.els.length)); for (let i = 0; i + 16 < s.els.length; i++) fastest = Math.max(fastest, 16 / (s.els[i + 16].t - s.els[i].t)); } ok('wren: the fastest trill has 34 to 42 notes a second', fastest > 34 && fastest < 42, fastest.toFixed(1));
  ok('blackbird flutes between 1.3 and 3.2 kHz', songs('blackbird').every(s => { const e = s.els.filter(q => q.t < s.total * 0.45 && q.d > 0.08); return e.every(q => V.hz(q, 0.5) > 1300 && V.hz(q, 0.5) < 3300); }));
  const fin = [0, 1, 2].map(type => median(Array.from({ length: 15 }, (_, k) => V.sing('chaffinch', { type, rnd: B.seeded(k + 1) }).total)).toFixed(2)); ok('chaffinch: song types of 2.1 to 2.9 s', fin.every(v => v > 2 && v < 3), fin.join());
  ok('wood pigeon coos in fives', V.sing('woodpigeon', { rnd: B.seeded(2) }).els.length % 5 === 0);
}
// Strongest frequency of a piece of sound.
const strongest = (x, at, n = 2048) => { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); E.fft(re, im); let b = 1, p = 0; for (let i = 2; i < n / 2; i++) { const v = re[i] ** 2 + im[i] ** 2; if (v > p) { p = v; b = i; } } return b * SR / n; };
{
  const s = { els: [{ t: 0, d: 0.3, f: [2000, 2000], a: 1, h: [0.05] }, { t: 0.4, d: 0.3, f: [5000, 5000], a: 1, h: [0.05] }], total: 0.7, loud: 1 }, x = V.render(s, SR);
  ok('sounds at the pitch that is written', near(strongest(x, 4000), 2000, 25) && near(strongest(x, 22000), 5000, 25)); const slow = V.render(s, SR, { slow: 0.5 }); ok('half speed: an octave lower and twice as long', near(strongest(slow, 9000), 1000, 25) && near(slow.length / x.length, 2, 0.05));
  const [l, rr] = V.woodland(SR, 8, 0.35), at = l.findIndex(v => Math.abs(v) > 0.3), e = (a, from, to) => { let q = 0; for (let i = from; i < Math.min(to, a.length); i++) q += a[i] * a[i]; return q; }; ok('the wood: first the bird itself, then the echo', at > 0 && at < 100 && e(l, 0, 200) > e(l, 200, l.length)); ok('the echo dies away', e(l, SR * 0.8 | 0, l.length) < 0.02 * e(l, 200, SR * 0.3 | 0)); ok('left and right differ', l.some((v, i) => i > 300 && Math.abs(v - rr[i]) > 1e-4));
  ok('high notes fade sooner', V.lossDb(8000, 100) > V.lossDb(1000, 100) + 6 && V.lossDb(500, 100) < 4); ok('far away the echo counts for more', (() => { const f = V.woodland(SR, 100, 0.35)[0]; return e(f, 200, f.length) / e(f, 0, 200) > 3 * e(l, 200, l.length) / e(l, 0, 200); })());
}

// ---- The ear ----
const room = (secs, sr, hiss = 0.004, seed = 3) => { const r = B.seeded(seed), x = new Float32Array(Math.round(secs * sr)); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = r() * 2 - 1; a += (w - a) * 0.02; b += (w - b) * 0.2; x[i] = hiss * (a * 4 + b * 0.6 + w * 0.15); } return x; };
const tone = (x, sr, t, d, f, amp = 0.07, harm = [1]) => { let ph = 0; const i0 = Math.round(t * sr), n = Math.round(d * sr); for (let i = 0; i < n; i++) { const hz = typeof f === 'function' ? f(i / n) : f; ph += hz / sr; let v = 0; harm.forEach((h, k) => { v += h * Math.sin(2 * Math.PI * (k + 1) * ph); }); x[i0 + i] += amp * v * Math.min(1, i / (0.02 * sr), (n - i) / (0.03 * sr)); } };
const listen = (x, sr, o) => { const e = new E.Ear(sr, o), ev = []; for (let i = 0; i < x.length; i += 700) ev.push(...e.push(x.subarray(i, i + 700))); return { e, ev, phrases: ev.filter(v => v.type === 'phrase'), bangs: ev.filter(v => v.type === 'bang').length }; };
const VOICE = [1, 0.7, 0.5, 0.3, 0.2], mid = n => Math.pow(2, n.f.reduce((a, f) => a + Math.log2(f), 0) / n.f.length), like = (n, d, f0, f1) => near(n.d, d, 0.045) && near(n.f[0] / f0, 1, 0.03) && near(n.f[n.f.length - 1] / f1, 1, 0.04);
for (const sr of [44100, 48000, 96000]) for (const hiss of [0.002, 0.02]) {
  const tag = ` (${sr} Hz, room noise ${hiss})`; let x = room(3.5, sr, hiss), h; tone(x, sr, 0.6, 0.2, 1500); tone(x, sr, 0.9, 0.2, 2000); tone(x, sr, 1.2, 0.4, u => 2500 - 700 * u); h = listen(x, sr);
  const n = h.phrases.length === 1 ? h.phrases[0].phrase.notes : []; ok('three whistles' + tag, n.length === 3 && like(n[0], 0.2, 1500, 1500) && like(n[1], 0.2, 2000, 2000) && like(n[2], 0.4, 2500, 1800), JSON.stringify(n)); ok('their rhythm' + tag, n.length === 3 && near(n[1].t, 0.3, 0.03) && near(n[2].t, 0.6, 0.03)); ok('done about half a second after the last note' + tag, h.phrases.length === 1 && h.phrases[0].t - 1.6 > 0.4 && h.phrases[0].t - 1.6 < 0.56, String(h.phrases[0] && h.phrases[0].t));
  x = room(3.5, sr, hiss); tone(x, sr, 0.6, 0.3, 150, 0.06, VOICE); tone(x, sr, 1.0, 0.3, 190, 0.06, VOICE); tone(x, sr, 1.4, 0.5, u => 225 - 60 * u, 0.06, VOICE); h = listen(x, sr); const m = h.phrases.length === 1 ? h.phrases[0].phrase.notes : []; ok('three hums' + tag, m.length === 3 && h.phrases[0].phrase.voice && like(m[0], 0.3, 150, 150) && like(m[1], 0.3, 190, 190) && like(m[2], 0.5, 225, 165), JSON.stringify(m));
  x = room(3, sr, hiss); for (let i = 0; i < 5; i++) tone(x, sr, 0.6 + i * 0.16, 0.11, 2200); h = listen(x, sr); ok('five quick notes at one pitch' + tag, h.phrases.length === 1 && h.phrases[0].phrase.notes.length === 5, String(h.phrases[0] && h.phrases[0].phrase.notes.length));
  x = room(3, sr, hiss); tone(x, sr, 0.6, 0.3, u => 6000 + 1500 * u, 0.05); h = listen(x, sr); ok('a high chirp' + tag, h.phrases.length === 1 && like(h.phrases[0].phrase.notes[0], 0.3, 6000, 7500));
  x = room(3, sr, hiss); tone(x, sr, 0, 3, 120, 0.03, [1, 0.2, 0.1]); tone(x, sr, 1, 0.4, 1800, 0.05); h = listen(x, sr); ok('a whistle over the hum of the mains' + tag, h.phrases.length === 1 && h.phrases[0].phrase.notes.some(q => like(q, 0.4, 1800, 1800)));
}
{
  const sr = 48000, r = B.seeded(8), n = () => r() * 2 - 1; for (const hiss of [0.01, 0.05, 0.2]) { const h = listen(room(6, sr, hiss, 5), sr); ok('noise is nobody', h.phrases.length === 0 && h.bangs === 0, String(hiss)); }
  let x = room(4, sr); for (const t of [0.5, 0.62, 0.9, 1.3, 1.42, 2]) for (let i = 0; i < 900; i++) x[Math.round(t * sr) + i] += 0.1 * n() * Math.exp(-i / 190); let h = listen(x, sr); ok('typing is nobody', h.phrases.length === 0);
  x = room(3, sr); for (let i = 0; i < 0.15 * sr; i++) x[sr + i] += 0.9 * n() * Math.exp(-i / 1400); h = listen(x, sr); ok('a clap is a bang and not a phrase', h.bangs === 1 && h.phrases.length === 0);
  x = room(4, sr); let t = 0.5; for (const [f, d, g] of [[140, 0.12, 0.05], [170, 0.1, 0.04], [155, 0.2, 0.12], [130, 0.15, 0.05], [180, 0.12, 0.06], [150, 0.25, 0.1]]) { tone(x, sr, t, d, u => f * (1 + 0.25 * Math.sin(u * 3)), 0.06, [1, 0.8, 0.9, 0.4, 0.5, 0.3]); t += d; for (let i = 0; i < g * sr; i++) x[Math.round(t * sr) + i] += 0.015 * n(); t += g; } h = listen(x, sr); ok('speech becomes one phrase of some notes', h.phrases.length === 1 && h.phrases[0].phrase.notes.length >= 3 && h.phrases[0].phrase.notes.length <= 7 && h.phrases[0].phrase.notes.every(q => mid(q) > 100 && mid(q) < 300));
  // While a bird sings the ear only learns, and the dying echo is no phrase; a whistle right after it is.
  const cuckoo = V.render(V.sing('cuckoo', { rnd: B.seeded(1) }), sr), [ir] = V.woodland(sr, 8, 0.6), last = cuckoo.subarray(cuckoo.length - Math.round(0.4 * sr)), wet = room(3.4, sr); for (let i = 0; i < last.length; i += 1) if (last[i]) for (let k = 0; k < ir.length; k += 7) if (i + k < wet.length) wet[i + k] += last[i] * ir[k] * 0.5; const cut = Math.round((0.4 + 0.4) * sr);
  const quiet = wet.slice(), asked = wet.slice(); tone(asked, sr, 1.1, 0.25, 1700); for (const [name, sound, want] of [['the last echo is not heard as you', quiet, 0], ['a whistle just after it is', asked, 1]]) { const e = new E.Ear(sr); for (let i = 0; i < cut; i += 480) e.learn(sound.subarray(i, Math.min(cut, i + 480))); const ev = []; for (let i = cut; i < sound.length; i += 480) ev.push(...e.push(sound.subarray(i, i + 480))); ok(name, ev.filter(v => v.type === 'phrase').length === want); }
}

// ---- The answers ----
for (const sp of V.NAMES) for (const name in T.READY) {
  const q = T.READY[name], A = V.SP[sp].answer, copy = T.answer(sp, q, { free: 0, rnd: B.seeded(2), vary: 0 });
  ok(`${sp} repeats “${name}”`, copy.way === 'copy' && copy.sung === q.notes.length && copy.heard === q.notes.length);
  const slack = A.bite ? Math.pow(2, A.bite) * 1.3 : 1.12, all = copy.els.flatMap(e => e.f), lo = A.pitchTrue ? 950 : A.range[0] * 1000 / slack, hi = A.pitchTrue ? 8500 : A.range[1] * 1000 * slack; if (sp !== 'chiffchaff' && sp !== 'robin') ok(`${sp} stays in its range`, Math.min(...all) > lo && Math.max(...all) < hi, `${Math.min(...all) | 0}…${Math.max(...all) | 0}`);
  for (const free of [0.45, 1]) { const a = T.answer(sp, q, { free, rnd: B.seeded(5), excited: 0.5 }), x = V.render(a, 22050); ok(`${sp} answers “${name}” at ${free}`, a.els.length > 0 && x.every(isFinite) && a.total < 16 && T.explain(sp, a).startsWith('You: '), T.explain(sp, a)); }
}
{ // contour: up stays up, down stays down
  const q = T.READY['Down the stairs'], w = T.READY['Two up, two down']; for (const sp of ['blackbird', 'nightingale', 'greattit', 'cuckoo', 'songthrush', 'chaffinch', 'woodpigeon', 'tawnyowl']) { const F2 = T.fit(sp, q), f = q.notes.map(n => F2.f(mid(n))); ok(sp + ' keeps the tune', f.every((v, i) => !i || v < f[i - 1])); const g = T.fit(sp, w), k = w.notes.map(n => g.f(mid(n))); ok(sp + ' keeps equal notes equal', near(k[1] / k[2], 1, 1e-6) && k[1] > k[0]); }
  const F3 = T.fit('blackbird', T.READY.Hello); ok('a blackbird meets your pitch', F3.octaves === 0 && F3.slide === 0 && near(F3.f(2000), 2000, 1e-6)); const hum = { notes: [{ t: 0, d: 0.4, f: [150, 150], a: 1 }], total: 0.4 }; ok('a hum goes up by whole octaves', T.fit('blackbird', hum).octaves === 4 && near(T.fit('blackbird', hum).f(150), 2400, 1));
}
{ // round and round: whistle, hear it, answer it, hear the answer
  const sr = 48000, q = T.READY['Down the stairs'], say = x => { const y = room(x.length / sr + 1.6, sr, 0.003); for (let i = 0; i < x.length; i++) y[i + Math.round(0.5 * sr)] += x[i] * 0.3; const h = listen(y, sr); return h.phrases.length === 1 ? h.phrases[0].phrase : null; };
  const you = say(T.whistle(q, sr)); ok('the ear hears the whistle of the page', you && you.notes.length === 4 && you.notes.every((n, i) => near(mid(n) / mid(q.notes[i]), 1, 0.02)));
  if (you) for (const [sp, slack] of [['blackbird', 0.2], ['nightingale', 0.2], ['cuckoo', 0.2], ['greattit', 0.35], ['tawnyowl', 0.6], ['woodpigeon', 0.4]]) { const a = T.answer(sp, you, { free: 0, vary: 0, rnd: B.seeded(1) }), back = say(V.render(a, sr)), k = back && back.notes.length === 4 ? back.notes.map((n, i) => Math.log2(mid(n) / mid(you.notes[i]))) : []; ok(`the answer of the ${sp} is your phrase, moved as a whole or squeezed a little`, k.length === 4 && Math.max(...k) - Math.min(...k) < slack && back.notes.every((n, i) => !i || mid(n) < mid(back.notes[i - 1]) * 0.96), JSON.stringify(back && back.notes.map(mid))); }
}
{ // a bird loses interest, gets excited, is startled
  const m = new T.Mind(B.seeded(5)), q = T.READY.Hello; let e = m.excited; const first = m.hear(q); ok('answers at first', first.act === 'answer' && first.delay < 0.5); ok('and gets excited', m.excited > e); for (let i = 0; i < 9; i++) m.hear(q); ok('the same again and again bores it', m.interest < 0.3); const acts = Array.from({ length: 30 }, () => m.hear(q).act); ok('then it often does not answer', acts.filter(a => a !== 'answer').length > 12); e = m.interest; m.hear(T.READY['Down the stairs']); ok('something new wakes it', m.interest > e);
  const slow = new T.Mind(() => 0.5), d0 = slow.hear(q).delay; slow.excited = 0.95; ok('an excited bird answers sooner', slow.hear(T.READY['One long note']).delay < d0 * 0.75); const b = slow.bang(); ok('a bang silences it or makes it call', ['alarm', 'silence'].includes(b.act) && slow.hush > 0 && slow.fear === 1);
  const idle = new T.Mind(() => 0.5), did = []; for (let s = 0; s < 120; s += 0.1) { const a = idle.wait(0.1); if (a) did.push(a); } ok('left alone it sings, calls and gives up', did.join() === 'sing,call,leave');
  ok('alike', T.alike(q, q) === 1 && T.alike(q, T.READY['Down the stairs']) < 0.5);
  const p = T.strokes([[{ t: 0.2, y: 0.4 }, { t: 0.5, y: 0.6 }], [{ t: 1, y: 0.5 }, { t: 1.2, y: 0.5 }]]); ok('strokes become notes', p.notes.length === 2 && near(p.notes[1].t, 0.8, 1e-9) && p.notes[0].f[p.notes[0].f.length - 1] > p.notes[0].f[0] && near(T.padY(T.padHz(0.3)), 0.3, 1e-9));
}
{ // links of both kinds
  const def = { a: 1 }, one = B.unpackState(B.packState({ a: 2 }, def, []), def), two = B.unpackState(B.packState({ a: 2 }, def, [], 2), def); ok('link versions', one.version === 1 && two.version === 2 && two.state.a === 2 && B.unpackState(B.packState({ a: 2 }, def, [], 3), def) === null);
}

// ---- a hand on a bird ----
{
  const sr = 32000, run = (sp, kind, o = {}, seed = 5) => { const s = V.handled(sp, kind, { rnd: B.seeded(seed), ...o }); return { s, d: V.render(s, sr) }; };
  const peak = d => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  for (const sp of V.NAMES) {
    const song = V.render(V.sing(sp, { rnd: B.seeded(5) }), sr);
    for (const kind of ['sub', 'snap', 'distress', 'wings']) { let fine = true, lo = 9, hi = 0, len = [9, 0]; for (let seed = 1; seed < 6; seed++) { const { s, d } = run(sp, kind, {}, seed), p = peak(d); fine &&= d.every(isFinite) && !!s.name && s.species === sp && s.els.every(e => e.t >= 0 && e.d > 0 && e.f.every(f => f > 80 && f < 14000)); lo = Math.min(lo, p); hi = Math.max(hi, p); len = [Math.min(len[0], s.total), Math.max(len[1], s.total)]; } ok(`${sp} ${kind}`, fine && lo > 0.03 && hi < 0.95 && len[0] > 0.05 && len[1] < 3.6, `${lo.toFixed(2)}-${hi.toFixed(2)}, ${len.map(v => v.toFixed(2))} s`); }
    ok(sp + ' sings softly under the hand', peak(run(sp, 'sub').d) < peak(song) * 0.65); ok(sp + ' stroked longer sings longer', run(sp, 'sub', { sec: 3 }).s.total > run(sp, 'sub', { sec: 1 }).s.total + 1);
    ok(sp + ' cries higher when pulled harder', near(run(sp, 'distress', { up: 5 }).s.els[0].f[0] / run(sp, 'distress').s.els[0].f[0], 2 ** (5 / 12), 1e-6));
  }
  const a = V.sing('robin', { kind: 'alarm', rnd: B.seeded(1) }), w = V.handled('robin', 'wings', { rnd: B.seeded(1) }), j = V.after(w, a, -0.1); ok('two sounds of one bird joined', j.els.length === a.els.length + w.els.length && near(j.total, Math.max(w.total, w.total - 0.1 + a.total), 1e-9) && j.els.every((e, i) => !i || e.t >= j.els[i - 1].t) && w.els[0].t === 0);
  const d = new H.Deck(B.seeded(3)), got = Array.from({ length: 60 }, () => d.draw(H.CLICK.breast)); ok('no sound twice in a row', got.every((k, i) => k !== got[i - 1]) && new Set(got).size === 3);
  ok('every place gets several sounds and has words', ['head', 'breast', 'back', 'tail'].every(p => new Set(H.CLICK[p]).size >= 3 && H.WORDS[p].length > 2)); const lines = Object.values(H.WORDS).flat(); ok('no line twice', new Set(lines).size === lines.length);
  const stroke = (part, f, sec = 20) => { const p = new H.Stroke(part, () => 0.5), out = []; for (let t = 0; t < sec; t += 1 / 60) { p.move(f(t) / 60); const m = p.step(1 / 60); if (m && m !== out[out.length - 1]) out.push(m); if (m === 'enough') break; } return out.join(); };
  ok('stroking', stroke('back', t => t % 0.7 < 0.5 ? 1 : -2.5) === 'stroke,enough'); ok('ruffling', stroke('back', () => -1) === 'ruffle,enough'); ok('the head may be scratched both ways', stroke('head', t => 2 * Math.sin(t * 12), 6) === 'stroke'); ok('a hand that lies still', stroke('breast', t => t < 0.3 ? 1 : 0) === 'stroke');
}

// ---- the birds ----
const { vec: VEC } = F, SP = Object.keys(F.SPECIES);
ok('every voice has a bird', Object.keys(B.presets).every(n => SP.includes(n)));
for (const [name, mod] of [...SP.map(n => [n, {}]), ['robin', { seed: 17, crest: 1.5, bill: 3, tail: 2.4, girth: 1.35, head: 1.35 }], ['wren', { seed: 3, bill: 0.5, tail: 0.4, girth: 0.8, head: 0.8 }]]) {
  const b = F.build(name, mod), tag = name + (mod.seed ? ' invented' : ''), S = b.surface;
  ok(tag + ' numbers', b.feathers.every(isFinite) && b.verts.every(isFinite)); ok(tag + ' index', b.index.every(i => i < b.verts.length / F.VERT));
  ok(tag + ' plumage', b.count > 1500 && b.count < 7000, String(b.count));
  let even = true; for (let i = 0; i < b.eyes.length; i++) even = even && b.eyes.length === 2 && near(b.eyes[0].c[2], -b.eyes[1].c[2], 1e-9); ok(tag + ' two eyes, one a side', even);
  ok(tag + ' eyes stand in the head and look out of it', b.eyes.every(e => S.f(e.c) < 0 && S.f(VEC.add(e.c, e.ax, e.r)) > 0));
  ok(tag + ' bill in front of the eyes', b.bill.tip[0] > b.eyes[0].c[0] + b.headR * 0.5);
  { // each toe ends on the bark; three forward and one back, or two and two
    const bd = VEC.norm([0.8, 0, 0.6]), axis = [b.ground[0], b.ground[1] - b.branchR, 0]; let on = true, fwd = [];
    for (const f of b.feet) { let k = 0; for (const e of f.toes) { const rel = VEC.sub(e, axis), d = VEC.len(VEC.sub(rel, VEC.mul(bd, VEC.dot(rel, bd)))); on = on && d > b.branchR && d < b.branchR + 0.05; if (e[0] > f.foot[0]) k++; } fwd.push(k); }
    ok(tag + ' toes on the branch', on); ok(tag + ' toes forward', fwd.every(k => k === (b.zygo ? 2 : 3)), fwd.join()); ok(tag + ' four toes', b.feet.every(f => f.toes.length === 4));
  }
}
ok('only the cuckoo has two toes behind', SP.filter(n => F.build(n).zygo).join() === 'cuckoo');
{ const a = F.build('beeper'), b = F.build('beeper'); ok('same bird twice', a.feathers.every((v, i) => v === b.feathers[i])); }

console.log(`${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
