// node text-diff/test.mjs
// Runs the shared-code block of index.html against a plain reference comparison and reference tables.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = /<script id="shared-code">([\s\S]*?)<\/script>/.exec(page)[1];
const T = new Function(code + '\nreturn TextDiff;')();

let bad = 0, good = 0;
const ok = (name, v, extra = '') => { if (v) good++; else { bad++; console.log('FAIL', name, extra); } };
const same = (name, x, y) => { const p = JSON.stringify(x), q = JSON.stringify(y); ok(name, p === q, p === q ? '' : `\n  got  ${p.slice(0, 300)}\n  want ${q.slice(0, 300)}`); };

// ════ Reference: the straightforward comparison and its two tables. Do not change: the page must give exactly these differences. ════
// ── Myers diff (line-level) ──
function myersDiff(a, b) {
  const n = a.length, m = b.length;
  if (n + m === 0) return [];

  const max = n + m;
  const vSize = 2 * max + 1;
  const v = new Int32Array(vSize);
  v.fill(-1);
  const vs = [];

  v[max + 1] = 0;

  for (let d = 0; d <= max; d++) {
    const newV = new Int32Array(v);
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[max + k - 1] < v[max + k + 1])) {
        x = v[max + k + 1];
      } else {
        x = v[max + k - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      newV[max + k] = x;
      if (x >= n && y >= m) {
        vs.push(newV);
        return backtrack(vs, max, n, m, a, b);
      }
    }
    vs.push(newV);
    v.set(newV);
  }
  return [];
}

function backtrack(vs, max, n, m, a, b) {
  const moves = [];
  let x = n, y = m;

  for (let d = vs.length - 1; d > 0; d--) {
    const v = vs[d];
    const vp = vs[d - 1];
    const k = x - y;
    let prevK;
    if (k === -(d) || (k !== d && vp[max + k - 1] < vp[max + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = vp[max + prevK];
    const prevY = prevX - prevK;

    while (x > prevX + (prevK < k ? 1 : 0) && y > prevY + (prevK < k ? 0 : 1)) {
      x--; y--;
      moves.push({ type: 'equal', aIdx: x, bIdx: y });
    }

    if (d > 0) {
      if (prevK < k) {
        // deletion
        x--;
        moves.push({ type: 'delete', aIdx: x });
      } else {
        // insertion
        y--;
        moves.push({ type: 'insert', bIdx: y });
      }
    }
    x = prevX;
    y = prevY;
  }

  while (x > 0 && y > 0) {
    x--; y--;
    moves.push({ type: 'equal', aIdx: x, bIdx: y });
  }

  moves.reverse();
  return moves;
}

// ── Character-level diff for changed lines ──
function charDiff(oldStr, newStr) {
  const o = [...oldStr], n = [...newStr];
  const ol = o.length, nl = n.length;

  if (ol === 0) return { old: [], new: n.map(c => ({ ch: c, type: 'added' })) };
  if (nl === 0) return { old: o.map(c => ({ ch: c, type: 'removed' })), new: [] };

  // Simple DP LCS for character diff
  const max = ol + nl;
  const vSize = 2 * max + 1;
  const v = new Int32Array(vSize).fill(-1);
  const vs = [];
  v[max + 1] = 0;

  for (let d = 0; d <= max; d++) {
    const nv = new Int32Array(v);
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[max + k - 1] < v[max + k + 1])) {
        x = v[max + k + 1];
      } else {
        x = v[max + k - 1] + 1;
      }
      let y = x - k;
      while (x < ol && y < nl && o[x] === n[y]) { x++; y++; }
      nv[max + k] = x;
      if (x >= ol && y >= nl) {
        vs.push(nv);
        return buildCharResult(vs, max, ol, nl, o, n);
      }
    }
    vs.push(nv);
    v.set(nv);
  }
  return { old: o.map(c => ({ ch: c, type: 'removed' })), new: n.map(c => ({ ch: c, type: 'added' })) };
}

function buildCharResult(vs, max, ol, nl, o, n) {
  const ops = [];
  let x = ol, y = nl;

  for (let d = vs.length - 1; d > 0; d--) {
    const vp = vs[d - 1];
    const k = x - y;
    let prevK;
    if (k === -d || (k !== d && vp[max + k - 1] < vp[max + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = vp[max + prevK];
    const prevY = prevX - prevK;

    while (x > prevX + (prevK < k ? 1 : 0) && y > prevY + (prevK < k ? 0 : 1)) {
      x--; y--;
      ops.push({ type: 'equal', oIdx: x, nIdx: y });
    }
    if (prevK < k) { x--; ops.push({ type: 'delete', oIdx: x }); }
    else { y--; ops.push({ type: 'insert', nIdx: y }); }
    x = prevX; y = prevY;
  }
  while (x > 0 && y > 0) { x--; y--; ops.push({ type: 'equal', oIdx: x, nIdx: y }); }
  while (x > 0) { x--; ops.push({ type: 'delete', oIdx: x }); }
  while (y > 0) { y--; ops.push({ type: 'insert', nIdx: y }); }

  ops.reverse();

  const oldRes = [], newRes = [];
  for (const op of ops) {
    if (op.type === 'equal') {
      oldRes.push({ ch: o[op.oIdx], type: 'equal' });
      newRes.push({ ch: n[op.nIdx], type: 'equal' });
    } else if (op.type === 'delete') {
      oldRes.push({ ch: o[op.oIdx], type: 'removed' });
    } else {
      newRes.push({ ch: n[op.nIdx], type: 'added' });
    }
  }
  return { old: oldRes, new: newRes };
}

// ── Build diff groups ──
function buildGroups(moves, aLines, bLines) {
  // Collapse consecutive same-type moves, pair adjacent del/ins as "changed"
  const raw = [];
  let i = 0;
  while (i < moves.length) {
    const m = moves[i];
    if (m.type === 'equal') {
      raw.push({ type: 'equal', aIdx: m.aIdx, bIdx: m.bIdx });
      i++;
    } else if (m.type === 'delete') {
      // Collect consecutive deletes
      const dels = [];
      while (i < moves.length && moves[i].type === 'delete') {
        dels.push(moves[i].aIdx);
        i++;
      }
      // Collect consecutive inserts right after
      const ins = [];
      while (i < moves.length && moves[i].type === 'insert') {
        ins.push(moves[i].bIdx);
        i++;
      }
      if (ins.length > 0) {
        raw.push({ type: 'changed', aIdxs: dels, bIdxs: ins });
      } else {
        raw.push({ type: 'removed', aIdxs: dels });
      }
    } else if (m.type === 'insert') {
      const ins = [];
      while (i < moves.length && moves[i].type === 'insert') {
        ins.push(moves[i].bIdx);
        i++;
      }
      raw.push({ type: 'added', bIdxs: ins });
    }
  }
  return raw;
}

// ── Render helpers ──
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderCharHighlight(chars) {
  let html = '';
  let inSpan = false;
  let currentType = null;

  for (const { ch, type } of chars) {
    if (type !== currentType) {
      if (inSpan) html += '</span>';
      inSpan = false;
      if (type === 'added') {
        html += '<span class="char-added">';
        inSpan = true;
      } else if (type === 'removed') {
        html += '<span class="char-removed">';
        inSpan = true;
      }
      currentType = type;
    }
    html += esc(ch);
  }
  if (inSpan) html += '</span>';
  return html || '&nbsp;';
}

function renderSideBySide(groups, aLines, bLines) {
  let html = '<table class="diff-table"><colgroup>' +
    '<col style="width:50px"><col style="width:calc(50% - 51px)">' +
    '<col style="width:1px">' +
    '<col style="width:50px"><col style="width:calc(50% - 51px)">' +
    '</colgroup>';

  function sideRow(lNum, lContent, lCls, rNum, rContent, rCls) {
    return `<tr><td class="line-num ${lCls}">${lNum}</td><td class="line-content ${lCls}">${lContent}</td>` +
      `<td class="side-divider"></td>` +
      `<td class="line-num ${rCls}">${rNum}</td><td class="line-content ${rCls}">${rContent}</td></tr>`;
  }

  for (const g of groups) {
    if (g.type === 'equal') {
      html += sideRow(g.aIdx + 1, esc(aLines[g.aIdx]), '', g.bIdx + 1, esc(bLines[g.bIdx]), '');
    } else if (g.type === 'removed') {
      for (const idx of g.aIdxs) {
        html += sideRow(idx + 1, esc(aLines[idx]), 'line-removed', '', '&nbsp;', '');
      }
    } else if (g.type === 'added') {
      for (const idx of g.bIdxs) {
        html += sideRow('', '&nbsp;', '', idx + 1, esc(bLines[idx]), 'line-added');
      }
    } else if (g.type === 'changed') {
      const maxLen = Math.max(g.aIdxs.length, g.bIdxs.length);
      for (let i = 0; i < maxLen; i++) {
        const aIdx = g.aIdxs[i];
        const bIdx = g.bIdxs[i];
        if (aIdx !== undefined && bIdx !== undefined) {
          const cd = charDiff(aLines[aIdx], bLines[bIdx]);
          html += sideRow(aIdx + 1, renderCharHighlight(cd.old), 'line-changed-old', bIdx + 1, renderCharHighlight(cd.new), 'line-changed-new');
        } else if (aIdx !== undefined) {
          html += sideRow(aIdx + 1, esc(aLines[aIdx]), 'line-removed', '', '&nbsp;', '');
        } else {
          html += sideRow('', '&nbsp;', '', bIdx + 1, esc(bLines[bIdx]), 'line-added');
        }
      }
    }
  }

  html += '</table>';
  return html;
}

function renderUnified(groups, aLines, bLines) {
  let html = '<table class="diff-table">';

  for (const g of groups) {
    if (g.type === 'equal') {
      html += unifiedRow(g.aIdx + 1, g.bIdx + 1, ' ', esc(aLines[g.aIdx]), '');
    } else if (g.type === 'removed') {
      for (const idx of g.aIdxs) {
        html += unifiedRow(idx + 1, '', '-', esc(aLines[idx]), 'unified-line-removed line-removed');
      }
    } else if (g.type === 'added') {
      for (const idx of g.bIdxs) {
        html += unifiedRow('', idx + 1, '+', esc(bLines[idx]), 'unified-line-added line-added');
      }
    } else if (g.type === 'changed') {
      // Show old lines first, then new
      for (let i = 0; i < g.aIdxs.length; i++) {
        const aIdx = g.aIdxs[i];
        const bIdx = g.bIdxs[i];
        if (bIdx !== undefined) {
          const cd = charDiff(aLines[aIdx], bLines[bIdx]);
          html += unifiedRow(aIdx + 1, '', '-', renderCharHighlight(cd.old), 'unified-line-removed line-changed-old');
        } else {
          html += unifiedRow(aIdx + 1, '', '-', esc(aLines[aIdx]), 'unified-line-removed line-removed');
        }
      }
      for (let i = 0; i < g.bIdxs.length; i++) {
        const bIdx = g.bIdxs[i];
        const aIdx = g.aIdxs[i];
        if (aIdx !== undefined) {
          const cd = charDiff(aLines[aIdx], bLines[bIdx]);
          html += unifiedRow('', bIdx + 1, '+', renderCharHighlight(cd.new), 'unified-line-added line-changed-new');
        } else {
          html += unifiedRow('', bIdx + 1, '+', esc(bLines[bIdx]), 'unified-line-added line-added');
        }
      }
    }
  }

  html += '</table>';
  return html;
}

function unifiedRow(numA, numB, prefix, content, cls) {
  return `<tr class="${cls}"><td class="line-num">${numA}</td><td class="line-num">${numB}</td><td class="unified-prefix">${prefix}</td><td class="line-content">${content}</td></tr>`;
}

// ════ end of the reference ════

let seed = 7;
const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };
const pick = l => l[rnd(l.length)];

// ── 1. The same differences as the reference ──
const refGroups = (a, b) => buildGroups(myersDiff(a, b), a, b);
const expand = groups => {
  const out = [], seq = (s, n) => Array.from({ length: n }, (_, i) => s + i);
  for (const g of groups) {
    if (g.t === T.EQ) for (let i = 0; i < g.an; i++) out.push({ type: 'equal', aIdx: g.a + i, bIdx: g.b + i });
    else if (g.t === T.DEL) out.push({ type: 'removed', aIdxs: seq(g.a, g.an) });
    else if (g.t === T.INS) out.push({ type: 'added', bIdxs: seq(g.b, g.bn) });
    else out.push({ type: 'changed', aIdxs: seq(g.a, g.an), bIdxs: seq(g.b, g.bn) });
  }
  return out;
};
const refStats = groups => {
  let added = 0, removed = 0, changed = 0;
  for (const g of groups) {
    if (g.type === 'added') added += g.bIdxs.length;
    else if (g.type === 'removed') removed += g.aIdxs.length;
    else if (g.type === 'changed') changed += Math.max(g.aIdxs.length, g.bIdxs.length);
  }
  return [added, removed, changed];
};
const un = s => s.replace(/&nbsp;/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const cellsOf = html => [...html.matchAll(/<tr class="[^"]*">[^]*?<\/tr>|<tr>[^]*?<\/tr>/g)].map(r => (/^<tr class="([^"]*)"/.exec(r[0]) || ['', ''])[1] + '|' + [...r[0].matchAll(/<td class="([^"]*)">([^]*?)<\/td>/g)].map(c => c[1] + ':' + c[2]).join('|'));
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const marked = (segs, cls) => segs.map(([t, m]) => m ? `<span class="${cls}">${escape(t)}</span>` : escape(t)).join('') || '&nbsp;';

function sideTable(groups, a, b) { // the reference table, rebuilt from the page's own rows and marks
  const R = T.rowsOf(groups, 'side'), out = [];
  const row = (n, x, c, m, y, d) => out.push(`|line-num ${c}:${n}|line-content ${c}:${x}|side-divider:|line-num ${d}:${m}|line-content ${d}:${y}`);
  for (let i = 0; i < R.n; i++) {
    const x = R.a[i], y = R.b[i];
    if (R.t[i] === 0) row(x + 1, escape(a[x]), '', y + 1, escape(b[y]), '');
    else if (R.t[i] === 1) row(x + 1, escape(a[x]), 'line-removed', '', '&nbsp;', '');
    else if (R.t[i] === 2) row('', '&nbsp;', '', y + 1, escape(b[y]), 'line-added');
    else { const m = T.charMarks(a[x], b[y]); row(x + 1, marked(m.a, 'char-removed'), 'line-changed-old', y + 1, marked(m.b, 'char-added'), 'line-changed-new'); }
  }
  return out;
}
function unifiedTable(groups, a, b) {
  const R = T.rowsOf(groups, 'unified'), out = [];
  const row = (n, m, p, x, c) => out.push(`${c}|line-num:${n}|line-num:${m}|unified-prefix:${p}|line-content:${x}`);
  for (let i = 0; i < R.n; i++) {
    const x = R.a[i], y = R.b[i], t = R.t[i];
    if (t === 0) row(x + 1, y + 1, ' ', escape(a[x]), '');
    else if (t === 1) row(x + 1, '', '-', escape(a[x]), 'unified-line-removed line-removed');
    else if (t === 2) row('', y + 1, '+', escape(b[y]), 'unified-line-added line-added');
    else if (t === 5) row(x + 1, '', '-', marked(T.charMarks(a[x], b[y]).a, 'char-removed'), 'unified-line-removed line-changed-old');
    else row('', y + 1, '+', marked(T.charMarks(a[x], b[y]).b, 'char-added'), 'unified-line-added line-changed-new');
  }
  return out;
}
function againstReference(name, textA, textB, tables = true) {
  const a = textA.split('\n'), b = textB.split('\n'), r = T.compare(textA, textB), g = refGroups(a, b);
  same(name + ': differences', expand(r.groups), g);
  same(name + ': counts', [r.stats.added, r.stats.removed, r.stats.changed], refStats(g));
  if (tables) {
    same(name + ': side by side', sideTable(r.groups, a, b), cellsOf(renderSideBySide(g, a, b)));
    same(name + ': unified', unifiedTable(r.groups, a, b), cellsOf(renderUnified(g, a, b)));
  }
}

againstReference('both empty', '', '');
againstReference('one empty', '', 'a\nb');
againstReference('other empty', 'a\nb\n', '');
againstReference('line ends', 'a\nb\n', 'a\nb');
againstReference('html and emoji', '<b>&amp;</b>\n👩‍🚀 up', '<i>&amp;</i>\n👨‍🚀 up up');
const words = ['the', 'octopus', 'lid', 'tank 7', 'a', 'æble', '👾', '<b>', '&', '  x', '東京', ''];
for (let n = 0; n < 1500; n++) {
  const few = 2 + rnd(6), line = () => Array.from({ length: rnd(4) }, () => pick(words.slice(0, 2 + rnd(words.length - 1)))).join(' ');
  const pool = Array.from({ length: few }, line);
  const a = Array.from({ length: rnd(14) }, () => pick(pool));
  let b = n % 3 ? a.slice() : Array.from({ length: rnd(14) }, () => pick(pool));
  for (let k = rnd(5); k > 0; k--) { const at = rnd(b.length + 1); b.splice(at, rnd(3), ...Array.from({ length: rnd(3) }, line)); }
  againstReference('random ' + n, a.join('\n'), b.join('\n'));
}
for (let n = 0; n < 60; n++) againstReference('nothing in common ' + n, Array.from({ length: rnd(9) }, () => 'a' + rnd(4)).join('\n'), Array.from({ length: rnd(9) }, () => 'b' + rnd(4)).join('\n') || 'b');
for (let n = 0; n < 6; n++) { // more rounds than are kept at once
  const a = Array.from({ length: 700 + rnd(300) }, () => 'l' + rnd(n < 3 ? 40 : 4000)), b = Array.from({ length: 700 + rnd(300) }, () => 'l' + rnd(n < 3 ? 40 : 4000));
  againstReference('many rounds ' + n, a.join('\n'), b.join('\n'), false);
}
const flat = l => l.flatMap(([t, m]) => [...t].map(c => c + (m ? 1 : 0)));
for (let n = 0; n < 1500; n++) {
  const s = () => Array.from({ length: rnd(30) }, () => pick(['a', 'b', 'c', ' ', 'é', '👾', '\ud800', '<'])).join('');
  const x = s(), y = s(), r = charDiff(x, y), m = T.charMarks(x, y);
  same('characters ' + n, [flat(m.a), flat(m.b)], [r.old.map(c => c.ch + (c.type === 'equal' ? '' : 1)), r.new.map(c => c.ch + (c.type === 'equal' ? '' : 1))].map((l, i) => l.map(c => c.endsWith('1') ? c : c + '0')));
}
againstReference('this page against an edited copy', page, page.replace('<title>', '<title>New ').replace(/margin/g, 'padding').replace('</body>', '<p>\n</p>\n</body>'));

// ── 2. The further ways to compare ──
const valid = (name, a, b, r) => { // every line used once, in order, and equal lines equal
  let x = 0, y = 0, fine = true;
  for (const g of r.groups) { fine = fine && g.a === x && g.b === y; if (g.t === T.EQ) for (let i = 0; i < g.an; i++) fine = fine && a[g.a + i] === b[g.b + i]; x += g.an; y += g.bn; }
  ok(name, fine && x === a.length && y === b.length);
};
for (let n = 0; n < 500; n++) {
  const a = Array.from({ length: rnd(30) }, () => 'l' + rnd(25)), b = Array.from({ length: rnd(30) }, () => 'l' + rnd(25));
  if (!a.length) a.push(''); if (!b.length) b.push('');
  const pool = 4 + rnd(25); a.forEach((l, i) => { a[i] = 'l' + rnd(pool); });
  valid('unique lines first ' + n, a, b, T.compare(a.join('\n'), b.join('\n'), { method: 'patience' }));
}
{
  const c = (a, b, o) => { const s = T.compare(a, b, o).stats; return [s.added, s.removed, s.changed]; };
  same('spaces at the end count', c('a \nb', 'a\nb'), [0, 0, 1]);
  same('spaces at the end ignored', c('a \nb', 'a\nb', { space: 'end' }), [0, 0, 0]);
  same('leading spaces still count', c(' a\nb', 'a\nb', { space: 'end' }), [0, 0, 1]);
  same('all spacing ignored', c(' a  c\nb', 'a c\nb', { space: 'all' }), [0, 0, 0]);
  same('capitals ignored', c('Gerald', 'GERALD', { noCase: true }), [0, 0, 0]);
  ok('a budget stops the work', T.compare('a\nb\nc\nd', 'e\nf\nd\nh', { budget: 5 }) === null);
}
{
  const block = ['function lid() {', '  return "taped";', '}'], rest = ['one', 'two', 'three', 'four', 'five'];
  const a = [...block, ...rest], b = [...rest, ...block];
  same('a moved block', T.compare(a.join('\n'), b.join('\n'), { moved: true }).moves, [{ a: 0, b: 5, n: 3 }]);
  same('smaller than asked for', T.compare(a.join('\n'), b.join('\n'), { moved: true, minMoved: 4 }).moves, []);
  same('moved is off', T.compare(a.join('\n'), b.join('\n')).moves, []);
  for (let n = 0; n < 300; n++) {
    const x = Array.from({ length: 25 }, () => 'a line with the number ' + rnd(20)), y = x.slice(); y.splice(rnd(20), 0, ...y.splice(rnd(20), 1 + rnd(4)));
    const r = T.compare(x.join('\n'), y.join('\n'), { moved: true }), ua = new Set(), ub = new Set(); let fine = true;
    const at = (g, i, s) => g.some(G => G.t !== T.EQ && i >= G[s] && i < G[s] + G[s + 'n']);
    for (const m of r.moves) for (let i = 0; i < m.n; i++) { fine = fine && x[m.a + i] === y[m.b + i] && !ua.has(m.a + i) && !ub.has(m.b + i) && at(r.groups, m.a + i, 'a') && at(r.groups, m.b + i, 'b'); ua.add(m.a + i); ub.add(m.b + i); }
    ok('moved lines are taken out, put in and used once ' + n, fine);
  }
}

// ── 3. Marks by word ──
same('words', T.wordMarks('went for a walk', 'went for a swim').b, [['went for a ', false], ['swim', true]]);
same('a phrase stays together', T.wordMarks('Gerald ran far away', 'Gerald went home away').a, [['Gerald ', false], ['ran far', true], [' away', false]]);
same('a new phrase in one piece', T.wordMarks('he escaped from tank 7', 'he went for a walk from tank 7').b, [['he ', false], ['went for a walk', true], [' from tank 7', false]]);
same('apostrophe', T.tokens("don't 'quote' 12px"), ["don't", ' ', "'", 'quote', "'", ' ', '12px']);
same('Japanese goes sign by sign', T.tokens('東京 is'), ['東', '京', ' ', 'is']);
for (let n = 0; n < 4000; n++) {
  const s = () => Array.from({ length: rnd(9) }, () => pick(words)).join(pick([' ', ', ', ''])), x = s(), y = s(), m = T.wordMarks(x, y), un = l => l.filter(p => !p[1]).map(p => p[0]).join('');
  ok('word marks keep the text ' + n, m.a.map(p => p[0]).join('') === x && m.b.map(p => p[0]).join('') === y && un(m.a) === un(m.b), x + ' / ' + y);
  ok('inline words keep the text ' + n, m.ops.map(o => o.a).join('') === x && m.ops.map(o => o.b).join('') === y);
}

// ── 4. Rows and folding ──
{
  const a = Array.from({ length: 40 }, (_, i) => 'l' + i), b = a.slice(); b[20] = 'new';
  const g = T.compare(a.join('\n'), b.join('\n')).groups;
  for (const v of ['side', 'unified', 'inline']) {
    const R = T.rowsOf(g, v, 3), folds = R.t.flatMap((t, i) => t === 4 ? [i] : []);
    ok('two folds ' + v, folds.length === 2); same('three lines round a change ' + v, [R.a[folds[0] + 1], R.b[folds[1] - 1], folds[0]], [17, 23, 0]);
    ok('an opened fold ' + v, T.rowsOf(g, v, 3, new Set([0])).t.filter(t => t === 4).length === 1);
    ok('no folds ' + v, !T.rowsOf(g, v).t.includes(4));
  }
}

// ── 5. Patches ──
same('a small patch', T.makePatch('a\nb\nc\n', 'a\nB\nc', T.compare('a\nb\nc\n', 'a\nB\nc').groups, 'a/x', 'b/x'), '--- a/x\n+++ b/x\n@@ -1,3 +1,3 @@\n a\n-b\n-c\n+B\n+c\n\\ No newline at end of file\n');
ok('equal texts give no patch', T.makePatch('a\n', 'a\n', T.compare('a\n', 'a\n').groups, 'a', 'b') === '');
for (let n = 0; n < 1200; n++) {
  const text = () => Array.from({ length: rnd(25) }, () => pick(['x', 'y', '', '- z', '+ q', ' s', 'line ' + rnd(9)])).join('\n') + pick(['', '\n']);
  const a = text(); let b = text();
  if (n % 2) { const l = a.split('\n'); l.splice(rnd(l.length), rnd(3), 'new', ''); b = l.join('\n'); }
  const o = n % 5 ? {} : { space: 'all' }, p = T.makePatch(a, b, T.compare(a, b, o).groups, 'a', 'b', rnd(5));
  if (a === b) { ok('nothing to patch ' + n, p === ''); continue; }
  same('make and apply ' + n, T.applyPatch(a, p).text, b);
}
ok('a patch that does not fit', !!T.applyPatch('q\n', '@@ -1 +1 @@\n-a\n+b\n').error);
same('a patch for a text that has grown', T.applyPatch('new\nnew\na\nb\n', '@@ -1,2 +1,2 @@\n a\n-b\n+c\n').text, 'new\nnew\na\nc\n');
ok('no patch at all', !!T.applyPatch('a', 'hello').error);

// ── 6. Letters, speed ──
ok('prose', T.looksLikeProse('On Saturday our octopus, Gerald, went for a walk.\nNobody was hurt, and the lid has been repaired.'));
ok('code', !T.looksLikeProse(code) && !T.looksLikeProse(page) && !T.looksLikeProse(''));
{
  const a = Array.from({ length: 100000 }, (_, i) => 'entry ' + i + ' ' + (i * 7919 % 1000)), b = a.slice();
  for (let i = 500; i < b.length; i += 700) b[i] = 'edited ' + i;
  let t = performance.now(); const r = T.compare(a.join('\n'), b.join('\n'), { moved: true }); t = performance.now() - t;
  ok('100 000 lines with ' + r.stats.changed + ' changes in ' + t.toFixed(0) + ' ms', r.stats.changed === 143 && t < 5000);
  const c = Array.from({ length: 6000 }, (_, i) => 'left ' + i), d = c.map((l, i) => i % 100 ? 'right ' + i : l);
  t = performance.now(); const s = T.compare(c.join('\n'), d.join('\n')).stats; t = performance.now() - t;
  ok('6 000 lines with little in common in ' + t.toFixed(0) + ' ms', s.changed === 5940 && t < 20000);
}

console.log(`${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
