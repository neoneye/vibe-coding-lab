// node audio-fft-transcribe/test.mjs -- takes the shared code out of index.html and checks it without a browser.
import fs from 'node:fs';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const Core = new Function(html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1] + '\nreturn Core;')();
let good = 0, bad = 0;
const ok = (c, name, extra = '') => { if (c) good++; else { bad++; console.log('FAIL', name, extra); } };
const near = (a, b, e, name) => ok(Math.abs(a - b) <= e, name, `${a} is not ${b} ± ${e}`);
const TAU = Math.PI * 2, rate = 44100, tone = (f, a, n, r = rate) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(TAU * f * i / r));
const put = a => { const s = new Core.Store(rate); s.push(a); return s; };

// ---- the transform
{ const n = 64, r = Core.rng(1), re = Float64Array.from({ length: n }, () => r() - .5), im = Float64Array.from({ length: n }, () => r() - .5), a = re.slice(), b = im.slice(); new Core.FFT(n).run(a, b); let worst = 0;
  for (let k = 0; k < n; k++) { let x = 0, y = 0; for (let i = 0; i < n; i++) { const c = Math.cos(TAU * k * i / n), s = -Math.sin(TAU * k * i / n); x += re[i] * c - im[i] * s; y += re[i] * s + im[i] * c; } worst = Math.max(worst, Math.abs(x - a[k]), Math.abs(y - b[k])); } ok(worst < 1e-10, 'the fast transform equals the slow one', worst); }

// ---- the analyser: compared with the standard's formulas written out the slow way, with smoothing over several calls
{ const n = 256, r = Core.rng(5), an = new Core.ByteAnalyser(n, .3, -90, -10), last = new Float64Array(n / 2); let wrong = 0, lit = 0;
  for (let call = 0; call < 5; call++) { const x = Float32Array.from({ length: n }, (_, i) => .3 * Math.sin(i * .3 * (call + 1)) + .02 * (r() - .5)), out = an.column(x);
    for (let k = 0; k < n / 2; k++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = x[i] * (.42 - .5 * Math.cos(TAU * i / n) + .08 * Math.cos(2 * TAU * i / n)); a += w * Math.cos(TAU * k * i / n); b -= w * Math.sin(TAU * k * i / n); }
      last[k] = .3 * last[k] + .7 * Math.hypot(a, b) / n; const v = Math.max(0, Math.min(255, Math.floor(255 / 80 * (20 * Math.log10(last[k]) + 90)))); if (v !== out[k]) wrong++; if (v) lit++; } }
  ok(wrong === 0, 'analyser bytes', wrong); ok(lit > 300, 'the analyser test is not about silence'); }

// ---- the transcript: the same lines as the plain rule, for 400 random runs of recognition results
{ const plain = () => { const lines = []; let interim = null; return { lines: () => interim ? [...lines, interim] : lines, on(event, elapsed) { for (let i = event.resultIndex; i < event.results.length; i++) { const res = event.results[i], text = res[0].transcript.trim(); if (!text) continue; if (res.isFinal) { interim = null; lines.push({ time: Core.formatTime(elapsed), text, final: true }); } else interim = { time: Core.formatTime(elapsed), text: text + '...', final: false }; } } }; };
  let wrong = 0, count = 0; const words = ['hello', ' what', 'are what is this ', '', '  ', 'ift', '<b>', 'æble'];
  for (let run = 0; run < 400; run++) { const r = Core.rng(run), a = plain(), b = new Core.Transcript(), results = []; let t = 0;
    for (let e = 0; e < 25; e++) { t += r() * 9000; let from = results.findIndex(x => !x.isFinal); if (from < 0) from = results.length; const n = from + 1 + Math.floor(r() * 3); for (let i = from; i < n; i++) results[i] = { isFinal: r() < .4, 0: { transcript: words[Math.floor(r() * words.length)] } }; const ev = { resultIndex: from, results: results.slice() }; a.on(ev, t); b.onResult(ev, t); if (JSON.stringify(a.lines()) !== JSON.stringify(b.lines())) wrong++; count += b.lines().length; } }
  ok(wrong === 0, 'transcript lines', wrong); ok(count > 5000, 'the transcript test has lines'); ok(Core.formatTime(71999) === '01:11' && Core.formatTime(0) === '00:00' && Core.formatTime(3600000) === '60:00', 'time of a line'); }

// ---- the store of samples
{ const s = new Core.Store(1000, 100), a = Float32Array.from({ length: 300000 }, (_, i) => i); for (let i = 0; i < a.length; i += 777) s.push(a.subarray(i, i + 777)); ok(s.length === 300000 && s.start > 0 && s.start <= 200000, 'the oldest sound is dropped, never too much', s.start);
  const o = s.read(299990, new Float32Array(20)); ok(o[0] === 299990 && o[9] === 299999 && o[10] === 0, 'reading over the end'); const p = s.read(s.start - 5, new Float32Array(10)); ok(p[4] === 0 && p[5] === s.start, 'reading before the start'); ok(s.read(262134, new Float32Array(20)).every((v, i) => v === 262134 + i), 'reading over a joint'); ok(new Core.Store(1000).read(-5, new Float32Array(10)).every(v => v === 0), 'reading from an empty store'); }

// ---- the fine spectrogram
for (const size of [256, 1024, 2048, 4096, 8192]) for (const shape of Object.keys(Core.WINDOWS)) { const st = put(tone(1500, 1, 20000)), S = new Core.Spectrum({ size, shape }), o = new Float32Array(S.bins); S.column(st, 10000, o); let b = 0; o.forEach((v, i) => { if (v > o[b]) b = i; }); near(b / S.bins * rate / 2, 1500, rate / S.n, `peak at 1500 Hz, ${size} ${shape}`); near(o[b], 0, size <= 2048 ? 1.6 : 4, `a full tone is 0 dB, ${size} ${shape}`); }
for (const f of [440, 1010, 3333]) { const st = put(tone(f, .5, 20000)), wide = o => { let m = -999; for (const v of o) m = Math.max(m, v); return o.filter(v => v > m - 20).length; }, A = new Core.Spectrum(), B = new Core.Spectrum({ crisp: 1 }), a = new Float32Array(A.bins), b = new Float32Array(B.bins); A.column(st, 10000, a); B.column(st, 10000, b); let k = 0; b.forEach((v, i) => { if (v > b[k]) k = i; }); near(k / B.bins * rate / 2, f, rate / B.n * .75, `sharpened peak at ${f} Hz`); ok(wide(b) < wide(a) * .6, 'sharpening narrows', `${wide(b)} against ${wide(a)}`); near(b[k], -6, 4, 'sharpening keeps the level'); }
{ const st = put(tone(800, .4, 9000)), S = new Core.Spectrum({ size: 512 }), a = new Float32Array(S.bins), b = new Float32Array(S.bins * 3); S.column(st, 4000, a); S.column(st, 4000, b, 1, 3); ok(a.every((v, i) => v === b[1 + i * 3]), 'columns woven into a block'); }

// ---- scales, notes, colours
for (const s of ['linear', 'mel', 'log']) for (const f of [60, 440, 1234, 7999]) near(Core.yToFreq(Core.freqToY(f, 0, 8000, s), 0, 8000, s), f, 1e-6, `scale ${s} there and back`);
ok(Core.noteName(440) === 'A4' && Core.noteName(261.6) === 'C4' && Core.noteName(0) === '', 'names of notes');
{ const at = i => Core.rainbow(i).join(); ok(at(0) === '0,0,0' && at(42) === '0,0,248' && at(86) === '0,255,255' && at(128) === '0,255,0' && at(170) === '255,255,0' && at(213) === '255,0,0' && at(255) === '255,255,255', 'the rainbow'); for (const k in Core.PALETTES) { const t = Core.paletteTable(k); ok(t.length === 1024 && t.every((v, i) => i % 4 < 3 || v === 255), 'palette ' + k); const lum = i => t[i * 4] * .3 + t[i * 4 + 1] * .6 + t[i * 4 + 2] * .1; ok(Math.abs(lum(255) - lum(0)) > 90, 'palette has range: ' + k); if (k !== 'rainbow' && k !== 'own') { const d = Math.sign(lum(255) - lum(0)); let back = 0; for (let i = 1; i < 256; i++) back = Math.max(back, -d * (lum(i) - lum(i - 1))); ok(back < 1.5, 'louder never turns back in ' + k, back); } } }

// ---- the voice that is made, and what is found in it
{ const v = Core.speak(Core.DEMOS.find(d => d.id === 'vowels').text, { melody: 0 }), st = put(v.samples), V = new Core.Voice(rate); ok(v.words.length === 10, 'ten vowels');
  for (const w of v.words) { const p = w.phones[1], m = (p.t0 + p.t1) / 2, k = Math.round(m / v.tracks.step), o = V.frame(st, m); near(o.f0 / v.tracks.f0[k], 1, .02, 'pitch in ' + w.text); near(o.f1 / v.tracks.f1[k], 1, .1, 'first resonance in ' + w.text); near(o.f2 / v.tracks.f2[k], 1, .08, 'second resonance in ' + w.text); }
  for (const f of [80, 145, 233, 410]) { const o = V.frame(put(Float32Array.from({ length: 9000 }, (_, i) => { let s = 0; for (let k = 1; k < 12; k++) s += Math.sin(TAU * f * k * i / rate) / k; return .2 * s; })), .1); near(o.f0, f, f * .01, 'pitch of a buzz'); } ok(V.frame(put(new Float32Array(9000)), .1).f0 === 0, 'silence has no pitch'); { const r = Core.rng(2); ok(V.frame(put(Float32Array.from({ length: 9000 }, () => r() - .5)), .1).f0 === 0, 'noise has no pitch'); } }
for (const d of Core.DEMOS) { const v = d.text ? Core.speak(d.text) : Core.testSignal(); let last = 0, fine = v.words.length > 0; for (const w of v.words) { if (w.t0 < last - 1e-9 || w.t1 <= w.t0 || w.t1 > v.seconds) fine = false; last = w.t1; } ok(fine, 'words in order: ' + d.id); ok(v.samples.every(x => Number.isFinite(x) && Math.abs(x) <= 1), 'sound within range: ' + d.id); if (d.text) ok(v.words.map(w => w.text).join(' ') === d.text, 'the words are the script: ' + d.id); }
{ const a = Core.speak('Hello.').samples, b = Core.speak('Hello.').samples; ok(a.length === b.length && a.every((x, i) => x === b[i]), 'the same text gives the same sound'); }
{ const said = s => Core.sounds(s).join(' '); ok(said('birds') === 'B ER D Z' && said('coffee') === 'K AA F IY', 'letters to sounds'); for (const w of 'transcription telephone nothing 1984 Copenhagen queue rhythm xylophone don’t'.split(' ')) ok(Core.sounds(w).length > 1 && Core.sounds(w).every(p => Core.PHONES[p] && Core.IPA[p]), 'sounds for ' + w); ok(Core.speak('!!! …').words.length === 0, 'nothing to say'); }

// ---- finding speech and placing words
{ const v = Core.speak('One. Two. Three.'), st = put(v.samples), V = new Core.Voice(rate), L = []; for (let i = 0; i * .01 < v.seconds; i++) L.push(V.frame(st, i * .01).db); const s = Core.findSpeech(L); ok(s.length === 3, 'three stretches of speech', JSON.stringify(s)); const w = Core.placeWords('one two three', s, 0, v.seconds); w.forEach((x, i) => { const t = v.words[i]; ok(Math.min(x.t1, t.t1) - Math.max(x.t0, t.t0) > .5 * (t.t1 - t.t0), 'placed on its sound: ' + x.text, `${x.t0} ${x.t1} against ${t.t0} ${t.t1}`); }); ok(Core.findSpeech(new Array(100).fill(-90)).length === 0, 'no speech in silence'); ok(Core.findSpeech([]).length === 0, 'no speech in nothing'); }
{ let wrong = 0; for (let run = 0; run < 300; run++) { const r = Core.rng(run), segs = []; let t = r(); for (let i = 0; i < r() * 5; i++) { const a = t + r(), b = a + .05 + r() * 2; segs.push([a, b]); t = b; } const text = Array.from({ length: 1 + r() * 9 }, () => 'abcdefghij'.slice(0, 1 + r() * 9)).join(' '), w = Core.placeWords(text, segs, 0, t + .1); if (w.map(x => x.text).join(' ') !== text) wrong++; for (let i = 0; i < w.length; i++) if (!(w[i].t1 > w[i].t0) || i && w[i].t0 < w[i - 1].t0 - 1e-9) wrong++; } ok(wrong === 0, 'placing keeps words and order', wrong); }

// ---- words set under the sound never run into each other
{ let hit = 0, shown = 0; for (let run = 0; run < 200; run++) { const r = Core.rng(run), words = []; let t = 0; for (let i = 0; i < 30; i++) { t += r() * .3; const d = .05 + r() * .5; words.push({ text: 'x'.repeat(1 + r() * 10), t0: t, t1: t + d }); t += d; } const o = Core.layoutWords(words, 30 + r() * 400, s => s.length * .5, { max: 48, even: r() }).filter(x => x.row >= 0); shown += o.length; for (const a of o) { if (a.size < 16 || a.size > 48) hit++; for (const b of o) if (a !== b && a.row === b.row && a.x < b.x && a.x + a.width > b.x) hit++; } } ok(hit === 0, 'no two words overlap', hit); ok(shown > 2000, 'words are shown', shown); }
ok([.001, .01, .1].every(s => Core.tickStep(s) / s >= 90), 'time labels have room');

// ---- files
{ const T = new Core.Transcript(); T.add('hello, "you"', 1500, [{ text: 'hello,', t0: .5, t1: .9 }, { text: '"you"', t0: 1, t1: 1.4 }]); T.add('a < b', 62000, []); const F = Core.FILES, marks = [{ t: 1.2, text: 'here' }];
  ok(F.txt(T.entries) === '00:01 hello, "you"\n01:02 a < b\n', 'txt'); ok(F.srt(T.entries).startsWith('1\n00:00:00,500 --> 00:00:01,400\nhello, "you"\n\n2\n00:01:00,000 --> 00:01:02,000\n'), 'srt'); ok(F.vtt(T.entries).startsWith('WEBVTT\n\n00:00:00.500 --> 00:00:01.400\n') && F.vtt(T.entries).includes('a &lt; b'), 'vtt');
  const csv = F.csv(T.entries, marks).trim().split('\n'); ok(csv.length === 5 && csv[1] === 'word,0.500,0.900,"hello,"' && csv[2] === 'word,1.000,1.400,"""you"""' && csv[3] === 'marker,1.200,1.200,here', 'csv', csv.join(' | '));
  const g = F.TextGrid(T.entries, marks, 3), xs = [...g.matchAll(/intervals \[\d+\]:\s+xmin = (\S+)\s+xmax = (\S+)/g)].map(m => [+m[1], +m[2]]); ok(xs[0][0] === 0 && xs[xs.length - 1][1] === 3 && xs.every((x, i) => !i || x[0] === xs[i - 1][1]) && g.includes('intervals: size = ' + xs.length) && g.includes('text = """you"""') && g.includes('points: size = 1'), 'TextGrid covers all the time');
  const b = new DataView(Core.encodeWav(Float32Array.of(0, 1, -1, 2, .5), 8000)); ok(b.byteLength === 54 && b.getUint32(24, true) === 8000 && b.getUint32(40, true) === 10 && b.getInt16(46, true) === 32767 && b.getInt16(48, true) === -32767 && b.getInt16(50, true) === 32767 && b.getInt16(52, true) === 16384, 'wav'); }

console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
