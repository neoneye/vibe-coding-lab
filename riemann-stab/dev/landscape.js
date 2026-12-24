/* =====================================================================
   THE LANDSCAPE — the picture at the top of the page. WebGL 2, no library.
   Ground: zeta(s) from LAND.zetaField. Light: LAND.primeLight, which is
   Lab C's right-hand side; no zero is ever handed to it.
   World: x = (sigma - 1/2) * strip, z = -(t - focus) * zoom, y = height.
   ===================================================================== */
(function(){
'use strict';
const $=id=>document.getElementById(id), root=$('scene'), cv=$('sceneCanvas');
if(!root||!cv) return;
const RH=window.RH, LAND=window.LAND, body=document.body;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const COLS=256, ROWS=3600, S0=-2.5, S1=4.5, SPAN=180, LROWS=1800;
const HIGH=7;
const PRIMES=[2,3,5,7,11,13,17,19,23,29,31,37];

/* ---------- settings ---------- */
const DEF={t:19,yaw:34,pitch:17,dist:21,lens:46,lift:1.2,
  form:'log',relief:2.1,deep:2.6,strip:4,zoom:1.35,water:0.22,stone:'glass',
  threads:'phase',count:12,tint:'gold',glow:1,
  X:4000,w:0.46,light:1,radius:0.26,tall:11,ray:'gold',off:[],
  hour:'night',haze:0.35,move:true,labels:true,box:false,u:0,pairAt:0};
const FORMS={log:'log |ζ(s)|',mirror:'log |ζ(s)|, mirrored',abs:'|ζ(s)|'};
const STONES={glass:'dark glass',snow:'snow',copper:'copper',ember:'lava rock'};
const THREADS={phase:'equal phase',cross:'Re ζ = 0 and Im ζ = 0',level:'equal height',both:'phase and height',none:'none'};
const TINTS={gold:'gold and teal',wheel:'colour wheel',ice:'ice',rose:'rose and violet'};
const RAYS={gold:'gold',white:'white',teal:'teal',rose:'rose'};
const HOURS={night:'night',blue:'blue hour',ember:'last light',dawn:'dawn'};
const SPEC=[
 ['Land',[
  ['form','what the height shows',FORMS],['relief','relief',0.6,5,0.05],['deep','depth of the wells',0.8,9,0.1],['strip','width of one unit of σ',1,40,0,'log'],['zoom','length of one unit of t',0.6,40,0,'log'],
  ['water','water up to |ζ| =',0,2.5,0.01],['stone','ground',STONES]]],
 ['Threads',[
  ['threads','lines along',THREADS],['count','lines per turn',2,36,1],['tint','colours',TINTS],['glow','brightness',0,2.5,0.05]]],
 ['Light of the primes',[
  ['w','width w of the window',0.45,2,0.01],['light','strength',0,3,0.05],['radius','thickness of the light',0.12,1.5,0.02],['tall','height of the light',2,40,0.5],['ray','colour',RAYS]]],
 ['Air and camera',[
  ['hour','hour',HOURS],['haze','haze',0,1,0.01],['lens','lens (field of view)',18,95,1],['dist','distance',3,70,0.5],['pitch','looking down',2,88,1],['yaw','standing to the side',-180,180,1]]],
];
const STOPS=[
 ['first','The first zeros',{}],
 ['pole','The pole at s = 1',{t:3.2,yaw:-32,pitch:26,dist:19,lens:56,zoom:1.5,water:0.3,tint:'rose'}],
 ['two','Only 2 and 3',{X:3,ray:'rose'}],
 ['well','Down a well',{t:14.134725,yaw:24,pitch:52,dist:7.5,lens:48,zoom:3,water:0,relief:2.6,count:24,tint:'wheel',light:0.45,tall:5}],
 ['map','The threads from above',{t:31,yaw:90,pitch:86,dist:33,lens:44,strip:5,zoom:1.6,water:0,tint:'wheel',count:16,light:0.3,tall:3}],
 ['flood','Flooded to |ζ| = 1',{water:1,yaw:52,pitch:24,dist:24,hour:'blue',ray:'white',tint:'ice',stone:'snow',t:24}],
 ['mirror','The mirror of σ and 1 − σ',{form:'mirror',threads:'level',yaw:17,pitch:24,dist:22,lens:52,t:24,tint:'ice',hour:'night',strip:5,relief:2.8}],
 ['crowd','Further out, t = 560',{t:561,zoom:3.4,strip:5,yaw:38,pitch:20,hour:'night',stone:'copper',X:12000,radius:0.2,light:0.5,relief:2.4,dist:22,tint:'gold',glow:0.8}],
 ['lehmer','A near miss, t = 7005',{t:7005.082,zoom:30,strip:26,yaw:62,pitch:34,dist:6.2,lens:52,lift:0,water:0,light:0,w:0.45,X:12000,tint:'wheel',count:24,relief:0.56,deep:9}],
 ['imagine','Imagined: a pair off the line',{t:32.2,zoom:2,strip:6,yaw:30,pitch:36,dist:18,u:1,water:0.3,hour:'ember',ray:'rose',tint:'ice',count:12}],
];
const P=Object.assign({},DEF); P.off=[];
const STORE='riemann-stab.scene';
function sanitise(o){
  const r={}; if(!o||typeof o!=='object') return r;
  const sets={form:FORMS,stone:STONES,threads:THREADS,tint:TINTS,ray:RAYS,hour:HOURS};
  const lim={t:[0,7200],X:[2,12000],u:[0,1],lift:[0,6],pairAt:[0,7200]};
  for(const [,rows] of SPEC) for(const q of rows) if(typeof q[2]==='number') lim[q[0]]=[q[2],q[3]];
  for(const k in DEF) if(k in o){
    if(sets[k]){ if(o[k] in sets[k]) r[k]=o[k]; }
    else if(k==='off'){ if(Array.isArray(o[k])) r.off=o[k].filter(p=>PRIMES.includes(p)); }
    else if(typeof DEF[k]==='boolean') r[k]=!!o[k];
    else if(isFinite(o[k])) r[k]=clamp(+o[k],lim[k][0],lim[k][1]);
  }
  return r;
}
function shareText(){ const a=[]; for(const k in DEF){ const v=P[k]; if(JSON.stringify(v)!==JSON.stringify(DEF[k])) a.push(k+':'+(Array.isArray(v)?v.join('-'):typeof v==='number'?+v.toFixed(5):v)); } return a.join('_'); }
function readShare(s){ const o={}; for(const part of s.split('_')){ const i=part.indexOf(':'); if(i<1) continue; const k=part.slice(0,i), v=part.slice(i+1);
  o[k]=k==='off'?v.split('-').map(Number):typeof DEF[k]==='boolean'?v==='true':typeof DEF[k]==='number'?Number(v):v; } return sanitise(o); }
const query=new URLSearchParams(location.search);
let storedLook=null;
try{ const o=JSON.parse(localStorage.getItem(STORE)||'null'); if(o){ storedLook=o.look; Object.assign(P,sanitise(o.p)); } }catch(e){ /* no storage */ }
if(query.has('scene')){ Object.assign(P,DEF,{off:[]},readShare(query.get('scene'))); }
let saveT=0;
function save(){ clearTimeout(saveT); saveT=setTimeout(()=>{ try{ localStorage.setItem(STORE,JSON.stringify({look:look,p:P})); }catch(e){ /* no storage */ } },250); }

/* ---------- worker: the sums run beside the page ---------- */
const JOBS={
  field(m){
    const F=LAND.zetaField(RH,m.s0,m.s1,COLS,m.t0,m.dt,ROWS), pack=LAND.packField(F,m.s0,m.s1,m.t0,m.dt);
    const L=LAND.zetaRect(RH,[0.5],m.t0,m.dt,ROWS), z=LAND.zerosFrom(RH,m.t0,m.dt,ROWS,L.re,L.im);
    const cw=24, ch=120, chi=new Float32Array(cw*ch);
    for(let j=0;j<ch;j++) for(let i=0;i<cw;i++){ const s=m.s0+(m.s1-m.s0)*i/(cw-1)+1e-6, t=m.t0+m.dt*(ROWS-1)*j/(ch-1); chi[j*cw+i]=LAND.logChi(RH,s,Math.max(t,0.4)); }
    return {pack,chi,cw,ch,zeros:z.zeros,terms:F.N};
  },
  light(m){ const v=LAND.primeLight(RH,m.w,m.X,m.t0,m.dt,LROWS,m.off); return {layers:LAND.blurLayers(v),line:Float32Array.from(v)}; }
};
let worker=null, seq=0; const waiting={};
try{
  const src=[...document.scripts].filter(s=>/RH LAB CORE/.test(s.textContent.slice(0,400))||s.id==='shared-code').map(s=>s.textContent).join('\n');
  const code=src+'\nconst COLS='+COLS+',ROWS='+ROWS+',LROWS='+LROWS+';\nconst JOBS={'+JOBS.field.toString()+','+JOBS.light.toString()+'};\n'
    +'onmessage=e=>{const r=JOBS[e.data.kind](e.data);r.id=e.data.id;postMessage(r,r.pack?[r.pack.buffer]:[]);};';
  worker=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
  worker.onmessage=e=>{ const f=waiting[e.data.id]; delete waiting[e.data.id]; if(f) f(e.data); };
  worker.onerror=()=>{ const w=Object.assign({},waiting); worker=null; for(const k in w){ delete waiting[k]; w[k](JOBS[w[k].m.kind](w[k].m)); } };
}catch(e){ worker=null; }
function ask(m,cb){ m.id=++seq; if(worker){ cb.m=m; waiting[m.id]=cb; worker.postMessage(m); } else setTimeout(()=>cb(JOBS[m.kind](m)),10); }

/* ---------- WebGL ---------- */
let gl=null, dead=false;
try{ gl=query.get('gl')==='0'?null:cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'}); }catch(e){ gl=null; }
if(gl&&!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float')) gl=null;

const COMMON=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uZ,uChi,uL;
uniform vec4 uW;      // s0, s1, first row minus focus, length in t
uniform vec2 uN;      // columns, rows
uniform vec4 uS;      // strip, zoom, relief, focus t
uniform vec2 uLt;     // first row of the light minus focus, its length
uniform int uForm; uniform float uWater,uTime;
uniform vec4 uBeam;   // radius, height, strength, haze per unit
uniform vec3 uRay,uNeg,uZen,uHor,uMoon,uMoonDir;
uniform float uDeep; const float HIGH=${HIGH.toFixed(3)};
float tauOf(float t){ float T=t+uS.w; return sqrt(T*T+44.)/6.2831853; }
vec4 field(vec2 st){ return texture(uZ,(vec2((st.x-uW.x)/(uW.y-uW.x)*(uN.x-1.),(st.y-uW.z)/uW.w*(uN.y-1.))+.5)/uN); }
// the same, with the bend between two columns put back from the derivative there
vec4 fine(vec2 st){
  float N=uN.x-1., h=(uW.y-uW.x)/N, x=clamp((st.x-uW.x)/h,0.,N-.001), i=floor(x), a=x-i, k=st.x<.5?log(tauOf(st.y)):0.;
  vec4 p=field(vec2(uW.x+i*h,st.y)), q=field(vec2(uW.x+(i+1.)*h,st.y)), z=mix(p,q,a);
  z.xy-=.5*h*a*(1.-a)*((q.zw+k*q.xy)-(p.zw+k*p.xy)); return z; }
float chiAt(vec2 st){ return texture(uChi,(vec2((st.x-uW.x)/(uW.y-uW.x)*23.,(st.y-uW.z)/uW.w*119.)+.5)/vec2(24.,120.)).r; }
float rawH(vec2 st,vec4 z){
  float l=.5*log(dot(z.xy,z.xy)+1e-14)+max(0.,.5-st.x)*log(tauOf(st.y));
  if(uForm==1) l-=.5*chiAt(st);
  return l; }
float bend(float h){
  if(uForm==2) return 6.*(1.-exp(-exp(min(h,6.))/6.))-1.;
  return h<0.?-uDeep*(1.-exp(h/uDeep)):HIGH*(1.-exp(-h/HIGH)); }
float dbend(float h){
  if(uForm==2){ float m=exp(min(h,6.)); return m*exp(-m/6.); }
  return h<0.?exp(h/uDeep):exp(-h/HIGH); }
float layer(float b){ return b<1.?b:1.+2.*log2(b); }
float lightAt(float t,float wid){   // wid in units of t
  float d=uLt.y/${(LROWS-1).toFixed(1)};
  return texture(uL,vec2((min(layer(wid/d),${(LAND.LAYERS-1).toFixed(1)})+.5)/${LAND.LAYERS.toFixed(1)},((t-uLt.x)/d+.5)/${LROWS.toFixed(1)})).r; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float erf1(float x){ float a=x*x; return sign(x)*sqrt(max(0.,1.-exp(-a*(1.2732+.14*a)/(1.+.14*a)))); }
// the light standing on the line x = 0: one integral across it instead of many steps
vec3 beams(vec3 ro,vec3 rd,float smax,float detail){
  vec3 acc=vec3(0.); float dx=abs(rd.x)<2e-3?(rd.x<0.?-2e-3:2e-3):rd.x;
  for(int k=0;k<2;k++){
    float r=uBeam.x*(k==0?1.:6.), a=ro.x/(1.4142*r), b=(ro.x+dx*smax)/(1.4142*r);
    float I=min(r*1.2533/abs(dx)*abs(erf1(b)-erf1(a)),smax)*(detail>0.?1.:1.4*smoothstep(.04,.3,abs(rd.x)));
    float sc=clamp(-ro.x/dx,0.,smax), sp=min(r/abs(dx),smax*.3)+(detail>0.?0.:sc*.3);
    vec3 p=ro+rd*sc; float t=-p.z/uS.y;
    float R=lightAt(t,sqrt(sp*sp*rd.z*rd.z+(k==0?0.:r*r*.3))/uS.y), H=uBeam.y*(k==0?1.:.8);
    float y=max(p.y+.4,0.), up=exp(-y/(H*clamp(R,.06,1.2)))*smoothstep(H*3.4,H*.8,y);
    if(k==0&&detail>0.) up*=.62+.76*noise(vec2(t*uS.y*5.,p.y*.35-uTime*.3));
    float ex=exp(-sc*uBeam.w*.55);
    float br=max(R,0.); br*=sqrt(br)*up*I*ex;
    br*=smoothstep(1.,.75,(t-uLt.x)/uLt.y); if(k==0) acc+=mix(uRay*sqrt(uRay),uRay,smoothstep(.0,.35,br))*br+mix(uRay,vec3(1.),.6)*br*br*.4; else acc+=uRay*uRay*br*.04;
    acc+=(k==0?1.:.05)*I*ex*uNeg*max(-R,0.)*.7*exp(-y/(H*.35));
  }
  return acc*uBeam.z; }
vec3 sky(vec3 d){
  float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.6));
  float m=max(dot(d,uMoonDir),0.); c+=uMoon*(.10*pow(m,6.)+.35*pow(m,60.));
  return c; }
`;
const VERT_GROUND=COMMON+`
layout(location=0) in vec2 a; uniform mat4 uVP; uniform vec3 uRange; out vec2 vS; out vec3 vP;
void main(){
  float q=a.x*2.-1., e=.16*q+.84*q*abs(q)*sqrt(abs(q)); float s=.5+(q<0.?(.5-uW.x)*e:(uW.y-.5)*e);
  float t=uRange.x+(uRange.y-uRange.x)*pow(a.y,uRange.z);
  vec2 st=vec2(s,t); float h=rawH(st,field(st)), y=bend(h);
  if(uWater>-50.) y=max(y,bend(uWater));
  vS=st; vP=vec3((s-.5)*uS.x,y*uS.z,-t*uS.y);
  gl_Position=uVP*vec4(vP,1.);
}`;
const FRAG_GROUND=COMMON+`
in vec2 vS; in vec3 vP; out vec4 o;
uniform vec3 uEye; uniform int uThreads,uTint,uStone; uniform vec3 uTh; // lines per turn, brightness, pixel scale
uniform vec4 uBox;
vec3 wheel(float x){ return .5+.5*cos(6.2831853*(x+vec3(0.,.33,.67))); }
vec3 tint(float x){
  if(uTint==0){ float k=.5+.5*cos(6.2831853*x); return mix(vec3(.05,.72,.62),vec3(1.,.56,.12),smoothstep(.15,.85,k)); }
  if(uTint==1) return pow(wheel(x),vec3(1.5))*1.25;
  if(uTint==2){ float k=.5+.5*cos(6.2831853*x); return mix(vec3(.08,.3,1.),vec3(.45,.95,1.),k); }
  float k=.5+.5*cos(6.2831853*x); return mix(vec3(.38,.16,1.),vec3(1.,.22,.38),k); }
float lines(float v,float fw,float wid){ // v runs through the integers
  float d=.5-abs(fract(v)-.5), w=max(wid,.55*fw), c=1.-smoothstep(w,w+fw,d);
  return mix(c,clamp(2.*wid+.16,0.,.45),smoothstep(.22,.6,fw)); }
float groundAt(vec2 st){ return bend(rawH(st,field(st)))*uS.z; }
void main(){
  vec2 st=vS; vec4 z=fine(st); float n2=dot(z.xy,z.xy)+1e-12, h=rawH(st,z);
  vec2 L=vec2(dot(z.zw,z.xy),z.w*z.x-z.z*z.y)/n2;           // zeta'/zeta
  vec2 g=vec2(L.x,-L.y), gp=vec2(L.y,L.x), gh=g;              // gradients of log|zeta| and of arg zeta
  float lt=log(tauOf(st.y));
  if(uForm==1) gh+=vec2(.5*lt,-.5*(.5-st.x)/max(st.y+uS.w,6.));
  vec2 sl=gh*dbend(h)*uS.z/vec2(uS.x,uS.y);
  float far=length(vP-uEye);
  vec3 V=(uEye-vP)/far, N=normalize(vec3(-sl.x,1.,sl.y));
  float grain=noise(vP.xz*3.1)+.5*noise(vP.xz*8.7), near=exp(-far*.05);
  vec2 dx=dFdx(st), dy=dFdy(st);
  bool wet=uWater>-50.&&h<uWater; float level=uWater>-50.?bend(uWater)*uS.z:-99.;
  vec3 col; float ph=atan(z.y,z.x)/6.2831853;
  // ---- threads ----
  float M=uTh.x, fw=(abs(dot(gp,dx))+abs(dot(gp,dy)))/6.2831853, gw=length(gp/vec2(uS.x,uS.y))/6.2831853;
  vec3 th=vec3(0.);
  if(uThreads==1||uThreads==4) th+=tint(floor(ph*M+.5)/M)*lines(ph*M,fw*M,gw*M*.018);
  if(uThreads==2){ float a=lines(ph*2.,fw*2.,gw*2.*.024), b=lines(ph*2.+.5,fw*2.,gw*2.*.024); th+=tint(0.)*a+tint(.5)*b; }
  if(uThreads==3||uThreads==4){ float lv=h*2., f2=(abs(dot(gh,dx))+abs(dot(gh,dy)))*2.; float a=lines(lv,f2,length(gh/vec2(uS.x,uS.y))*2.*.014); th+=(uThreads==3?tint(clamp(h,-3.,5.)*.12):vec3(.45,.55,.7))*a*(uThreads==3?1.:.45); }
  th*=uTh.y;
  // ---- the light of the primes on the ground ----
  float d=abs(vP.x)+uBeam.x; vec3 Ld=normalize(vec3(-vP.x,1.1+.25*uBeam.y-min(vP.y,3.)*.5,0.));
  float Rw=lightAt(st.y,(.35+.75*abs(vP.x))/uS.y);
  vec3 lamp=uRay*max(Rw,0.)*uBeam.z*2.3/(.55+d*.75)+uNeg*max(-Rw,0.)*uBeam.z*1.2/(.55+d*.75);
  // ---- moon, with the shadow of the ground ----
  float sh=1.; vec3 q=vP+N*.06; for(int i=1;i<=9;i++){ float s=.35*float(i)*float(i)*.45; vec3 p=q+uMoonDir*s; vec2 k=vec2(p.x/uS.x+.5,-p.z/uS.y); if(k.x<uW.x||k.x>uW.y) break; sh=min(sh,1.+(p.y-groundAt(k))/(.12*s+.12)); } sh=clamp(sh,0.,1.);
  float ao=mix(.3,1.,smoothstep(-2.4,.4,h))*(.55+.45*N.y);
  if(wet){
    float dep=level-bend(h)*uS.z; vec2 w=vP.xz*2.4; float am=.05*near+.012;
    vec3 n=normalize(vec3((noise(w+uTime*.35)-noise(w+vec2(5.2,1.3)-uTime*.3))*am*2.,1.,(noise(w.yx*1.2+uTime*.3)-noise(w.yx+7.7-uTime*.26))*am*2.));
    vec3 r=reflect(-V,n); r.y=abs(r.y); float F=.03+.97*pow(1.-max(dot(n,V),0.),5.);
    vec3 abso=exp(-dep*vec3(1.5,.55,.42));
    col=(th*1.1+.05*lamp)*abso*.8+vec3(.004,.05,.06)*(lamp*1.5+uHor*4.+.06)*(1.-abso);
    col+=F*(sky(r)+beams(vP,r,60.,0.)*.8)+.02*lamp*(1.-abso);
    vec3 H2=normalize(uMoonDir+V); col+=uMoon*pow(max(dot(n,H2),0.),180.)*1.6*sh;
    float edge=smoothstep(.10,.0,dep); col+=edge*(uHor*.25+lamp*.10);
  } else {
    vec3 alb,spec; float rough;
    if(uStone==0){ alb=vec3(.010,.015,.030); spec=vec3(.05); rough=.12; }
    else if(uStone==1){ alb=vec3(.62,.70,.82)*(.86+.16*grain); spec=vec3(.02); rough=.8; }
    else if(uStone==2){ alb=vec3(.13,.045,.022)*(.6+.6*grain); spec=vec3(.75,.36,.19); rough=.35; }
    else { alb=vec3(.045,.030,.028)*(.4+1.1*grain); spec=vec3(.03); rough=.6; }
    vec3 nn=normalize(N+(uStone==0?.012:.10)*near*vec3(noise(vP.xz*6.)-.5,0.,noise(vP.zx*6.+3.)-.5));
    vec3 r=reflect(-V,nn); r.y=max(r.y,.02); r=normalize(r); float F=pow(1.-max(dot(nn,V),0.),5.);
    vec3 fs=spec+(1.-spec)*F*(1.-rough)*.8;
    float nl=max(dot(nn,uMoonDir),0.);
    col=alb*(uMoon*nl*sh*2.4+(uHor*.9+uZen*1.2)*ao*(.5+.5*nn.y)+lamp*(.25+max(dot(nn,Ld),0.))*1.6);
    vec3 H2=normalize(uMoonDir+V); float pw=mix(260.,14.,rough); col+=uMoon*(spec+.03)*pow(max(dot(nn,H2),0.),pw)*(pw*.05+1.)*sh*(uStone==0?.05:uStone==2?.12:.8);
    col+=fs*ao*(sky(r)*mix(1.,.55,rough)+beams(vP+nn*.05,r,45.,0.)*(1.-rough)*.6);
    if(uStone==1){ float gl2=step(.988,hash(floor(vP.xz*42.)))*near; col+=gl2*(uMoon*sh*1.4+lamp*.8); }
    if(uStone==3){ float cr=noise(vP.xz*.8)*.55+noise(vP.xz*2.1)*.3+noise(vP.xz*6.)*.15; float v=smoothstep(.035,.0,abs(cr-.5))*smoothstep(.5,-1.2,h); col+=vec3(1.4,.20,.02)*v*.8; }
    col+=th*(uStone==1?.55:1.)*mix(.55,1.,ao);
  }
  // ---- the critical line, and the two edges of the strip ----
  float px=max(length(vec2(dFdx(vP.x),dFdy(vP.x))),1e-4);
  float cl=1.-smoothstep(.022,.022+1.6*px,abs(vP.x)); col+=vec3(1.,.95,.84)*cl*.9*min(1.,.05/px+.25);
  float ed=min(abs(vP.x-.5*uS.x),abs(vP.x+.5*uS.x)); col+=vec3(.42,.56,.72)*(1.-smoothstep(.012,.012+1.5*px,ed))*.32*min(1.,.04/px+.2);
  if(uBox.w>.5){ // the contour of Lab B
    vec2 b0=vec2(uBox.x,uBox.z),b1=vec2(uBox.y,uBox.z+abs(uBox.w-1.)); vec2 e=vec2(max(b0.x-st.x,st.x-b1.x)*uS.x,max(b0.y-st.y,st.y-b1.y)*uS.y);
    float dd=abs(max(e.x,e.y)); float p2=max(px,length(vec2(dFdx(vP.z),dFdy(vP.z)))*.5);
    col+=vec3(.2,1.,.62)*((1.-smoothstep(.05,.05+1.5*p2,dd))*1.6+.22*exp(-dd*5.)); }
  // ---- air ----
  float fog=1.-exp(-far*uBeam.w*(.75+.6*exp(-max(vP.y,0.)*.25))); vec3 dir=-V; dir.y=max(dir.y,.0);
  float sp=uW.y-uW.x, rim=smoothstep(uW.x+.007*sp,uW.x+.13*sp,st.x)*smoothstep(uW.y-.007*sp,uW.y-.2*sp,st.x)*smoothstep(1.,.72,(st.y-uW.z)/uW.w);
  fog=max(fog,1.-rim); col=mix(col,sky(normalize(dir+vec3(0.,.015,0.))),clamp(fog,0.,1.));
  o=vec4(min(col,vec3(24.)),far);
}`;
const FRAG_SKY=COMMON+`
in vec2 v; out vec4 o; uniform mat3 uCam; uniform vec2 uFov;
void main(){ o=vec4(sky(normalize(uCam*vec3((v*2.-1.)*uFov,-1.))),400.); }`;
const VERT_FULL=`#version 300 es
const vec2 P[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3)); out vec2 v; void main(){ v=P[gl_VertexID]*.5+.5; gl_Position=vec4(P[gl_VertexID],0.,1.); }`;
const FRAG_AIR=COMMON+`
in vec2 v; out vec4 o; uniform sampler2D uScene; uniform vec3 uEye; uniform mat3 uCam; uniform vec2 uFov; uniform float uStars;
void main(){
  vec4 s=texture(uScene,v); vec3 rd=normalize(uCam*vec3((v*2.-1.)*uFov,-1.)); vec3 c=s.rgb; float far=s.a;
  if(far>399.){
    if(rd.y>0.){ vec2 q=vec2(atan(rd.x,-rd.z)*64.,asin(rd.y)*64.), i=floor(q), f=fract(q)-.5; float k=hash(i);
      vec2 off=(vec2(hash(i+7.3),hash(i+3.1))-.5)*.7; float r=length(f-off); float tw=.75+.25*sin(uTime*1.3+k*40.);
      c+=uStars*step(.80,k)*vec3(.8,.9,1.1)*smoothstep(.075*(.5+k),.0,r)*(k-.78)*7.*tw*smoothstep(.02,.3,rd.y); }
  }
  c+=beams(uEye,rd,far,1.);
  o=vec4(min(c,vec3(20.)),1.);
}`;
const FRAG_DOWN=`#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uCut;
void main(){ vec3 c=texture(uA,v).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(uA,v+d*uPx*1.).rgb*2.; c+=texture(uA,v+d*uPx*vec2(2.,0.)).rgb; } c/=16.;
  if(uCut>0.){ float m=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut*.5,uCut*2.,m); c=min(c,vec3(6.)); } o=vec4(c,1.); }`;
const FRAG_UP=`#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uA,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(texture(uB,v).rgb+c/16.*uK,1.); }`;
const FRAG_OUT=`#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform float uBloom,uAsp;
void main(){ vec3 c=texture(uA,v).rgb+texture(uB,v).rgb*uBloom; c*=1.12;
  float m=max(c.r,max(c.g,c.b)), k=(m*(2.51*m+.03))/(m*(2.43*m+.59)+.14); vec3 a=c*(k/max(m,1e-5)); vec3 b=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c=mix(b,a,.84); c=mix(c,vec3(1.),smoothstep(6.,30.,m)*.5); vec2 q=(v-.5)*vec2(min(uAsp,1.6),1.); c*=1.-.32*dot(q,q);
  c=pow(clamp(c,0.,1.),vec3(1./2.2)); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); o=vec4(c+(n-.5)/255.,1.); }`;

let prog={}, tex={}, fb={}, vao=null, elements=0, maxSamples=4;
function compile(v,f){
  const p=gl.createProgram();
  for(const [ty,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){ const s=gl.createShader(ty); gl.shaderSource(s,src); gl.compileShader(s); gl.attachShader(p,s); p['s'+ty]=s; }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()) throw new Error((gl.getProgramInfoLog(p)||'')+(gl.getShaderInfoLog(p['s'+gl.VERTEX_SHADER])||'')+(gl.getShaderInfoLog(p['s'+gl.FRAGMENT_SHADER])||''));
  const u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); }
  return {p,u};
}
function texture(w,h,ifmt,fmt,ty,data,filter){
  const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,ty,data||null);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,filter||gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  return t;
}
function initGL(){
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
  prog={ground:compile(VERT_GROUND,FRAG_GROUND),air:compile(VERT_FULL,FRAG_AIR),sky:compile(VERT_FULL,FRAG_SKY),down:compile(VERT_FULL,FRAG_DOWN),up:compile(VERT_FULL,FRAG_UP),out:compile(VERT_FULL,FRAG_OUT)};
  const nx=240, ny=1100, v=new Float32Array((nx+1)*(ny+1)*2), ix=new Uint32Array(nx*ny*6); let k=0;
  for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){ v[k++]=i/nx; v[k++]=j/ny; }
  k=0; for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const a=j*(nx+1)+i,b=a+nx+1; ix[k++]=a;ix[k++]=a+1;ix[k++]=b;ix[k++]=b;ix[k++]=a+1;ix[k++]=b+1; }
  elements=ix.length; vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
  gl.bindVertexArray(null); vao.empty=gl.createVertexArray(); tex={}; fb={};
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES); maxSamples=samples&&samples.length?Math.min(4,samples[0]):0;
}
function targets(w,h){
  if(fb.w===w&&fb.h===h) return;
  for(const k of ['scene','air']) if(fb[k]){ gl.deleteTexture(fb[k].t); gl.deleteFramebuffer(fb[k].f); }
  (fb.mips||[]).forEach(m=>{ gl.deleteTexture(m.t); gl.deleteTexture(m.t2); gl.deleteFramebuffer(m.f); gl.deleteFramebuffer(m.f2); });
  if(fb.ms){ gl.deleteFramebuffer(fb.ms); gl.deleteRenderbuffer(fb.rc); gl.deleteRenderbuffer(fb.rd); }
  const mk=(a,b)=>{ const t=texture(a,b,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT), f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w:a,h:b}; };
  fb={w,h,scene:mk(w,h),air:mk(w,h),mips:[]};
  fb.ms=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ms);
  fb.rc=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,fb.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,maxSamples,gl.RGBA16F,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,fb.rc);
  fb.rd=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,fb.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,maxSamples,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,fb.rd);
  let a=w,b=h; for(let i=0;i<6;i++){ a=Math.max(2,a>>1); b=Math.max(2,b>>1); const x=mk(a,b), y=mk(a,b); fb.mips.push({w:a,h:b,t:x.t,f:x.f,t2:y.t,f2:y.f}); }
}

/* ---------- data on the card ---------- */
const D={win:null,light:null,busy:false,want:null,zeros:[],pack:null,shown:null};
function plan(){ const dt=SPAN/P.zoom/(ROWS-1), len=dt*(ROWS-1); return {t0:P.t-len*0.24,dt,len,s0:Math.max(S0,0.5-30/P.strip),s1:Math.min(S1,0.5+40/P.strip)}; }
function windowFits(){ const w=D.win; if(!w) return false; const len=SPAN/P.zoom; const m=plan(); return Math.abs(w.len/len-1)<0.02&&Math.abs(w.s0-m.s0)+Math.abs(w.s1-m.s1)<0.02&&P.t-w.t0>len*0.14&&P.t-w.t0<len*0.36; }
function status(s){ const e=$('sceneBusy'); e.textContent=s||''; e.hidden=!s; }
function wantField(){
  if(D.busy||windowFits()) return;
  D.busy=true; const m=plan(); if(!D.win||Math.abs(D.win.t0-m.t0)>m.len*.8) status('computing ζ(s) at '+(COLS*ROWS).toLocaleString('en')+' points …');
  ask(Object.assign({kind:'field'},m),r=>{
    D.busy=false; D.win=m; D.pack=r.pack; D.zeros=r.zeros; D.chi=r; D.terms=r.terms; status('');
    if(P.u>0) choosePair(); upField(); wantLight(); needs(); syncWalk(); wantField();
  });
}
function choosePair(){ const z=D.zeros; let i=z.findIndex(g=>g>(P.pairAt||P.t-2/P.zoom)-1e-3); if(i<0) i=0; if(i>z.length-2) i=z.length-2;
  if(i>=0){ D.pair=[z[i],z[i+1]]; P.pairAt=+z[i].toFixed(4); } else D.pair=null; }
function upField(){
  if(!D.win) return; const w=D.win;
  D.shown=P.u>0&&D.pair?LAND.applyPair(D.pack,COLS,ROWS,w.s0,w.s1,w.t0,w.dt,D.pair[0],D.pair[1],P.u):D.pack;
  if(!gl||dead) return;
  if(tex.z) gl.deleteTexture(tex.z); if(tex.chi) gl.deleteTexture(tex.chi);
  tex.z=texture(COLS,ROWS,gl.RGBA16F,gl.RGBA,gl.FLOAT,D.shown); tex.chi=texture(D.chi.cw,D.chi.ch,gl.R16F,gl.RED,gl.FLOAT,D.chi.chi);
}
let lightKey='', lightBusy=false;
function wantLight(){
  if(!D.win) return; const w=D.win, key=[w.t0,w.len,P.X|0,P.w,P.off.join()].join('|');
  if(lightBusy||(key===lightKey&&D.light)) return; lightBusy=true;
  const dt=w.len/(LROWS-1), t0=w.t0;
  ask({kind:'light',w:P.w,X:P.X,off:P.off.slice(),t0,dt},r=>{ lightBusy=false; lightKey=key; D.light={t0,len:w.len,dt,line:r.line,layers:r.layers}; upLight(); needs(); wantLight(); });
}
function upLight(){ if(!gl||dead||!D.light) return; if(tex.l) gl.deleteTexture(tex.l); tex.l=texture(LAND.LAYERS,LROWS,gl.R16F,gl.RED,gl.FLOAT,D.light.layers); }

/* ---------- camera ---------- */
const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);}};
const cam={yaw:P.yaw,pitch:P.pitch,dist:P.dist,t:P.t};
const SUB={log:0,mirror:1,abs:2};
function sampleField(s,t){ const w=D.win; if(!w||!D.shown) return null;
  const x=clamp((s-w.s0)/(w.s1-w.s0)*(COLS-1),0,COLS-1.001), y=clamp((t-w.t0)/w.dt,0,ROWS-1.001), i=Math.floor(x), j=Math.floor(y), a=x-i, b=y-j, A=D.shown, k=(j*COLS+i)*4;
  const g=c=>(A[k+c]*(1-a)+A[k+4+c]*a)*(1-b)+(A[k+COLS*4+c]*(1-a)+A[k+COLS*4+4+c]*a)*b; return [g(0),g(1)]; }
function groundY(s,t,dry){ const z=sampleField(s,t); if(!z) return 0;
  let l=0.5*Math.log(z[0]*z[0]+z[1]*z[1]+1e-14)+LAND.logA(s,t); if(P.form==='mirror') l-=0.5*LAND.logChi(RH,s+1e-6,Math.max(t,0.4));
  const f=h=>P.form==='abs'?6*(1-Math.exp(-Math.exp(Math.min(h,6))/6))-1:LAND.bend(h,P.deep,HIGH);
  let y=f(l); if(!dry&&P.water>0.005) y=Math.max(y,f(Math.log(P.water))); return y*P.relief; }
function view(w,h){
  const ya=cam.yaw*Math.PI/180, pi=cam.pitch*Math.PI/180, tgt=[0,P.lift*(1-cam.pitch/90),0];
  const asp=w/h, dist=cam.dist*(asp<1?1.15:1);
  let eye=[tgt[0]+dist*Math.sin(ya)*Math.cos(pi),tgt[1]+dist*Math.sin(pi),tgt[2]+dist*Math.cos(ya)*Math.cos(pi)];
  const g=groundY(eye[0]/P.strip+0.5,cam.t-eye[2]/P.zoom)+0.7; if(eye[1]<g) eye[1]=g;
  const f=V3.norm(V3.sub(tgt,eye)), r=V3.norm(V3.cross(f,Math.abs(f[1])>0.999?[Math.sin(ya),0,-Math.cos(ya)]:[0,1,0])), u=V3.cross(r,f);
  const vf=Math.tan(P.lens*Math.PI/360)*(asp<1?1.12:1), fx=vf*asp, n=0.15, fa=600;
  const side=w>1000&&!$('scenePanel').hidden&&!forPicture?0.16:0;   // make room for the panel
  const rise=w>820&&!forPicture?-0.13:0;
  const view4=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-V3.dot(r,eye),-V3.dot(u,eye),V3.dot(f,eye),1];
  const pr=[1/fx,0,0,0,0,1/vf,0,0,side,rise,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0], m=new Array(16).fill(0);
  for(let c=0;c<4;c++) for(let q=0;q<4;q++) for(let k=0;k<4;k++) m[c*4+q]+=pr[k*4+q]*view4[c*4+k];
  return {eye,r,u,f,fx,vf,vp:m,side,rise,w,h};
}
let forPicture=false;
function rayAt(vw,x,y){ const a=((x/vw.w*2-1)+vw.side)*vw.fx, b=((1-y/vw.h*2)+vw.rise)*vw.vf; return V3.norm([0,1,2].map(i=>vw.r[i]*a+vw.u[i]*b+vw.f[i])); }
function pick(x,y){ const vw=last; if(!vw||!D.win) return null; const d=rayAt(vw,x,y); let s=0.2, p=null;
  for(let i=0;i<420&&s<160;i++){ p=[0,1,2].map(k=>vw.eye[k]+d[k]*s); const sg=p[0]/P.strip+0.5, t=cam.t-p[2]/P.zoom;
    if(sg<D.win.s0||sg>D.win.s1){ if(d[1]>=0&&p[1]>16) return null; } else { const g=p[1]-groundY(sg,t); if(g<0.02) return {s:sg,t,p}; s+=clamp(g*0.45,0.02,2); continue; } s+=0.4; }
  return null; }
function project(vw,p){ const m=vw.vp, w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15]; if(w<=0.1) return null;
  return [((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5)*vw.w,(.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5)*vw.h,w]; }

/* ---------- drawing ---------- */
const AIR={ // zenith, horizon, moon or sun, its direction, stars
  night:[[.0016,.0035,.014],[.006,.020,.046],[.22,.34,.62],[.62,.52,-.30],1],
  blue:[[.006,.020,.085],[.030,.095,.210],[.55,.72,1.0],[.60,.46,-.45],.7],
  ember:[[.012,.008,.045],[.105,.026,.028],[1.15,.40,.15],[.55,.20,-.75],.6],
  dawn:[[.030,.050,.150],[.300,.150,.130],[1.35,.86,.56],[.72,.30,-.55],.12]};
const RAY={gold:[1,.45,.055],white:[.86,.92,1],teal:[.13,.90,.76],rose:[1,.24,.36]};
let last=null, clock=0;
function setCommon(q){
  const u=q.u, a=AIR[P.hour], md=V3.norm(a[3]);
  gl.useProgram(q.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex.z); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tex.chi); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,tex.l);
  gl.uniform1i(u.uZ,0); gl.uniform1i(u.uChi,1); gl.uniform1i(u.uL,2);
  gl.uniform4f(u.uW,D.win.s0,D.win.s1,D.win.t0-cam.t,D.win.len); gl.uniform2f(u.uN,COLS,ROWS); gl.uniform4f(u.uS,P.strip,P.zoom,P.relief,cam.t);
  gl.uniform2f(u.uLt,D.light.t0-cam.t,D.light.len); gl.uniform1i(u.uForm,SUB[P.form]); gl.uniform1f(u.uWater,P.water>0.005?Math.log(P.water):-99); gl.uniform1f(u.uTime,clock); gl.uniform1f(u.uDeep,P.deep);
  gl.uniform4f(u.uBeam,P.radius,P.tall,P.light*1.35,0.002+0.05*P.haze*P.haze+0.012*P.haze); gl.uniform3fv(u.uRay,RAY[P.ray]); gl.uniform3f(u.uNeg,.30,.10,.75);
  gl.uniform3fv(u.uZen,a[0]); gl.uniform3fv(u.uHor,a[1]); gl.uniform3fv(u.uMoon,a[2]); gl.uniform3fv(u.uMoonDir,md);
}
function render(w,h,cssW,cssH){
  if(!tex.z||!tex.l||!D.light) return false;
  targets(w,h); const vw=view(cssW,cssH); last=vw;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb.ms); gl.viewport(0,0,w,h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const eyeRays=x=>{ const c=[...vw.r,...vw.u,...vw.f.map(k=>-k)]; for(let i=0;i<3;i++) c[6+i]-=vw.r[i]*vw.side*vw.fx+vw.u[i]*vw.rise*vw.vf; gl.uniformMatrix3fv(x.uCam,false,c); gl.uniform2f(x.uFov,vw.fx,vw.vf); };
  setCommon(prog.sky); eyeRays(prog.sky.u); gl.bindVertexArray(vao.empty); gl.drawArrays(gl.TRIANGLES,0,3); gl.enable(gl.DEPTH_TEST);
  let q=prog.ground,u=q.u; setCommon(q);
  gl.uniformMatrix4fv(u.uVP,false,vw.vp); const top=cam.pitch>60, len=D.win.len;
  const tn=Math.max(D.win.t0-cam.t,-(vw.eye[2]>0?vw.eye[2]+6:60)/P.zoom-(top?20/P.zoom:0)), tf=D.win.t0+len-cam.t;
  gl.uniform3f(u.uRange,tn,tf,top?1:1.5); gl.uniform3fv(u.uEye,vw.eye);
  gl.uniform1i(u.uThreads,{none:0,phase:1,cross:2,level:3,both:4}[P.threads]); gl.uniform1i(u.uTint,{gold:0,wheel:1,ice:2,rose:3}[P.tint]); gl.uniform1i(u.uStone,{glass:0,snow:1,copper:2,ember:3}[P.stone]);
  gl.uniform3f(u.uTh,P.count,P.glow,1); const T=$('auditT')?+$('auditT').value:50; gl.uniform4f(u.uBox,-1,2,1-cam.t,P.box?1+(T-1):0);
  gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES,elements,gl.UNSIGNED_INT,0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb.scene.f); gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vao.empty);
  const pass=(pr,f,a,b,set)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,a,b); gl.useProgram(pr.p); set(pr.u); gl.drawArrays(gl.TRIANGLES,0,3); };
  const bind=(i,t)=>{ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); };
  setCommon(prog.air);
  pass(prog.air,fb.air.f,w,h,x=>{ bind(3,fb.scene.t); gl.uniform1i(x.uScene,3); gl.uniform3fv(x.uEye,vw.eye); eyeRays(x); gl.uniform1f(x.uStars,AIR[P.hour][4]); });
  let src=fb.air.t, sw=w, sh=h;
  fb.mips.forEach((m,i)=>{ pass(prog.down,m.f,m.w,m.h,x=>{ bind(0,src); gl.uniform1i(x.uA,0); gl.uniform2f(x.uPx,1/sw,1/sh); gl.uniform1f(x.uCut,i?0:0.55); }); src=m.t; sw=m.w; sh=m.h; });
  let up=fb.mips[5].t, uw=fb.mips[5];
  for(let i=4;i>=0;i--){ const m=fb.mips[i]; pass(prog.up,m.f2,m.w,m.h,x=>{ bind(0,up); bind(1,m.t); gl.uniform1i(x.uA,0); gl.uniform1i(x.uB,1); gl.uniform2f(x.uPx,1/uw.w,1/uw.h); gl.uniform1f(x.uK,.85); }); up=m.t2; uw=m; }
  pass(prog.out,null,w,h,x=>{ bind(0,fb.air.t); bind(1,up); gl.uniform1i(x.uA,0); gl.uniform1i(x.uB,1); gl.uniform1f(x.uBloom,.16); gl.uniform1f(x.uAsp,w/h); });
  return true;
}

/* ---------- the loop: draws while something moves and the picture is on screen ---------- */
let look='lit', dirty=true, onScreen=true, lastT=0, scale=1, slow=0, quick=0, active=0, frames=0, stepped=false;
const still=matchMedia('(prefers-reduced-motion: reduce)');
function needs(){ dirty=true; }
function busyNow(){ active=performance.now(); needs(); }
function sizes(){ const w=cv.clientWidth, h=cv.clientHeight, dpr=Math.min(window.devicePixelRatio||1,2); let k=dpr*scale; const cap=Math.sqrt(4.2e6/(w*h)); k=Math.min(k,cap); return [Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)),w,h]; }
function drawNow(){
  const [w,h,cw,ch]=sizes(); if(!cw) return false; if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
  if(!render(w,h,cw,ch)) return false; frames++; root.classList.add('ready'); placeLabels(); return true;
}
function tick(now){
  requestAnimationFrame(tick);
  if(stepped||look!=='lit'||!gl||dead||!onScreen||document.hidden){ lastT=now; return; }
  const dt=Math.min(0.1,(now-lastT)/1000); let glide=false;
  const e=1-Math.exp(-dt/0.05), near=Math.abs(P.t-cam.t)*P.zoom;
  for(const k of ['yaw','pitch','dist']){ let d=P[k]-cam[k]; if(k==='yaw') d=((d+540)%360)-180; if(Math.abs(d)>0.01){ cam[k]+=d*e; glide=true; } else cam[k]=P[k]; }
  if(near>90||!windowFits()&&near>40){ if(windowFits()) cam.t=P.t; } else if(near>1e-4){ cam.t+=(P.t-cam.t)*(1-Math.exp(-dt/0.14)); glide=true; } else cam.t=P.t;
  const recent=now-active<300, moving=P.move&&!still.matches, every=recent||glide?0:30;
  if(!(dirty||glide||moving)){ lastT=now; return; }
  if(now-lastT<every&&!dirty) return;
  if(moving) clock+=dt; const gap=now-lastT; lastT=now; dirty=false;
  if(recent||glide){ // only the resolution gives way
    if(gap>26) slow++; else slow=Math.max(0,slow-1); if(slow>5&&scale>0.55){ scale=Math.max(0.55,scale*0.85); slow=0; quick=now; } }
  else if(scale<1&&now-quick>2500){ scale=Math.min(1,scale*1.12); quick=now; needs(); }
  if(!drawNow()) dirty=true;
}

/* ---------- labels ---------- */
const labelBox=$('sceneLabels'), spans=[];
function labelList(vw){ if(!P.labels) return []; const out=[], used=[];
  if(cam.t-2/P.zoom<8/P.zoom*4&&cam.t<30){ const y=groundY(1,0), p=project(vw,[(1-0.5)*P.strip,y+0.3,cam.t*P.zoom]); if(p&&p[2]<60) out.push({x:p[0],y:p[1]-14,s:'pole, s = 1',f:1-p[2]/70});
    if(D.win.s0<-2.2&&D.win.t0<0){ const q=project(vw,[-2.5*P.strip,groundY(-2,0),cam.t*P.zoom]); if(q&&q[2]<50&&q[0]>90&&q[0]<vw.w-90&&q[1]>20&&q[1]<vw.h-20) out.push({x:q[0],y:q[1],s:'trivial zero, s = −2',f:1-q[2]/60}); } }
  const Q=D.pair&&P.u>0?LAND.movedPair(D.pair[0],D.pair[1],P.u):null, list=[];
  for(const g of D.zeros){ if(Q&&(Math.abs(g-D.pair[0])<1e-6||Math.abs(g-D.pair[1])<1e-6)) continue; list.push({s:0.5,t:g,text:g.toFixed(P.zoom>5?3:2)}); }
  if(Q) for(const q of Q) list.push({s:q.re,t:q.im,text:'imagined',odd:true});
  for(const q of list){ if(q.t<cam.t-40/P.zoom||q.t>cam.t+70/P.zoom) continue; const y=groundY(q.s,q.t), p=project(vw,[(q.s-0.5)*P.strip,y,-(q.t-cam.t)*P.zoom]);
    if(!p||p[0]<30||p[0]>vw.w-40||p[1]<20||p[1]>vw.h-24) continue; const X=p[0], Y=p[1]+Math.min(20,240/p[2]); if(used.some(c=>Math.abs(c[0]-X)<66&&Math.abs(c[1]-Y)<19)) continue;
    used.push([X,Y]); out.push({x:X,y:Y,s:q.text,f:clamp(1.25-p[2]/46,0,1),odd:q.odd}); if(out.length>11) break; }
  return out.filter(l=>l.f>0.08); }
function placeLabels(){ const L=labelList(last), safe=hudRects(); let n=0;
  for(const l of L){ if(safe.some(r=>l.x>r[0]-34&&l.x<r[2]+34&&l.y>r[1]-10&&l.y<r[3]+10)) continue;
    let s=spans[n]; if(!s){ s=spans[n]=document.createElement('span'); labelBox.appendChild(s); } s.textContent=l.s; s.className=l.odd?'odd':''; s.style.transform='translate('+l.x.toFixed(1)+'px,'+l.y.toFixed(1)+'px) translate(-50%,-50%)'; s.style.opacity=l.f.toFixed(2); s.hidden=false; n++; }
  for(;n<spans.length;n++) spans[n].hidden=true; }
let hudCache=null, hudAt=0;
function hudRects(){ const now=performance.now(); if(hudCache&&now-hudAt<400) return hudCache; hudAt=now; const o=cv.getBoundingClientRect();
  const els=[...document.querySelectorAll('.hero .kicker,.hero h1,#sceneText,#sceneBar,#scenePanel')]; return hudCache=els.filter(e=>!e.hidden&&e.offsetWidth).map(e=>{ const r=e.getBoundingClientRect(); return [r.left-o.left,r.top-o.top+(e.id==='sceneBar'?26:0),r.right-o.left,r.bottom-o.top]; }); }

/* ---------- controls ---------- */
const inputs={};
const show={X:v=>String(Math.round(v)),t:v=>v.toFixed(2),w:v=>v.toFixed(2),water:v=>v<0.006?'none':v.toFixed(2),count:v=>String(v),lens:v=>v+'°',yaw:v=>Math.round(v)+'°',pitch:v=>Math.round(v)+'°'};
const txt=(k,v)=>show[k]?show[k](v):(+v).toFixed(2).replace(/0$/,'');
function changed(k){
  if(k==='zoom'||k==='t'||k==='strip') wantField();
  if(k==='X'||k==='w'||k==='off'){ wantLight(); chord(); }
  if(k==='u'){ if(P.u>0&&!D.pair) choosePair(); if(P.u===0){ D.pair=null; P.pairAt=0; } upField(); }
  busyNow(); sync(); save(); hudCache=null;
}
function buildPanel(){
  const box=$('sceneGroups');
  for(const [title,rows] of SPEC){
    const f=document.createElement('fieldset'), l=document.createElement('legend'); l.textContent=title; f.appendChild(l);
    for(const q of rows){ const [k,name]=q, lab=document.createElement('label'), n=document.createElement('span'); n.textContent=name; lab.appendChild(n);
      if(typeof q[2]==='object'){ const s=document.createElement('select'); s.id='sc_'+k; for(const v in q[2]){ const o=document.createElement('option'); o.value=v; o.textContent=q[2][v]; s.appendChild(o); }
        s.onchange=()=>{ P[k]=s.value; changed(k); }; lab.appendChild(s); inputs[k]={el:s}; }
      else { const out=document.createElement('output'), r=document.createElement('input'); r.type='range'; r.id='sc_'+k; const lg=q[5]==='log'; r.min=lg?0:q[2]; r.max=lg?1000:q[3]; r.step=lg?1:q[4]; r.oninput=()=>{ P[k]=lg?q[2]*Math.pow(q[3]/q[2],r.value/1000):+r.value; changed(k); };
        lab.appendChild(out); lab.appendChild(r); inputs[k]={el:r,out,log:lg?[q[2],q[3]]:null}; }
      f.appendChild(lab); }
    box.appendChild(f);
  }
}
const X0=Math.log(2), X1=Math.log(12000);
function sync(){
  for(const k in inputs){ const i=inputs[k]; i.el.value=i.log?Math.round(1000*Math.log(P[k]/i.log[0])/Math.log(i.log[1]/i.log[0])):P[k]; if(i.out) i.out.textContent=txt(k,P[k]); }
  $('scX').value=Math.round(1000*(Math.log(P.X)-X0)/(X1-X0)); $('scXOut').textContent='X = '+Math.round(P.X).toLocaleString('en');
  $('scU').value=P.u; $('scUOut').textContent=P.u===0?'the real zeros':P.u<0.5?'two zeros pushed together':P.u===0.5?'a double zero':'β = '+(0.5+0.4*(2*P.u-1)).toFixed(2)+' and '+(0.5-0.4*(2*P.u-1)).toFixed(2);
  $('scMove').checked=P.move; $('scLabels').checked=P.labels; $('scBox').checked=P.box; root.classList.toggle('imagined',P.u>0);
  document.querySelectorAll('#scPrimes button').forEach(b=>{ const p=+b.dataset.p; b.setAttribute('aria-pressed',String(!P.off.includes(p)&&p<=P.X)); b.disabled=p>P.X; });
  syncWalk(); tellText();
}
function syncWalk(){ if(document.activeElement!==$('scTn')) $('scTn').value=+P.t.toFixed(3); $('scT').value=Math.min(600,P.t); }
function tellText(){ root.classList.toggle('nolight',P.light<0.03); $('scForm').textContent=P.form==='abs'?'|ζ(s)|':P.form==='mirror'?'log |ζ(s)|, with the factor of the functional equation shared evenly between σ and 1 − σ,':'log |ζ(s)|'; const n=P.X<2.5?'the prime 2 alone':P.X<4?'the primes 2 and 3 alone':'the primes and their powers up to '+Math.round(P.X).toLocaleString('en'); $('scWho').textContent=P.off.length?n+', without '+P.off.join(', '):n; }
function setAll(o,keep){ const t=keep||{}; Object.assign(P,DEF,{off:[]},sanitise(o),t); D.pair=null; P.pairAt=0; if(P.u>0&&windowFits()) choosePair(); if(windowFits()) upField(); wantField(); wantLight(); chord(); if(Math.abs(cam.t-P.t)*P.zoom>90&&windowFits()) cam.t=P.t; busyNow(); sync(); save(); }
let stopNow='';
function buildStops(){ const box=$('sceneStops');
  for(const [id,name,o] of STOPS){ const b=document.createElement('button'); b.textContent=name; b.dataset.stop=id; b.onclick=()=>{ setAll(o); markStop(id); }; box.appendChild(b); }
  const s=document.createElement('button'); s.id='sceneSurprise'; s.textContent='Surprise me'; s.onclick=surprise; box.appendChild(s); }
function markStop(id){ stopNow=id; document.querySelectorAll('#sceneStops button').forEach(b=>b.classList.toggle('on',b.dataset.stop===id)); }
function surprise(){ const r=Math.random, one=a=>a[Math.floor(r()*a.length)], k=o=>one(Object.keys(o));
  const z=r()<0.6?1.2+r():2+r()*2, yaw=(r()<0.5?-1:1)*(14+r()*60);
  setAll({t:15+Math.pow(r(),1.6)*400,zoom:z,strip:3+r()*4,yaw,pitch:10+r()*32,dist:14+r()*14,lens:38+r()*28,form:r()<0.6?'log':k(FORMS),relief:1.4+r()*1.8,water:r()<0.25?0:Math.pow(r(),2)*1.4,stone:k(STONES),
    threads:one(['phase','phase','both','cross','level']),count:6+2*Math.floor(r()*10),tint:k(TINTS),ray:k(RAYS),hour:k(HOURS),haze:0.15+r()*0.45,X:r()<0.75?1000:Math.exp(X0+r()*5),radius:0.25+r()*0.4,tall:6+r()*14}); markStop(''); }
function nextZero(dir){ const z=D.zeros; let g=null; if(dir>0) g=z.find(x=>x>P.t+1e-3); else for(const x of z) if(x<P.t-1e-3) g=x; if(g!=null){ P.t=g; changed('t'); markStop(''); tellPoint(0.5,g,true); } }

/* the point under the pointer: read from the page's own zeta, not from the picture */
const tip=$('sceneTip');
function tellPoint(s,t,zero){
  let a; const idx=zero||Math.abs(s-0.5)<0.06?D.zeros.find(g=>Math.abs(g-t)<0.35/P.zoom):null;
  if(P.u>0) a='<b>imagined landscape</b> — two zeros have been moved by hand. ζ itself has them on the line.';
  else if(idx!=null) a='<b>zero</b> at s = ½ + '+idx.toFixed(6)+' i <span>distance to the next: '+(()=>{const i=D.zeros.indexOf(idx); return D.zeros[i+1]?(D.zeros[i+1]-idx).toFixed(4):'—';})()+'</span>';
  else { const z=RH.emzeta({re:s,im:t}); a='s = '+s.toFixed(3)+' + '+t.toFixed(3)+' i <span>|ζ(s)| = '+Math.hypot(z.re,z.im).toPrecision(4)+', phase '+(Math.atan2(z.im,z.re)*180/Math.PI).toFixed(0)+'°</span>'; }
  tip.innerHTML=a; tip.hidden=false;
}
const ptr=new Map(); let drag=null, pinch=0, hoverAt=0;
cv.addEventListener('pointerdown',e=>{ ptr.set(e.pointerId,[e.clientX,e.clientY]); if(e.pointerType!=='touch'||e.isPrimary) drag={x:e.clientX,y:e.clientY,far:0}; try{ cv.setPointerCapture(e.pointerId); }catch(_){ /* gone */ } cv.classList.add('byhand'); cv.focus({preventScroll:true}); });
cv.addEventListener('pointermove',e=>{
  if(ptr.has(e.pointerId)) ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===2){ const [a,b]=[...ptr.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]); if(pinch) P.dist=clamp(P.dist*pinch/d,3,70); pinch=d; if(drag) drag.far=99; changed('dist'); return; }
  if(drag&&ptr.size){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; drag.x=e.clientX; drag.y=e.clientY; drag.far+=Math.abs(dx)+Math.abs(dy); if(drag.far<4) return;
    P.yaw=((P.yaw-dx*0.28+540)%360)-180; P.pitch=clamp(P.pitch+dy*0.22,2,88); changed('yaw'); markStop(''); return; }
  const now=performance.now(); if(e.pointerType==='mouse'&&now-hoverAt>60){ hoverAt=now; const r=cv.getBoundingClientRect(), p=pick(e.clientX-r.left,e.clientY-r.top); if(p) tellPoint(p.s,p.t); else tip.hidden=true; }
});
const lift=e=>{ const had=ptr.delete(e.pointerId); pinch=0; if(had&&drag&&drag.far<6&&e.type==='pointerup'){ const r=cv.getBoundingClientRect(), p=pick(e.clientX-r.left,e.clientY-r.top); if(p){ const z=D.zeros.find(g=>Math.abs(g-p.t)<1.2/P.zoom&&Math.abs(p.s-0.5)*P.strip<1.4); if(z!=null){ P.t=z; changed('t'); markStop(''); tellPoint(0.5,z,true); } else tellPoint(p.s,p.t); } } if(!ptr.size) drag=null; };
cv.addEventListener('pointerup',lift); cv.addEventListener('pointercancel',lift); cv.addEventListener('pointerleave',()=>{ if(!ptr.size) tip.hidden=true; });
cv.addEventListener('wheel',e=>{ if(!e.ctrlKey&&!e.metaKey) return; e.preventDefault(); P.dist=clamp(P.dist*Math.exp(e.deltaY*0.004),3,70); changed('dist'); },{passive:false});
cv.addEventListener('blur',()=>cv.classList.remove('byhand'));
cv.addEventListener('keydown',e=>{ cv.classList.remove('byhand'); const k=e.key; let hit=true;
  if(k==='ArrowLeft') P.yaw-=4; else if(k==='ArrowRight') P.yaw+=4; else if(k==='ArrowUp') P.t=clamp(P.t+0.6/P.zoom,0,7200); else if(k==='ArrowDown') P.t=clamp(P.t-0.6/P.zoom,0,7200);
  else if(k==='+'||k==='=') P.dist=clamp(P.dist*0.92,3,70); else if(k==='-') P.dist=clamp(P.dist*1.08,3,70); else if(k==='n') return nextZero(1); else if(k==='p') return nextZero(-1); else hit=false;
  if(hit){ e.preventDefault(); P.yaw=((P.yaw+540)%360)-180; changed('t'); markStop(''); } });

/* ---------- the chord ---------- */
let audio=null;
function chord(){ if(!audio) return; const A=audio, tones=LAND.chordTones(RH,P.X,P.w*0.6,P.off,110,24), now=A.ctx.currentTime; $('sceneTones').textContent=tones.length+' tones';
  tones.forEach((q,i)=>{ let o=A.v[i]; if(!o){ const os=A.ctx.createOscillator(), g=A.ctx.createGain(); g.gain.value=0; os.connect(g).connect(A.out); os.start(); o=A.v[i]={os,g}; o.os.frequency.value=q.f; } o.os.frequency.setTargetAtTime(q.f,now,0.03); o.g.gain.setTargetAtTime(q.g,now,0.12); });
  for(let i=tones.length;i<A.v.length;i++) A.v[i].g.gain.setTargetAtTime(0,now,0.12); }
function chordOn(on){ const b=$('sceneChord');
  if(on&&!audio){ const C=window.AudioContext||window.webkitAudioContext; if(!C) return; try{ if(navigator.audioSession) navigator.audioSession.type='playback'; }catch(e){ /* not there */ }
    const ctx=new C(), out=ctx.createGain(), lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800; out.gain.value=0; out.gain.setTargetAtTime(0.16,ctx.currentTime,0.4); out.connect(lp).connect(ctx.destination); audio={ctx,out,v:[]}; chord(); }
  else if(!on&&audio){ const a=audio; audio=null; a.out.gain.setTargetAtTime(0,a.ctx.currentTime,0.08); setTimeout(()=>a.ctx.close(),500); $('sceneTones').textContent=''; }
  b.setAttribute('aria-pressed',String(!!audio)); b.textContent=audio?'Stop the chord':'Hear the chord'; }

/* ---------- picture, link, look ---------- */
function say(s){ const e=$('sceneSay'); e.textContent=s; clearTimeout(say.t); say.t=setTimeout(()=>{ e.textContent=''; },2600); }
function picture(W,H){
  const css=[W/2,H/2], old=[cv.width,cv.height]; forPicture=true; cv.width=W; cv.height=H; const ok=render(W,H,css[0],css[1]); const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'); if(ok) x.drawImage(cv,0,0);
  x.scale(2,2); x.font='13px ui-monospace,Menlo,Consolas,monospace'; x.textAlign='center'; x.textBaseline='middle'; x.shadowColor='#000'; x.shadowBlur=6;
  for(const l of labelList(last)){ x.globalAlpha=l.f; x.fillStyle=l.odd?'#ff9c8a':'#fff1cf'; x.fillText(l.s,l.x,l.y); }
  forPicture=false; cv.width=old[0]; cv.height=old[1]; dirty=true; drawNow(); return c; }
function savePicture(){ if(!gl||dead) return; picture(2560,1600).toBlob(b=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='zeta-landscape-t'+P.t.toFixed(0)+'.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); say('picture saved'); },'image/png'); }
function link(){ const s=shareText(), u=location.href.split(/[?#]/)[0]+(s?'?scene='+encodeURIComponent(s):''); const done=()=>say('link copied'), no=()=>{ window.prompt('Copy this link',u); };
  if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(u).then(done,no); else no(); return u; }
function setLook(v,quiet){
  look=v==='plain'||!gl||dead?'plain':'lit'; body.classList.toggle('lit',v!=='plain'); body.classList.toggle('plain',v==='plain'); body.classList.toggle('noscene',look==='plain'&&v!=='plain');
  hudCache=null;
  if(window.RSFIG) window.RSFIG.setLit(v!=='plain'); if(look==='plain') chordOn(false); wish=v; if(!quiet) save(); needs();
}
let wish='lit';
function toggleLook(){ const y=document.scrollingElement.scrollTop; setLook(wish==='plain'?'lit':'plain'); if(y<innerHeight) scrollTo({top:0,behavior:'instant'}); try{ localStorage.setItem(STORE,JSON.stringify({look:wish,p:P})); }catch(e){ /* no storage */ } }
document.addEventListener('keydown',e=>{ if(e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='range'&&e.target.type!=='checkbox') return;
  if(e.key==='v'||e.key==='V') toggleLook(); else if(e.key==='Escape'&&!$('scenePanel').hidden) panel(false); });
function panel(on){ $('scenePanel').hidden=!on; $('scenePanelBtn').setAttribute('aria-expanded',String(on)); root.classList.toggle('open',on); hudCache=null; busyNow(); }

buildPanel(); buildStops();
for(const p of PRIMES){ const b=document.createElement('button'); b.textContent=p; b.dataset.p=p; b.title='take the prime '+p+' and its powers out, or put them back'; b.onclick=()=>{ P.off=P.off.includes(p)?P.off.filter(x=>x!==p):P.off.concat(p).sort((a,c)=>a-c); changed('off'); }; $('scPrimes').appendChild(b); }
$('scX').oninput=e=>{ P.X=Math.max(2,Math.round(Math.exp(X0+(X1-X0)*e.target.value/1000))); changed('X'); };
$('scT').oninput=e=>{ P.t=+e.target.value; changed('t'); markStop(''); };
$('scTn').onchange=e=>{ const v=parseFloat(e.target.value); if(isFinite(v)) P.t=clamp(v,0,7200); e.target.value=P.t; changed('t'); markStop(''); };
$('scPrev').onclick=()=>nextZero(-1); $('scNext').onclick=()=>nextZero(1);
$('scU').oninput=e=>{ P.u=+e.target.value; changed('u'); };
$('scMove').onchange=e=>{ P.move=e.target.checked; changed('move'); }; $('scLabels').onchange=e=>{ P.labels=e.target.checked; changed('labels'); }; $('scBox').onchange=e=>{ P.box=e.target.checked; if(P.box&&P.t>100) { P.t=40; changed('t'); } changed('box'); };
if($('auditT')) $('auditT').addEventListener('input',needs);
$('scenePanelBtn').onclick=()=>panel($('scenePanel').hidden); $('scenePanelX').onclick=()=>panel(false);
$('sceneSave').onclick=savePicture; $('sceneLink').onclick=link; $('sceneChord').onclick=()=>chordOn(!audio); $('sceneReset').onclick=()=>{ setAll({}); markStop('first'); }; $('lookBtn').onclick=$('scenePlain').onclick=toggleLook;
const barH=()=>{ hudCache=null; root.style.setProperty('--bar',$('sceneBar').offsetHeight+'px'); needs(); };
new ResizeObserver(barH).observe($('sceneBar')); window.addEventListener('resize',barH);
new IntersectionObserver(e=>{ onScreen=e[0].isIntersecting; needs(); }).observe(cv);
cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); dead=true; setLook(wish,true); });
cv.addEventListener('webglcontextrestored',()=>{ dead=false; try{ initGL(); upField(); upLight(); setLook(wish,true); }catch(x){ dead=true; } });

if(gl) try{ initGL(); }catch(e){ console.warn('landscape: '+e.message); gl=null; }
const askLook=query.get('look'); setLook(askLook==='plain'||askLook==='lit'?askLook:storedLook==='plain'?'plain':'lit',true);
if(!Object.keys(readShare(shareText())).length) markStop('first');
sync(); if(gl){ wantField(); requestAnimationFrame(tick); }

window.RSLAND={P,D,cam,LAND,set(o){ Object.assign(P,sanitise(o)); if('off' in o) P.off=o.off; for(const k in o) changed(k); },stop(id){ document.querySelector('[data-stop="'+id+'"]').click(); },
  ready:()=>windowFits()&&!!D.light&&!lightBusy&&!D.busy&&(!D.light||D.light.t0===D.win.t0), step(s){ stepped=true; clock+=s||0; for(const k of ['yaw','pitch','dist','t']) cam[k]=P[k]; return drawNow(); }, run(){ stepped=false; }, zeroClock(){ clock=0; },
  scale:v=>{ if(v) scale=v; return scale; }, frames:()=>frames, err:()=>gl?gl.getError():-1, picture, pick, share:shareText, readShare, audio:()=>audio, worker:()=>!!worker, goTo(t){ setAll({t:Math.max(0,t),zoom:t>150?2.4:1.35}); markStop(''); root.scrollIntoView({behavior:'smooth'}); }, look:()=>[look,wish], view:()=>last, lose:()=>gl.getExtension('WEBGL_lose_context')};
})();
