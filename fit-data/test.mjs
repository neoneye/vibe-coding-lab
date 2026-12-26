import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const source = html.split('<script id="shared-code">')[1].split("</script>")[0];
const { parseCSV, serialize, models, guideEntries, fit, score, crossValidate, compute, rankBy, exampleRows, logAxis, nearestCurve } =
  Function(source + "\nreturn {parseCSV,serialize,models,guideEntries,fit,score,crossValidate,compute,rankBy,exampleRows,logAxis,nearestCurve}")();

const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<tol, a+" differs from "+b);
const sample = (fn,n=41) => Array.from({length:n},(_,i)=>({x:i/4+1,y:fn(i/4+1)}));

test("CSV accepts optional headers, comments, escaped quotes, CRLF and scientific notation",()=>{
  const text='\uFEFFx coordinate,y coordinate,comment\r\n\r\n1,-.2,"A, ""B"""\r\n2,1.3e+2,"two\r\nlines"\r\n3,0';
  const data=parseCSV(text);
  assert.deepEqual(data,[
    {x:1,y:-.2,comment:'A, "B"'},{x:2,y:130,comment:"two\nlines"},{x:3,y:0,comment:""}
  ]);
  assert.deepEqual(parseCSV(serialize(data)),data);
  for(const d of [",",";","\t"]) assert.equal(parseCSV('"1"'+d+'"3"\n2'+d+'4')[1].y,4);
});

test("CSV rejects malformed files and never silently drops bad data rows",()=>{
  for(const text of ["","1,4\n1,6","1,2\n2,4\n3,","1,4\n2,a","1,2\n2,3,a,b",'1,3\n2,3,"a',"1,1e500\n3,1","x,y\n1,2\n3,4\na,b"]) {
    assert.throws(()=>parseCSV(text));
  }
});

test("each method has a guide and a different comparison method",()=>{
  const ids=models.map(m=>m[0]);
  for(const id of ids) {
    const entry=guideEntries[id];
    assert.ok(ids.includes(entry.compare) && entry.compare!==id);
    for(const field of ["use","how","pro","con"]) assert.ok(entry[field].trim().length>0);
  }
});

test("ternary scores have three levels and are outside the binary model's domain",()=>{
  const data=exampleRows("ternary");
  assert.deepEqual([...new Set(data.map(r=>r.y))].sort(),[0,1,2]);
  assert.throws(()=>fit(data,"binomial"),/outcomes/);
  assert.ok(Number.isFinite(crossValidate(data,"linear")));
  assert.equal(logAxis(data),null);
});

test("skewed bell has three gaps on log x, with a broader right side",()=>{
  const data=exampleRows("skew"), axis=logAxis(data,"x");
  assert.deepEqual(parseCSV(serialize(data)),data);
  assert.ok(data.every(r=>r.x>0 && r.y>0));
  const gaps=data.slice(1).map((r,i)=>Math.log10(r.x/data[i].x));
  assert.ok(gaps.every(d=>d>0));
  assert.equal(gaps.filter(d=>d>0.2).length,3);
  const peak=data.reduce((a,b)=>a.y>b.y?a:b);
  const above=data.filter(r=>r.y>10);
  assert.ok(above.at(-1).x/peak.x>peak.x/above[0].x);
  assert.deepEqual(axis.labels,[0.1,1,10,100]);
  near(axis.position(1)-axis.position(0.1),axis.position(100)-axis.position(10));
  near(axis.sample(0),0.1);
  near(axis.sample(1/3),1);
  near(axis.sample(1),100);
  assert.equal(logAxis(exampleRows("trend"),"x"),null);
});

test("scattered examples retain uneven spacing and support the default fits",()=>{
  for(const id of ["trend","clusters","sparse","rates"]) {
    const data=exampleRows(id);
    const gaps=data.slice(1).map((r,i)=>r.x-data[i].x);
    assert.ok(Math.min(...gaps)>0 && Math.max(...gaps)>5*Math.min(...gaps));
    assert.deepEqual(parseCSV(serialize(data)),data);
    for(const model of models.filter(m=>["linear","cubic","logistic","exp"].includes(m[0]))) {
      const result=compute(data,model);
      assert.ok(Number.isFinite(result.rmse) && Number.isFinite(result.cv));
    }
  }
  assert.ok(crossValidate(exampleRows("rates"),"binomial")<0.1);
});

test("exponential and logarithmic examples have separated high and low clusters",()=>{
  for(const id of ["expRise","expFall","logRise","logFall"]) {
    const data=exampleRows(id);
    const method=id.startsWith("exp")?"exp":"log";
    assert.deepEqual(parseCSV(serialize(data)),data);
    const first=data.slice(0,8), last=data.slice(-8);
    const [low,high]=id.endsWith("Rise")?[first,last]:[last,first];
    assert.ok(Math.max(...low.map(r=>r.y))*(method==="exp"?300:4)<Math.min(...high.map(r=>r.y)));
    const model=compute(data,models.find(m=>m[0]===method));
    assert.ok(model.r2>0.99 && model.cv<crossValidate(data,"linear"));
  }
});

test("log y uses equal spacing per decade and handles small or invalid ranges",()=>{
  const {labels,position}=logAxis(exampleRows("expRise"));
  assert.deepEqual(labels,[1,10,100,1000]);
  near(position(10)-position(1),position(1000)-position(100));
  assert.ok(position(-1)<0 && position(0)<0);
  assert.equal(logAxis(exampleRows("binary")),null);
  assert.equal(logAxis(exampleRows("waves")),null);
  const flat=logAxis(sample(()=>0.25));
  near(flat.position(0.25),0.5);
  assert.ok(flat.labels.length>=2);
});

test("curve picking follows the closest visible segment between samples",()=>{
  const flat={r:"flat",path:[[0,50],[100,50]]};
  const steep={r:"steep",path:[[49,0],[50,50],[50,50],[51,100]]};
  const lines=[flat,steep];
  assert.equal(nearestCurve(lines,25,53,7),"flat");
  assert.equal(nearestCurve(lines,54,78,7),"steep");
  assert.equal(nearestCurve(lines,50,50,7),"steep");
  assert.equal(nearestCurve(lines,56,51,7),"flat");
  assert.equal(nearestCurve(lines,30,61,7),null);
  assert.equal(nearestCurve(lines,110,50,7),null);
  assert.equal(nearestCurve([flat],54,78,7),null);
  assert.equal(nearestCurve([],50,50,7),null);
});

test("polynomials reproduce known coefficients on shifted coordinates",()=>{
  for(const [id,,,,degree] of models.filter(m=>m[4])) {
    const fn=x=>1-2*x+0.4*x**degree;
    const data=sample(fn).map(r=>({...r,x:r.x+1e9}));
    const model=fit(data,id);
    for(const x of [1,2.125,7.625,11]) near(model.fn(x+1e9),fn(x),1e-8);
  }
  assert.throws(()=>fit(sample(x=>x,3),"cubic"),/distinct/);
});

test("Taylor matches a cubic exactly and downweights distant outliers",()=>{
  const data=sample(x=>4+x*x*x);
  near(fit(data,"taylor").fn(6),220);
  data[0].y+=500;
  assert.ok(Math.abs(fit(data,"taylor").fn(6)-220)<Math.abs(fit(data,"cubic").fn(6)-220));
});

test("nonlinear methods recover synthetic parameters through predicted values",()=>{
  for(const [id,fn] of [
    ["exp",x=>4*Math.exp(-0.4*x)],
    ["log",x=>3+2*Math.log(x)],
    ["power",x=>2*x**1.25],
    ["gauss",x=>2+7*Math.exp(-0.5*((x-4.8)/1.2)**2)],
    ["logistic",x=>8-5/(1+Math.exp(-(x-6.75)*1.3))]
  ]) {
    const data=sample(fn), result=fit(data,id);
    for(const x of [1.1,3.8,5.25,8.2,10.9]) near(result.fn(x),fn(x),1e-5);
    assert.ok(crossValidate(data,id)<1e-5);
  }
  for(const id of ["log","power"]) assert.throws(()=>fit(exampleRows("growth"),id),/positive/);
});

test("logistic regression accepts proportions and finite separated binary samples",()=>{
  const fn=x=>1/(1+Math.exp(6-x));
  const result=fit(sample(fn),"binomial");
  near(result.fn(4),fn(4),1e-5);
  const split=fit(sample(x=>Number(x>6)),"binomial");
  assert.ok(split.fn(7)>.99 && split.fn(5)<.01);
  assert.throws(()=>fit(sample(x=>x),"binomial"),/outcomes/);
});

test("natural boundary conditions, interpolation, and interior cross-validation",()=>{
  const data=parseCSV("0,0\n1,1\n2,0");
  near(fit(data,"spline").fn(0.5),0.6875);
  near(fit(data,"segments").fn(0.5),0.5);
  for(const id of ["segments","spline"]) {
    assert.equal(score(data,fit(data,id).fn).rmse,0);
    near(crossValidate(data,id),1);
    assert.throws(()=>fit([data[0],...data],id),/unique/);
  }
  const repeated=parseCSV("0,0\n1,1\n1,3\n2,0");
  near(crossValidate(repeated,"linear"),Math.sqrt(5));
  assert.equal(crossValidate(data.slice(1),"linear"),null);
});

test("metrics use raw errors, preserve ties, and sort unavailable scores last",()=>{
  const stats=score(parseCSV("0,1\n1,3"),()=>1);
  assert.deepEqual(stats,{mae:1,rmse:Math.sqrt(2),r2:-1,max:2});
  assert.equal(score(sample(()=>0.1),()=>0.1).r2,null);
  const inputs=[{r2:null},{r2:.2},{r2:.9},{r2:.9}];
  assert.deepEqual(rankBy(inputs,"r2").map(r=>r.place),[1,1,3,null]);
  const data=exampleRows("growth");
  const results=models.filter(m=>["logistic","linear","cubic","exp"].includes(m[0])).map(m=>compute(data,m));
  assert.equal(rankBy(results,"rmse")[0].id,"logistic");
  assert.equal(rankBy(results,"cv")[0].id,"logistic");
});
