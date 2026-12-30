import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const code = page.match(/<script id="shared-code">([\s\S]+?)<\/script>/)[1];
const { direction, vectors, Swipe, keysDirection, courses, route } =
  Function(code + '\nreturn {direction,vectors,Swipe,keysDirection,courses,route}')();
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

courses.forEach(({name},index)=>{
  test(name+' covers all eight directions and enabled buttons on each trip', () => {
    for (const two of [false,true]) {
      for (const reverse of [false,true]) {
        const steps=route(two,reverse,index);
        assert.equal(steps[0].dir,-1);
        const seen=new Set(), buttons=new Set();
        for (let i=1;i<steps.length;i++) {
          const {x,y,dir}=steps[i];
          const dx=x-steps[i-1].x, dy=y-steps[i-1].y;
          for(const prior of steps.slice(0,i)){
            assert.ok(Math.hypot(x-prior.x,y-prior.y)>=30, 'targets too close');
          }
          if (typeof dir==='string') {
            assert.equal(dy,0);
            buttons.add(dir);
          } else {
            assert.equal(direction(dx,dy,settings),dir);
            if(dx && dy)assert.equal(Math.abs(dx),Math.abs(dy));
            seen.add(dir);
          }
        }
        assert.deepEqual(buttons,new Set(two?['A','B']:['A']));
        assert.deepEqual(seen,new Set(vectors.keys()));
      }
    }
  });
});

test('each course has a distinct sequence of turns',()=>{
  const paths=courses.map((_,i)=>route(true,false,i).map(p=>p.dir).join(','));
  assert.ok(paths.length>=4);
  assert.equal(new Set(paths).size,paths.length);
});
