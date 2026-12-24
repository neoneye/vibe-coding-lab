// node ascii-control-characters/test.mjs
// Takes the shared-code block out of the page and tests it: the code on the tape and the wire, the
// type wheel, the teleprinter's paper for every example, the lettering and the settings.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const M = new Function(code + '; return { ABBR, isCtl, caret, parseEsc, toEsc, popcount7, tapeBits, linePulses, wheelPick, wheelChar, STROKES, Teleprinter, MOVES, moveOf, CHOICES, RANGES, LOOK0, cleanLook, lookQuery, banner, OPENING_DONE, OPENING_LIVE };')();
const PRESETS = new Function('return ' + html.match(/const PRESETS = (\{[\s\S]*?\n  \});/)[1])();
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };
const codes = s => [...s].map(c => c.charCodeAt(0));
const run = (s, o) => { const t = new M.Teleprinter(o); t.q.push(...codes(s).map(b => ({ b, src: 'kbd' }))); let k = 0; while (t.step()) assert.ok(++k < 5000, 'never comes to an end'); return t; };
const paper = t => t.rows.map((_, i) => t.text(i));

test('33 control characters with their names', () => {
  const c = Array.from({ length: 128 }, (_, i) => i).filter(M.isCtl); assert.equal(c.length, 33); assert.ok(c.every(i => M.ABBR[i]));
  assert.equal(M.caret(7), '^G'); assert.equal(M.caret(127), '^?'); assert.equal(M.caret(0), '^@');
});
test('escapes there and back', () => { const all = String.fromCharCode(...Array.from({ length: 128 }, (_, i) => i)); assert.equal(M.parseEsc(M.toEsc(all)), all); assert.equal(M.parseEsc('a\nb'), 'a\r\nb'); });
test('tape: an even number of holes for every code, DEL is every hole, NUL none', () => {
  for (let b = 0; b < 128; b++) { const t = M.tapeBits(b); assert.equal(t & 127, b); assert.equal((M.popcount7(t) + (t >> 7)) % 2, 0); }
  assert.equal(M.tapeBits(127), 255); assert.equal(M.tapeBits(0), 0);
});
test('wire: eleven pulses, a start, bit 1 first, two stops', () => {
  assert.deepEqual(M.linePulses(65), [0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1]); for (let b = 0; b < 128; b++) { const p = M.linePulses(b); assert.equal(p.length, 11); assert.equal(p[0], 0); assert.equal(p[9] + p[10], 2); }
});
test('type wheel: every printing code finds its own character, upper case for lower', () => {
  for (let b = 32; b < 96; b++) { const w = M.wheelPick(b); assert.ok(w.row >= 1 && w.row <= 8 && w.tier >= 1 && w.tier <= 4); assert.equal(M.wheelChar(w.ccw, w.row, w.tier).charCodeAt(0), b); }
  for (let b = 97; b <= 122; b++) assert.deepEqual(M.wheelPick(b), M.wheelPick(b - 32));
});
test('type wheel: rows of letters as in Bulletin 310B, figure 19', () => {
  const field = (ccw, tier) => [1, 2, 3, 4, 5, 6, 7, 8].map(r => M.wheelChar(ccw, r, tier)).join('');
  assert.equal(field(false, 2), '@ABCDEFG'); assert.equal(field(true, 2), 'HIJKLMNO'); assert.equal(field(false, 3), '01234567'); assert.equal(field(false, 4), 'PQRSTUVW'); assert.equal(field(true, 3).slice(0, 2), '89'); assert.equal(field(true, 4).slice(0, 3), 'XYZ');
  assert.equal(new Set([false, true].flatMap(c => [1, 2, 3, 4].map(t => field(c, t))).join('')).size, 64);
});
test('lettering: strokes for all 64 characters, inside their box', () => {
  for (let b = 32; b < 96; b++) { const d = M.STROKES[String.fromCharCode(b)]; assert.equal(typeof d, 'string', 'no strokes for ' + String.fromCharCode(b)); for (const p of d.split(/[; ]/).filter(x => x && x !== 'R' && x !== 'Z')) { assert.match(p, /^[0-9a-f]{2}$/); assert.ok(parseInt(p[0], 16) <= 8 && parseInt(p[1], 16) <= 14); } }
});
test('paper: CR LF, CR alone and LF alone', () => {
  assert.deepEqual(paper(run(PRESETS.crlf[1])).slice(0, 2), ['HELLO, WORLD', 'A SECOND LINE']);
  const o = run(PRESETS.cr[1]); assert.equal(o.r, 1); assert.deepEqual(o.rows[0][0].map(x => x[0]), ['T', 'A']);
  assert.deepEqual(paper(run(PRESETS.lf[1])).slice(0, 4), ['STAIR', '     CASE', '         WITHOUT', '                CR']);
});
test('paper: backspace strikes the same column twice', () => { const L = run(PRESETS.overstrike[1]).rows[0]; assert.deepEqual(L.slice(0, 4).map(x => x.map(y => y[0]).join('')), ['BB', 'OO', 'LL', 'DD']); assert.ok(L.some(x => x.map(y => y[0]).join('') === 'O/')); });
test('paper: tab stops, vertical stops and a new page', () => {
  assert.equal(paper(run(PRESETS.tabs[1]))[1], 'BOLTS   40      0.10');
  const v = run(PRESETS.vt[1]); assert.ok(v.text(4).trim() && v.text(8).trim()); assert.equal(run(PRESETS.ff[1]).text(12), 'FIRST LINE OF THE NEXT PAGE');
});
test('paper: without CR everything piles up in column 72', () => { const t = run(PRESETS.margin[1]); assert.equal(t.rows[0].length, 72); assert.ok(t.rows[0][71].length > 30); });
test('bell rings three times and prints nothing', () => { let k = 0; const t = run(PRESETS.bell[1], { onBell: () => k++ }); assert.equal(k, 3); assert.equal(t.text(0), 'OPERATOR, PLEASE COME TO THE MACHINE'); });
test('ENQ: the drum answers, before anything that waits', () => { const t = run('\x05X'); assert.ok(paper(t).includes('VIBE LAB TTY 33')); assert.equal(t.text(t.r), 'X'); assert.ok(t.ANSWER.length <= 20); });
test('tape: DC2 and DC4 switch the punch, DC1 and DC3 the reader', () => {
  const t = new M.Teleprinter(); t.punch = false; for (const b of codes('NO\x12YES\x14NO')) t.exec(b, 'kbd'); assert.equal(String.fromCharCode(...t.tape), '\x12YES\x14');
  const r = new M.Teleprinter(); r.punch = false; for (const b of codes('ONE\x13TWO')) r.punchByte(b); r.exec(17, 'kbd'); while (r.step()); assert.equal(r.text(0), 'ONE'); assert.equal(r.reader, false); r.exec(17, 'kbd'); while (r.step()); assert.equal(r.text(0), 'ONETWO');
});
test('tape: rubbing out makes DEL, and holes are never filled', () => {
  const t = run('HELLP'); t.rubout(); assert.equal(t.tape[4], 127); assert.equal(t.over[4], 80);
  assert.equal(t.punchHole(0, 1), true); assert.equal(t.tape[0], 73); assert.equal(t.over[0], 72); assert.equal(t.punchHole(0, 1), false); assert.equal(t.punchHole(99, 1), false); assert.equal(t.punchHole(0, 8), false);
});
test('every code reports what it did, and EOT stops the motor', () => {
  const seen = []; const t = new M.Teleprinter({ onChar: i => seen.push(i) }); for (let b = 0; b < 128; b++) { t.exec(b, 'line'); const [part, say] = M.moveOf(b); assert.ok(part && say.length > 20); } assert.equal(seen.length, 128); assert.ok(seen.every(i => M.isCtl(i.b) ? !i.printed : i.printed));
  t.exec(4, 'line'); assert.equal(t.motor, false); t.exec(65, 'line'); assert.equal(t.motor, true);
});
test('opening: the machine can print all of it, and it fits the paper', () => {
  for (const s of [M.OPENING_DONE, M.OPENING_LIVE]) { for (const b of codes(s)) assert.ok(b === 13 || b === 10 || (b >= 32 && b < 96), 'cannot print ' + b); const t = run(s); assert.ok(t.rows.every(L => L.length <= 71)); }
  assert.ok(run(M.OPENING_DONE + M.OPENING_LIVE).rows.length < 72);
});
test('settings: rubbish gives the opening, limits hold, an address brings a look back', () => {
  for (const x of [null, 3, 'x', [], { room: 'attic', lamp: 'NaN', zoom: '', paper: '__proto__', haze: true }]) assert.deepEqual(M.cleanLook(x), M.LOOK0);
  assert.equal(M.cleanLook({ lamp: 99 }).lamp, M.RANGES.lamp[1]); assert.equal(M.lookQuery(M.LOOK0), '');
  const s = M.cleanLook({ room: 'bunker', paper: 'pink', lamp: 1.25, side: -.5 }); assert.deepEqual(M.cleanLook(Object.fromEntries(new URLSearchParams(M.lookQuery(s)))), s);
  for (const k in M.CHOICES) assert.ok(M.LOOK0[k] in M.CHOICES[k]);
});
console.log(n + ' tests passed');
