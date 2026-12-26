import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {solve, layout, example, rectangles, termText, samples} =
  new Function(code + '\nreturn {solve,layout,example,rectangles,termText,samples}')();

function check(values) {
  const groups = solve(values);
  const n = Math.log2(values.length);
  const {sheets} = layout(n);
  for (const g of groups) {
    // Evaluate the expression independently and verify the actual drawn pieces.
    const cells = values.flatMap((_, m) => {
      const binary = m.toString(2).padStart(n, '0');
      return g.pattern.every((v,i) => v === null || v === Number(binary[i])) ? [m] : [];
    });
    const drawn = sheets.flatMap(sheet => rectangles(sheet,g).flatMap(({x,y}) =>
      sheet.slice(y.start,y.end).flatMap(row => row.slice(x.start,x.end))));
    assert.deepEqual(cells, g.cells);
    assert.deepEqual(drawn.sort((a,b) => a-b), cells);
    assert.ok(cells.some(m => values[m] === '1'));
    assert.equal(cells.length, 2 ** (n - g.cost));
  }
  values.forEach((v,m) => {
    if (v !== 'X') assert.equal(groups.some(g => g.cells.includes(m)), v === '1');
  });
  return groups;
}
const expression = v => check(v).map(termText).join(' + ') || '0';
assert.equal(expression(example(4,[1,4])), "A'B'C'D + A'BC'D'");
assert.equal(expression(samples[0].values), "AB'");
assert.equal(expression(samples[1].values), "A'C");
assert.equal(expression(samples[2].values), "C");
assert.equal(expression(samples[3].values), "A'C' + BD + AB'");
assert.equal(expression(samples[4].values), "B'D'");
assert.equal(expression(samples[5].values), "B'D' + A'CE + ABC'E'");
assert.equal(expression(example(5,[31])), 'ABCDE');
assert.equal(expression(example(5,[15,31])), 'BCDE');
assert.equal(expression(example(5,[0,2,8,10,16,18,24],[26])), "C'E'");
assert.equal(expression(example(5,[0,31])), "A'B'C'D'E' + ABCDE");

for (let n = 2; n <= 5; n++) {
  for (const v of ['0','1','X']) assert.equal(expression(Array(2**n).fill(v)),v === '1' ? '1' : '0');
  const {sheets} = layout(n);
  const cells = sheets.flat(2);
  assert.equal(new Set(cells).size, 2**n);
  for (const sheet of sheets) sheet.forEach((row,r) => row.forEach((m,c) => {
    for (const other of [row[(c+1)%row.length],sheet[(r+1)%sheet.length][c]]) {
      assert.ok(Number.isInteger(Math.log2(m ^ other)));
    }
    if (n === 5) assert.equal(sheets[0][r][c] ^ sheets[1][r][c], 16);
  }));
}

// Independent oracle for three inputs. Build all Boolean functions by OR-ing
// literal products. Score a term as 100 plus its letter count, so fewer
// terms always wins. Then minimize over every assignment of the X positions.
const costs = Array(256).fill(Infinity);
costs[0] = 0;
for (const a of [255,240,15]) for (const b of [255,204,51]) for (const c of [255,170,85]) {
  const cost = 100 + [a,b,c].filter(v => v !== 255).length;
  for (let f = 0; f < 256; f++) {
    const next = f | (a & b & c);
    costs[next] = Math.min(costs[next],costs[f] + cost);
  }
}
for (let k = 0; k < 3**8; k++) {
  const values = k.toString(3).padStart(8,'0').replaceAll('2','X').split('');
  const required = values.reduce((a,v,i) => a + ((v === '1') << i),0);
  const optional = values.reduce((a,v,i) => a + ((v === 'X') << i),0);
  let min = costs[required];
  for (let x = optional; x; x = (x-1) & optional) min = Math.min(min, costs[required | x]);
  const actual = check(values).reduce((a,g) => a + 100 + g.cost,0);
  assert.equal(actual, min, values.join(''));
}
let seed = 12;
for (let i = 0; i < 1000; i++) {
  check(Array.from({length:i%2 ? 16 : 32}, () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return '0011X'[Math.floor(5*seed/2**32)];
  }));
}
console.log('Passed examples, edge cases, 6,561 exhaustive three-input maps and 1,000 larger maps.');
