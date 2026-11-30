  // -------- tops after the owner's reference photos: two V-neck halters, a crossed halter, a wrap-front tee, a halter
  // with wide bands, and a bralette with a lace back

  // The angle of a point x out from the middle of the front (or back) at height q; x may be negative, across the middle.
  const angAt = (shell, q, x, back = false) => (x < 0 ? -1 : 1) * angOut(shell, q, Math.abs(x), back);
  // A neck band or tie of a halter: from the top of a panel (th0, q0) up over the slope between shoulder and neck and
  // round to the nape. It lies flat on the body all the way, so a wide one turns with the surface under it.
  // high: how far up the neck it sits (cm). over: how far the panel it starts on stands off the body. knot: it goes on into a knot at the nape with a loop and an end this long.
  function neckBand(body, shell, side, th0, q0, spec, knot, high = 0, over = 0) {
    const y = body.y, H = PI / 2, S = (th, q) => shell(side * th, q), A = S(th0, q0 - 0.7), qa = lerp(y.shoulder, y.neck, 0.86) + high * 0.8, B = S(1.2, qa), keys = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10, q = lerp(A[1], B[1], u); keys.push([angOut(shell, q, Math.abs(lerp(A[0], B[0], u)), false), q]); }   // straight as seen from in front
    keys.push([1.62, lerp(qa, y.neck + high, 0.4)], [2.1, lerp(qa, y.neck + high, 0.75)], [2.6, y.neck - 0.5 + high], [PI, y.neck - 0.6 + high]);
    const nrm = (th, q) => { const a = S(th - 0.12, q), b = S(th + 0.12, q), c = S(th, q - 1.4), d = S(th, q + 1.4), n = norm(cross(sub(b, a), sub(d, c))); return n[0] * S(th, q)[0] + n[2] * S(th, q)[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
    let pts = keys.map(([th, q]) => { const n = nrm(th, q), P = S(th, q); return { P, n }; });
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1].P, pts[i].P));
    let path = [], nn = []; for (let i = 0; i <= 60; i++) { const d = cum[cum.length - 1] * i / 60; let k = 1; while (k < pts.length - 1 && cum[k] < d) k++; const t = clamp((d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1), 0, 1); const n = SF.vec.lerp3(pts[k - 1].n, pts[k].n, t), l = lerp(0.2 + over, 0.6, smooth(0.5, 3.5 + 2 * over, d)); path.push(SF.vec.lerp3(pts[k - 1].P, pts[k].P, t).map((x, c) => x + n[c] * l)); nn.push(n); }   // close on the panel where it starts
    const ease = (L, m) => { for (let n = 0; n < m; n++) L = L.map((p, i) => i === 0 || i === 60 ? p : [0, 1, 2].map(c => 0.25 * L[i - 1][c] + 0.5 * p[c] + 0.25 * L[i + 1][c])); return L; };
    path = ease(path, 10); nn = ease(nn, 24).map(norm);
    const base = path.slice(), N = path[60], zN = N[2];
    path = path.slice(); if (knot) path.push([N[0] + side * 2.4, N[1] + 1.2, zN - 1], [N[0] + side * 4.6, N[1] + 0.4, zN - 1.2], [N[0] + side * 2.4, N[1] - 0.8, zN - 1.2], [N[0] + side * 0.3, N[1] - 0.3, zN - 1.4], [N[0] + side * 1.2, N[1] - knot * 0.45, zN - 1.1], [N[0] + side * 1.8, N[1] - knot, zN - 0.9]);
    const out = P => { if (knot && P[2] < zN - 0.5) return [0, 0, -1]; let b = 0, d = 1e9; for (let i = 0; i <= 60; i++) { const e = dist(P, base[i]); if (e < d) { d = e; b = i; } } return nn[b]; };
    return { ribbon: true, nv: 110, small: true, path, out, ...spec };
  }
  // A cloth that lies in folds: wave(θ, q) is how far it stands off the body (cm), square to the surface. (Pushed straight
  // out from the body's middle instead, the folds under the bust slid along the surface there and broke into zigzags.)
  const folded = (tc, wave) => ({ ...tc, f0: tc.f0 || tc.f, f: (th, q) => {
    const P = tc.f(th, q), r = wave(th, q); if (Math.abs(r) < 1e-3) return P;
    let n = norm(cross(sub(tc.f(th + 0.03, q), tc.f(th - 0.03, q)), sub(tc.f(th, q + 0.4), tc.f(th, q - 0.4)))); if (n[0] * P[0] + n[2] * P[2] < 0) n = n.map(x => -x);
    return [P[0] + n[0] * r, P[1] + n[1] * r, P[2] + n[2] * r];
  } });
  // Where a point lies between the two side edges of a panel, 0 at the inner and 1 at the outer one: folds that are drawn
  // along lines of equal share fan out with the panel. The edges are looked up in a table of heights.
  function shareIn(aIn, aOut, qa, qb) { const N = 60, T = []; for (let i = 0; i <= N; i++) { const q = lerp(qa, qb, i / N); T.push([aIn(q), aOut(q)]); } return (a, q) => { const f = clamp((q - qa) / (qb - qa), 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i, lo = lerp(T[i][0], T[i + 1][0], t), hi = lerp(T[i][1], T[i + 1][1], t); return clamp((a - lo) / Math.max(0.02, hi - lo), 0, 1); }; }
  const bothSides = f => ['L', 'R'].flatMap(f);

  // Halter top with a deep V: two cups that meet at the centre of a fitted band and run up into ties behind the neck.
  // o.bind: the neck and armhole edges have an elasticated binding, the seam under the cups dips under each breast and
  // rises to a point in the middle, and the ties are narrow. Without it the cups are gathered, above and below.
  function vhalter(body, fit, o = {}) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), tc = torsoChart(shell), bt = body.bustTh, wide = q => shell(H, q)[0], K = body.M.chest / 92;
    const yS = y.under - 0.6, rise = o.bind ? 3.4 : 1.4, seam = a => yS + rise * Math.pow(Math.max(0, 1 - Math.abs(a) / bt), o.bind ? 1.25 : 1.5) + (o.bind ? 0.6 : 0.8) * smooth(bt, H, Math.abs(a));
    const yHem = Math.min(yS - 3, y.waist + fit.crop), q0 = seam(0), yT = y.neck - 4.6, yU = lerp(seam(H), y.armpit - 2, 0.62), w = (o.bind ? 2.3 : 5.4) * K, xc = (o.bind ? 7 : 7.2) * K;
    const tq = q => frac(q, q0, yT), xI = q => Math.max(0, (xc - w / 2) * Math.pow(tq(q), lerp(1, 0.4, fit.round / 100))), xO = q => lerp(wide(yU), xc + w / 2, Math.pow(frac(q, yU, yT), o.bind ? 0.66 : 0.74));
    const A = (x, q) => angAt(shell, q, x), inn = s => { const q = lerp(q0, yT, Math.pow(s, 1.25)); return [A(xI(q), q), q]; };
    const out = stretches([[0.8 * (yU - seam(H)), s => [H, lerp(seam(H), yU, s)]], [yT - yU, s => { const q = lerp(yU, yT, s); return [s <= 0 ? H : A(xO(q), q), q]; }]], 60);
    // gathers: fine folds that fan up from the seam and, in the plain cup, down from the gathered top as well
    const part = o.bind ? null : shareIn(q => A(xI(q), q), q => q <= yU ? H : A(xO(q), q), q0, yT);
    const cup = o.bind ? tc : folded(tc, (th, q) => { if (Math.cos(th) < 0) return 0; const u = part(Math.abs(th), q); return Math.sin(TAU * 13 * u) * (0.24 * smooth(0, 0.2, u) * smooth(0.98, 0.75, u) * smooth(yS + 6, yS + 0.4, q) + 0.16 * smooth(y.bust + 3, yT, q)); });
    const pieces = [], pair = (id, name, d) => { for (const s of ['L', 'R']) pieces.push({ ...place(s, false, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    pair('cup', 'Cup', { chart: cup, nu: o.bind ? 24 : 78, nv: 60, inn, out: out.f, B: s => [H * s, seam(H * s)], T: lin(inn(1), out.f(1)), edges: { in: ['in', 0, 1], side: ['out', 0, out.at[1]], arm: ['out', out.at[1], 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    // the band; worn, the smooth one lies in a few flat creases towards the sides
    const crease = o.bind ? tc : folded(tc, (th, q) => 0.16 * smooth(0.5, 1.35, Math.min(Math.abs(th), Math.abs(Math.abs(th) - PI))) * Math.sin(q * 2.9 + 1.2 * Math.sin(th * 3)) * smooth(yHem, yHem + 1.5, q) * smooth(yS, yS - 1.5, q));
    pieces.push({ id: 'frontBand', name: 'Front band', chart: crease, grain: 0, nu: 48, nv: 18, B: lin([-H, yHem], [H, yHem]), T: s => { const a = lerp(-H, H, s); return [a, seam(a)]; }, L: lin([-H, yHem], [-H, seam(H)]), R: lin([H, yHem], [H, seam(H)]), segs: { sideR: ['L', 0, 1], sideL: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const back = th => yU - 1.2 * Math.pow(Math.abs(Math.cos(th)), 1.5);
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 40, nv: 20, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, back), L: lin([H, yHem], [H, yU]), R: lin([3 * H, yHem], [3 * H, yU]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) pieces.push(neckBand(body, shell, sgn, A(xc, yT), yT, { id: 'tie' + s, name: `Neck tie, ${sn}`, width: o.bind ? 1.8 : 4, ...(o.bind ? {} : { widthAt: t => lerp(w, 2, smooth(0.02, 0.34, t)) }) }, o.bind ? 9 : 13));
    const ops = [
      ...(o.bind ? [] : [{ name: 'Gather the cups', machine: 'lock', seam: 'superimposed', lay: true, bring: ['cupL', 'cupR'], stitch: bothSides(s => [{ e: `cup${s}.low`, in: 0.45 }, { e: `cup${s}.top`, in: 0.4 }]), note: 'A row of long stitches along the bottom and the top of each cup is drawn up. Below, that makes the room for the bust; above, it gathers the wide top into the narrow tie.' }]),
      { name: 'Sew the cups to the front band', machine: 'overlock4', seam: 'superimposed', bring: ['cupL', 'cupR', 'frontBand'], ...(o.bind ? {} : { gather: true }), joins: [J('cupL.low+cupR.low', 'frontBand.top', 0.5)], note: o.bind ? 'The two cups meet at the point in the middle. The seam dips under each breast, and that curve, together with the stretch of the knit, shapes the top without darts.' : 'The gathered cups are set side by side along the top of the band, meeting in the middle at the bottom of the V.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', bring: ['back'], joins: bothSides(s => [J(`frontBand.side${s}+cup${s}.side`, `back.side${s}`, 0.4)]), note: 'From the hem up past the end of the under-bust seam to the armhole, in one pass on the four-thread overlock.' },
    ];
    if (o.bind) {
      const bound = [], joins = [], ruched = { cloth: 'crinkle', print: 'solid' }, bind = (id, name, f, inward, to) => { pieces.push(bindAlong(tc, f, inward, { id, name, fab: ruched }, 1)); bound.push(id); joins.push(J(id + '.edge', to, 0.8)); };
      for (const [sg, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
        bind('bindV' + s, `Neck binding, ${sn}`, u => { const c = inn(u); return [sg * c[0], c[1]]; }, -sg, `cup${s}.in`);
        bind('bindA' + s, `Armhole binding, ${sn}`, u => { const c = out.f(lerp(out.at[1], 1, u)); return [sg * c[0], c[1]]; }, sg, `cup${s}.arm`);
      }
      bind('bindB', 'Binding, top of the back', u => { const th = lerp(H, 3 * H, u); return [th, back(th)]; }, -1, 'back.top');
      ops.push({ name: 'Bind the neck, the armholes and the back', machine: 'cover', seam: 'hem', bring: bound, joins, stitch: bound.map(b => ({ e: b + '.sewn', in: 0.14 })), note: 'A strip of the cloth is folded over elastic and stretched as it is sewn on. When it is let go it draws up in the little puckers that can be seen along the edges.' });
      ops.push({ name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['frontBand.hem', 'back.hem'].map(e => ({ e, in: 1.4, rows: 2 })), note: 'A single turned hem, coverstitched.' });
    } else ops.push({ name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: [...bothSides(s => [{ e: `cup${s}.in`, in: 0.5 }, { e: `cup${s}.arm`, in: 0.5 }]), { e: 'back.top', in: 0.6 }, { e: 'frontBand.hem', in: 0.7 }, { e: 'back.hem', in: 0.7 }], note: 'The V, the armholes, the bare back and the hem are turned under with narrow elastic in the fold.' });
    ops.push({ name: 'Attach the neck ties', machine: 'bartack', seam: 'bartack', caught: ['cupL.top', 'cupR.top'], bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.02], ['tieR', 0.5, 0.02]], note: o.bind ? 'The top of each cup is caught in a narrow tie, and the wearer knots the two behind the neck.' : 'The gathered top of each cup goes into a wide tie that narrows as it passes the neck. The two are knotted at the nape.' });
    return { pieces, trims: [], ops };
  }

  // Halter top whose two halves cross: each starts under one breast, crosses the middle of the chest and goes up the
  // other side of the neck. Below the crossing a keyhole stays open. The band under it is ruched along the side seams.
  function crosstop(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), tc = torsoChart(shell), wide = q => shell(H, q)[0], K = body.M.chest / 92;
    const yS = y.under - 0.4, yHem = Math.min(yS - 4, y.waist + fit.crop), yT = y.neck - 3.6, yU = lerp(yS, y.armpit - 2.5, 0.55), xc = 6 * K, w = 5 * K, x0 = fit.key / 2;
    const A = (x, q) => angAt(shell, q, x), turn = t => lerp(t, 1 - Math.pow(1 - t, 1.5), 0.6), xI = q => lerp(x0, -xc - w / 2, turn(frac(q, yS, yT))), xO = q => lerp(wide(yU), -xc + w / 2, turn(frac(q, yU, yT)));   /* towards the top they turn upwards, beside the neck */
    const inn = fnq(q => A(xI(q), q), yS, yT), out = stretches([[0.7 * (yU - yS), s => [H, lerp(yS, yU, s)]], [yT - yU, s => { const q = lerp(yU, yT, s); return [s <= 0 ? H : A(xO(q), q), q]; }]], 60);
    const part = shareIn(q => A(xI(q), q), q => q <= yU ? H : A(xO(q), q), yS, yT), foldsOf = sg => (th, q) => { if (Math.cos(th) < 0) return 0; const u = part(sg * th, q), t = frac(q, yS, yT); return Math.sin(TAU * 8 * u) * smooth(0, 0.12, u) * smooth(1, 0.85, u) * (0.1 * smooth(yS + 6, yS, q) + 0.2 * smooth(0.4, 0.95, t)); };   // it is gathered a little into the band, and drawn into lengthwise folds towards the neck
    const pieces = [];
    for (const [s, sn, layer] of [['L', 'left', 0.2], ['R', 'right', 1.2]]) pieces.push({ ...place(s, false, { chart: folded(tc, foldsOf(s === 'L' ? 1 : -1)), nu: 56, nv: 60, layer, inn, out: out.f, B: lin([A(x0, yS), yS], [H, yS]), T: lin(inn(1), out.f(1)), edges: { in: ['in', 0, 1], side: ['out', 0, out.at[1]], arm: ['out', out.at[1], 1], low: ['B', 0, 1], top: ['T', 0, 1] } }), id: 'cross' + s, name: `Crossing front, ${sn}` });
    // ruching: level folds, deep at the side seam and dying out towards the middle
    const ruche = folded(tc, (th, q) => { const d = Math.min(Math.abs(Math.abs(th) - H), Math.abs(th - 3 * H)); return 0.34 * Math.sin(q * 2.5 + 1.6 * Math.sin(2 * th)) * (0.18 + 0.82 * Math.exp(-Math.pow(d / 0.5, 2))) * smooth(yHem, yHem + 1.2, q) * smooth(yS, yS - 1, q); });
    pieces.push({ id: 'frontBand', name: 'Front band', chart: ruche, grain: 0, nu: 48, nv: 40, B: lin([-H, yHem], [H, yHem]), T: lin([-H, yS], [H, yS]), L: lin([-H, yHem], [-H, yS]), R: lin([H, yHem], [H, yS]), segs: { sideR: ['L', 0, 1], sideL: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const back = th => yU - 2 * Math.pow(Math.abs(Math.cos(th)), 1.3);
    pieces.push({ id: 'back', name: 'Back band', chart: ruche, grain: PI, nu: 48, nv: 44, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, back), L: lin([H, yHem], [H, yU]), R: lin([3 * H, yHem], [3 * H, yU]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) pieces.push(neckBand(body, shell, -sgn, A(xc, yT), yT, { id: 'neck' + s, name: `Neck band, from the ${sn}`, width: w * 0.92, widthAt: t => lerp(w, 3.2, smooth(0.04, 0.5, t)) }, 0, 0.8, sgn > 0 ? 0.3 : 1.35));
    const ops = [
      { name: 'Cross the fronts and baste them to the band', machine: 'overlock4', seam: 'superimposed', gather: true, bring: ['crossL', 'crossR', 'frontBand'], joins: [J('crossL.low', 'frontBand.top', 1.6), J('crossR.low', 'frontBand.top', 1.6)], caught: ['frontBand.top'], note: 'Each front is gathered a little and set along its own half of the band. Between the two the edge of the band is left free: that is the bottom of the keyhole.' },
      { name: 'Side seams, ruched', machine: 'overlock4', seam: 'superimposed', gather: true, bring: ['back'], joins: bothSides(s => [J(`frontBand.side${s}+cross${s}.side`, `back.side${s}`, 0.5)]), note: 'The band is cut a good deal longer than it is worn. Elastic stretched along each side seam as it is sewn draws the extra length up into level folds, which run out towards the middle.' },
      { name: 'Hem the edges', machine: 'cover', seam: 'hem', stitch: [...bothSides(s => [{ e: `cross${s}.in`, in: 0.4 }, { e: `cross${s}.arm`, in: 0.4 }]), { e: 'back.top', in: 0.5 }, { e: 'frontBand.hem', in: 0.6 }, { e: 'back.hem', in: 0.6 }], note: 'Every edge is turned once and stitched narrow, so the cloth can fall softly.' },
      { name: 'Join the neck bands at the nape', machine: 'bartack', seam: 'bartack', caught: ['crossL.top', 'crossR.top'], bring: ['neckL', 'neckR'], stitch: [{ p: 'neckL', uv: [[0.06, 0.99], [0.94, 0.99]] }, { p: 'neckR', uv: [[0.06, 0.99], [0.94, 0.99]] }], note: 'The fronts simply carry on as folded bands, up each side of the neck. They are sewn to each other at the nape; there is nothing to tie, and the top goes on over the head.' },
    ];
    return { pieces, trims: [], ops };
  }

  // Close-fitting short-sleeved top with a wrap front: the right front crosses over the left below a wide, deep
  // neckline. A yoke comes over the shoulder to the front.
  function wraptee(body, fit) {
    const y = body.y, H = PI / 2, full = swimChart(body, false), soft = swimChart(body, true), yHem = Math.min(y.under - 5, y.waist + fit.crop), yU = y.armpit - 3.5, yS = y.shoulder + 0.6;
    // the sleeves need the fuller shoulder; from there the top closes in on the body towards the neck
    const yC = yS + 1, near = (a, b) => (th, q) => q <= yS ? a(th, q) : SF.vec.lerp3(a(th, q), b(th, q), smooth(yS, yC, q)), shell = near(full.shell, soft.shell), tc = { ...full.chart, f: near(full.chart.f, soft.chart.f), f0: full.chart.f0 ? near(full.chart.f0, soft.chart.f0) : undefined }, wide = q => shell(H, q)[0], sc = sleeveScoop(body, shell, 0.4, yU, yS);
    const xN = lerp(wide(y.neck), wide(yS), 0.42); let qN = yS; { let lo = yS, hi = y.neck + 0.2; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (wide(m) > xN) lo = m; else hi = m; } qN = (lo + hi) / 2; }   // where the neckline meets the shoulder line
    const qX = y.under + fit.cross, pw = 2.9, xV = q => q >= qX ? xN * (1 - Math.pow((qN - q) / (qN - qX), pw)) : -(qX - q) * xN * pw / (qN - qX), aV = q => q >= qN - 1e-6 ? H : angAt(shell, q, xV(q)), aE = q => H - sc(q);   // almost straight down past the bust, then in to the middle and on across it
    const qY = yS - fit.yoke, half = (id, name, s, layer, top) => ({ ...place(s, false, { chart: tc, nu: 24, nv: 70, layer, inn: fnq(aV, yHem, qY), out: fnq(aE, yHem, qY), B: lin([aV(yHem), yHem], [H, yHem]), T: lin([aV(qY), qY], [aE(qY), qY]), edges: { neck: ['in', 0, 1], side: ['out', 0, frac(yU, yHem, qY)], arm: ['out', frac(yU, yHem, qY), 1], hem: ['B', 0, 1], top: ['T', 0, 1] } }), id, name });
    const pieces = [half('frontL', 'Front, left', 'L', 0), half('frontR', 'Front, right', 'R', 0.8)];
    for (const [s, sn] of [['L', 'left'], ['R', 'right']]) pieces.push({ ...place(s, false, { chart: tc, nu: 14, nv: armRows(frac(yS, qY, qN), 20, 34), inn: fnq(aV, qY, qN), out: fnq(aE, qY, qN), B: lin([aV(qY), qY], [aE(qY), qY]), T: lin([H, qN], [H, qN]), edges: { neck: ['in', 0, 1], arm: ['out', 0, frac(yS, qY, qN)], sh: ['out', frac(yS, qY, qN), 1], low: ['B', 0, 1] } }), id: 'yoke' + s, name: `Shoulder yoke, ${sn}` });
    const rows = armRows(frac(yS, yHem, qN), 56, 74), fr = (a, b) => [frac(a, yHem, qN), frac(b, yHem, qN)], sB = fnq(q => H + sc(q), yHem, qN), sg = (e, s) => ({ ['side' + s]: [e, ...fr(yHem, yU)], ['arm' + s]: [e, ...fr(yU, yS)], ['sh' + s]: [e, ...fr(yS, qN)] });
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 30, nv: rows, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, th => qN - 3.2 * Math.pow(Math.abs(Math.cos(th)), 1.2)), L: sB, R: mir(sB, PI), segs: { ...sg('L', 'L'), ...sg('R', 'R'), hem: ['B', 0, 1], neck: ['T', 0, 1] } });
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d), tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = clamp(fit.sleeve, tU + 3, body.armLen - 1);
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(2.4, 0.8, smooth(1, 14, t)), rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2), hole = closeHole(shell, sc, yU, yS, sgn);
      pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: ac, grain: 0, nu: 44, nv: 30, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); }, depth: clamp(7 / (tEnd - tU), 0.16, 0.7), ball: 0.8, over: headOver(body, shell, sc, yU, yS, sgn) } });
    }
    const ops = [
      { name: 'Sew the yokes to the fronts', machine: 'overlock4', seam: 'superimposed', bring: ['frontL', 'frontR', 'yokeL', 'yokeR'], joins: bothSides(s => [J(`yoke${s}.low`, `front${s}.top`, 0.3)]), note: 'The shoulder is cut as a piece of its own, so that the seam lies on the front, a little below the shoulder, where it can carry the pull of the neckline.' },
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', bring: ['back'], joins: bothSides(s => [J(`yoke${s}.sh`, `back.sh${s}`, 0.3)]), note: 'A strip of clear elastic is caught in the seam so the shoulders keep their length.' },
      { name: 'Finish the neckline', machine: 'cover', seam: 'hem', stitch: [...bothSides(s => [{ e: `front${s}.neck`, in: 1, rows: 1 }, { e: `yoke${s}.neck`, in: 1 }]), { e: 'back.neck', in: 1 }], note: 'The whole edge, from the hem of one front round the neck to the hem of the other, is turned in a centimetre over a strip of soft elastic and stitched. The elastic is cut a little short: that is what holds so deep a neckline against the body.' },
      { name: 'Cross the fronts and baste them', machine: 'lock', seam: 'superimposed', lay: true, stitch: [{ e: 'frontL.hem', in: 0.4 }, { e: 'frontR.hem', in: 0.4 }], note: 'The right front is laid over the left so that the two cross just under the bust, and they are basted together along the hem.' },
      { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: bothSides(s => [J(`sleeve${s}.cap`, `front${s}.arm+yoke${s}.arm+back.arm${s}`, 0.3)]), note: 'Short sleeves, set in flat before the side seams are closed. They stretch into the armhole with no gathers.' },
      { name: 'Side and underarm seams', machine: 'overlock4', seam: 'superimposed', joins: bothSides(s => [J(`front${s}.side`, `back.side${s}`, 0.15), J(`sleeve${s}.underA`, `sleeve${s}.underB`)]), note: 'One run each side, from the hem to the end of the sleeve.' },
      { name: 'Hem the top and the sleeves', machine: 'cover', seam: 'hem', stitch: [{ e: 'frontL.hem', in: 1.4, rows: 2 }, { e: 'frontR.hem', in: 1.4, rows: 2 }, { e: 'back.hem', in: 1.4, rows: 2 }, ...bothSides(s => [{ e: `sleeve${s}.wrist`, in: 1.2, rows: 2 }])], note: 'A single turned hem held by a coverstitch: two rows outside, a looper thread over the raw edge inside.' },
    ];
    return { pieces, trims: [], ops };
  }

  // Halter top for the beach, with a wide band sewn round the neck opening and along each armhole. The bands meet at the
  // top and go on together as one strap behind the neck; below, the top ends under the bust.
  function bandhalter(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), tc = torsoChart(shell), wide = q => shell(H, q)[0], K = body.M.chest / 92, bn = fit.band, ba = fit.band * 0.9;
    const yHem = y.under - fit.low, yU = yHem + 4 + ba * 1.15, yT = y.neck - 4.8, qN = Math.max(yHem + bn * 1.1 + 3, y.bust + 7 - fit.neck), xc = 7 * K, w = (bn + ba) * 0.98, pw = 0.46;
    const A = (x, q) => angAt(shell, q, x), xV = q => (xc - w / 2) * Math.pow(frac(q, qN, yT), pw), qW = qN - bn * 1.12, xW = q => (xc - w / 2 + bn) * Math.pow(frac(q, qW, yT), pw * 0.9), xE = q => lerp(wide(yU), xc + w / 2, Math.pow(frac(q, yU, yT), 0.74)), yF = yU - ba * 1.15, xF = q => Math.max(xW(q), lerp(wide(yF), xc + w / 2 - ba, Math.pow(frac(q, yF, yT), 0.8)));
    const pieces = [], pair = (id, name, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, false, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    const curve = (f, qa, k) => s => { const q = lerp(qa, yT, Math.pow(s, k)); return [A(f(q), q), q]; };
    const cV = curve(xV, qN, 1.7), cW = curve(xW, qW, 1.7), cE = s => { const q = lerp(yU, yT, s); return [s <= 0 ? H : A(xE(q), q), q]; }, cF = s => { const q = lerp(yF, yT, s); return [s <= 0 ? H : A(xF(q), q), q]; };
    pair('neckb', 'Neck band', { nu: 6, nv: 60, layer: 0.4, inn: cV, out: cW, B: lin(cV(0), cW(0)), T: lin(cV(1), cW(1)), edges: { open: ['in', 0, 1], sewn: ['out', 0, 1], cf: ['B', 0, 1], top: ['T', 0, 1] } });
    pair('armb', 'Armhole band', { nu: 6, nv: 46, layer: 0.4, inn: cF, out: cE, B: lin(cF(0), cE(0)), T: lin(cF(1), cE(1)), edges: { sewn: ['in', 0, 1], open: ['out', 0, 1], end: ['B', 0, 1], top: ['T', 0, 1] } });
    const outF = stretches([[yF - yHem, s => [H, lerp(yHem, yF, s)]], [yT - yF, cF]], 60), innF = stretches([[qW - yHem, s => [0, lerp(yHem, qW, s)]], [yT - qW, cW]], 60);
    pair('front', 'Front', { nu: 24, nv: 60, inn: innF.f, out: outF.f, B: lin([0, yHem], [H, yHem]), T: lin(cW(1), cF(1)), edges: { cf: ['in', 0, innF.at[1]], neck: ['in', innF.at[1], 1], side: ['out', 0, outF.at[1]], arm: ['out', outF.at[1], 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const hb = fit.back;
    pieces.push({ id: 'backBand', name: 'Back band', chart: tc, grain: PI, nu: 46, nv: 6, rot: true, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, th => lerp(yHem + hb, yU, Math.pow(Math.abs(Math.sin(th)), 3))), L: lin([H, yHem], [H, yU]), R: lin([3 * H, yHem], [3 * H, yU]), segs: { endL: ['L', 0, 1], endR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    { const P = shell(PI, yHem + hb / 2); pieces.push({ id: 'loop', name: 'Loop over the clasp', ribbon: true, width: 1.6, nv: 12, small: true, path: [0, 1, 2, 3, 4].map(i => { const t = i / 4; return [0, yHem + lerp(-0.3, hb + 0.3, t), P[2] - 0.35 - 0.25 * Math.sin(PI * t)]; }), out: () => [0, 0, -1] }); }
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) pieces.push(neckBand(body, shell, sgn, A(xc, yT), yT, { id: 'strap' + s, name: `Neck strap, ${sn}`, width: w, widthAt: t => lerp(w, 2, smooth(0.15, 0.85, t)) }));
    const ops = [
      { name: 'Join the fronts', machine: 'overlock4', seam: 'superimposed', bring: ['frontL', 'frontR'], joins: [J('frontL.cf', 'frontR.cf')], stitch: [], note: 'The photo shows no seam down the middle. The front is cut in two halves here, so that the cups get their shape from the centre seam, and it is pressed flat under the lining.' },
      { name: 'Mitre the neck band', machine: 'lock', seam: 'superimposed', bring: ['neckbL', 'neckbR'], joins: [J('neckbL.cf', 'neckbR.cf')], note: 'The two halves of the neck band are joined at the bottom of the V with a seam straight down the middle, so that the band turns the corner flat.' },
      { name: 'Sew on the neck band', machine: 'lock', seam: 'topstitch', joins: bothSides(s => [J(`neckb${s}.sewn`, `front${s}.neck`, 0.5)]), stitch: bothSides(s => [{ e: `neckb${s}.sewn`, in: 0.2 }]), note: 'The band is a double strip cut in the curve of the neck. It is sewn on, turned up and stitched along its lower edge, which is the line that shows.' },
      { name: 'Sew on the armhole bands', machine: 'lock', seam: 'topstitch', joins: bothSides(s => [J(`armb${s}.sewn`, `front${s}.arm`, 0.5)]), stitch: bothSides(s => [{ e: `armb${s}.sewn`, in: 0.2 }]), bring: ['armbL', 'armbR'], note: 'The same along each armhole, from the side seam to the top, where the two bands lie side by side.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', bring: ['backBand'], joins: bothSides(s => [J(`front${s}.side+armb${s}.end`, `backBand.end${s}`, 0.4)]), note: 'The back is only a narrow band; the photo shows the front alone, so its shape here is a guess.' },
      { name: 'Finish the edges', machine: 'lock', seam: 'hem', stitch: [...bothSides(s => [{ e: `neckb${s}.open`, in: 0.15 }, { e: `armb${s}.open`, in: 0.15 }, { e: `front${s}.hem`, in: 1.1 }]), { e: 'backBand.hem', in: 1.1 }, { e: 'backBand.top', in: 0.3 }], note: 'The hem is turned up over elastic, a little over a centimetre, and the folded outer edges of the bands are stitched close to the fold.' },
      { name: 'Attach the neck straps and the clasp', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR', 'loop'], caught: bothSides(s => [`neckb${s}.top`, `armb${s}.top`, `front${s}.top`]), tacks: [['strapL', 0.5, 0.02], ['strapR', 0.5, 0.02], ['strapL', 0.5, 0.98], ['strapR', 0.5, 0.98], ['loop', 0.5, 0.06], ['loop', 0.5, 0.94]], note: 'Both bands end in one strap, which narrows as it goes round behind the neck and hooks together at the nape. The back band closes with a flat clasp, covered by a loop.' },
    ];
    return { pieces, trims: [], ops };
  }

  // Bralette: a plain front, high at the neck and cut in at the armholes, and a back of two lace panels that leave a tall
  // opening between them. One button at the nape and a hook-and-eye band below close it.
  function lacebralette(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), tc = torsoChart(shell), wide = q => shell(H, q)[0], LACE = { cloth: 'net', print: 'guipure' }, TRIM = { cloth: 'net', print: 'picot' };
    const yHem = y.under - fit.low, yB = yHem + 2.6, yU = y.armpit - 2.6, xs = wide(y.shoulder), xOut = Math.min(0.66 * xs, xs - 2), xIn = xOut - fit.strap;
    const atX = x => { let lo = y.shoulder - 1, hi = y.neck + 0.6; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (wide(m) > x) lo = m; else hi = m; } return (lo + hi) / 2; }, qO = atX(xOut), qI = atX(xIn);   // the heights at which the strap's two edges cross the shoulder line
    // the armhole, seen from in front: in from the underarm, hollow, and straight up to the shoulder
    const xA = (q, k) => { const t = frac(q, yU, qO); return lerp(wide(yU), xOut, Math.pow(Math.sin(H * Math.min(1, t * 1.15)), k)); }, aA = (q, back) => q <= yU || q >= qO ? H : angOut(shell, q, Math.min(xA(q, back ? 0.8 : 0.62), wide(q)), back);
    const side = back => stretches([[yU - (back ? yB : yHem), s => [H, lerp(back ? yB : yHem, yU, s)]], [qO - yU, s => { const q = lerp(yU, qO, s); return [aA(q, back), q]; }], [1.5 * (qI - qO), s => [H, lerp(qO, qI, s)]]], 80), F = side(false), B = side(true);
    const qC = qI - fit.neck, neck = s => { const x = xIn * Math.pow(Math.sin(H * s), 0.95), q = qI - fit.neck * Math.pow(Math.cos(H * s), 1.15); return [s >= 1 ? H : angOut(shell, q, x, false), q]; };   // a round neck
    const pieces = [], pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    const innF = stretches([[qC - yHem, s => [0, lerp(yHem, qC, s)]], [1.25 * (qI - qC), neck]], 80);
    pair('front', 'Front', false, { nu: 24, nv: 80, inn: innF.f, out: F.f, B: lin([0, yHem], [H, yHem]), T: lin([H, qI], [H, qI]), edges: { cf: ['in', 0, innF.at[1]], neck: ['in', innF.at[1], 1], side: ['out', 0, F.at[1]], arm: ['out', F.at[1], F.at[2]], sh: ['out', F.at[2], 1], hem: ['B', 0, 1] } });
    // the lace: its inner edge is scalloped, and runs from the hook band up to the nape, where the two meet
    const qT = Math.min(y.neck - 0.6, qI + 1.2), xLow = fit.open / 2, xB = q => { const t = frac(q, yB, qT); return lerp(xLow, 0.35, Math.pow(t, 1.8)) - 0.28 * Math.abs(Math.sin(t * PI * 11)); };
    const innB = s => { const q = lerp(yB, qT, s); return [angOut(shell, q, Math.max(0.1, xB(q)), true), q]; }, topB = stretches([[1, s => { const a = lerp(innB(1)[0], H, s); return [a, lerp(qT, qI, Math.pow(s, 1.2))]; }]]).f;
    pair('lace', 'Lace back', true, { nu: 26, nv: 110, fab: LACE, inn: innB, out: B.f, B: lin([innB(0)[0], yB], [H, yB]), T: topB, edges: { open: ['in', 0, 1], side: ['out', 0, B.at[1]], arm: ['out', B.at[1], B.at[2]], sh: ['out', B.at[2], 1], low: ['B', 0, 1], neck: ['T', 0, 1] } });
    // the lower band at the back, with its hooks and eyes, and the lace edging round the hem
    const xH = 1.3; pair('hook', 'Back band', true, { nu: 24, nv: 5, rot: true, layer: 0.5, inn: fnq(q => angOut(shell, q, xH, true), yHem, yB + 0.5), out: fnq(() => H, yHem, yB + 0.5), B: lin([angOut(shell, yHem, xH, true), yHem], [H, yHem]), T: lin([angOut(shell, yB + 0.5, xH, true), yB + 0.5], [H, yB + 0.5]), edges: { in: ['in', 0, 1], side: ['out', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    { const a = angOut(shell, yHem, xH + 0.5, true), h = yB + 0.5; pieces.push({ id: 'closure', name: 'Hook-and-eye tape', chart: tc, grain: PI, nu: 8, nv: 5, small: true, layer: 1, fab: { cloth: 'satin', print: 'solid' }, B: lin([PI - a, yHem + 0.1], [PI + a, yHem + 0.1]), T: lin([PI - a, h - 0.1], [PI + a, h - 0.1]), L: lin([PI - a, yHem + 0.1], [PI - a, h - 0.1]), R: lin([PI + a, yHem + 0.1], [PI + a, h - 0.1]) }); }
    const scal = (id, name, a0, a1, q0, d, g) => { const n = Math.round((a1 - a0) * wide(y.under) / 1.15); pieces.push({ id, name, chart: tc, grain: g, nu: n * 6, nv: 2, rot: true, small: true, layer: 0.2, fab: TRIM, B: s => [lerp(a0, a1, s), q0 - 0.6 - d * Math.abs(Math.sin(PI * n * s))], T: lin([a0, q0 + 0.5], [a1, q0 + 0.5]), L: lin([a0, q0 - 0.6], [a0, q0 + 0.5]), R: lin([a1, q0 - 0.6], [a1, q0 + 0.5]), segs: { sewn: ['T', 0, 1], edge: ['B', 0, 1], endA: ['L', 0, 1], endB: ['R', 0, 1] } }); };
    scal('edgeF', 'Lace edging, front', -H, H, yHem, 0.5, 0); { const a = angOut(shell, yHem, xH, true); scal('edgeL', 'Lace edging, back left', H, PI - a, yHem, 0.5, H * 1.5); scal('edgeR', 'Lace edging, back right', PI + a, 3 * H, yHem, 0.5, 3 * H * 0.85); }
    const P = shell(PI, qT - 0.5), trims = [button('nape', 'laceL', [0, qT - 0.5, P[2] - 0.35], [0, 0, -1], 0.6, 'sewn')];
    const ops = [
      { name: 'Join the fronts', machine: 'overlock4', seam: 'superimposed', bring: ['frontL', 'frontR'], joins: [J('frontL.cf', 'frontR.cf')], stitch: [], note: 'The photo shows a front cut in one. It is drafted in two halves here, and the seam is not drawn.' },
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', bring: ['laceL', 'laceR'], joins: bothSides(s => [J(`front${s}.sh`, `lace${s}.sh`, 0.4)]), note: 'Jersey to lace. Lace has holes where a seam needs threads, so the overlock takes in the whole edge of the flowers.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', bring: ['hookL', 'hookR'], joins: bothSides(s => [J(`hook${s}.side+lace${s}.side`, `front${s}.side`, 0.4)]), note: 'From the hem to the armhole, with the end of the back band caught in.' },
      { name: 'Sew the lace to the back band', machine: 'zigzag', seam: 'superimposed', joins: bothSides(s => [J(`lace${s}.low`, `hook${s}.top`, 1.6)]), stitch: bothSides(s => [{ e: `hook${s}.top`, in: 0.3 }]), note: 'The band is an elastic one, and zigzag keeps its stretch. Between the two lace panels it runs on alone across the bottom of the opening.' },
      { name: 'Finish the neck and the armholes', machine: 'cover', seam: 'hem', stitch: [...bothSides(s => [{ e: `front${s}.neck`, in: 0.35 }, { e: `front${s}.arm`, in: 0.35 }, { e: `lace${s}.arm`, in: 0.25 }, { e: `lace${s}.neck`, in: 0.25 }])], note: 'The front is lined, so its edges are simply turned in. Along the lace a narrow clear elastic is sewn inside. The scalloped inner edge needs nothing: it is the woven edge of the lace.' , caught: ['laceL.open', 'laceR.open'] },
      { name: 'Sew on the lace edging', machine: 'zigzag', seam: 'superimposed', lay: true, bring: ['edgeF', 'edgeL', 'edgeR'], caught: ['frontL.hem', 'frontR.hem', 'hookL.hem', 'hookR.hem', ...['edgeF', 'edgeL', 'edgeR'].flatMap(i => [i + '.edge', i + '.endA', i + '.endB'])], stitch: ['edgeF', 'edgeL', 'edgeR'].map(i => ({ e: i + '.sewn', in: 0.25 })), note: 'A narrow elastic with a looped edge is zigzagged on all the way round the hem, so that only the little loops show below it.' },
      { name: 'Hooks and eyes, and the button at the nape', machine: 'buttonsew', seam: 'button', bring: ['closure', 'nape'], caught: ['hookL.in', 'hookR.in', 'closure.l', 'closure.r', 'closure.t', 'closure.b'], note: 'A ready-made tape of hooks and eyes closes the band, and one small button with a loop closes the top of the lace at the nape.' },
    ];
    return { pieces, trims, ops };
  }
