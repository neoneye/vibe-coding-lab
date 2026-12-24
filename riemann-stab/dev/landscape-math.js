/* =====================================================================
   LANDSCAPE MATHS — the numbers under the picture at the top of the page.
   Runs without a browser: test.mjs takes this block out of the page.
   It needs RH (core.js) and changes nothing in it.
   Grid of zeta(s): the same Euler–Maclaurin formula as RH.emzeta, summed for
   a whole rectangle at once. Light: the right-hand side of Weil's explicit
   formula in the normalisation of Lab C, for many centres at once.
   ===================================================================== */
const LAND=(function(){
  const PI=Math.PI, TAU=2*Math.PI;

  // how many terms of the plain sum a height t needs, for 14 correction terms
  function termsFor(t,smin){ return Math.ceil(Math.abs(t)*0.34)+16+Math.ceil(Math.max(0,-(smin||0))*3); }

  // zeta on the rectangle sigmas x {t0+j*dt}; arrays are row-major, one row per t
  function zetaRect(RH,sigmas,t0,dt,rows,onRow){
    const S=sigmas.length, J=14;
    const re=new Float64Array(S*rows), im=new Float64Array(S*rows);
    const tMax=Math.max(Math.abs(t0),Math.abs(t0+dt*(rows-1)));
    let smin=Infinity; for(const s of sigmas) smin=Math.min(smin,s);
    const N=termsFor(tMax,smin), ln=new Float64Array(N+1);
    for(let n=1;n<=N;n++) ln[n]=Math.log(n);
    const pow=new Float64Array(S*(N+1));
    for(let n=1;n<=N;n++) for(let i=0;i<S;i++) pow[n*S+i]=Math.exp(-sigmas[i]*ln[n]);
    const coef=[0]; let f=1;
    for(let j=1;j<=J;j++){ f*=(2*j-1)*(2*j); coef.push(RH.BERNOULLI[2*j]/f); }
    const ar=new Float64Array(S), ai=new Float64Array(S);
    for(let r=0;r<rows;r++){
      const t=t0+dt*r;
      ar.fill(0); ai.fill(0);
      for(let n=1;n<N;n++){
        const c=Math.cos(t*ln[n]), s=-Math.sin(t*ln[n]), b=n*S;
        for(let i=0;i<S;i++){ const p=pow[b+i]; ar[i]+=p*c; ai[i]+=p*s; }
      }
      const cN=Math.cos(t*ln[N]), sN=-Math.sin(t*ln[N]);
      for(let i=0;i<S;i++){
        const sg=sigmas[i], p=pow[N*S+i], er=p*cN, ei=p*sN;       // N^{-s}
        // N^{1-s}/(s-1)
        const dr=sg-1, d2=Math.max(dr*dr+t*t,1e-12);
        let xr=ar[i]+N*(er*dr+ei*t)/d2+er/2, xi=ai[i]+N*(ei*dr-er*t)/d2+ei/2;
        // sum_j B_2j/(2j)! * s(s+1)...(s+2j-2) * N^{-s-2j+1}
        let pr=sg/N, pi=t/N, k=1;
        for(let j=1;j<=J;j++){
          if(j>1) for(let q=0;q<2;q++){ const u=(sg+k)/N, v=t/N, a=pr*u-pi*v; pi=pr*v+pi*u; pr=a; k++; }
          const g=coef[j]; xr+=g*(pr*er-pi*ei); xi+=g*(pr*ei+pi*er);
        }
        re[r*S+i]=xr; im[r*S+i]=xi;
      }
      if(onRow) onRow(r);
    }
    return {re,im,S,rows,N};
  }

  // Chebyshev nodes and the matrix that carries values at them to other points
  function chebNodes(a,b,K){ const x=[]; for(let k=0;k<K;k++) x.push((a+b)/2-(b-a)/2*Math.cos(PI*k/(K-1))); return x; }
  function chebMatrix(nodes,xs){
    const K=nodes.length, M=new Float64Array(xs.length*K);
    xs.forEach((x,i)=>{
      let den=0, hit=-1;
      for(let k=0;k<K;k++){ const d=x-nodes[k]; if(Math.abs(d)<1e-13){ hit=k; break; }
        const w=(k&1?-1:1)*(k===0||k===K-1?0.5:1)/d; M[i*K+k]=w; den+=w; }
      if(hit>=0){ for(let k=0;k<K;k++) M[i*K+k]=k===hit?1:0; }
      else for(let k=0;k<K;k++) M[i*K+k]/=den;
    });
    return M;
  }

  // the rectangle at full width: directly near the pole, through 32 nodes elsewhere
  function zetaField(RH,s0,s1,cols,t0,dt,rows){
    const xs=[]; for(let i=0;i<cols;i++) xs.push(s0+(s1-s0)*i/(cols-1));
    if(t0<24) return zetaRect(RH,xs,t0,dt,rows);
    const K=48, nodes=chebNodes(s0,s1,K), small=zetaRect(RH,nodes,t0,dt,rows), M=chebMatrix(nodes,xs);
    // the values grow a millionfold to the left: take that growth out, put it back after
    const c=0.75*Math.log(tau(t0+dt*rows/2)), wn=nodes.map(s=>Math.exp(c*(s-s1))), wx=xs.map(s=>Math.exp(-c*(s-s1)));
    for(let i=0;i<cols;i++) for(let k=0;k<K;k++) M[i*K+k]*=wn[k]*wx[i];
    const re=new Float64Array(cols*rows), im=new Float64Array(cols*rows);
    for(let r=0;r<rows;r++) for(let i=0;i<cols;i++){
      let a=0,b=0; for(let k=0;k<K;k++){ const m=M[i*K+k]; a+=m*small.re[r*K+k]; b+=m*small.im[r*K+k]; }
      re[r*cols+i]=a; im[r*cols+i]=b;
    }
    return {re,im,S:cols,rows,N:small.N};
  }

  // the size that zeta has left of the line: |chi(s)| is about tau^(1/2-sigma)
  function tau(t){ return Math.sqrt(t*t+44)/TAU; }
  function logA(sigma,t){ return Math.max(0,0.5-sigma)*Math.log(tau(t)); }
  // log|chi(s)| exactly: chi(s) = pi^(s-1/2) Gamma((1-s)/2)/Gamma(s/2)
  function logChi(RH,sigma,t){
    const a=RH.logGamma({re:(1-sigma)/2,im:-t/2}).re, b=RH.logGamma({re:sigma/2,im:t/2}).re;
    return (sigma-0.5)*Math.log(PI)+a-b;
  }

  // RGBA rows for the graphics card: zeta/A and zeta'/A (zeta' by differences along t)
  function packField(F,s0,s1,t0,dt){
    const {re,im,S,rows}=F, out=new Float32Array(S*rows*4);
    const D=(a,r,i)=>{ // five points inside, one-sided at the two ends
      const g=q=>a[Math.max(0,Math.min(rows-1,q))*S+i];
      if(r>=2&&r<rows-2) return (g(r-2)-8*g(r-1)+8*g(r+1)-g(r+2))/(12*dt);
      const lo=Math.max(0,r-1), hi=Math.min(rows-1,r+1); return (g(hi)-g(lo))/((hi-lo)*dt);
    };
    for(let r=0;r<rows;r++){ const t=t0+dt*r;
      for(let i=0;i<S;i++){ const s=s0+(s1-s0)*i/(S-1), A=Math.exp(-logA(s,t)), k=(r*S+i)*4;
        const dr=D(re,r,i), di=D(im,r,i);           // d/dt zeta = i zeta'  =>  zeta' = -i d/dt
        out[k]=re[r*S+i]*A; out[k+1]=im[r*S+i]*A; out[k+2]=di*A; out[k+3]=-dr*A;
      } }
    return out;
  }

  // Two neighbouring zeros on the line, moved: u in [0,1/2] brings them together,
  // u in [1/2,1] sends them off the line as a mirrored pair, at most to beta = 0.9.
  function movedPair(ga,gb,u){
    const m=(ga+gb)/2, h=(gb-ga)/2;
    if(u<=0.5){ const d=h*(1-2*u); return [{re:0.5,im:m-d},{re:0.5,im:m+d}]; }
    const b=0.4*(2*u-1); return [{re:0.5-b,im:m},{re:0.5+b,im:m}];
  }
  // multiplies the packed field by (s-r1)(s-r2)/((s-ra)(s-rb)): an invented function
  function applyPair(pack,S,rows,s0,s1,t0,dt,ga,gb,u){
    const out=new Float32Array(pack); if(!(u>0)) return out;
    const Q=movedPair(ga,gb,u), P=[{re:0.5,im:ga},{re:0.5,im:gb}];
    for(let r=0;r<rows;r++){ const t=t0+dt*r;
      for(let i=0;i<S;i++){ const s=s0+(s1-s0)*i/(S-1), k=(r*S+i)*4;
        let fr=1,fi=0,lr=0,li=0;
        const mul=(a,b)=>{ const x=fr*a-fi*b; fi=fr*b+fi*a; fr=x; };
        for(const q of Q){ const a=s-q.re,b=t-q.im,d=Math.max(a*a+b*b,1e-10); mul(a,b); lr+=a/d; li-=b/d; }
        for(const q of P){ const a=s-q.re,b=t-q.im,d=Math.max(a*a+b*b,1e-10); mul(a/d,-b/d); lr-=a/d; li+=b/d; }
        const zr=pack[k],zi=pack[k+1],wr=pack[k+2]+zr*lr-zi*li,wi=pack[k+3]+zr*li+zi*lr;
        out[k]=zr*fr-zi*fi; out[k+1]=zr*fi+zi*fr; out[k+2]=wr*fr-wi*fi; out[k+3]=wr*fi+wi*fr;
      } }
    return out;
  }

  // sign changes of Z along the middle column, sharpened with the engine of Lab A
  function zerosFrom(RH,t0,dt,rows,lineRe,lineIm){
    const Z=new Float64Array(rows), z=[];
    for(let r=0;r<rows;r++){ const th=RH.theta(t0+dt*r); Z[r]=Math.cos(th)*lineRe[r]-Math.sin(th)*lineIm[r]; }
    for(let r=1;r<rows;r++) if(Z[r-1]*Z[r]<0&&t0+dt*r>1){
      let a=t0+dt*(r-1), b=t0+dt*r, fa=Z[r-1], fb=Z[r], x=a;
      for(let k=0;k<12;k++){ x=b-fb*(b-a)/(fb-fa); const f=RH.bigZ(x); if(Math.abs(f)<1e-11) break;
        if(f*fa<0){ b=x; fb=f; if(k&1) fa/=2; } else { a=x; fa=f; if(k&1) fb/=2; } }
      z.push(x);
    }
    return {zeros:z,Z};
  }

  // Half the right-hand side of Lab C's formula at the centres t0+j*dt:
  // poles + gamma factor - primes. An isolated zero gives a bump of height 1.
  // Only prime powers up to X count, and none of a prime in `off`.
  function primeLight(RH,w,X,t0,dt,rows,off){
    const out=new Float64Array(rows), skip=new Set(off||[]);
    const lam=RH.sieveLambda(Math.max(2,Math.floor(X))), us=[], cs=[];
    for(let n=2;n<lam.length;n++) if(lam[n]>0&&!skip.has(Math.round(Math.exp(lam[n])))){
      const u=Math.log(n); us.push(u); cs.push(lam[n]/Math.sqrt(n)*(w/Math.sqrt(PI))*Math.exp(-w*w*u*u/4)); }
    const cos=new Float64Array(us.length), sin=new Float64Array(us.length), cd=us.map(u=>Math.cos(u*dt)), sd=us.map(u=>Math.sin(u*dt));
    // the gamma factor on a grid of its own, then Gaussian quadrature
    const h=Math.min(0.1,w/6), R=Math.ceil(5*w/h), m0=Math.floor(t0/h)-R-2, mN=Math.ceil((t0+dt*rows)/h)+R+2;
    const mu=new Float64Array(mN-m0+1); for(let k=0;k<mu.length;k++) mu[k]=RH.muArch(Math.abs((m0+k)*h));
    for(let r=0;r<rows;r++){
      const t=t0+dt*r;
      if(r%256===0) for(let k=0;k<us.length;k++){ cos[k]=Math.cos(us[k]*t); sin[k]=Math.sin(us[k]*t); }
      let p=0;
      for(let k=0;k<us.length;k++){ p+=cs[k]*cos[k]; const c=cos[k]*cd[k]-sin[k]*sd[k]; sin[k]=sin[k]*cd[k]+cos[k]*sd[k]; cos[k]=c; }
      let a=0; const c0=Math.round(t/h);
      for(let q=c0-R;q<=c0+R;q++){ const d=(q*h-t)/w; a+=Math.exp(-d*d)*mu[q-m0]; }
      out[r]=0.5*RH.polesCenter(t,w)+a*h-p;
    }
    return out;
  }

  // widths of the blurred copies of the light, in samples: 0, then a doubling every two steps
  const LAYERS=20;
  function blurWidth(k){ return k===0?0:Math.pow(2,(k-1)/2); }
  function blurLayers(v){
    const n=v.length, out=new Float32Array(LAYERS*n);
    for(let r=0;r<n;r++) out[r*LAYERS]=v[r];
    for(let k=1;k<LAYERS;k++){
      const b=blurWidth(k), st=Math.max(1,Math.floor(b/4)), R=Math.ceil(3*b/st), ws=[]; let sum=0;
      for(let q=-R;q<=R;q++){ const x=q*st/b, g=Math.exp(-x*x/2); ws.push(g); sum+=g; }
      const step=Math.max(1,Math.floor(b/8)), tmp=[];
      for(let r=0;r<n+step;r+=step){ let a=0; for(let q=-R;q<=R;q++) a+=ws[q+R]*v[Math.max(0,Math.min(n-1,r+q*st))]; tmp.push(a/sum); }
      for(let r=0;r<n;r++){ const x=r/step, i=Math.floor(x), f=x-i; out[r*LAYERS+k]=tmp[i]*(1-f)+tmp[Math.min(tmp.length-1,i+1)]*f; }
    }
    return out;
  }

  // the tones of the chord: prime power n sounds log n / log 2 times the lowest tone
  function chordTones(RH,X,w,off,base,max){
    const lam=RH.sieveLambda(Math.max(2,Math.floor(X))), skip=new Set(off||[]), a=[];
    for(let n=2;n<lam.length;n++) if(lam[n]>0&&!skip.has(Math.round(Math.exp(lam[n])))){
      const u=Math.log(n); a.push({n,f:base*u/Math.LN2,g:lam[n]/Math.sqrt(n)*Math.exp(-w*w*u*u/4)}); }
    a.sort((p,q)=>q.g-p.g); a.length=Math.min(a.length,max||24);
    const s=a.reduce((p,q)=>p+q.g,0)||1; a.forEach(q=>q.g/=s); return a.sort((p,q)=>p.n-q.n);
  }

  // height of the ground, as the picture draws it: k = 0 log|zeta|, 1 the same with
  // the mirror factor shared evenly, 2 |zeta| itself; deep and high ends are bent flat
  function bend(h,deep,high){ return h<0?-deep*(1-Math.exp(h/deep)):high*(1-Math.exp(-h/high)); }

  return {termsFor,zetaRect,zetaField,chebNodes,chebMatrix,tau,logA,logChi,packField,movedPair,applyPair,zerosFrom,
          primeLight,LAYERS,blurWidth,blurLayers,chordTones,bend};
})();
if(typeof window!=='undefined') window.LAND=LAND;
