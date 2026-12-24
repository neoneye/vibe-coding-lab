/* node text-ngram/test.mjs : takes the shared code out of the page and checks it.
   The counting is held against a second, plain implementation that works out each column on its own (REFERENCE below). */
import fs from 'fs';
import { createHash } from 'crypto';
const page = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const NG = new Function('module', code + ';return NG;')(undefined);
let ok = 0, bad = 0;
const check = (name, v, note = '') => { if (v) ok++; else { bad++; console.log('FAIL', name, note); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));

/* ---------- REFERENCE ---------- */
let files = [], tokenMode = 'word-lower';
function tokenizeWords(text, lowercase) {
  const words = text.match(/[a-zA-Z0-9'-]+/g) || [];
  return lowercase ? words.map(w => w.toLowerCase()) : words;
}

function tokenizeChars(text) {
  return [...text];
}

function tokenizeBytes(bytes) {
  return Array.from(bytes);
}

function tokenizeWordClass(text) {
  const words = text.match(/[a-zA-Z0-9'-]+/g) || [];
  return words.map(w => {
    const hasLetters = /[a-zA-Z]/.test(w);
    const hasDigits = /[0-9]/.test(w);
    if (hasLetters && hasDigits) return 'a-z0-9';
    if (hasDigits) return '0-9';
    return 'a-z';
  });
}

function tokenizeWordLength(text) {
  const words = text.match(/[a-zA-Z0-9'-]+/g) || [];
  return words.map(w => String(w.length));
}

function tokenizeWordPopularity() {
  // Count word frequencies across all active files
  const freq = new Map();
  for (const f of files) {
    if (!f.active) continue;
    const words = tokenizeWords(f.text, true);
    for (const w of words) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }
  }
  // Rank unique words by frequency descending
  const ranked = [...freq.entries()].sort((a, b) => b[1] - a[1]);
  const total = ranked.length;
  const tier = new Map();
  ranked.forEach(([word], i) => {
    if (i < total / 3) tier.set(word, '\u25A0');
    else if (i < total * 2 / 3) tier.set(word, '\u2591');
    else tier.set(word, '\u25A1');
  });
  // Return tokenized texts with popularity labels
  return (text) => {
    const words = tokenizeWords(text, true);
    return words.map(w => tier.get(w) || '\u25A1');
  };
}

function tokenizeSymbols(text) {
  // Consecutive runs of non-alphanumeric, non-whitespace, non-underscore characters
  return text.match(/[^\sa-zA-Z0-9_]+/g) || [];
}

function isWordMode() { return tokenMode === 'word-lower' || tokenMode === 'word-case' || tokenMode === 'word-class' || tokenMode === 'word-len' || tokenMode === 'word-pop' || tokenMode === 'symbols'; }
function isCharMode() { return tokenMode === 'char1' || tokenMode === 'char2' || tokenMode === 'char3'; }

function tokenizeCharN(text, n) {
  const chars = [...text];
  const tokens = [];
  for (let i = 0; i + n - 1 < chars.length; i += n) {
    tokens.push(chars.slice(i, i + n).join(''));
  }
  return tokens;
}

let _popTokenizer = null;

function getTokens(f) {
  if (tokenMode === 'word-lower') return tokenizeWords(f.text, true);
  if (tokenMode === 'word-case') return tokenizeWords(f.text, false);
  if (tokenMode === 'word-class') return tokenizeWordClass(f.text);
  if (tokenMode === 'word-len') return tokenizeWordLength(f.text);
  if (tokenMode === 'word-pop') return _popTokenizer(f.text);
  if (tokenMode === 'symbols') return tokenizeSymbols(f.text);
  if (tokenMode === 'char1') return tokenizeChars(f.text);
  if (tokenMode === 'char2') return tokenizeCharN(f.text, 2);
  if (tokenMode === 'char3') return tokenizeCharN(f.text, 3);
  return tokenizeBytes(f.bytes);
}

function joinGram(items) {
  if (isWordMode()) return items.join(' ');
  if (isCharMode()) return items.join('\0');
  return items.join(',');
}

function sortEntries(entries) {
  return entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    if (tokenMode === 'byte') {
      const ab = a[0].split(',').map(Number);
      const bb = b[0].split(',').map(Number);
      for (let i = 0; i < Math.min(ab.length, bb.length); i++) {
        if (ab[i] !== bb[i]) return ab[i] - bb[i];
      }
      return ab.length - bb.length;
    }
    return a[0].localeCompare(b[0]);
  });
}

function computeSkipgrams(skip) {
  const counts = new Map();
  for (const f of files) {
    if (!f.active) continue;
    const tokens = getTokens(f);
    for (let i = 0; i + skip + 1 < tokens.length; i++) {
      const gram = joinGram([tokens[i], tokens[i + skip + 1]]);
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
  }
  return sortEntries([...counts.entries()])
    .slice(0, 200);
}

function computeTriSkipgrams() {
  const counts = new Map();
  for (const f of files) {
    if (!f.active) continue;
    const tokens = getTokens(f);
    for (let i = 0; i + 4 < tokens.length; i++) {
      const gram = joinGram([tokens[i], tokens[i + 2], tokens[i + 4]]);
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
  }
  return sortEntries([...counts.entries()])
    .slice(0, 200);
}

function computeNgrams(n) {
  const counts = new Map();
  for (const f of files) {
    if (!f.active) continue;
    const tokens = getTokens(f);
    for (let i = 0; i <= tokens.length - n; i++) {
      const gram = joinGram(tokens.slice(i, i + n));
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
  }
  return sortEntries([...counts.entries()])
    .slice(0, 200);
}


function reference(list, mode) {
  files = list.map(f => ({ ...f, active: true })); tokenMode = mode;
  if (mode === 'word-pop') _popTokenizer = tokenizeWordPopularity();
  return [computeNgrams(1), computeNgrams(2), computeNgrams(3), computeSkipgrams(1), computeSkipgrams(2), computeTriSkipgrams()];
}

/* ---------- the texts ---------- */
const enc = new TextEncoder(), file = (text, side) => ({ text, bytes: enc.encode(text), side });
const sample = id => page.match(new RegExp('<script type="text/plain" id="text-' + id + '">([\\s\\S]*?)</script>'))[1].replace(/^\n/, '');
const wells = sample('wells'), darwin = sample('darwin'), shelley = sample('shelley'), romeo = sample('romeo');
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const odd = Array.from({ length: 6000 }, () => ["a", "b", "c", " ", "\n", "\t", ".", ",", "'", "-", "1", "9", "\u00e9", "\u{1F600}", "\0", "_", "\r\n", "A", "<b>", "=="][rnd(20)]).join('');
const modes = NG.MODES.map(m => m[0]);
check('ten ways to cut the text', modes.length === 10);
check('six columns', NG.COLUMNS.map(c => c.sub).join() === 'a,ab,abc,a*b,a**b,a*b*c' && NG.COLUMNS.every(c => NG.patternName(c.at) === c.sub));

/* ---------- same rows, same counts, same order as the reference ---------- */
const hash = createHash('sha256');
for (const [name, list] of [['Wells', [file(wells)]], ['Darwin and Shelley', [file(darwin), file(shelley)]], ['Romeo', [file(romeo)]], ['odd characters', [file(odd)]], ['the page source', [file(page.slice(0, 60000))]], ['one word', [file('word')]], ['empty', [file('')]], ['short', [file('a b a b c, a b!')]]])
  for (const mode of modes) {
    const got = NG.analyze(list, { mode }).columns.map(c => c.rows), want = reference(list, mode);
    check(name + ' / ' + mode, same(got, want), 'differs');
    
  }
/* a digest of every count (not cut off, in an order that does not depend on the language of the computer) */
for (const mode of modes) for (const c of NG.analyze([file(wells)], { mode, limit: Infinity }).columns) hash.update(mode + c.sub + JSON.stringify(c.rows.slice().sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))));
const digest = hash.digest('hex').slice(0, 16);
check('digest of the sample tables', digest === '7fcca202b2c9c133', digest);
/* sides A and B leave the table as it is, and the two counts add up */
for (const mode of ['word-lower', 'char2', 'byte']) {
  const r = NG.analyze([file(darwin, 'A'), file(shelley, 'B')], { mode, land: { n: 20, ahead: 1 } });
  check('two sides, same table / ' + mode, r.two && same(r.columns.map(c => c.rows), reference([file(darwin), file(shelley)], mode)));
  check('A + B = both / ' + mode, r.columns.every(c => c.rows.every((e, i) => c.split[i][0] + c.split[i][1] === e[1])));
}

/* ---------- options ---------- */
const all = NG.analyze([file(wells)], { mode: 'word-lower', limit: Infinity }).columns;
check('no limit: the counts add up to the places', all.every(c => c.rows.reduce((s, e) => s + e[1], 0) === c.total && c.rows.length === c.types));
check('seen once', all.every(c => c.rows.filter(e => e[1] === 1).length === c.once));
check('the first 1000 start with the first 200', NG.analyze([file(wells)], { mode: 'word-lower', limit: 1000 }).columns.every((c, i) => same(c.rows.slice(0, 200), all[i].rows.slice(0, 200))));
check('at least 5 times', NG.analyze([file(wells)], { mode: 'word-lower', min: 5, limit: Infinity }).columns.every((c, i) => same(c.rows, all[i].rows.filter(e => e[1] >= 5))));
const top3 = all[0].rows.slice(0, 3).map(e => e[0]);
check('without the 3 commonest', NG.analyze([file(wells)], { mode: 'word-lower', skip: 3, limit: Infinity }).columns.every((c, i) => same(c.rows, all[i].rows.filter(e => !e[0].split(' ').some(w => top3.includes(w))))));
const own = NG.analyze([file('a b c d a x c d')], { mode: 'word-lower', columns: [{ id: 'own', label: '', sub: '', at: [0, 2, 3] }] }).columns[0].rows;
check('own pattern a*bc', same(own[0], ['a c d', 2]) && own.length === 4 && NG.patternName([0, 2, 3]) === 'a*bc');
const s = NG.analyze([file('One two. Three four! "Five six." Seven\n\nEight')], { mode: 'word-lower', opt: { stop: 'sentence' } }).columns[1].rows.map(e => e[0]);
check('stop at sentence ends', same(s.sort(), ['five six', 'one two', 'three four']), s.join('|'));
check('stop at line ends', same(NG.analyze([file('a b\nc d')], { mode: 'word-lower', opt: { stop: 'line' } }).columns[1].rows.map(e => e[0]), ['a b', 'c d']));
check('pieces cover the text', ['sentence', 'line', 'none'].every(k => NG.pieces(shelley, k).reduce((n, [a, b]) => n + b - a, 0) === shelley.length));
check('every alphabet', same(NG.analyze([file('R\u00f8dgr\u00f8d med fl\u00f8de')], { mode: 'word-lower', opt: { letters: 'all' } }).columns[0].rows.map(e => e[0]), ['fl\u00f8de', 'med', 'r\u00f8dgr\u00f8d']));
check('every alphabet changes nothing in plain English', same(NG.analyze([file(romeo)], { mode: 'word-lower', opt: { letters: 'all' } }).columns.map(c => c.rows), reference([file(romeo)], 'word-lower')));

/* ---------- measures ---------- */
const tog = NG.analyze([file(wells)], { mode: 'word-lower', sort: 'together', limit: 50 }).columns[1];
check('together: falls, and is count x log2(count / expected)', tog.scores.every((v, i) => !i || v <= tog.scores[i - 1] + 1e-9));
{ const [g, n] = tog.rows[0], [x, y] = g.split(' '), u = new Map(all[0].rows), N = all[0].total; check('together by hand', near(tog.scores[0], n * Math.log2(n / (u.get(x) * u.get(y) / N)))); }
/* Worked by hand: 10 in 1000 against 2 in 1000, expected 6 and 6 */
check('keyness by hand', near(NG.keyness(10, 2, 1000, 1000), 2 * (10 * Math.log(10 / 6) + 2 * Math.log(2 / 6))) && NG.keyness(2, 10, 1000, 1000) < 0 && NG.keyness(5, 5, 100, 100) === 0);
check('log ratio', near(NG.logRatio(8, 2, 1000, 1000), 2) && near(NG.logRatio(8, 0, 1000, 1000), 4));
const cmp = NG.analyze([file(darwin, 'A'), file(shelley, 'B')], { mode: 'word-lower' }).columns[0].typical;
check('species is Darwin, father is Shelley', cmp.a.slice(0, 5).some(e => e.gram === 'species') && cmp.b.slice(0, 12).some(e => e.gram === 'father') && cmp.a.every((e, i) => !i || e.g2 <= cmp.a[i - 1].g2));
const twin = NG.analyze([file(darwin, 'A'), file(darwin, 'B')], { mode: 'word-lower' }).columns[0].typical;
check('a text against itself: alike, nothing typical', near(twin.cosine, 1) && !twin.a.length && !twin.b.length);
check('slope of count = 1000 / rank is -1', Math.abs(NG.slope(Array.from({ length: 400 }, (_, i) => 1000 / (i + 1))) + 1) < 1e-9);

/* ---------- the land ---------- */
for (const [mode, ahead, col] of [['word-lower', 1, 1], ['word-lower', 2, 3], ['word-lower', 3, 4], ['char1', 1, 1], ['byte', 2, 3]]) {
  const r = NG.analyze([file(wells)], { mode, limit: Infinity, land: { n: 24, ahead } }), L = r.land, m = new Map(r.columns[col].rows), sep = NG.joiner(mode);
  check('islands have the heights of the table: ' + mode + ' ' + ahead, L.n === 24 && L.words.every((x, i) => L.words.every((y, j) => L.a[i * 24 + j] === (m.get(x + sep + y) || 0))));
  check('commonest first: ' + mode, same(L.words, r.columns[0].rows.slice(0, 24).map(e => e[0])));
}
{ const w = o => NG.analyze([file(wells)], { mode: 'word-lower', land: { n: 30, ahead: 1, order: o } }).land; const c = w('common'), a = w('abc'), k = w('alike');
  check('other orders hold the same words and counts', [a, k].every(L => same([...L.words].sort(), [...c.words].sort()) && L.a.reduce((s, x) => s + x) === c.a.reduce((s, x) => s + x)));
  check('alphabetical', same(a.words, [...a.words].sort((x, y) => x.localeCompare(y)))); }
{ const r = NG.analyze([file(darwin, 'A'), file(shelley, 'B')], { mode: 'word-lower', land: { n: 16, ahead: 1 } }).land, one = NG.analyze([file(darwin)], { mode: 'word-lower', limit: Infinity }), m = new Map(one.columns[1].rows);
  check('side A of a double land is text A', r.words.every((x, i) => r.words.every((y, j) => r.a[i * 16 + j] === (m.get(x + ' ' + y) || 0)))); }

/* ---------- finding, places, writer, export ---------- */
for (const mode of modes) { const f = [file(wells)], c = NG.analyze(f, { mode }).columns; for (const i of [1, 4, 5]) { const [g, n] = c[i].rows[3] || c[i].rows[0], h = NG.find(f, mode, {}, c[i].at, g); check('found as often as counted: ' + mode + ' ' + c[i].sub, h.length === n, h.length + ' ' + n); } }
{ const h = NG.find([file(wells)], 'word-lower', {}, [0, 1], 'the martians'); check('found in the right place', h.length > 5 && h.every(x => wells.slice(x.hits[0][0], x.hits[1][1]).toLowerCase().replace(/\s+/, ' ') === 'the martians')); }
{ const e = file(odd), h = NG.find([e], 'char2', {}, [0], [...odd].slice(0, 2).join('')); check('places in a text with emoji', h.length > 0 && h.every(x => odd.slice(...x.hits[0]) === [...odd].slice(0, 2).join(''))); }
{ const a = NG.around([file('x a b y x a b z q a b y')], 'word-lower', {}, [0, 1], 'a b'); check('around', same(a.after, [['y', 2], ['z', 1]]) && same(a.before, [['x', 2], ['q', 1]])); }
{ const p = NG.positions([file(darwin, 'A'), file(shelley, 'B')], 'word-lower', {}, [0], ['species', 'father']); check('positions', p.length === 2 && p[0].at[0].length > 50 && p[1].at[1].length > 10 && p.every(s => s.at.flat().every(x => x >= 0 && x <= 1))); }
check('clumped', NG.clumped(Array.from({ length: 80 }, () => .3)) === 1 && NG.clumped(Array.from({ length: 80 }, (_, i) => (i + .5) / 80)) === 0);
{ const f = [file(shelley)], run = (mem, seed) => { const w = NG.writer(f, 'word-lower', {}, mem, seed); for (let i = 0; i < 200; i++) w.step(); return w.out; }, bi = new Set(NG.analyze(f, { mode: 'word-lower', limit: Infinity }).columns[2].rows.map(e => e[0]));
  const o = run(2, 5); check('writer: same seed, same text', same(o, run(2, 5)) && !same(o, run(2, 6)) && o.length === 200);
  check('writer: every three words in a row stand in the text', o.slice(2).every((w, i) => bi.has(o[i] + ' ' + o[i + 1] + ' ' + w))); }
{ const r = NG.analyze([file('a,b "c" a,b\n=1 =1')], { mode: 'char1' }), t = NG.csv(r).trim().split('\n'); check('csv: one line per row, quotes doubled', t.length >= 1 + r.columns.reduce((s, c) => s + c.rows.length, 0) && t.some(l => l.includes('""""')) && t[0] === 'pattern,rank,ngram,count,per_10000'); }
check('written with stars where a place is left out', NG.plainGram('a b', 'word-lower', [0, 3]) === 'a * * b' && NG.plainGram('t\0e', 'char1', [0, 2]) === 't*e' && NG.plainGram('10,255', 'byte', [0, 1]) === '0A FF');

console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
