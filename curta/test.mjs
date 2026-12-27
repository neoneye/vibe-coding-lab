import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {ready, digits, solidOutline, armOutline, ringOpening, bandTangent, inputMarkerSpan, sliderLayers, setSlider, enter, crank, clearDial, examples, lessonStep} =
  Function(code + 'return {ready,digits,solidOutline,armOutline,ringOpening,bandTangent,inputMarkerSpan,sliderLayers,setSlider,enter,crank,clearDial,examples,lessonStep}')();

// Edge-on, the clearing lever has a solid rectangular profile. At shallow
// angles the near wall of the ring still blocks the entire opening.
const lever=[[93,-25,0,14],[160,-25,0,14],[93,-17,0,14],[160,-17,0,14]];
assert.deepEqual(solidOutline(lever,1,0),[[79,-25],[174,-25],[174,-17],[79,-17]]);
for(const degrees of [0,.4,1.5,4,7,18,45,90]){
  const tilt=degrees*Math.PI/180, c=Math.cos(tilt), s=Math.sin(tilt);
  const opening=ringOpening(33,8,c,s);
  if(degrees<7)assert.equal(opening,null);
  else {
    assert(opening!==null);
    assert(Math.abs(2*33*s*Math.sin(opening)-8*c)<1e-10);
  }
  // The middle of the crank stays inside the silhouette at every height.
  const arm=armOutline(Math.PI/2,0,c,s);
  for(const [i,[x,y]] of arm.entries()){
    const [u,v]=arm[(i+1)%arm.length];
    for(const h of [-77,-64,-57]){
      assert((u-x)*(h*c-y)-(v-y)*(60-x)>=-1e-10);
    }
  }
}

// The underside of each grip must stay below its knurling, even at the
// two ends of the visible arc. Steeper tilts hide the entire underside.
for(let degrees=0;degrees<90;degrees++){
  const tilt=degrees*Math.PI/180, c=Math.cos(tilt), s=Math.sin(tilt);
  assert.equal(bandTangent(180,180,62,c,s),0);
  for(const [r,b,h] of [[180,174,7],[174,169,3],[169,162,3]]){
    const a=bandTangent(r,b,h,c,s);
    if((r-b)*s>=h*c){
      assert.equal(a,null);
      continue;
    }
    assert(a!==null && a>=0 && a<Math.PI/2);
    // At the tangent the two projected radii share a supporting line.
    assert(Math.abs(h*c*Math.sin(a)-(r-b)*s)<1e-10);
    assert(h*c+b*s*Math.sin(a)>=s*Math.sqrt(r*r-(b*Math.cos(a))**2)-1e-9);
  }
}
assert.equal(bandTangent(174,180,8,0,1),-Math.PI/2);

// The lower balls must remain partly visible past either tangent.
let previous=14;
for(let degrees=0;degrees<=180;degrees+=0.25){
  const angle=degrees*Math.PI/180;
  const right=inputMarkerSpan(angle), left=inputMarkerSpan(-angle);
  assert.equal(left.width,right.width);
  assert(Math.abs(left.left+right.left+right.width)<1e-10);
  assert(right.width<=previous && previous-right.width<0.25);
  if(degrees===90)assert.equal(right.width,9);
  if(degrees===100)assert(right.width>0 && right.width<9);
  if(degrees>=110)assert.equal(right.width,0);
  previous=right.width;
}

// At either edge a knob can still project beyond the barrel while its
// track has already rotated out of sight. It belongs in the rear pass.
for(const direction of [-1,1]){
  const {front,rear}=sliderLayers(ready(),direction*34*Math.PI/180);
  const outer=direction<0?[0,1]:[9,10];
  assert.deepEqual(rear.map(s=>s.i).sort((a,b)=>a-b),[...outer,11]);
  assert.equal(front.length,9);
  for(const layer of [front,rear]){
    assert(layer.every((s,i)=>i===0||s.depth>=layer[i-1].depth));
  }
}
assert(sliderLayers(ready(),Math.PI).front.some(s=>s.reverse));

const m = ready();
assert.equal(digits(m,'input'), '00000000000');
assert.equal(digits(m,'counter'), '00000000');
assert.equal(digits(m,'result'), '000000000000000');
for(let i=0;i<11;i++) setSlider(m,i,(10-i)%10);
assert.equal(digits(m,'input'), '01234567890');
setSlider(m,10,9);
assert.equal(m.input, 91234567890n);
for(const value of ['1.23','1,23']){
  assert(enter(m,value));
  assert.equal(m.marks.input,2);
  assert.equal(m.input,123n);
}
for(const bad of ['12.3.4','-1','1e2','123456789012']){
  assert(!enter(m,bad));
  assert.equal(m.input,123n);
}
assert(enter(m,'0.0000000001'));
crank(m);
assert.equal(m.result,1n);
clearDial(m,'both');
m.raised=true;
crank(m);
assert.equal(digits(m,'result'),'999999999999999');
assert.equal(digits(m,'counter'),'99999999');
m.raised=false;
crank(m);
assert.equal(m.result,0n);
assert.equal(m.counter,0n);

// Exercise all eight shifts, including products beyond Number.MAX_SAFE_INTEGER.
for(let position=1;position<=8;position++){
  const n=ready();
  n.position=position;
  enter(n,'99999999999');
  const scale=10n**BigInt(position-1);
  crank(n);
  assert.equal(n.result,10n**BigInt(Math.min(15,10+position))-scale);
  assert.equal(n.counter,scale);
  n.raised=true;
  n.reverse=true;
  crank(n);
  assert.equal(n.result,0n);
  assert.equal(n.counter,2n*scale);
  n.raised=false;
  crank(n);
  assert.equal(n.counter,scale);
  clearDial(n,'counter');
  assert.equal(n.counter,0n);
  assert(n.otherStop);
  assert(n.result>0n);
  clearDial(n,'result');
  assert.equal(n.result,0n);
  assert(!n.otherStop);
  assert.equal(n.input,99999999999n);
  clearDial(n,'input');
  assert.equal(n.input,0n);
  assert.equal(n.position,position);
}

const answers=[[1368n,3n],[555n,0n],[39488n,32n],[0n,36n]];
examples.forEach(([name,expression,steps],i)=>{
  const machine=ready();
  for(const [,action,turns] of steps){
    lessonStep(machine,action);
    for(let j=0;j<turns;j++)crank(machine);
  }
  assert.deepEqual([machine.result,machine.counter],answers[i],expression);
  console.log(name,expression,'OK');
});

// Long division across all places, with a nonzero remainder.
const n=ready();
n.position=8;
enter(n,'65430000');
crank(n);
clearDial(n,'counter');
n.raised=n.reverse=true;
enter(n,'37000000');
for(let count of [1,7,6,8,3,7,8,3]){
  for(let i=0;i<count;i++)crank(n);
  if(n.position>1)n.position--;
}
assert.equal(n.counter,17683783n);
assert.equal(n.result,29000000n);
console.log('Sliders, registers, carry, reversal, clearing, shifts and long division OK');
