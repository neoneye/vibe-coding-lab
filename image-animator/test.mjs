// Run with node image-animator/test.mjs. Test the actual embedded encoder as well as the containers.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const block = id => html.split('<script id="'+id+'"')[1].split('</script>')[0].replace(/^[^>]*>/,'');
const core = new Function(block('shared-code') + '\nreturn {newFrame,newText,layout,frameAt,timeAt,pixelAt,setRange,visibleAt,renderSpans,textRows,retime,duplicateRanges,removeRanges,reorder,selection,framing,imagePlacement,wrapLines,stillChunks,webpAnimation,webmVideo,mp4Video};')();

test('The playhead, trim handles and scrubber use the same time spans, including minimum-width clips',()=>{
  const frames=[1000,20,350].map((ms,id)=>({...core.newFrame(id,720),ms}));
  const spans=core.layout(frames,200);
  assert.deepEqual(spans.map(s=>s.start),[0,1000,1020]);
  assert.deepEqual(spans.map(s=>s.width),[200,46,70]);
  for(const [x,ms,idx] of [[-1,0,0],[199,995,0],[200,1000,1],[223,1010,1],[246,1020,2],[999,1370,2]]){
    assert.equal(core.timeAt(spans,x),ms);
    assert.equal(core.frameAt(spans,ms),idx);
  }
  assert.deepEqual(core.reorder(frames,0,2).map(f=>f.id),[1,2,0]);
  assert.deepEqual(core.reorder(frames,2,0).map(f=>f.id),[2,0,1]);
  assert.equal(frames[0].id,0);
});

test('Fit, fill, pan and zoom are centred in canvas pixels',()=>{
  const f=core.newFrame(0,100),src={width:400,height:200};
  assert.deepEqual(core.imagePlacement(f,src,100,100),[0,0,400,200,0,25,100,50]);
  f.mode='fill';
  assert.deepEqual(core.imagePlacement(f,src,100,100),[0,0,400,200,-50,0,200,100]);
  f.crop=core.selection({x:250,y:150},{x:150,y:50});
  f.x=.25; f.y=-.25; f.scale=200;
  assert.deepEqual(core.imagePlacement(f,src,100,100),[150,50,100,100,-25,-75,200,200]);
  assert.deepEqual(core.framing(f,src,{width:800,height:300}).crop,[300,75,200,150]);
  f.crop=[399,199,1,1];
  assert.deepEqual(core.framing(f,src,{width:40,height:20}).crop,[39,19,1,1]);
});

test('Captions preserve hard breaks and wrap long words',()=>{
  assert.deepEqual(core.wrapLines('Hello world\n\n1234567',5,s=>s.length),['Hello','world','','12345','67']);
});

const encode = new Function('WASM','var onmessage,postMessage;\n'+block('webp-loader')+'\n'+block('encoder')+
  '\nreturn async data=>{let result;postMessage=r=>result=r;await onmessage({data});if(result.error)throw Error(result.error);return result.data};')(block('webp-wasm').trim());
const w=64,h=48;
const still=async(lossless,ms)=>{
  const pixels=new Uint8ClampedArray(w*h*4).fill(255);
  for(let i=0;i<pixels.length;i+=4)pixels[i]=i%255;
  return {ms,data:await encode({pixels,w,h,lossless,quality:84})};
};
const lossy=await still(false,120),lossless=await still(true,1234);
const read=async blob=>Buffer.from(await blob.arrayBuffer());
test('Animated WebP keeps lossless and lossy subchunks, play count, durations and padding',async()=>{
  const blob=core.webpAnimation(w,h,[lossy,lossless],3);
  assert.equal(blob.type,'image/webp');
  const data=await read(blob);
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(data[20],2);
  assert.equal(data.readUIntLE(24,3),w-1);
  assert.equal(data.readUIntLE(27,3),h-1);
  assert.equal(data.toString('ascii',30,34),'ANIM');
  assert.equal(data.readUInt16LE(42),3);
  let i=44;
  for(const [f,type] of [[lossy,'VP8 '],[lossless,'VP8L']]){
    assert.equal(data.toString('ascii',i,i+4),'ANMF');
    const size=data.readUInt32LE(i+4);
    assert.equal(data.readUIntLE(i+20,3),f.ms);
    assert.equal(data[i+23],2);
    assert.equal(data.toString('ascii',i+24,i+28),type);
    assert.deepEqual(data.subarray(i+24,i+8+size),Buffer.from(core.stillChunks(f.data)[0].chunk));
    i+=8+size+size%2;
  }
  assert.equal(i,data.length);
  assert.throws(()=>core.stillChunks(lossless.data.slice(0,-1)),/Incomplete/);
  assert.throws(()=>core.stillChunks(new Uint8Array(20)),/Invalid/);
});

test('WebM contains a VP8 keyframe and explicit duration for each hold',async()=>{
  const video=await read(core.webmVideo(w,h,[lossy,{...lossy,ms:765}]));
  assert.equal(video.readUInt32BE(),0x1a45dfa3);
  assert.ok(video.includes('V_VP8'));
  assert.equal(video.readDoubleBE(video.indexOf(Buffer.from([0x44,0x89,0x88]))+3),885);
  const vp8=Buffer.from(core.stillChunks(lossy.data)[0].payload);
  assert.ok(video.indexOf(vp8)>0);
  assert.ok(video.lastIndexOf(vp8)>video.indexOf(vp8));
  assert.equal(video.readUInt32BE(video.length-4),765);
  assert.throws(()=>core.webmVideo(w,h,[lossless]),/VP8/);
});

test('MP4 chunk offset, AVC configuration and sample timing table',async()=>{
  const samples=[{data:Uint8Array.of(7,8,9),ms:333},{data:Uint8Array.of(10,11),ms:800}];
  const mp4=await read(core.mp4Video(640,360,samples,Uint8Array.of(1,66)));
  const u32=(name,after)=>mp4.readUInt32BE(mp4.indexOf(name)+after);
  assert.equal(mp4.toString('ascii',4,8),'ftyp');
  assert.equal(u32('stco',12),mp4.indexOf('mdat')+4);
  assert.equal(u32('mdhd',16),1000);
  assert.equal(u32('mdhd',20),1133);
  assert.equal(u32('stts',8),2);
  assert.equal(u32('stts',16),333);
  assert.equal(u32('stts',24),800);
  assert.equal(u32('stsz',16),3);
  assert.equal(u32('stsz',20),2);
  assert.equal(mp4[mp4.indexOf('avcC')+5],66);
});

test('Overlapping titles share source images but cut the output at each distinct event',()=>{
  const spans=core.layout([{ms:1000},{ms:800}],200);
  const a=core.newText(720,spans[0],[]);
  const b=core.newText(720,spans[0],[a]);
  assert.notEqual(a.y,b.y);
  core.setRange(a,200,1250,1800);
  core.setRange(b,650,1000,1800);
  const empty={...a,value:'  ',start:500};
  const shots=core.renderSpans(spans,[a,b,empty]);
  assert.deepEqual(shots,[
    {index:0,start:0,ms:200},{index:0,start:200,ms:450},{index:0,start:650,ms:350},
    {index:1,start:1000,ms:250},{index:1,start:1250,ms:550}
  ]);
  assert.deepEqual(shots.map(s=>[a,b].filter(t=>core.visibleAt(t,s.start)).length),[0,1,2,1,0]);
  assert.equal(shots.reduce((n,s)=>n+s.ms,0),1800);
  assert.deepEqual(core.textRows([a,b,{start:1000,end:1600}]),[0,1,1]);
});

test('Text bounds clamp to the project and project correctly through minimum-width frames',()=>{
  const spans=core.layout([{ms:20},{ms:1000}],200),t={};
  core.setRange(t,-10,2000,1020);
  assert.deepEqual(t,{start:0,end:1020});
  core.setRange(t,1100,100,1020);
  assert.deepEqual(t,{start:1000,end:1020});
  for(const time of [0,10,20,120,520,1020]){
    assert.equal(core.timeAt(spans,core.pixelAt(spans,time)),time);
  }
  assert.equal(core.pixelAt(spans,1020),246);
});

test('Image edits keep local and spanning titles aligned',()=>{
  const spans=core.layout([{ms:1000},{ms:500},{ms:750}],200);
  const layers=[{start:100,end:500},{start:0,end:1500},{start:1250,end:2250}];
  const shorter=core.layout([{ms:500},{ms:500},{ms:750}],200);
  assert.deepEqual(core.retime(layers,spans,shorter),[
    {start:50,end:250},{start:0,end:1000},{start:750,end:1750}
  ]);
  const reordered=core.layout([{ms:500},{ms:1000},{ms:750}],200);
  assert.deepEqual(core.retime(layers,spans,reordered,[1,0,2]),[
    {start:600,end:1000},{start:0,end:1500},{start:1000,end:2250}
  ]);
  const copies=core.duplicateRanges(layers,spans[0]);
  assert.deepEqual(copies,[
    {start:100,end:500},{start:1100,end:1500},{start:0,end:2500},{start:2250,end:3250}
  ]);
  assert.deepEqual(core.removeRanges(copies,spans[0]),layers);
  assert.deepEqual(core.removeRanges(layers,spans[0]),[{start:0,end:500},{start:250,end:1250}]);
});
