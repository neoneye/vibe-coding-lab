// Tests for the parts of the page that need no browser: node test.mjs
// First the paperwork (script block "shared-code"), then the rules (test/run_tests.mjs).
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const block = id => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error(`script block ${id} not found`);
  return m[1];
};
(0, eval)(block('hormuz-logic'));
(0, eval)(block('shared-code'));
const H = globalThis.Hormuz, S = globalThis.HormuzStaff;

let failed = 0;
const test = (name, fn) => {
  try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e.stack || e)); }
};
const flat = st => st.cells.flat();
const map = st => flat(st).map(c => (c.content === 'mine' ? c.mineType : c.content) + (c.number ?? '')).join();
const count = (st, what) => flat(st).filter(c => c.content === what).length;
const levels = Object.keys(H.DIFFICULTIES);

test('a board code always gives the same board, whatever the case', () => {
  assert.equal(map(S.newGame('normal', 'BAF-GOK')), map(S.newGame('normal', ' baf-gok ')));
  assert.notEqual(map(S.newGame('normal', 'BAF-GOK')), map(S.newGame('normal', 'BAF-GOL')));
  assert.equal(S.newGame('normal', 'BAF-GOK').seed, 'BAF-GOK');
});
test('random board codes survive cleaning', () => {
  for (let i = 0; i < 300; i++) { const s = S.randomSeed(); assert.match(s, /^[A-Z]{3}-[A-Z]{3}$/); assert.equal(S.cleanSeed(s), s); }
  assert.equal(S.cleanSeed(' <b>x y</b> '), 'BXYB');
  assert.equal(S.cleanSeed(null), '');
});
test('the board of the day', () => {
  assert.equal(S.dayName(new Date('2027-03-04T12:00:00Z')), '2027-03-04');
  assert.equal(S.dailySeed('2027-03-04'), 'DAILY-2027-03-04');
  assert.equal(S.dailyNumber('2026-12-23'), 1);
  assert.equal(S.dailyNumber('2027-01-01'), 10);
});
test('every size holds the whole fleet and its stores', () => {
  for (const level of levels) for (const size of H.SIZES) for (let i = 0; i < 20; i++) {
    const st = S.newGame(level, 'size' + i, { size }), want = H.storesFor(level, size);
    assert.equal(st.size, size); assert.equal(st.cells.length, size); assert.equal(count(st, 'ship'), 17);
    assert.equal(count(st, 'mine'), want.mines); assert.equal(count(st, 'oil'), want.oilFields); assert.equal(st.oil, want.oil); assert.equal(st.startOil, want.oil);
    st.cells.forEach((row, r) => row.forEach((c, k) => { if (c.content === 'water') assert.equal(c.number, H.countAround(st.cells, r, k)); }));
  }
});
test('the 10 x 10 sea has the listed stores', () => {
  for (const level of levels) assert.deepEqual({ ...H.storesFor(level, 10) }, { ...H.storesFor(level, 10), ...H.DIFFICULTIES[level] });
});
test('courtesy moves a mine away from the first shot, and only then', () => {
  let moved = 0;
  for (let i = 0; i < 60; i++) {
    const st = S.newGame('normal', 'c' + i), mines = count(st, 'mine');
    let at = null; st.cells.forEach((row, r) => row.forEach((c, k) => { if (!at && c.content === 'mine') at = [r, k]; }));
    assert.equal(S.clearFirstShot(st, ...at), true); moved++;
    assert.equal(st.cells[at[0]][at[1]].content, 'water'); assert.equal(count(st, 'mine'), mines);
    st.cells.forEach((row, r) => row.forEach((c, k) => { if (c.content === 'water') assert.equal(c.number, H.countAround(st.cells, r, k)); }));
  }
  assert.equal(moved, 60);
  const st = S.newGame('normal', 'later'); st.stats.shots = 1;
  st.cells.forEach((row, r) => row.forEach((c, k) => { if (c.content === 'mine') assert.equal(S.clearFirstShot(st, r, k), false); }));
});
test('the pencil never marks a square wrongly', () => {
  let marks = 0;
  for (let i = 0; i < 80; i++) {
    const st = S.newGame('easy', 'p' + i, { size: H.SIZES[i % H.SIZES.length] }), rng = S.rngFrom('shots' + i); st.oil = 500;
    for (let k = 0; k < 25 && st.status === 'playing'; k++) {
      const r = Math.floor(rng() * st.size), c = Math.floor(rng() * st.size);
      if (k % 9 === 4) H.recon(st, r, c); else if (!st.cells[r][c].revealed) H.reveal(st, r, c);
      const d = S.deduce(st);
      for (const [a, b] of d.empty) { assert.equal(st.cells[a][b].content, 'water', `board p${i}`); marks++; }
      for (const [a, b] of d.full) { assert.notEqual(st.cells[a][b].content, 'water', `board p${i}`); marks++; }
    }
  }
  assert.ok(marks > 500, 'only ' + marks);
});
test('the Admiral: patience stays between 0 and 100', () => {
  const v = S.newService();
  S.review(v, [{ type: 'hit' }, { type: 'sunk' }]); assert.ok(v.patience > 70);
  for (let i = 0; i < 99; i++) S.review(v, [{ type: 'number' }]); assert.equal(v.patience, 0); assert.equal(v.waterRun, 99);
  for (let i = 0; i < 99; i++) S.review(v, [{ type: 'hit' }]); assert.equal(v.patience, 100); assert.equal(v.waterRun, 0);
});
test('memos: one per action, each at most once a game', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const st = S.newGame('normal', 'm' + i), v = S.newService(), rng = S.rngFrom('k' + i), mine = new Set();
    for (let k = 0; k < 120 && st.status === 'playing'; k++) {
      const r = Math.floor(rng() * 10), c = Math.floor(rng() * 10);
      const ev = k % 7 === 3 ? H.recon(st, r, c) : k % 11 === 5 ? H.bombingRun(st, k % 2 ? 'row' : 'col', r, c) : H.reveal(st, r, c);
      S.review(v, ev || []); const m = S.nextMemo(st, v, ev || []);
      if (m) { assert.ok(!mine.has(m.id)); mine.add(m.id); seen.add(m.id); assert.match(m.no, /^FA-\d{4}\/\d+$/); }
    }
  }
  assert.ok(seen.size >= 12, [...seen].join());
  assert.equal(new Set(S.MEMOS.map(m => m.id)).size, S.MEMOS.length);
});
test('medals only for a cleared strait', () => {
  const st = S.newGame('straightUp', S.dailySeed('2027-01-01'), { size: 12 }), v = S.newService();
  assert.deepEqual(S.medalsFor(st, v), []);
  st.status = 'won'; st.oil = 3; const ids = S.medalsFor(st, v).map(m => m.id);
  for (const id of ['strait', 'hull', 'fumes', 'gunnery', 'grounded', 'kin', 'long', 'daily']) assert.ok(ids.includes(id), id);
  for (const id of ['tank', 'contact', 'air']) assert.ok(!ids.includes(id), id);
});
test('the discharge form adds up', () => {
  const st = S.newGame('normal', 'form'), v = S.newService();
  while (st.status === 'playing') { const c = flat(st).findIndex(x => !x.revealed && x.content === 'water'); H.reveal(st, Math.floor(c / 10), c % 10); }
  assert.equal(st.status, 'lost'); const f = S.dischargeForm(st, v);
  assert.equal(f.afloat.split(', ').length, 5); assert.equal(f.property, '50 bbl of oil, not returned'); assert.match(f.no, /^DD-\d{4}$/);
});
test('the service record counts, and forgives a damaged save', () => {
  const rec = S.newRecord(), won = Object.assign(S.newGame('easy', S.dailySeed('2027-01-01')), { status: 'won', oil: 31 });
  S.addToRecord(rec, won, [{ id: 'strait' }]); S.addToRecord(rec, { ...won, oil: 12 }, [{ id: 'strait' }]);
  assert.equal(rec.streak, 2); assert.equal(rec.medals.strait, 2); assert.equal(rec.bestOil['easy/10'], 31); assert.equal(rec.daily['2027-01-01'].oil, 31);
  S.addToRecord(rec, { ...won, status: 'lost', oil: 0 }, []); assert.deepEqual([rec.played, rec.won, rec.streak, rec.best], [3, 2, 0, 2]);
  assert.deepEqual(S.cleanRecord(JSON.parse(JSON.stringify(rec))), rec);
  for (const bad of [null, 4, 'x', { played: -3, medals: 7 }]) assert.deepEqual(S.cleanRecord(bad), S.newRecord());
});
test('links open the same board', () => {
  const st = S.newGame('easy', 'BAF-GOK', { size: 14 });
  assert.deepEqual(S.readQuery(S.boardQuery(st)), { seed: 'BAF-GOK', level: 'easy', size: 14 });
  assert.deepEqual(S.readQuery('?daily=2027-01-01'), { daily: '2027-01-01' });
  assert.deepEqual(S.readQuery('?daily=2027-99-99'), { daily: 'today' });
  assert.deepEqual(S.readQuery('?level=admiral&size=900&seed=%3Cscript%3E'), { seed: 'SCRIPT' });
  assert.match(S.shareText(st, 'ADDRESS'), /board BAF-GOK\n0 of 5 ships sunk so far[\s\S]*ADDRESS$/);
});
test('settings are kept inside their limits', () => {
  const d = S.cleanSettings(null); for (const [k, o] of Object.entries(S.OPTIONS)) assert.equal(d[k], o[0]);
  const c = S.cleanSettings({ hour: 99, zoom: NaN, water: 'soup', film: 'slide', nonsense: 1 });
  assert.equal(c.hour, S.OPTIONS.hour[2]); assert.equal(c.zoom, 1); assert.equal(c.water, 'gulf'); assert.equal(c.film, 'slide'); assert.ok(!('nonsense' in c));
  for (const [, p] of Object.values(S.PLACES)) assert.deepEqual({ ...d, ...p }, S.cleanSettings({ ...d, ...p }));
});
test('a surprise changes the look and leaves the rest alone', () => {
  const mine = S.cleanSettings({ sound: true, volume: .2, flashes: false, shake: 0, colours: 'safe', memos: false, pencil: true, courtesy: true });
  for (let i = 0; i < 200; i++) { const s = S.surprise(mine); assert.deepEqual(s, S.cleanSettings(s)); for (const k of ['sound', 'volume', 'flashes', 'shake', 'colours', 'memos', 'pencil', 'courtesy']) assert.equal(s[k], mine[k]); }
});

console.log(failed ? `${failed} FAILED` : 'paperwork: all passed');
if (failed) process.exitCode = 1;
await import('./test/run_tests.mjs');
