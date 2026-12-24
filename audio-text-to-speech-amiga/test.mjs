// node audio-text-to-speech-amiga/test.mjs
// Takes the shared code out of the page and tests it. The part that needs the synthesizer itself loads the same
// file as the page from the CDN (or from SAMJS=/path/to/samjs.min.js) and is left out, with a remark, without a network.
import fs from 'fs';
import crypto from 'crypto';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const { SayCore: K, Anatomy: A } = new Function(code + '; return { SayCore, Anatomy };')();
let bad = 0, n = 0;
const ok = (name, v, x = '') => { n++; if (!v) { bad++; console.log('FAIL', name, x); } };
const near = (a, b, e) => Math.abs(a - b) <= e;

// ---- sound treatment
const noise = Float32Array.from({ length: 6000 }, (_, i) => Math.sin(i * 0.31) * 0.5 + Math.sin(i * i * 0.0007) * 0.3);
const plain = K.applyLowPass(noise, K.RATE, 4000);
ok('neutral treatment is the 4 kHz filter and nothing else', K.treat(noise, K.FX0).every((v, i) => v === plain[i]) && K.treat(noise, {}).length === noise.length);
for (const [k, v] of Object.entries({ tone: 1500, vibrato: 60, duet: 70, crush: 60, echo: 50, room: 50 })) {
  const b = K.treat(noise, { [k]: v }); let d = 0, m = 0; for (let i = 0; i < 6000; i++) d += Math.abs(b[i] - plain[i]); for (const q of b) m = Math.max(m, Math.abs(q));
  ok('treatment changes the sound: ' + k, d / 6000 > 0.01, d / 6000); ok('no overload: ' + k, m <= 1.0001 && b.every(Number.isFinite), m);
}
{ const click = new Float32Array(100); click[0] = 1; const e = K.treat(click, { echo: 100, echoMs: 100, tone: 10000 }), d = Math.round(0.1 * K.RATE); ok('echo comes back after the echo time', near(e[d] / e[0], 0.72, 0.01) && near(e[2 * d] / e[0], 0.72 ** 2, 0.01)); ok('echo and room lengthen the sound', e.length > d && K.treat(click, { room: 60 }).length > 5000); }
{ const w = new DataView(K.encodeWAV(new Float32Array([0, 1, -1, 2, 0.5]), 22050)), s = (o, l) => String.fromCharCode(...new Uint8Array(w.buffer, o, l)); ok('WAV header', s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE' && s(36, 4) === 'data' && w.getUint32(24, true) === 22050 && w.getUint32(40, true) === 10 && w.getUint32(4, true) === 46); ok('WAV samples', [0, 32767, -32768, 32767, 16383].every((v, i) => w.getInt16(44 + 2 * i, true) === v)); }
ok('text is cleaned', K.cleanText('  a \n\n b\t c ') === 'a b c');

// ---- speech sounds
const P = s => K.parsePhonemes(s);
ok('phoneme string', P(' /HEHLOW, AY4 AEM.').map(p => p.ph).join(' ') === '/H EH L OW , AY AE M .'); ok('stress and words', P('AY4 AEM')[0].stress === 4 && P('AY4 AEM')[2].word === 1 && P('AY4 AEM')[0].end === 3);
ok('every sound on the board has a mouth', K.BOARD.every(([p, w, d]) => (K.S[p] || K.GLIDE[p]) && w && d.length < 70));
{ const l = P('MAA.'), e = K.guessEnds(l, 1); ok('guessed lengths fill the time', near(e[2], 1, 1e-9) && e[0] < e[1]);
  const len = s => P(s).reduce((q, p) => q + (p.ph === 'AA' ? 4000 : 2000), 0), g = K.measureEnds(l, 'MAA.', 8000 / K.RATE, len); let r; do r = g.next(); while (!r.done); ok('measured lengths', r.value.map(v => Math.round(v * K.RATE)).join() === '2000,6000,8000', r.value);
  const tr = K.buildTrack(l, r.value, 8000 / K.RATE), m = K.poseAt(tr, 0.045), a = K.poseAt(tr, 0.2); ok('M shuts the lips and lowers the soft palate, AA opens the jaw', m.lip < -0.6 && m.velum > 0.6 && a.jaw > 0.75 && a.velum < 0.15 && a.lip > 0.1, JSON.stringify([m, a]));
  ok('poses are numbers, also outside the sentence', [-1, 0, 0.1, 5].every(t => Object.values(K.poseAt(tr, t)).every(Number.isFinite))); }

// ---- the drawn throat
const gap = p => A.setup(K.poseOf(p)).gap, inside = (p, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
ok('lips shut for M, B and P', ['M', 'B', 'P'].every(p => gap(p) === 0)); ok('widest for AA, narrow for UW', gap('AA') > 1.2 && gap('UW') < 0.4 && gap('AA') > gap('EH') && gap('EH') > gap('IY'));
{ const top = p => Math.max(...A.curve(A.tongue(A.setup(K.poseOf(p))), 80).map(q => q[1])), back = p => Math.max(...A.curve(A.tongue(A.setup(K.poseOf(p))), 80).map(q => q[0]));
  ok('tongue is high for IY and UW, low for AA', top('IY') > top('AA') + 0.9 && top('UW') > top('AA') + 0.9); ok('tongue goes back for AA and forward for IY', back('AA') > back('IY') + 1); ok('tongue meets the palate for K and T', top('K') > 1.95 && Math.max(...A.tongue(A.setup(K.poseOf('T'))).map(q => q[0] < -7 ? q[1] : -9)) > 1.15);
  ok('nose is open only for M, N, NX', K.BOARD.every(([p]) => (A.setup(K.poseOf(p)).velum > 0.5) === ['M', 'N', 'NX'].includes(p)));
  for (const [p] of K.BOARD) { const s = A.setup(K.poseOf(p), 1.5), all = [...A.curve(A.cavity(s), 90), ...A.curve(A.tongue(s), 60), ...A.midline(s), ...A.flaps(s)].flat(); ok('drawable: ' + p, all.every(Number.isFinite) && all.every(v => Math.abs(v) < 16)); }
  const mid = A.midline(A.setup(K.poseOf('AX'))); let L = 0; for (let i = 1; i < mid.length; i++) L += Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]); ok('air path is about 17 cm', L > 15.5 && L < 19.5, L); ok('path runs from the folds to the lips', mid[0][1] < -8 && mid[15][0] < -9); }
{ const W = A.widths(), poly = A.curve(A.OUTLINE, 300); let wrong = 0, wide = 0; for (let j = 4; j < W.ny - 2; j += 3) for (let i = 2; i < W.nx - 2; i += 3) { const x = W.x0 + i * W.step, y = W.y0 + j * W.step, q = W.Q[j * W.nx + i]; if (Math.abs(q) > 0.6 && (q > 0) !== inside([x, y], poly)) wrong++; wide = Math.max(wide, Math.sqrt(Math.max(0, q))); } ok('the solid head has the outline of the cut face', wrong === 0, wrong); ok('head with its ears is 14 to 18 cm wide', wide > 7 && wide < 9, wide); }

// ---- listening
{ const N = 256, re = Float64Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * 12 * i / N)), im = new Float64Array(N); K.fft(re, im); let b = 0; for (let i = 1; i < N / 2; i++) if (Math.hypot(re[i], im[i]) > Math.hypot(re[b], im[b])) b = i; ok('FFT finds the tone', b === 12); }
{ // a made-up voice: pulses through three resonators
  const want = [600, 1300, 2500], sr = K.RATE, x = new Float32Array(sr * 0.4); for (let i = 0; i < x.length; i += 170) x[i] = 1; let y = x; for (const f of want) { const r = Math.exp(-Math.PI * 90 / sr), c = 2 * r * Math.cos(2 * Math.PI * f / sr), o = new Float32Array(y.length); for (let i = 0; i < y.length; i++) o[i] = y[i] + c * (o[i - 1] || 0) - r * r * (o[i - 2] || 0); y = o; } let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] *= 0.6 / m;
  const a = K.analyse(y), f = a.F.map(q => q[20]); ok('resonances of a known voice within 6 %', want.every((w, i) => near(f[i], w, w * 0.06)), f); ok('it is not a hiss', a.hiss[20] < 0.1); }
ok('no pressure swing at the lips, full swing at the folds for a quarter wave', near(K.standing(1, 500), 0, 1e-9) && near(Math.abs(K.standing(0, 34300 / 4 / 17)), 1, 1e-9));
{ const o = { say: 'Hi, you & me = 100 %', voice: 'elf', 'f.sing': true, 'l.place': 'snow' }, b = K.unpackLink('#' + K.packLink(o)); ok('a link survives the round trip', b.say === o.say && b.voice === 'elf' && b['f.sing'] === '1' && b['l.place'] === 'snow'); ok('a damaged link does no harm', Object.keys(K.unpackLink('#%E0%A4%A=1&x&=3&a=%')).length <= 1); }

// ---- the voice itself: the samples must stay what they are, bit for bit
const GOLD = { narrator: 'd92230e85ac48dbe3b70c71f', sam: 'd92230e85ac48dbe3b70c71f', elf: '3d933b857ee6b8ade1b1d0c9', littlerobot: 'bd3b9822bbb7fb4361c3e633', stuffyguy: 'aa7cf165885f967625452d5c', oldlady: 'e2ec967742656cef4c1aaea2', et: 'f4917e15e6050d161d9bee3b' };
const url = html.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/sam-js@[\d.]+\/dist\/samjs\.min\.js/)[0]; let lib = null;
try { lib = process.env.SAMJS ? fs.readFileSync(process.env.SAMJS, 'utf8') : await (await fetch(url, { signal: AbortSignal.timeout(15000) })).text(); } catch { /* no network */ }
if (!lib) console.log('note: sam-js could not be loaded, the voice itself was not tested');
else {
  const box = {}; new Function('self', 'window', 'exports', 'module', 'define', lib + ';(self.S = typeof SamJs !== "undefined" ? SamJs : self.SamJs)').call(box, box, box, undefined, undefined, undefined); const Sam = box.S || box.SamJs || globalThis.SamJs; ok('synthesizer loads', typeof Sam === 'function');
  const phrases = [...html.matchAll(/data-text="([^"]*)"/g)].map(m => m[1]); ok('fourteen phrases', phrases.length === 14);
  for (const v in GOLD) { const h = crypto.createHash('sha256'); for (const t of phrases.slice(0, 10)) { const b = K.treat(new Sam({ ...K.PRESETS[v] }).buf32(K.cleanText(t), false), K.FX0); h.update(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); } ok('voice unchanged: ' + v, h.digest('hex').slice(0, 24) === GOLD[v]); }
  const F = { IY: [266, 2234], EH: [505, 1782], AE: [638, 1676], AA: [718, 1064], AH: [612, 1170] }; for (const p in F) { const a = K.analyse(K.treat(new Sam(K.PRESETS.sam).buf32(p, true), {})), m = a.n >> 1; ok('resonances heard in ' + p, F[p].every((w, i) => near(a.F[i][m], w, w * 0.12)), a.F.map(f => f[m])); }
  for (const t of phrases) { const sam = new Sam(K.PRESETS.oldlady), ph = Sam.convert(t), l = K.parsePhonemes(ph), total = sam.buf32(t).length / K.RATE, g = K.measureEnds(l, ph, total, s => { const b = sam.buf8(s, true); return b ? b.length : 0; }); let r; do r = g.next(); while (!r.done); ok('sounds of a phrase in order and complete: ' + t.slice(0, 20), l.length > 3 && r.value.every((e, i) => !i || e > r.value[i - 1]) && near(r.value.at(-1), total, 1e-6)); }
  for (const v in K.EXTRA) { const e = K.EXTRA[v], b = K.treat(new Sam(e).buf32('Insert disk in any drive.'), e.fx); let m = 0, q = 0; for (const x of b) { m = Math.max(m, Math.abs(x)); q += x * x; } ok('treated voice is audible and clean: ' + v, m <= 1 && Math.sqrt(q / b.length) > 0.03 && b.every(Number.isFinite), [m, Math.sqrt(q / b.length)]); }
}
console.log(bad ? `${bad} of ${n} checks failed` : `all ${n} checks pass`); process.exit(bad ? 1 : 0);
