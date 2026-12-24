// node datetime-week-number/test.mjs
// Takes the shared-code block out of index.html and checks it.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const M = new Function(code + '\nreturn { isoWeek, dn, ymd, wdOf, isoDate, weekStart, RULES, RULE_IDS, weekInfo, weeksBetween, findWeek, lastWeek, monthRows, rowFirst, readQuery, span, sun, sunTimes, seasonMarks, fullMoons, weeksICS, weeksCSV, retailStart, yearName };')();
let n = 0, bad = 0; const ok = (c, name) => { n++; if (!c) { bad++; if (bad < 40) console.log('FAIL', name); } }, eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const { dn, ymd, weekInfo } = M;

// ---- A second, plainer way to number ISO weeks: count Thursdays.
function byThursday(day) { const th = day - (M.wdOf(day) + 6) % 7 + 3, y = ymd(th).y; return { week: Math.floor((th - dn(y, 0, 1)) / 7) + 1, year: y }; }
// ---- The month table of a plain calendar, built with Date only.
function dateRows(year, month) {
  const rows = [], days = new Date(year, month + 1, 0).getDate(), last = new Date(year, month, days); let c = new Date(year, month, 1 - (new Date(year, month, 1).getDay() + 6) % 7);
  while (c <= last) { const r = [M.isoWeek(c).week]; for (let i = 0; i < 7; i++) { r.push(c.getMonth() === month ? c.getDate() : 0); c = new Date(c.getFullYear(), c.getMonth(), c.getDate() + 1); } rows.push(r); }
  return rows;
}
function isoChecks() {
  let wrong = 0, count = 0;
  for (let d = dn(1583, 0, 1), e = dn(2600, 0, 1); d < e; d++) { const p = ymd(d), a = M.isoWeek(new Date(p.y, p.m, p.d)), b = byThursday(d), c = weekInfo(d); count++; if (a.week !== b.week || a.year !== b.year || c.week !== a.week || c.year !== a.year || c.start > d || c.end <= d || M.wdOf(c.start) !== 1) wrong++; }
  let edge = 0; // the days around New Year; JavaScript's Date reads the years 0 to 99 as 1900 to 1999, so begin after them
  for (let y = 101; y <= 9998; y++) for (let k = -10; k <= 10; k++) { const d = dn(y, 0, 1) + k, p = ymd(d), a = M.isoWeek(new Date(p.y, p.m, p.d)), b = byThursday(d), c = weekInfo(d); if (a.week !== b.week || a.year !== b.year || c.week !== a.week || c.year !== a.year) edge++; }
  let rows = 0;
  for (let y = 1900; y < 2101; y++) for (let m = 0; m < 12; m++) { const q = M.monthRows(y, m).map(r => [r.weeks[0], ...r.days.map(d => ymd(d).m === m ? ymd(d).d : 0)]); if (JSON.stringify(q) !== JSON.stringify(dateRows(y, m))) rows++; }
  return { wrong, count, edge, rows };
}
if (process.argv[2] === 'zone') { console.log(JSON.stringify(isoChecks())); process.exit(); }
const r0 = isoChecks(); eq([r0.wrong, r0.edge, r0.rows], [0, 0, 0], 'ISO weeks three ways, 1583 to 2599, New Year 101 to 9998, month tables 1900 to 2100'); ok(r0.count > 371000, 'days counted');
for (const TZ of ['America/Sao_Paulo', 'Pacific/Auckland', 'Asia/Tehran', 'America/Los_Angeles']) { const r = JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), 'zone'], { env: { ...process.env, TZ } })); eq([r.wrong, r.edge, r.rows], [0, 0, 0], 'the same in ' + TZ); }

// ---- Examples of the standard
for (const [d, w] of [['2005-01-01', '2004-53'], ['2005-01-02', '2004-53'], ['2005-12-31', '2005-52'], ['2006-01-01', '2005-52'], ['2006-01-02', '2006-1'], ['2007-01-01', '2007-1'], ['2007-12-30', '2007-52'], ['2007-12-31', '2008-1'], ['2008-12-29', '2009-1'], ['2009-12-31', '2009-53'], ['2010-01-03', '2009-53'], ['2026-06-10', '2026-24'], ['2026-12-24', '2026-52'], ['2027-01-01', '2026-53']]) { const i = weekInfo(M.readQuery(d, {}).day); eq(`${i.year}-${i.week}`, w, d); }
const long = []; for (let y = 2000; y < 2100; y++) if (M.lastWeek(y, 'iso') === 53) long.push(y);
eq(long, [2004, 2009, 2015, 2020, 2026, 2032, 2037, 2043, 2048, 2054, 2060, 2065, 2071, 2076, 2082, 2088, 2093, 2099], '53-week years'); let l53 = 0; for (let y = 2000; y < 2400; y++) l53 += M.lastWeek(y, 'iso') === 53; eq(l53, 71, '71 long years in 400');
for (let y = 1990; y < 2100; y++) { const j = M.wdOf(dn(y, 0, 1)), leap = ymd(dn(y, 1, 29)).m === 1; eq(M.lastWeek(y, 'iso') === 53, j === 4 || leap && j === 3, 'long year ' + y); }

// ---- Other rules
const W = (s, id, o) => weekInfo(M.readQuery(s, {}).day, id, o), wy = (s, id, o) => { const q = W(s, id, o); return `${q.week}/${q.year}`; };
eq([wy('2012-03-09', 'excel'), wy('2023-12-31', 'excel'), wy('2024-01-01', 'excel'), wy('2022-12-31', 'excel')], ['10/2012', '53/2023', '1/2024', '53/2022'], 'Excel, first from its manual');
eq([wy('2026-12-26', 'us'), wy('2026-12-27', 'us'), wy('2026-01-01', 'us')], ['52/2026', '1/2027', '1/2026'], 'United States');
eq([wy('2026-01-03', 'U'), wy('2026-01-04', 'U'), wy('2026-01-04', 'W'), wy('2026-01-05', 'W'), wy('2026-12-31', 'W')], ['0/2026', '1/2026', '0/2026', '1/2026', '52/2026'], 'strftime, as Python gives them');
eq([wy('2026-04-05', 'tax'), wy('2026-04-06', 'tax'), wy('2026-04-12', 'tax'), wy('2026-04-13', 'tax'), wy('2028-04-04', 'tax'), wy('2028-04-05', 'tax'), wy('2028-04-06', 'tax'), wy('2028-04-03', 'tax')], ['53/2025', '1/2026', '1/2026', '2/2026', '53/2027', '53/2027', '1/2028', '52/2027'], 'UK tax weeks');
eq([M.isoDate(M.retailStart(2026)), M.isoDate(M.retailStart(2027) - 1), M.isoDate(M.retailStart(2024) - 1)], ['2026-02-01', '2027-01-30', '2024-02-03'], 'retail years'); const rl = []; for (let y = 2000; y < 2027; y++) if (M.retailStart(y + 1) - M.retailStart(y) === 371) rl.push(y); eq(rl, [2000, 2006, 2012, 2017, 2023], 'retail years of 53 weeks');
eq([wy('2016-12-26', 'broadcast'), wy('2021-12-27', 'broadcast'), wy('2016-12-25', 'broadcast')], ['1/2017', '1/2022', '52/2016'], 'broadcast');
for (let y = 1990; y < 2100; y++) { const j = M.wdOf(dn(y, 0, 1)), leap = ymd(dn(y, 1, 29)).m === 1; eq(M.lastWeek(y, 'broadcast') === 53, j === 0 || leap && j === 6, 'long broadcast year ' + y); }
eq([wy('2026-01-07', 'blocks'), wy('2026-01-08', 'blocks'), wy('2026-12-31', 'blocks')], ['1/2026', '2/2026', '53/2026'], 'sevens');
const from = M.readQuery('2026-08-17', {}).day; eq([W('2026-08-16', 'from', { from }).week, W('2026-08-17', 'from', { from }).week, W('2026-08-24', 'from', { from }).week], [null, 1, 2], 'from a date');
let same = 0; for (let d = dn(2000, 0, 1); d < dn(2030, 0, 1); d++) { const a = weekInfo(d), b = weekInfo(d, 'custom', { first: 1, min: 4 }), c = weekInfo(d, 'us'), e = weekInfo(d, 'custom', { first: 0, min: 1 }); if (a.week !== b.week || a.year !== b.year || c.week !== e.week || c.year !== e.year) same++; } eq(same, 0, 'own rule gives ISO and United States');
for (const id of M.RULE_IDS) { const o = { from, first: 3, min: 5 }; let gap = 0, prev = null; for (const w of M.weeksBetween(dn(2024, 0, 1), dn(2030, 0, 1), id, o)) { if (prev && (w.start !== prev.end || w.end <= w.start || w.end - w.start > 7)) gap++; for (let d = w.start; d < w.end; d++) { const q = weekInfo(d, id, o); if (q.week !== w.week || q.year !== w.year || q.start !== w.start) gap++; } prev = w; } eq(gap, 0, 'weeks without gaps: ' + id);
  let rows = 0; for (let m = 0; m < 72; m++) { const p = ymd(dn(2024, m, 1)), days = M.monthRows(p.y, p.m, id, o).flatMap(r => r.days.filter(d => ymd(d).m === p.m)); if (days.length !== dn(p.y, p.m + 1, 1) - dn(p.y, p.m, 1)) rows++; for (const r of M.monthRows(p.y, p.m, id, o)) if (r.weeks.length > (id === 'tax' ? 2 : 1)) rows++; } eq(rows, 0, 'month rows: ' + id);
  if (id !== 'from') for (let d = dn(2026, 0, 1); d < dn(2028, 0, 1); d += 5) { const q = weekInfo(d, id, o); ok(M.findWeek(q.year, q.week, id, o) === q.start, 'week and back: ' + id); } }

// ---- The search field
const c = { today: dn(2026, 11, 24), year: 2026, rule: 'iso', opt: {} }, Q = s => { const r = M.readQuery(s, c); return r && ('day' in r ? M.isoDate(r.day) : r.year ?? 'no'); };
for (const [s, a] of [['24 dec', '2026-12-24'], ['Dec 24, 2027', '2027-12-24'], ['Thu 24 December 2026', '2026-12-24'], ['1st may', '2026-05-01'], ['24/12/2026', '2026-12-24'], ['12/24/2026', '2026-12-24'], ['24.12.', '2026-12-24'], ['3.4', '2026-04-03'], ['2027-01-01', '2027-01-01'], ['w17', '2026-04-20'], ['17', '2026-04-20'], ['week 17 2027', '2027-04-26'], ['2026-W53-5', '2027-01-01'], ['2026W01', '2025-12-29'], ['KW 1', '2025-12-29'], ['+6w', '2027-02-04'], ['in 10 days', '2027-01-03'], ['3 weeks ago', '2026-12-03'], ['tomorrow', '2026-12-25'], ['1999', 1999], ['w53 2027', 'no'], ['31/2/2026', 'no'], ['29 feb 2027', 'no'], ['hello', 'no'], ['w0', 'no'], ['', null]]) eq(Q(s), a, `typed "${s}"`);

// ---- Counting
eq(M.span(dn(2026, 11, 24), dn(2027, 0, 7)), { days: 14, weeks: 2, rest: 0, work: 11 }, 'two weeks'); let sp = 0; for (let a = 0; a < 9; a++) for (let b = a; b < a + 30; b++) { let k = 0; for (let d = a; d <= b; d++) { const w = M.wdOf(d); if (w && w < 6) k++; } if (M.span(b, a).work !== k) sp++; } eq(sp, 0, 'weekdays');

// ---- Sun and moon against tables of the US Naval Observatory (aa.usno.navy.mil, read 24 December 2026)
const near = (a, hm, t, name) => { const [h, m] = hm.split(':'), e = Math.abs(a - (+h * 60 + +m)); worst = Math.max(worst, e); ok(e <= t, `${name}: ${a} and ${hm}`); }; let worst = 0;
for (const [d, lat, lon, tz, rise, noon, set] of [['2026-12-24', 51.51, -.13, 0, '08:05', '12:00', '15:55'], ['2026-06-21', 51.51, -.13, 1, '04:43', '13:02', '21:22'], ['2026-03-10', -33.87, 151.21, 11, '06:50', '13:05', '19:20'], ['2026-10-03', -.18, -78.47, -5, '06:00', '12:03', '18:06'], ['2026-04-20', 64.15, -21.94, 0, '05:38', '13:27', '21:17']]) { const s = M.sunTimes(M.readQuery(d, {}).day, lat, { off: tz * 60, lon4: 4 * lon }); near(s.rise, rise, 2, 'sunrise ' + d); near(s.noon, noon, 2, 'noon ' + d); near(s.set, set, 2, 'sunset ' + d); }
eq([M.sunTimes(dn(2026, 5, 21), 78.2, { off: 0, lon4: 0 }).up, M.sunTimes(dn(2026, 11, 21), 78.2, { off: 0, lon4: 0 }).up, M.sunTimes(dn(2026, 11, 21), -78.5, { off: 0, lon4: 0 }).up], ['day', 'night', 'day'], 'polar day and night');
const REF = {"2026":{"moons":[[1,3,"10:03"],[2,1,"22:09"],[3,3,"11:38"],[4,2,"02:12"],[5,1,"17:23"],[5,31,"08:45"],[6,29,"23:56"],[7,29,"14:36"],[8,28,"04:18"],[9,26,"16:49"],[10,26,"04:12"],[11,24,"14:53"],[12,24,"01:28"]],"seasons":[[3,20,"14:46"],[6,21,"08:24"],[9,23,"00:05"],[12,21,"20:50"]]},"2027":{"moons":[[1,22,"12:17"],[2,20,"23:23"],[3,22,"10:44"],[4,20,"22:27"],[5,20,"10:59"],[6,19,"00:44"],[7,18,"15:45"],[8,17,"07:29"],[9,15,"23:03"],[10,15,"13:47"],[11,14,"03:26"],[12,13,"16:09"]],"seasons":[[3,20,"20:25"],[6,21,"14:11"],[9,23,"06:02"],[12,22,"02:42"]]},"2032":{"moons":[[1,27,"12:52"],[2,26,"07:43"],[3,27,"00:46"],[4,25,"15:09"],[5,25,"02:37"],[6,23,"11:32"],[7,22,"18:51"],[8,21,"01:47"],[9,19,"09:30"],[10,18,"18:58"],[11,17,"06:42"],[12,16,"20:49"]],"seasons":[[3,20,"01:22"],[6,20,"19:09"],[9,22,"11:11"],[12,21,"07:56"]]}};
let wm = 0, ws = 0; for (const y in REF) { const at = ([m, d, h]) => dn(+y, m - 1, d) + (+h.split(':')[0] * 60 + +h.split(':')[1]) / 1440, moons = M.fullMoons(dn(+y, 0, 1), dn(+y + 1, 0, 1)), ss = M.seasonMarks(dn(+y, 0, 1), dn(+y + 1, 0, 1)); eq(moons.length, REF[y].moons.length, 'full moons in ' + y); REF[y].moons.forEach((q, i) => { wm = Math.max(wm, Math.abs(moons[i] - at(q)) * 1440); }); eq(ss.map(s => s.k), [0, 1, 2, 3], 'seasons in ' + y); REF[y].seasons.forEach((q, i) => { ws = Math.max(ws, Math.abs(ss[i].t - at(q)) * 1440); }); }
ok(wm < 5, `full moons, ${wm} min`); ok(ws < 20, `seasons, ${ws} min`);

// ---- Files
const wks = M.weeksBetween(dn(2026, 0, 1), dn(2027, 0, 1), 'iso'), ics = M.weeksICS(wks, 'iso', '20260101T000000Z'), csv = M.weeksCSV(wks, 'iso').trim().split('\r\n');
eq([ics.match(/BEGIN:VEVENT/g).length, new Set(ics.match(/UID:.*/g)).size, ics.includes('DTSTART;VALUE=DATE:20261221\r\nDTEND;VALUE=DATE:20261228\r\nSUMMARY:Week 52\r\n')], [53, 53, true], 'calendar file'); eq([csv.length, csv[52]], [54, '52,2026,2026-12-21,2026-12-27,7'], 'table');
console.log(`${n - bad} of ${n} passed; ISO checked on ${r0.count} days in a row; sun within ${worst.toFixed(1)} min, full moons ${wm.toFixed(1)} min, seasons ${ws.toFixed(1)} min`);
process.exit(bad ? 1 : 0);
