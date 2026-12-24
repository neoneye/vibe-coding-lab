// Extracts the <script id="shared-code"> block from index.html and runs XTests in Node.
// Then it runs the script of the tabs against a small stand-in for the page and compares
// every table, number and sentence it writes with fingerprints taken earlier: nothing that
// is done to the look of the page may change what it says.
//   node test.mjs             all tests
//   node test.mjs --print     print the fingerprints (of another page: --print <file>)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const print = process.argv.includes('--print');
const file = print && process.argv[process.argv.indexOf('--print') + 1] || join(here, 'index.html');
const html = readFileSync(file, 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

const WORDS = {
  arithmetic: '4c587d0cc8b71a0b',
  static: '28be2dcc15fbcccb',
  simple: '110:b7474f603bfd5d6a',
  general: '20:351441b52181bb8f',
  geometry: '33:e6f5f95f4e3c38a7',
  euler: '16:718f5cd477255c65',
  unit: '11:03b7a52f9194794c',
  complex: '39:a69230182a1c5e79',
  mobius: '11:7a2fded1448632e9',
  bracket: '33:0b647946ebdf75aa',
  bounds: '22:63c7dc2e930c667f',
  midpoint: '22:390b7c66b112aa53',
};

const fail = (msg) => { console.error('continued-fractions: FAIL', msg); process.exit(1); };
if (!print) {
  try {
    const n = new Function(m[1] + '\nreturn XTests.run();')();
    console.log(`continued-fractions: ${n} tests passed`);
  } catch (e) { fail(e.message); }
}

// ---- the arithmetic and its own tests, letter for letter ----
const got = {};
const cut = m[1].indexOf('// ---- the arithmetic behind the picture');
got.arithmetic = sha(cut < 0 ? m[1] : m[1].slice(0, cut));

// ---- the words that stand in the page itself, tab by tab ----
const panels = html.slice(html.indexOf('<div class="tabs">'), html.indexOf('id="mp-weights-verdict"'));
got.static = sha(panels.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());

// ---- what the tabs write ----
const makePage = () => {
  const nodes = new Map();
  const pen = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
  const node = (id) => ({ id, innerHTML: '', textContent: '', value: '', checked: false, style: {}, dataset: { panel: 'simple' }, hot: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getContext: () => pen, click() {}, append() {}, scrollIntoView() {} });
  const byId = (id) => { if (!nodes.has(id)) nodes.set(id, node(id)); return nodes.get(id); };
  const document = { getElementById: byId, querySelector: (q) => (q === '.tab.active' ? node('tab') : null), querySelectorAll: () => [], addEventListener() {}, body: node('body'), documentElement: node('html'), createElement: () => node('new') };
  const window = { devicePixelRatio: 1, addEventListener() {} };
  const localStorage = { getItem: () => null, setItem() {} };
  const ui = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(s => s[1]);
  const tabs = ui.find(s => s.includes('settings persist in localStorage')), fig = ui.find(s => s.includes('const FIG = ')) || '';
  const names = ['Simple', 'General', 'Geometry', 'Euler', 'Unit', 'Complex', 'Mobius', 'Bracket', 'Bounds', 'Midpoint'].map(n => 'render' + n);
  const api = new Function('document', 'window', 'localStorage', 'addEventListener', 'innerWidth', 'requestAnimationFrame', 'cancelAnimationFrame', `${m[1].replace(/XTests\.test\(/g, '(()=>{})(')}\n${fig}\n${tabs}\nreturn { CF, state, ${names.join(', ')} };`)(document, window, localStorage, () => {}, 1200, () => 0, () => {});
  const read = (prefix) => [...nodes.values()].filter(n => n.id.startsWith(prefix) && n.id !== 'gen-b0' && n.id !== 'gen-k').sort((a, b) => (a.id < b.id ? -1 : 1))
    .map(n => `${n.id}|${n.innerHTML}|${n.textContent}|${n.value}|${n.max ?? ''}`).join('\n');
  return { ...api, read };
};
const P = makePage(), { CF, state } = P, keys = CF.CONSTANTS.map(c => c.key), half = CF.Rat.make(1n, 2n);
const each = (tab, prefix, render, states) => {
  const out = [], first = { ...state[tab] };
  for (const s of states) { Object.assign(state[tab], first, s); P[render](); out.push(P.read(prefix)); }
  got[tab] = `${states.length}:${sha(out.join('\n\n'))}`;
};
const all = (list, f) => list.flatMap(f);
each('simple', 'simple-', 'renderSimple', all(keys, key => all(CF.SEMI_MODES, mo => [{ key, mode: mo.key, selected: null, depth: 6 }, { key, mode: mo.key, selected: 2, depth: 11 }])));
each('general', 'gen-', 'renderGeneral', [...CF.GEN_PRESETS.map(p => ({ b0: Number(CF.Rat.toDecimalString(p.b0, 0)), aKey: p.aKey, bKey: p.bKey, negate: p.negateA, k: p.kValue ? Number(CF.Rat.toDecimalString(p.kValue, 0)) : 2, terms: 14 })),
  ...CF.SEQUENCES.map((q, i) => ({ b0: i % 3, aKey: q.key, bKey: CF.SEQUENCES[(i * 5 + 1) % CF.SEQUENCES.length].key, negate: i % 2 === 1, k: 3, terms: 9 }))]);
each('geometry', 'geo-', 'renderGeometry', all(keys, key => [[4, 0], [7, 2], [12, 5]].map(([depth, zoom]) => ({ key, depth, zoom }))));
each('euler', 'euler-', 'renderEuler', all(CF.ZETA_S, s => [2, 30, 113, 200].map(N => ({ s, N }))));
each('unit', 'uf-', 'renderUnit', keys.map(key => ({ key })));
each('complex', 'cx-', 'renderComplex', all(CF.COMPLEX_CONSTANTS, c => (c.real ? [0, 12, 45] : [0]).map(nudge => ({ key: c.key, nudge }))));
each('mobius', 'mb-', 'renderMobius', keys.map(key => ({ key })));
each('bracket', 'br-', 'renderBracket', all(keys, key => [[0, half], [3, half], [9, CF.Rat.make(618n, 1000n)]].map(([depth, t]) => ({ key, depth, t }))));
each('bounds', 'bd-', 'renderBounds', all(keys, key => ['independent', 'balanced'].map(mode => ({ key, mode }))));
each('midpoint', 'mp-', 'renderMidpoint', all(keys, key => [{ key, t: half, searchLevel: null }, { key, t: CF.Rat.make(7n, 10n), searchLevel: 2 }]));

if (print) { console.log(JSON.stringify(got, null, 2)); process.exit(0); }
for (const [k, v] of Object.entries(WORDS)) if (got[k] !== v) fail(`what the "${k}" part says has changed: ${v} became ${got[k]}`);
console.log(`continued-fractions: the words and numbers of ${Object.keys(WORDS).length - 2} tabs are unchanged`);
