/* =====================================================================
   LIT FIGURES — the same numbers as the plain drawings in ui.js, painted with
   light and readable by pointer or finger. ui.js draws, then hands its data
   over with RSFIG.show(id, data, redraw); nothing is recomputed here.
   ===================================================================== */
(function(){
const store={}, C={teal:'94,220,200',gold:'255,186,84',red:'255,104,104',blue:'138,184,232',grey:'178,180,196',ice:'214,232,255'};
const MONO="12px 'SF Mono',ui-monospace,Menlo,Consolas,monospace";
let lit=true;
try{ const q=new URLSearchParams(location.search).get('look'), s=JSON.parse(localStorage.getItem('riemann-stab.scene')||'null'); lit=q?q!=='plain':!(s&&s.look==='plain'); }catch(e){ /* no storage */ }
const rgba=(c,a)=>'rgba('+c+','+a+')', num=(x,d)=>Number(x).toFixed(d);

function begin(id,h){
  const cv=document.getElementById(id), dpr=window.devicePixelRatio||1, w=cv.clientWidth||900; h=h||cv._h||300;
  const W=Math.round(w*dpr), H=Math.round(h*dpr); if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; } cv.style.height=h+'px';
  const x=cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); x.globalAlpha=1; x.setLineDash([]); x.lineWidth=1; x.textAlign='left'; x.textBaseline='alphabetic';
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0b1220'); g.addColorStop(.7,'#080c16'); g.addColorStop(1,'#05070d'); x.fillStyle=g; x.fillRect(0,0,w,h); x.font=MONO;
  return {cv,x,w,h};
}
function line(x,pts,c,wd){
  if(pts.length<2) return; x.save(); x.globalCompositeOperation='lighter'; x.lineJoin='round'; x.lineCap='round';
  x.beginPath(); pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));
  for(const [k,a] of [[7,.06],[3.6,.13],[1,.95]]){ x.lineWidth=wd*k; x.strokeStyle=rgba(c,a); x.stroke(); }
  x.lineWidth=wd*.4; x.strokeStyle='rgba(255,255,255,.55)'; x.stroke(); x.restore();
}
function spark(x,px,py,r,c,a){ x.save(); x.globalCompositeOperation='lighter'; const g=x.createRadialGradient(px,py,0,px,py,r*5); g.addColorStop(0,rgba(c,.75*a)); g.addColorStop(.25,rgba(c,.22*a)); g.addColorStop(1,rgba(c,0)); x.fillStyle=g; x.fillRect(px-r*5,py-r*5,r*10,r*10); x.fillStyle='rgba(255,255,255,'+(.95*a)+')'; x.beginPath(); x.arc(px,py,r*.62,0,7); x.fill(); x.restore(); }
// a glass bar with light in it: from (x0,y0) to (x1,y1), brightest at the far end
function bar(x,x0,y0,x1,y1,c,up,hot){
  const l=Math.min(x0,x1), t=Math.min(y0,y1), w=Math.abs(x1-x0), h=Math.abs(y1-y0); if(w<.5||h<.5) return;
  const g=up?x.createLinearGradient(0,y0,0,y1):x.createLinearGradient(x0,0,x1,0); g.addColorStop(0,rgba(c,.14)); g.addColorStop(.75,rgba(c,.45)); g.addColorStop(1,rgba(c,.95)); x.fillStyle=g; x.fillRect(l,t,w,h);
  x.save(); x.globalCompositeOperation='lighter'; const e=up?x.createLinearGradient(l,0,l+w,0):x.createLinearGradient(0,t,0,t+h); e.addColorStop(0,'rgba(255,255,255,.22)'); e.addColorStop(.35,'rgba(255,255,255,.03)'); e.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=e; x.fillRect(l,t,w,h);
  x.fillStyle='rgba(255,255,255,.75)'; if(up) x.fillRect(l,y1-(y1<y0?0:1.5),w,1.5); else x.fillRect(x1-1.5,t,1.5,h);
  const hx=up?l+w/2:x1, hy=up?y1:t+h/2, R=(hot?2.6:1.7)*(up?Math.min(w*1.6,26):h); const q=x.createRadialGradient(hx,hy,0,hx,hy,R); q.addColorStop(0,rgba(c,hot?.5:.26)); q.addColorStop(1,rgba(c,0)); x.fillStyle=q; x.fillRect(hx-R,hy-R,2*R,2*R); x.restore();
}
function grid(x,x0,y0,x1,y1,vert){ x.strokeStyle='rgba(120,150,200,.13)'; x.beginPath(); if(vert){ x.moveTo(x0,y0); x.lineTo(x0,y1); } else { x.moveTo(x0,y0); x.lineTo(x1,y0); } x.stroke(); }
const DIM='#8f95a8';

const PAINT={
  ladderCanvas(d,hov){
    const cv=document.getElementById('ladderCanvas'), nar=(cv.clientWidth||900)<640, dy=nar?44:34, F=begin('ladderCanvas',nar?d.rows.length*44+40:310), {x,w}=F;
    const x0=nar?14:Math.min(400,w*.42), x1=w-(nar?66:84), top=nar?26:18, hits=[], end=top+dy*d.rows.length-(nar?14:4);
    x.font=nar?"11.5px 'SF Mono',ui-monospace,Menlo,monospace":MONO;
    for(const g of [0,.25,.5,.75,1]){ const px=x0+(x1-x0)*g; grid(x,px,top-8,px,end,true); x.fillStyle=DIM; x.textAlign='center'; x.fillText(Math.round(g*100)+'%',px,end+17); }
    d.rows.forEach((r,i)=>{ const y=top+i*dy, by=nar?y+4:y, on=hov&&hov.i===i, c=r.hot?C.gold:C.teal; hits.push({y0:y-10,y1:y+dy-10,i});
      x.fillStyle=on?'#fff':r.hot?'#ffc66a':'#c3c7d6';
      if(nar){ x.textAlign='left'; x.fillText(r.label.replace(/ — .*/,''),x0,y-1); } else { x.textAlign='right'; x.fillText(r.label,x0-12,y+13,x0-18); }
      x.textAlign='left';
      if(r.frac==null||r.frac<0){ const e=x0+(x1-x0)*.04; x.setLineDash([4,4]); line(x,[[x0,by+9],[e,by+9]],c,1.6); x.setLineDash([]); x.fillStyle='#c3c7d6'; x.fillText(r.frac===-1?'∞':'>0',e+8,by+13); }
      else { const e=x0+(x1-x0)*r.frac; bar(x,x0,by+1,e,by+16,c,false,r.hot||on); x.fillStyle='#f2efe6'; x.fillText((100*r.frac).toFixed(2)+'%',e+9,by+13); } });
    return (mx,my)=>{ const h=hits.find(q=>my>=q.y0&&my<q.y1); if(!h) return null; const r=d.rows[h.i]; return {i:h.i,text:nar?r.label:'',x:mx,y:h.y0}; };
  },
  zplot(d,hov){
    const {x,w,h}=begin('zplot',330), n=d.vals.length, off=d.shift||0, X=t=>(t-d.lo)/(d.hi-d.lo)*(w-64)+48+off, Y=v=>h-(v-d.mn)/(d.mx-d.mn)*(h-40)-22, y0=Y(0), inb=d.mn<0&&d.mx>0;
    for(let k=0;k<=4;k++){ const v=d.mn+(d.mx-d.mn)*k/4; grid(x,48,Y(v),w-10); x.fillStyle=DIM; x.fillText(num(v,2),4,Y(v)+4); }
    x.textAlign='center'; for(let k=0;k<=6;k+=w<520?2:1){ const t=d.lo+(d.hi-d.lo)*k/6; x.fillStyle=DIM; x.fillText(num(t,d.hi-d.lo>60?0:2),Math.min(w-24,X(t)-off),h-6); }
    x.save(); x.beginPath(); x.rect(48,4,w-58,h-26); x.clip(); x.textAlign='left';
    let lastx=-99; for(const g of d.gram){ const px=X(g.t), l=x.createLinearGradient(0,8,0,h-22); l.addColorStop(0,rgba(C.gold,.45)); l.addColorStop(1,rgba(C.gold,.04)); x.fillStyle=l; x.fillRect(px-.5,10,1,h-32); if(px-lastx>26){ x.fillStyle=rgba(C.gold,.8); x.fillText(g.n,px+3,18); lastx=px; } }
    const P=[]; for(let i=0;i<n;i++) P.push([X(d.lo+(d.hi-d.lo)*i/(n-1)),Y(d.vals[i])]);
    if(inb){ for(const [a,b,c] of [[0,y0,C.teal],[y0,h,C.gold]]){ x.save(); x.beginPath(); x.rect(0,a,w,b-a); x.clip(); const g=x.createLinearGradient(0,a===0?8:y0,0,a===0?y0:h-22); g.addColorStop(a===0?0:1,rgba(c,.42)); g.addColorStop(a===0?1:0,rgba(c,.03)); x.fillStyle=g; x.beginPath(); x.moveTo(P[0][0],y0); P.forEach(p=>x.lineTo(p[0],p[1])); x.lineTo(P[n-1][0],y0); x.fill(); x.restore(); }
      x.strokeStyle='rgba(255,140,130,.55)'; x.setLineDash([2,4]); x.beginPath(); x.moveTo(48,y0); x.lineTo(w-10,y0); x.stroke(); x.setLineDash([]); }
    line(x,P,C.teal,1.6);
    if(inb&&d.zeros) for(const z of d.zeros){ const on=hov&&hov.z===z; spark(x,X(z),y0,on?5:Math.max(1.6,Math.min(3.2,(w/d.zeros.length)*.12)),C.gold,1); }
    if(hov&&hov.t!=null&&hov.z==null){ const px=X(hov.t); x.fillStyle='rgba(255,255,255,.18)'; x.fillRect(px-.5,10,1,h-32); if(hov.v!=null) spark(x,px,Y(hov.v),2.6,C.ice,1); }
    x.restore();
    return (mx,my)=>{ if(mx<48||mx>w-14) return null; const t=d.lo+(mx-48)/(w-64)*(d.hi-d.lo); let z=null, b=9; if(d.zeros) for(const q of d.zeros){ const e=Math.abs(X(q)-mx); if(e<b&&Math.abs(my-y0)<26){ b=e; z=q; } }
      if(z!=null) return {z,t:z,text:'zero at t = '+z.toFixed(9)+' · click: walk there in the landscape',x:X(z),y:y0-16};
      const i=Math.round((t-d.lo)/(d.hi-d.lo)*(n-1)), v=d.vals[i]; return {t,v,text:'t = '+num(t,3)+'  Z(t) = '+num(v,4)+' · drag to move the window',x:mx,y:Y(v)-16}; };
  },
  pcHist(d,hov){
    const {x,w,h}=begin('pcHist',320), ym=Math.max(1.15,1.06*Math.max(...d.bins)/(d.total*3/d.bins.length)), Y=v=>h-24-v/ym*(h-44), X=v=>24+v/3*(w-40), nb=d.bins.length, bw=3/nb;
    for(const v of [.25,.5,.75,1]) grid(x,24,Y(v),w-16); x.textAlign='center'; for(let g=0;g<=3;g+=.5){ x.fillStyle=DIM; x.fillText(num(g,1),Math.min(w-14,X(g)),h-8); }
    d.bins.forEach((c,i)=>{ if(c) bar(x,X(i*bw)+1,Y(0),X((i+1)*bw)-1,Math.max(2,Y(c/(d.total*bw))),C.teal,true,hov&&hov.i===i); });
    const cu=(f,c)=>{ const p=[]; for(let i=0;i<=180;i++) p.push([X(i/60),Y(f(i/60))]); line(x,p,c,1.7); }; cu(d.poisson,C.red); cu(d.surmise,C.gold);
    x.strokeStyle='rgba(150,180,230,.35)'; x.beginPath(); x.moveTo(24,Y(0)); x.lineTo(w-16,Y(0)); x.stroke();
    return (mx)=>{ const i=Math.floor((mx-24)/(w-40)*nb); if(i<0||i>=nb) return null; const c=d.bins[i], m=(i+.5)*bw; return {i,x:X(m),y:Math.max(26,Y(Math.max(c/(d.total*bw),d.surmise(m)))-14),text:'δ from '+num(i*bw,2)+' to '+num((i+1)*bw,2)+': '+c+' of '+d.total+' gaps · density '+num(c/(d.total*bw),3)+', surmise '+num(d.surmise(m),3)}; };
  },
  gSpec(d,hov){
    const {x,w,h}=begin('gSpec',260), n=d.ev.length, mx=Math.max(...d.ev.map(Math.abs),1e-12), mid=h/2, sc=(h/2-30)/mx, bw=(w-80)/n;
    grid(x,30,mid-(h/2-30)/2,w-30); grid(x,30,mid+(h/2-30)/2,w-30);
    d.ev.forEach((e,i)=>{ const l=45+i*bw, neg=e<-1e-11*mx, pos=e>1e-11*mx, H=Math.max(3,Math.abs(e)*sc); if(pos||neg) bar(x,l,mid,l+bw*.62,neg?mid+H:mid-H,neg?C.red:C.teal,true,(hov&&hov.i===i)||H>20); else { x.fillStyle='rgba(150,165,200,.45)'; x.fillRect(l,mid-1,bw*.62,2); } });
    x.strokeStyle='rgba(190,210,255,.4)'; x.beginPath(); x.moveTo(30,mid); x.lineTo(w-30,mid); x.stroke();
    x.fillStyle='#c3c7d6'; x.fillText('λmax '+d.ev[0].toExponential(3),36,20); x.textAlign='right'; x.fillText('λmin '+d.ev[n-1].toExponential(3),w-36,w<430?36:20);
    return (px)=>{ const i=Math.floor((px-45)/bw); if(i<0||i>=n) return null; const e=d.ev[i], H=Math.abs(e)*sc; return {i,x:45+(i+.31)*bw,y:e>0?Math.max(40,mid-H-14):mid-16,text:'eigenvalue '+(i+1)+' of '+n+': '+(e===0?'0':e.toExponential(4))}; };
  },
  lfPlot(d,hov){
    const {x,w,h}=begin('lfPlot',300), X=t=>40+t/600*(w-56), Y=v=>h-26-(v-.6)/.4*(h-44);
    for(let v=.6;v<=1.0001;v+=.1){ grid(x,40,Y(v),w-16); x.fillStyle=DIM; x.fillText(v.toFixed(1),8,Y(v)+4); } x.textAlign='center'; for(let t=0;t<=600;t+=100) x.fillText(String(t),Math.min(w-16,X(t)),h-9);
    for(const v of d.lines){ x.setLineDash([5,5]); line(x,[[40,Y(v)],[w-16,Y(v)]],C.red,1.1); x.setLineDash([]); }
    for(const [k,c] of [['ratioSimple',C.teal],['ratioDistinct',C.gold]]){ line(x,d.ladder.map(q=>[X(q.T),Y(q.r[k])]),c,1.8); d.ladder.forEach((q,i)=>spark(x,X(q.T),Y(q.r[k]),hov&&hov.i===i?4.4:2.8,c,1)); }
    return (mx)=>{ let i=0; d.ladder.forEach((q,k)=>{ if(Math.abs(X(q.T)-mx)<Math.abs(X(d.ladder[i].T)-mx)) i=k; }); const q=d.ladder[i]; return {i,x:X(q.T),y:Y(q.r.ratioDistinct)-16,text:'T = '+q.T+', N = '+q.r.N+': simple '+num(q.r.ratioSimple,4)+', distinct '+num(q.r.ratioDistinct,4)}; };
  },
  mixCanvas(d,hov){
    const {x,w,h}=begin('mixCanvas',240), all=d.f.concat(d.g,[d.X,d.Y]), lo=Math.min(...all)*.97, hi=Math.max(...all)*1.03, X=v=>30+v*(w-56), Y=v=>h-26-(v-lo)/(hi-lo)*(h-46), n=d.ws.length;
    for(let k=0;k<=4;k++) grid(x,30,Y(lo+(hi-lo)*k/4),w-26);
    for(const [v,s,c] of [[d.Y,'MT parent '+d.Y.toFixed(4),C.blue],[d.X,'ind-sm parent '+d.X.toFixed(4),C.grey]]){ x.setLineDash([3,5]); line(x,[[30,Y(v)],[w-26,Y(v)]],c,.8); x.setLineDash([]); x.fillStyle=rgba(c,1); x.fillText(s,w-190,Y(v)+(v===Math.max(d.X,d.Y)?-6:16)); }
    line(x,d.f.map((v,i)=>[X(d.ws[i]),Y(v)]),C.teal,1.9); line(x,d.g.map((v,i)=>[X(d.ws[i]),Y(v)]),C.gold,1.9);
    if(hov){ spark(x,X(d.ws[hov.i]),Y(d.f[hov.i]),3,C.teal,1); spark(x,X(d.ws[hov.i]),Y(d.g[hov.i]),3,C.gold,1); }
    return (mx)=>{ const i=Math.max(0,Math.min(n-1,Math.round((mx-30)/(w-56)*(n-1)))); return {i,x:X(d.ws[i]),y:Math.min(Y(d.f[i]),Y(d.g[i]))-16,text:'w = '+num(d.ws[i],2)+': f/N̄ = '+num(d.f[i],5)+', mixture = '+num(d.g[i],5)}; };
  }
};

let tip=null;
function hideTip(){ if(tip) tip.hidden=true; }
function paint(id,hov){ const s=store[id]; if(!s) return; if(!s.cv.clientWidth) return; s.hit=PAINT[id](s.data,hov); s.hov=hov; }
function wire(s,id){
  const cv=s.cv; let down=null;
  const at=e=>{ const r=cv.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
  const over=e=>{ if(!lit||!s.hit) return; const [mx,my]=at(e);
    if(down&&id==='zplot'&&s.data.move){ s.data.shift=mx-down; if(Math.abs(s.data.shift)>3){ hideTip(); paint(id,null); return; } }
    const h=s.hit(mx,my); paint(id,h); if(!h||!h.text){ hideTip(); return; }
    if(!tip){ tip=document.createElement('div'); tip.id='figTip'; document.body.appendChild(tip); } tip.textContent=h.text; tip.hidden=false;
    const r=cv.getBoundingClientRect(), tw=tip.offsetWidth, W=document.documentElement.clientWidth; tip.style.left=Math.max(6,Math.min(W-tw-6,r.left+h.x-tw/2))+'px'; tip.style.top=Math.max(4,r.top+h.y-tip.offsetHeight)+'px'; };
  cv.addEventListener('pointermove',over);
  cv.addEventListener('pointerdown',e=>{ down=at(e)[0]; if(id==='zplot'&&lit){ try{ cv.setPointerCapture(e.pointerId); }catch(_){ /* gone */ } } over(e); });
  const up=e=>{ if(down==null) return; const d=s.data, sh=d.shift||0; down=null; d.shift=0; if(!lit||id!=='zplot') return;
    if(Math.abs(sh)>3){ if(e.type==='pointerup') d.move(-sh/(cv.clientWidth-64)*(d.hi-d.lo)); else paint(id,null); }
    else if(e.type==='pointerup'&&s.hov&&s.hov.z!=null&&window.RSLAND&&window.RSLAND.look()[0]==='lit') window.RSLAND.goTo(s.hov.z); };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  cv.addEventListener('pointerleave',()=>{ if(!lit||down!=null) return; hideTip(); paint(id,null); });
}
window.addEventListener('scroll',hideTip,{passive:true});
window.addEventListener('resize',()=>{ if(lit) for(const id in store) paint(id,null); });
window.RSFIG={
  show(id,data,redraw){ let s=store[id]; if(!s){ s=store[id]={cv:document.getElementById(id)}; wire(s,id); } s.data=data; s.redraw=redraw; if(lit) paint(id,null); },
  setLit(v){ if(v===lit) return; lit=v; hideTip(); for(const id in store) if(lit) paint(id,null); else store[id].redraw(); },
  lit:()=>lit, store };
})();
