import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const { presets, split, movePoint, measurePath, atLength, nearestPoint, ellipse, textRun, layout } =
  Function(code + 'return { presets, split, movePoint, measurePath, atLength, nearestPoint, ellipse, textRun, layout }')();
const close = (x, y, tolerance = 1e-6) => assert.ok(Math.abs(x - y) < tolerance, `${x} ≈ ${y}`);
const line = [[0, 100], [10, 100], [30, 100], [300, 100]];
const state = {
  shape: 'spline', points: line, warp: 'rotate', text: 'AB', align: 'center',
  size: 20, baseline: 0, offset: 0, spacing: 0
};
const mono = () => 10;
const positions = patch => layout({ ...state, ...patch }, s => s.length * mono()).letters.map(g => g.matrix);

test('distance follows the curve even when control points bunch up', () => {
  const path = measurePath(line);
  close(path.length, 300);
  close(atLength(path, 120).x, 120);
  close(atLength(path, -1).x, 0);
  close(atLength(path, 500).x, 300);
  close(measurePath(ellipse(100, 100)).length, 200 * Math.PI, .1);
  close(measurePath(ellipse(100, 100), 20).length, 240 * Math.PI, .1);
});

test('insert an anchor without changing either half of the cubic', () => {
  const segment = presets.Wave.slice(0, 4);
  const at = (curve,t) => split(curve,t)[3];
  const { i,t } = nearestPoint(measurePath(presets.Wave).table, at(segment, .37));
  assert.equal(i, 0);
  close(t, .37);
  const result = split(segment, t);
  for (const fraction of [.1, .2, .5, .9]) {
    const original = at(segment, fraction);
    const divided = fraction < t ? at(result.slice(0,4), fraction/t) : at(result.slice(3), (fraction-t)/(1-t));
    close(original[0], divided[0]);
    close(original[1], divided[1]);
  }
});

test('dragging translates adjacent handles, aligns opposites and leaves undo data intact', () => {
  const p = [[0,200],[50,200],[150,200],[200,200],[300,200],[400,200],[500,200]];
  const moved = movePoint(p,3,[230,220]);
  assert.deepEqual(moved.slice(2,5), [[180,220],[230,220],[330,220]]);
  assert.deepEqual(movePoint(p,2,[200,120])[4], [200,300]);
  assert.deepEqual(movePoint(p,2,[200,120],true)[4], [300,200]);
  assert.deepEqual(movePoint(p,3,[980,220],false,10)[4], [990,220]);
  assert.deepEqual(p[3], [200,200]);
});

test('pair kerning, tracking and grapheme clusters', () => {
  const run = textRun('AV', s => s === 'AV' ? 18 : 10, 3);
  assert.equal(run.width,21);
  assert.equal(run.glyphs[1].center,16);
  assert.equal(textRun('a\u0301👩‍🎨',mono,0).glyphs.length,2);
});

test('alignment, offset, baseline, multiple lines and direction', () => {
  close(positions({align:'start'})[0][4], 5);
  close(positions({})[0][4], 145);
  close(positions({align:'end'})[1][4], 295);
  const [a,b] = positions({reverse:true,offset:10,baseline:5});
  close(a[4],145);
  close(b[4],135);
  close(a[5],105);
  close(a[0],-1);
  const lines=positions({text:'A\nB'});
  close(lines[0][4],lines[1][4]);
  close(lines[1][5]-lines[0][5],22.8);
});

test('rotation follows the tangent, skew keeps stems vertical and step stays upright', () => {
  const points=[[0,0],[100,100],[200,200],[300,300]];
  for(const warp of ['rotate','skew','step']){
    const [a,b,c,d]=positions({points,warp})[0];
    close(a,warp==='step'?1:Math.SQRT1_2);
    close(b,warp==='step'?0:Math.SQRT1_2);
    close(c,warp==='rotate'?-Math.SQRT1_2:0);
    close(d,warp==='rotate'?Math.SQRT1_2:1);
  }
});

test('open paths report overflow, closed paths wrap, and degenerate curves stay finite', () => {
  const measure = s => s.length*10;
  const shifted = {...state,offset:1000};
  assert.equal(layout(shifted,measure).overflow,true);
  assert.equal(positions(shifted).length,0);
  const ring={...state,shape:'circle',radius:120};
  assert.equal(layout({...ring,offset:1000},measure).overflow,false);
  const repeat=measurePath(ellipse(120,120),state.size*.28).length;
  positions({...ring,offset:repeat})[0].forEach((value,i)=>close(value,positions(ring)[0][i]));
  const flat=measurePath(Array(4).fill([10,10]));
  assert.ok(Object.values(atLength(flat,0)).every(Number.isFinite));
});
