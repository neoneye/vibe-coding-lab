import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const code = page.match(/<script id="shared-code">([\s\S]+?)<\/script>/)[1];
const { direction, vectors, Swipe, keysDirection, route } =
  Function(code + '\nreturn {direction,vectors,Swipe,keysDirection,route}')();
const settings = { gain:1, threshold:10, angle:22.5, delay:180 };

test('neutral and eight digital directions agree for swipes and key combinations', () => {
  assert.equal(direction(0,0,settings), -1);
  assert.equal(keysDirection(new Set()), -1);
  assert.equal(keysDirection(new Set(['ArrowLeft','ArrowRight'])), -1);
  vectors.forEach(([x,y],i) => {
    assert.equal(direction(x*30,y*30,settings), i);
    const keys = new Set();
    if (x) keys.add(x>0?'ArrowRight':'ArrowLeft');
    if (y) keys.add(y>0?'ArrowDown':'ArrowUp');
    assert.equal(keysDirection(keys),i);
  });
});

test('sensitivity scales distance before the threshold, including diagonal travel', () => {
  assert.equal(direction(9,0,settings), -1);
  assert.equal(direction(6,8,settings), 1);
  assert.equal(direction(10,0,settings), 0);
  assert.equal(direction(5,0,{...settings,gain:2}), 0);
  assert.equal(direction(11,0,{...settings,threshold:12}), -1);
});

test('diagonal tolerance applies symmetrically around 45 degrees', () => {
  assert.equal(direction(20,-10,settings), 7);
  assert.equal(direction(20,-10,{...settings,angle:15}), 0);
  assert.equal(direction(-10,20,{...settings,angle:15}), 2);
  assert.equal(direction(-10,20,{...settings,angle:20}), 3);
});

test('small deltas accumulate in a short window and the course uses the strongest segment', () => {
  const swipe = new Swipe();
  swipe.move(8,0,0,settings);
  swipe.move(4,0,100,settings);
  assert.equal(swipe.current,-1);
  swipe.move(20,0,140,settings);
  assert.equal(swipe.current,0);
  swipe.move(0,-14,245,settings);
  assert.equal(swipe.current,6);
  assert.equal(swipe.peak,0);
  swipe.move(0,0,400,settings);
  assert.equal(swipe.expired(424,settings),false);
  assert.equal(swipe.expired(425,settings),true);
  assert.equal(swipe.expired(425,{...settings,delay:260}),false);
  swipe.clear();
  assert.equal(swipe.current,-1);
  assert.equal(swipe.peak,-1);
  swipe.move(1,1,426,settings);
  assert.equal(swipe.current,-1);
});

test('the outward and return routes cover all eight directions and enabled buttons', () => {
  for (const two of [false,true]) {
    const seen = new Set();
    for (const reverse of [false,true]) {
      const steps = route(two,reverse);
      assert.equal(steps[0].dir,-1);
      const buttons = [];
      for (let i=1;i<steps.length;i++) {
        const {x,y,dir} = steps[i];
        if (typeof dir==='string') { buttons.push(dir); continue; }
        seen.add(dir);
        assert.equal(direction(x-steps[i-1].x,y-steps[i-1].y,settings),dir);
      }
      assert.deepEqual(buttons,two?['A','B']:['A']);
    }
    assert.equal(seen.size,8);
  }
});
