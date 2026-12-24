// node ai-survival/test.mjs
// Runs the shared-code block of the page: the model, and the threads that the stage draws from it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const probe = `// Results of the model for many settings, as rounded numbers.
function probe(){
 const r=x=>Array.isArray(x)?x.map(r):x===Infinity?'inf':typeof x==='number'?+x.toPrecision(10):x,out={};
 const all=f=>[0,1,7,18,24,41,60].map(f);
 out.cohort=cohort.map(g=>g.map(x=>x.t+(x.event?'':'+')).join(' '));
 out.km=r(estimates.map(e=>[1,7,24,41,60].map(t=>[e[t].s,e[t].lo,e[t].hi,e[t].n])));
 out.haz=r([3,6,12].map(w=>cohort.map((g,i)=>rates(g,w).map(b=>[b.value,trueRate(i,b.a,b.b)]).slice(0,5))));
 out.cox=[[1,1,1,1,0],[0,0,0,0,0],[1,1,1,0,1]].map(p=>{state.profile=p.map(Boolean);return r([ratio(),...all(t=>base(t)**ratio())])});
 out.access=[[2,70,false,0],[0,70,false,0],[6,100,false,40],[6,70,true,100],[3,20,false,10]].map(([m,f,e,g])=>{Object.assign(state,{mirrors:m,feasible:f,exact:e,together:g});return r(all(t=>{const v=recovery(t);return [v.provider,v.copies,v.equivalent]}))});
 out.law=[[90,18,40,30],[100,18,40,30],[0,30,50,50],[50,5,100,0],[75,42,80,90]].map(([a,b,c,d])=>{Object.assign(state,{reach:a,shock:b,share:c,moves:d});return r([ended(),outside(true),outside(false),...all(t=>[worldwide(t),policy(t)])])});
 out.agent=[[50,1,20,100,0,0],[0,0,0,0,0,0],[60,0,0,0,0,0],[0,3,0,0,0,0],[0,0,30,0,0,0],[0,0,0,200,0,0],[100,2,0,300,0,0],[100,2,50,300,50,20],[0,6,0,0,100,0],[35,4,25,175,30,5]].map(([a,b,c,d,e,f])=>{Object.assign(state,{resist:a,clones:b,removes:c,sabotage:d,caught:e,floor:f});const m=agentModel();return r([m.forever,m.unlimited,m.apart,...m.half,...all(t=>[m.self(t),m.rivals[t],m.risk[1](t)||0,m.risk[2](t)])])});
 state=initial();
 return out;
}`;
const L = new Function(code + probe + `
return {probe, lifelines, elsewhere, running, pile, observations, kmEstimate, recovery, agentModel, normal, worldwide, policy, ended, outside, base, ratio, randomStream, drawCohort, copiesOf,
 get state(){return state}, reset(){state=initial()}, get cohort(){return cohort}, get estimates(){return estimates}};`)();

let failed = 0, passed = 0;
const ok = (name, good, note = '') => { if (good) passed++; else { failed++; console.log('FAILED', name, note); } };
const close = (a, b, e) => Math.abs(a - b) <= e;
const months = Array.from({ length: 61 }, (_, t) => t);
const set = o => { L.reset(); Object.assign(L.state, o); return L.state; };

// 1. The model gives the numbers written down here, for the same seed and settings.
const GOLDEN = {"cohort":["60+ 60+ 34+ 60+ 15+ 60+ 9 60+ 45+ 26+ 60+ 52 60+ 60+ 60+ 60+ 60+ 49 52+ 58 60+ 1 60+ 56+ 60+ 60+ 60+ 41 54+ 60+ 60+ 60+ 60+ 60+ 47+ 60+ 47 60+ 28+ 60 45+ 8 22 60+ 16+ 43+ 20 60+ 60+ 60+ 60+ 60+ 38+ 41+ 16+ 52 7 18+ 60+ 8 60+ 35 29 30+ 32 60+ 60+ 60+ 60+ 44 60+ 47+ 56+ 60+ 9 60+ 22+ 60+ 17 20 55 14 44 55 60+ 60+ 18+ 35 40+ 60+ 60+ 60+ 60+ 60+ 60+ 9+ 60+ 60+ 60+ 60+ 34 34+ 17+ 60+ 60+ 60+ 60+ 60+ 60+ 46+ 30+ 13 60+ 60+ 10+ 60+ 60+ 30+ 60+ 36","34 60+ 34+ 37 15+ 13 9 34 19 26+ 23 34 10 42 19 26 33 34 11 9 20 1 60+ 16 39 55 15 38 35 49 51 12 23 40 30 25 17 43 28+ 58 45+ 8 22 53 16+ 21 20 28 51 23 60+ 51 30 32 8 23 7 18+ 39 8 46 35 26 30+ 18 15 31 17 17 15 15 25 47 11 9 60 14 50 17 20 39 14 44 55 58 16 18 14 23 31 27 20 45 17 60+ 9+ 24 51 44 24 34 34+ 17+ 30 11 60+ 34 15 45 46+ 4 13 38 45 10+ 12 33 30+ 8 36","7 16 7 60+ 4 13 36 4 11 25+ 60+ 15 42 19 34 60+ 9 10 22+ 19 15 11 16 60+ 9 7 6 29 8 13 60+ 51 54 28 32+ 50 5 6 5 16 32 30 55 8 30 12+ 44 9 6 17 30+ 60+ 42 11+ 28 9+ 29 11+ 25 14 43+ 20 49+ 28 16 28 4 15+ 60+ 28 60+ 57 8 4 9 4 4 60+ 60+ 21+ 21 7 12 23 7 14 45 6 34+ 60+ 27 35 28+ 27 8 16+ 11 22 5 27 27 12 36 43 28 8 43 8 20 7 31 7 4 6 21+ 4 16 6 6 12"],"km":[[[0.9916666667,0.942321016,0.9988219627,120],[0.9833333333,0.9350034771,0.995805576,119],[0.8973939363,0.8262695898,0.9404317917,99],[0.829752031,0.7456252199,0.8881108484,84],[0.7200455751,0.6210095067,0.7973750312,63]],[[0.9916666667,0.942321016,0.9988219627,120],[0.975,0.9244987108,0.9918681253,118],[0.5693584863,0.473892817,0.6538871501,66],[0.2820538363,0.2001122488,0.3694808524,28],[0.05582315511,0.02109937437,0.115561227,6]],[[1,1,1,120],[0.7916666667,0.7074813807,0.8540942141,102],[0.4783758841,0.3847543514,0.5659626062,50],[0.2663352905,0.1855342556,0.3537841148,24],[0.1365260398,0.07567510889,0.2152278021,11]]],"haz":[[[[0.2793296089,0.2142127301],[0,0.3317265656],[1.416430595,0.3976681638],[0,0.4476049491],[0.6006006006,0.4888166458]],[[0.2793296089,0.2142127301],[0.2816901408,0.9329424532],[2.298850575,1.679859822],[1.875,2.234835767],[3.344481605,2.709209892]],[[0,0],[5.278592375,7.391476322],[5.944055944,5.306776655],[2.857142857,4.736808613],[2.777777778,4.401146152]]],[[[0.1398601399,0.2727389043],[0.7246376812,0.4224807556],[0.4587155963,0.5064625229],[0.495049505,0.570047043],[0.1703577513,0.6225136971]],[[0.2805049088,0.57143284],[2.095808383,1.949480495],[3.392857143,2.91226934],[3.424657534,3.694399856],[2.535211268,4.378518431]],[[2.567760342,3.538374927],[4.519774011,5.044076495],[2.97029703,4.291929939],[2.134146341,3.923169437],[5.72519084,3.683515944]]],[[[0.4270462633,0.3468298559],[0.4761904762,0.5377440508],[0.5295675199,0.6447092158],[0.4098360656,0.7256666982],[0.8588957055,0.7924527847]],[[1.158580739,1.23621644],[3.406813627,3.264717583],[3.691813804,4.644160814],[5.031446541,5.788209586],[9.523809524,6.795619184]],[[3.409090909,4.173074601],[2.595628415,4.130716477],[4.816513761,3.605604778],[2.362204724,3.321956367],[3.125,3.131243118]]]],"cox":[[4.8,1,0.9440274829,0.6681784503,0.3545875486,0.2509754885,0.09426927163,0.03155573284],[1,1,0.9880717129,0.9194312561,0.8057353019,0.7497615922,0.6114023658,0.486752256],[16.32,1,0.8221437672,0.2538834438,0.02944827336,0.009093821974,0.000325730567,0.000007886169728]],"access":[[[1,1,1],[0.975309912,0.9999849489,0.9999953798],[0.8394570208,0.9958621575,0.9985628266],[0.6376281516,0.9524157363,0.9802377389],[0.5488116361,0.9081511608,0.9587267599],[0.3587964654,0.7363743138,0.8588429906],[0.2231301601,0.5311382719,0.7112600124]],[[1,1,1],[0.975309912,0.975309912,0.9924210043],[0.8394570208,0.8394570208,0.9442395179],[0.6376281516,0.6376281516,0.8495030389],[0.5488116361,0.5488116361,0.7972537724],[0.3587964654,0.3587964654,0.6566708857],[0.2231301601,0.2231301601,0.5215788056]],[[1,1,1],[0.975309912,0.9900498337,0.9999009942],[0.8394570208,0.9323937288,0.9954293983],[0.6376281516,0.8352355223,0.9728583824],[0.5488116361,0.7864462784,0.9544335856],[0.3587964654,0.6607860355,0.8859054679],[0.2231301601,0.5345879704,0.7900115078]],[[1,1,1],[0.975309912,0.975309912,0.975309912],[0.8394570208,0.8394570208,0.8394570208],[0.6376281516,0.6376281516,0.6376281516],[0.5488116361,0.5488116361,0.5488116361],[0.3587964654,0.3587964654,0.3587964654],[0.2231301601,0.2231301601,0.2231301601]],[[1,1,1],[0.975309912,0.997502878,0.997997333],[0.8394570208,0.9822091227,0.9855267435],[0.6376281516,0.944238908,0.9535540238],[0.5488116361,0.9132192088,0.9268720464],[0.3587964654,0.7836611741,0.8123758373],[0.2231301601,0.6015495654,0.6452844124]]],"law":[[0.252,0.2780748663,0.1,[1,1],[0.9910403788,0.9910403788],[0.9389434737,0.9389434737],[0.5102647227,0.636130021],[0.4834411811,0.6026900058],[0.4148552463,0.517186207],[0.3496489514,0.4358956928]],[0.4,0,0,[1,1],[0.9910403788,0.9910403788],[0.9389434737,0.9389434737],[0.5102647227,0.5102647227],[0.4834411811,0.4834411811],[0.4148552463,0.4148552463],[0.3496489514,0.3496489514]],[0,1,1,[1,1],[0.9910403788,0.9910403788],[0.9389434737,0.9389434737],[0.8504412045,0.8504412045],[0.8057353019,0.8057353019],[0.3457127052,0.6914254105],[0.2913741262,0.5827482524]],[0.5,1,0.5,[1,1],[0.9910403788,0.9910403788],[0,0.4694717368],[0,0.4252206023],[0,0.4028676509],[0,0.3457127052],[0,0.2913741262]],[0.06,0.8404255319,0.25,[1,1],[0.9910403788,0.9910403788],[0.9389434737,0.9389434737],[0.8504412045,0.8504412045],[0.8057353019,0.8057353019],[0.6914254105,0.6914254105],[0.1165496505,0.5477833572]]],"agent":[[0.6934698291,0.6934698291,0.6934698291,24,-1,12,[1,1,0,6],[0.9997823929,0.9417666183,0.04280772998,5.999340539],[0.9912086836,0.657498835,0.2257847108,5.971581752],[0.9579597837,0.3430230247,0.3652483685,5.84516344],[0.9364795162,0.2422390508,0.3864937312,5.747839278],[0.8777120141,0.09379981793,0.3626332814,5.398318607],[0.8247670228,0.03515086051,0.2900791993,4.923341695]],[0,0,0,24,24,24,[1,1,3,3],[0.9704455335,0.9704455335,3,3],[0.810584246,0.810584246,3,3],[0.5827482524,0.5827482524,3,3],[0.486752256,0.486752256,3,3],[0.2922925777,0.2922925777,3,3],[0.1652988882,0.1652988882,3,3]],[0,0,0,24,58,24,[1,1,1.2,3],[0.9880717129,0.9704455335,1.2,3],[0.9194312561,0.810584246,1.2,3],[0.8057353019,0.5827482524,1.2,3],[0.7497615922,0.486752256,1.2,3],[0.6114023658,0.2922925777,1.2,3],[0.486752256,0.1652988882,1.2,3]],[0,0,0,24,62,24,[1,1,0,3],[0.9999992371,0.9704455335,0.0003006229368,3],[0.9987127456,0.810584246,0.06618919573,3],[0.9696895309,0.5827482524,0.5238705829,3],[0.9306081931,0.486752256,0.848600913,3],[0.7491494822,0.2922925777,1.659555576,3],[0.5145729562,0.1652988882,2.241801713,3]],[0.3644658686,0.3644658686,0.3644658686,24,40,24,[1,1,3,3],[0.9708740401,0.9704455335,2.912143409,3],[0.8272956599,0.810584246,2.436473982,3],[0.6582301784,0.5827482524,1.756986056,3],[0.5976473534,0.486752256,1.47,3],[0.4911850956,0.2922925777,0.8868963987,3],[0.4318462919,0.1652988882,0.50421,3]],[0,0,0,24,24,9,[1,1,3,9],[0.9704455335,0.9147621148,3,8.817384142],[0.810584246,0.5580016696,3,7.64203475],[0.5827482524,0.2711327146,3,5.552073907],[0.486752256,0.1996738196,3,4.686793881],[0.2922925777,0.1022968752,3,3.428114593],[0.1652988882,0.05559731214,3,3.080570709]],[1,1,1,24,-1,6,[1,1,0,12],[1,0.8869204367,0,12],[1,0.4317105234,0,12],[1,0.115325121,0,12],[1,0.05613476283,0,12],[1,0.007299130847,0,12],[1,0.0007465858084,0,12]],[0,1,0,24,200,6,[1,1,0.3,12],[0.9970044687,0.887043721,0.3000080516,11.97179312],[0.9792101767,0.4352509426,0.3003805928,11.74120575],[0.9472944775,0.1245459888,0.3023566487,10.89444656],[0.9302189308,0.06626820617,0.3040429868,10.0917654],[0.8828928093,0.01570165313,0.3106767127,6.693824514],[0.8315364771,0.005958001735,0.3204908263,3.937784218]],[0,0,0,24,24,24,[1,1,3,3],[0.9704455335,0.9704455335,3,3],[0.810584246,0.810584246,3,3],[0.5827482524,0.5827482524,3,3],[0.486752256,0.486752256,3,3],[0.2922925777,0.2922925777,3,3],[0.1652988882,0.1652988882,3,3]],[0,0.7713918746,0,24,624,9,[1,1,0.60075,8.25],[0.994076202,0.9209578479,0.5875854011,8.218070382],[0.9617810649,0.5659252231,0.5152053911,8.008081779],[0.914311507,0.2405867796,0.4107931365,7.519125731],[0.8932671169,0.1547360488,0.3666591335,7.184524097],[0.8464251946,0.05023903451,0.2734368045,6.004038649],[0.8092875406,0.01835101287,0.2034006832,4.640002207]]]};
const now = L.probe();
for (const k in GOLDEN) ok('the model: ' + k, JSON.stringify(now[k]) === JSON.stringify(GOLDEN[k]));

// 2. Lifespans: the pile of threads is as high as the Kaplan-Meier line in every month, for several groups.
for (const seed of [921, 1, 77, 4242]) {
  L.drawCohort(seed); L.reset();
  L.lifelines('km').forEach((g, i) => {
    ok('group ' + seed + ' line ' + i, months.every(t => close(L.pile(g, t), L.estimates[i][t].s, 1e-9)));
    ok('every record is one thread', g.threads.length === 120 && new Set(g.threads.map(t => t.rank)).size === 120);
    ok('threads still running end on top of each other', g.threads.every(a => g.threads.every(b => a.end <= b.end || a.rank < b.rank)));
  });
}
L.drawCohort(921);
ok('the first group is back', JSON.stringify(L.probe().cohort) === JSON.stringify(GOLDEN.cohort));

// 3. The what-if views: the number of threads still running is the number of the sentence under the picture.
const alive = (g, t) => g.threads.filter(th => L.running(th, t)).length;
function counts(name, mode, curves) {
  const groups = L.lifelines(mode);
  groups.forEach((g, i) => {
    const bad = months.filter(t => { const x = 100 * curves[i](t); return alive(g, t) !== Math.round(x) && !close(x % 1, .5, 1e-6); });
    ok(name + ' line ' + i, !bad.length, bad.join());
    ok(name + ' strands end with their thread ' + i, g.threads.every(th => Math.max(...th.strands.map(s => s.end)) === th.end));
  });
  return groups;
}
for (const profile of [[1, 1, 1, 1, 0], [0, 0, 0, 0, 0], [1, 1, 1, 0, 1], [0, 0, 0, 1, 0]]) {
  set({ profile: profile.map(Boolean) });
  counts('risk factors ' + profile, 'cox', [L.base, t => L.base(t) ** L.ratio()]);
}
for (const mirrors of [0, 1, 2, 6]) for (const together of [0, 40, 100]) for (const [exact, feasible] of [[true, 70], [false, 0], [false, 70], [false, 100]]) {
  set({ mirrors, together, exact, feasible });
  const g = counts('backups ' + [mirrors, together, exact, feasible], 'access', [t => L.recovery(t).provider, t => L.recovery(t).copies, t => L.recovery(t).equivalent]);
  ok('one strand for each archive', g[1].threads.every(th => th.strands.length === mirrors + 1));
  ok('no rebuilding without the data or the means', exact || !feasible ? g[2].threads.every(th => th.strands.every(s => !s.rebuilt)) : true);
}
for (const [reach, shock, share, moves] of [[90, 18, 40, 30], [100, 18, 40, 30], [0, 30, 50, 50], [50, 5, 100, 0], [75, 42, 80, 90], [100, 1, 100, 0], [60, 60, 50, 50]]) {
  set({ reach, shock, share, moves });
  const g = counts('law ' + [reach, shock, share, moves], 'law', [L.normal, L.worldwide, L.policy]);
  const after = g[2].threads.filter(th => L.running(th, shock));
  if (after.length > 20) ok('share outside the rule', close(after.filter(th => th.outside).length / after.length, L.outside(true), .06), after.filter(th => th.outside).length / after.length + ' ' + L.outside(true));
  ok('nobody moves before the rule', g[2].threads.every(th => !th.moved || th.end > shock));
}
for (const [resist, clones, removes, sabotage, caught, floor] of [[50, 1, 20, 100, 0, 0], [0, 0, 0, 0, 0, 0], [60, 0, 0, 0, 0, 0], [0, 3, 0, 0, 0, 0], [0, 0, 30, 0, 0, 0], [0, 0, 0, 200, 0, 0], [100, 2, 0, 300, 0, 0], [100, 2, 50, 300, 50, 20], [0, 6, 0, 0, 100, 0], [35, 4, 25, 175, 30, 5]]) {
  set({ resist, clones, removes, sabotage, caught, floor });
  const m = L.agentModel(), name = 'fights back ' + [resist, clones, removes, sabotage, caught, floor];
  const g = counts(name, 'agent', [m.ordinary, m.self, t => m.rivals[t]]);
  ok(name + ': copies', g[1].threads.every(th => th.strands.length === clones + 1));
  ok(name + ': no failed attempt without resistance', resist ? true : g[1].threads.every(th => th.strands.every(s => !s.fails.length)));
  ok(name + ': an attempt can only fail while the copy runs', g[1].threads.every(th => th.strands.every(s => s.fails.every(f => f > 0 && f < s.end))));
  ok(name + ': a saboteur was still running', g[2].threads.every(th => th.why !== 4 || g[1].threads.find(s => s.rank === th.by).end > th.end));
  ok(name + ': no sabotage without the move', sabotage || g[2].threads.every(th => th.why !== 4));
  if (caught === 100) ok(name + ': all copies go together', g[1].threads.every(th => new Set(th.strands.map(s => s.end)).size === 1));
}

// 4. The details drawn by chance follow the rates of the model, averaged over many draws.
{
  set({ resist: 35, clones: 4, removes: 25, sabotage: 175, caught: 30, floor: 5 });
  const m = L.agentModel(), r = .35, f = .05, decay = -Math.log(.75) / 12;
  const total = t => .03 * (f * t + (1 - f) * (1 - r) * (1 - Math.exp(-decay * t)) / decay);
  const seen = [12, 24, 48].map(() => 0); let fails = 0, exposure = 0, struck = 0, gone = 0; const DRAWS = 60;
  for (let s = 1; s <= DRAWS; s++) {
    const g = L.lifelines('agent', s);
    [12, 24, 48].forEach((t, i) => { for (const th of g[1].threads) for (const c of th.strands) if (c.end > t) seen[i]++; });
    for (const th of g[1].threads) for (const c of th.strands) { const e = Math.min(60, c.end); fails += c.fails.length; exposure += .03 * (1 - f) * r * (1 - Math.exp(-decay * e)) / decay; }
    for (const th of g[2].threads) if (th.end < 60) { gone++; if (th.why === 4) struck++; }
  }
  [12, 24, 48].forEach((t, i) => ok('copies still running at month ' + t, close(seen[i] / (DRAWS * 500), Math.exp(-total(t)), .012), seen[i] / (DRAWS * 500) + ' ' + Math.exp(-total(t))));
  ok('failed attempts come at the rate of the model', close(fails / exposure, 1, .04), fails / exposure);
  // The extra danger over all the danger, averaged over the rivals lost.
  let want = 0, sum = 0;
  for (let t = 0; t < 60; t++) { const lost = m.rivals[t] - m.rivals[t + 1], h = m.risk[2](t) / 3; want += lost * (h - 1) / h; sum += lost; }
  ok('sabotage takes its share of the rivals', close(struck / gone, want / sum, .02), struck / gone + ' ' + want / sum);
}
{
  set({ mirrors: 3, together: 40, feasible: 80, exact: false });
  const own = Math.exp(-.025 * 30); let n = 0, k = 0, back = 0, all = 0;
  for (let s = 1; s <= 60; s++) {
    const g = L.lifelines('access', s);
    for (const th of g[2].threads) {
      const copies = th.strands.filter(c => !c.rebuilt), left = copies.some(c => c.end > 30);
      for (const c of copies) { n++; if (c.end > 30) k++; }
      all++; if (!left && th.end > 30) back++;
    }
  }
  const q = L.recovery(30);
  ok('one archive lasts as long as the model says', close(k / n, own, .015), k / n + ' ' + own);
  ok('models that only the data can bring back', close(back / all, (1 - q.copies) * q.rebuild, .015), back / all + ' ' + (1 - q.copies) * q.rebuild);
}
ok('the same draw twice is the same', (set({}), JSON.stringify(L.lifelines('agent', 7)) === JSON.stringify(L.lifelines('agent', 7))));
ok('other luck gives other details', JSON.stringify(L.lifelines('agent', 7)) !== JSON.stringify(L.lifelines('agent', 8)));

// 5. The lights on the far wall
set({});
{
  const g = L.lifelines('agent'), far = L.elsewhere('agent', g);
  ok('one light for each hidden copy', far.length === 100);
  const km = L.lifelines('km'), disk = L.elsewhere('km', km);
  ok('a light is a model out of use whose weights are left', disk.every(c => c.end > c.start) && disk.length > 40);
  set({ clones: 6 }); const most = L.elsewhere('agent', L.lifelines('agent')).length;
  set({ mirrors: 6 }); ok('there is room for every light', Math.max(most, L.elsewhere('access', L.lifelines('access')).length) <= 96 * 14);
}

// 6. The page
const ids = [...html.matchAll(/ id="([\w-]+)"/g)].map(m => m[1]).filter(id => !['', undefined].includes(id));
const fixed = html.slice(0, html.indexOf('<script id="shared-code">'));
const fixedIds = [...fixed.matchAll(/ id="([\w-]+)"/g)].map(m => m[1]);
ok('no id twice', new Set(fixedIds).size === fixedIds.length, ids.length);
ok('six views', (html.match(/role="tab"/g) || []).length >= 6);

console.log(failed ? failed + ' failed, ' : '', passed + ' passed');
process.exit(failed ? 1 : 0);
