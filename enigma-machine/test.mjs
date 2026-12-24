// node enigma-machine/test.mjs
// Runs the cipher and the page's form (ref/test.cjs, with a second implementation in Python), then checks what the picture
// of the machine is drawn from: the way of the current, the wheel positions, the notches and the count of keys.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here = new URL('.', import.meta.url);
process.stdout.write(execFileSync(process.execPath, [fileURLToPath(new URL('ref/test.cjs', here))], {encoding: 'utf8'}));

const html = readFileSync(new URL('index.html', here), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const E = new Function(code + ';return {ALPHABET,ROTORS,REFLECTORS,Enigma,DEMOS,clean,plugboard,parseLetters,traceLetter,wheelLog,notchRingLetters,keySpace,randomKey};')();
const A = E.ALPHABET, at = c => A.indexOf(c);
let checks = 0; const ok = (value, text) => { assert.ok(value, text); checks++; }, same = (a, b, text) => { assert.deepEqual(a, b, text); checks++; };

// a repeatable source of numbers
let seed = 1926; const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// the traced way ends at the letter the cipher gives, and every station hands over what the next one takes
const keys = [...E.DEMOS, ...Array.from({length: 60}, (_, i) => E.randomKey(i % 2 === 1, random, i % 14))];
for (const key of keys) {
  const text = key.ct ? E.clean(key.ct) : Array.from({length: 120}, () => A[Math.floor(random() * 26)]).join('');
  const whole = new E.Enigma(key).process(text), m = new E.Enigma(key), log = E.wheelLog(key, text), n = key.rotors.length;
  let bad = 0; const plugs = E.plugboard(key.plugs);
  [...text].forEach((c, k) => {
    const t = E.traceLetter(m, c), L = t.legs;
    if (t.lamp !== whole[k] || t.lamp === c) bad++;
    if (String(log.at(k)) !== String(t.before) || String(log.at(k + 1)) !== String(t.pos)) bad++;
    if (L.length !== 2 * n + 7 || L[0].out !== at(c) || A[L.at(-1).in] !== t.lamp) bad++;
    for (let i = 1; i < L.length; i++) if (L[i].in !== L[i - 1].out) bad++;
    for (const q of L) {
      if (q.part === 'plug' && plugs[q.in] !== q.out) bad++;
      if (q.part === 'reflector' && E.REFLECTORS[key.reflector][q.in] !== A[q.out]) bad++;
      if (q.part === 'rotor') {                                    // the wire used is in the published table, and its ends stand where the current is
        const w = E.ROTORS[q.name][0], turn = t.pos[q.i] - at(key.rings[q.i]), m26 = v => ((v % 26) + 26) % 26;
        if (q.way === 'in' ? w[q.cIn] !== A[q.cOut] : w[q.cOut] !== A[q.cIn]) bad++;
        if (m26(q.in + turn) !== q.cIn || m26(q.out + turn) !== q.cOut) bad++;
      }
    }
  });
  same(bad, 0, 'trace of ' + (key.name || JSON.stringify(key)));
}

// wiring as published: wheels are permutations, reflectors join 13 pairs
for (const name in E.ROTORS) same([...E.ROTORS[name][0]].sort().join(''), A, name);
for (const [name, r] of Object.entries(E.REFLECTORS)) ok([...r].every((c, i) => c !== A[i] && r[at(c)] === A[i]), name);

// notches cut in the ring, from the published table: I Y, II M, III D, IV R, V H, VI to VIII H and U
same(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map(n => E.notchRingLetters(n).sort().join('')), ['Y', 'M', 'D', 'R', 'H', 'HU', 'HU', 'HU']);
same(E.notchRingLetters('BETA'), []);

// a published stepping sequence for wheels III, II, I: KDO KDP KDQ KER LFS LFT LFU
const steps = {rotors: ['III', 'II', 'I'], rings: 'AAA', pos: 'KDO', reflector: 'B', plugs: ''}, sl = E.wheelLog(steps, 'AAAAAA');
same([0, 1, 2, 3, 4, 5, 6].map(i => sl.at(i).map(v => A[v]).join('')), ['KDO', 'KDP', 'KDQ', 'KER', 'LFS', 'LFT', 'LFU']);

// which wheels turned: at the double step all three
const d = new E.Enigma({rotors: ['I', 'II', 'III'], rings: 'AAA', pos: 'ADV', reflector: 'B', plugs: ''});
same(E.traceLetter(d, 'A').stepped, [false, true, true]); same(E.traceLetter(d, 'A').stepped, [true, true, true]); same(E.traceLetter(d, 'A').stepped, [false, false, true]);

// the usual count of keys: three wheels of five, ten cables
const k = E.keySpace(false, 5, 10);
same([k.orders, k.positions, k.plugs, k.total], [60n, 17576n, 150738274937250n, 158962555217826360000n]);
same(E.keySpace(false, 8, 0).plugs, 1n); same(E.keySpace(true, 8, 10).orders, 672n);
same(E.keySpace(false, 5, 13).plugs, 7905853580625n);

// random keys are complete and valid
for (let i = 0; i < 200; i++) { const q = E.randomKey(i % 2 === 0, random); new E.Enigma(q); if (q.plugs.split(' ').length !== 10 || new Set(q.plugs.replace(/ /g, '')).size !== 20) assert.fail('random key'); } checks++;

console.log(`PASS: ${checks} checks of the way of the current, wheel positions, wiring, notches and key count.`);
