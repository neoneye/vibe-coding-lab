  // -------- two two-piece sets and a knitted dress after the owner's reference photos

  // How far an armhole has come in, s of the way up it: it leaves the side seam gently (a corner there creases the panel right
  // across), then goes as the power k.
  const underarm = (s, k) => Math.pow(s, lerp(1.9, k, smooth(0, 0.45, s)));

  // A lace-edged binding along any edge of a panel (see bindAlong): w wide on the cloth, and past the edge a row of scallops.
  function laceAlong(chart, f, inward, spec, w, pitch = 0.95, depth = 0.34) {
    const R = s => { const P = (chart.f0 || chart.f)(...f(s)); return Math.max(3, Math.hypot(P[0], P[2])); };
    let len = 0, pr = null; for (let i = 0; i <= 40; i++) { const P = (chart.f0 || chart.f)(...f(i / 40)); if (pr) len += dist(pr, P); pr = P; }
    const n = Math.max(3, Math.round(len / pitch)), seen = new Map(), off = (s, d) => { const k = s * 4096 + (d > 0 ? 0 : 0.5); if (seen.has(k)) return seen.get(k); const a = f(Math.max(0, s - 0.012)), b = f(Math.min(1, s + 0.012)), c = f(s), r = R(s), dx = (b[0] - a[0]) * r, dq = b[1] - a[1], l = Math.hypot(dx, dq) || 1, p = [c[0] - inward * dq / l * d / r, c[1] + inward * dx / l * d]; seen.set(k, p); return p; };
    const ins = s => off(s, w), out = s => off(s, -0.06 - depth * Math.sqrt(Math.abs(Math.sin(PI * n * s)))), left = inward > 0 ? ins : out, right = inward > 0 ? out : ins;
    return { chart, grain: f(0.5)[0], nu: 3, nv: Math.min(260, n * 8), layer: 0.9, small: true, full: { seg: 'edge', times: 0.98, w: w + depth }, B: lin(left(0), right(0)), T: lin(left(1), right(1)), L: left, R: right, segs: { edge: [inward > 0 ? 'R' : 'L', 0, 1], sewn: [inward > 0 ? 'L' : 'R', 0, 1] }, ...spec };
  }

  // Bra and brief in a fine white rib, every edge bound in stretch lace. Two rounded openings down the middle of the bra,
  // and three little straps across them, each held by a metal heart; the brief is a panel front and back on two straps a side.
  function heartset(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), wide = q => shell(H, q)[0], K = body.M.chest / 92, kh = body.girth(y.hip) / 100, A = (x, q, back) => angOut(shell, q, Math.max(0.04, x), !!back), COL = ['#f27fb4', '#a99be0'][fit.trim | 0] || '#f27fb4', LACE = { cloth: 'tricot', print: 'edgelace', colour: COL };
    const pieces = [], trims = [], LR = f => ['L', 'R'].flatMap(f), sides = [[1, 'L', 'left'], [-1, 'R', 'right']], laces = [], joins = [], links = [], hearts = [];
    const lace = (id, name, chart, f, inward, to, w = 0.7) => { pieces.push(laceAlong(chart, f, inward, { id, name, fab: LACE }, w)); laces.push(id); if (to) joins.push(J(id + '.edge', to, 1)); };
    const pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    // the bra
    const at = clamp((y.bust + 6.5 - y.armpit) / (y.shoulder - y.armpit), 0.05, 0.6), ST = strapTop(body, shell, y.armpit - 3, { at, x: 0.66, w: 1 }), yA = ST.yA, yB = y.under - 1.2, yT = yA - 1.1, yU = lerp(yB, yA, 0.52), xS = body.sect(y.shoulder).a * 0.66 + 0.6, hB = yT - yB, tm = 0.47;
    const x0 = fit.gap / 2, xI = q => { const t = clamp((q - yB) / hB, 0, 1); return x0 + fit.hole * (t < tm ? 0.8 * Math.pow(Math.sin(PI * t / tm), 0.7) : Math.pow(Math.sin(PI * (t - tm) / (1 - tm)), 0.7)) * K; }, inn = s => { const q = lerp(yB, yT, s); return [A(xI(q), q), q]; };
    const top = s => { const x = lerp(xI(yT), xS, s), q = lerp(yT, yA, Math.pow(s, 2)); return [A(x, q), q]; }, out = stretches([[yU - yB, s => [H, lerp(yB, yU, s)]], [yA - yU, s => { const q = lerp(yU, yA, s); return [s <= 0 ? H : Math.min(H - 1e-3, A(lerp(wide(yU), xS, underarm(s, 0.75)), q)), q]; }]], 50);
    pair('cup', 'Bra front', false, { nu: 28, nv: 50, inn, out: out.f, B: s => [lerp(inn(0)[0], H, s), yB], T: s => s >= 1 ? out.f(1) : top(s), edges: { in: ['in', 0, 1], side: ['out', 0, out.at[1]], arm: ['out', out.at[1], 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    const bq = th => lerp(yB + 3.4, yU, Math.pow(Math.abs(Math.sin(th)), 3));
    pieces.push({ id: 'braB', name: 'Bra back', chart: tc, grain: PI, nu: 40, nv: 8, B: lin([H, yB], [3 * H, yB]), T: fnp(H, 3 * H, bq), L: lin([H, yB], [H, yU]), R: lin([3 * H, yB], [3 * H, yU]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    for (const [sg, s, sn] of sides) {
      const m = f => u => { const c = f(u); return [sg * c[0], c[1]]; };
      lace('laceI' + s, `Lace, middle ${sn}`, tc, m(inn), -sg, `cup${s}.in`); lace('laceT' + s, `Lace, top ${sn}`, tc, m(u => u >= 1 ? out.f(1) : top(u)), sg > 0 ? -1 : 1, `cup${s}.top`); lace('laceA' + s, `Lace, armhole ${sn}`, tc, m(u => out.f(lerp(out.at[1], 1, u))), sg, `cup${s}.arm`); lace('laceB' + s, `Lace, hem ${sn}`, tc, m(u => [lerp(inn(0)[0], H, u), yB]), sg > 0 ? 1 : -1, `cup${s}.low`, 0.9);
      // the straps over the shoulders are the lace itself
      pieces.push({ ...strapOver(body, shell, ST, sg, 'strap' + s, `Shoulder strap, ${sn}`, 1, 0.82, bq(PI - 0.82) - 0.5), fab: LACE }); links.push('strap' + s);
    }
    lace('laceBB', 'Lace, hem at the back', tc, u => [lerp(H, 3 * H, u), yB], 1, 'braB.low', 0.9); lace('laceBT', 'Lace, top of the back', tc, u => [lerp(H, 3 * H, u), bq(lerp(H, 3 * H, u))], -1, 'braB.top');
    [[yB + 0.4, 'low'], [yB + hB * tm, 'middle'], [yT - 0.35, 'top']].forEach(([q, nm], i) => {
      const r = 0.92, w = 0.42; pair('link' + (i + 1), `Strap across the middle, ${nm}`, false, { nu: 4, nv: 2, layer: 1.1, rot: true, small: true, fab: LACE, inn: v => { const b = lerp(q - w, q + w, v); return [A(r * 0.55, b), b]; }, out: v => { const b = lerp(q - w, q + w, v); return [A(xI(b) + 0.6, b), b]; }, B: s => [lerp(A(r * 0.55, q - w), A(xI(q - w) + 0.6, q - w), s), q - w], T: s => [lerp(A(r * 0.55, q + w), A(xI(q + w) + 0.6, q + w), s), q + w], edges: { ring: ['in', 0, 1], sewn: ['out', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
      const P = shell(0, q); trims.push({ ...button('heart' + (i + 1), 'cupL', [0, q, P[2] + 0.35], [0, 0, 1], r, 'heartring'), colour: '#c9ccd2' }); hearts.push('heart' + (i + 1));
    });
    // the brief: a panel in front and one behind, hollowed at the sides, with two straps between them over each hip
    const yK = y.crotch - SWIM_U, yW = y.hip + fit.rise, lc = { F: legCurve(body, shell, y.crotch, y.hip + 13, 1.12, true), B: legCurve(body, shell, y.crotch, y.hip + 12, 0.95, true) }, t0 = lc.F(yK), edgeOf = {};
    for (const [k, back, name, xw, xl, dip] of [['F', false, 'Brief front', 8.2 * kh, 9 * kh, 1.1], ['B', true, 'Brief back', 9 * kh, 10.6 * kh, 1.4]]) {
      const c = back ? PI : 0, lf = lc[k], yTop = yW + (back ? 1 : 0); let lo = yK + 1, hi = yTop - 2.5; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2, P = shell(back ? PI - lf(m) : lf(m), Math.max(m, y.crotch)); if (P[0] < xl) lo = m; else hi = m; } const q1 = (lo + hi) / 2, a1 = lf(q1), a2 = A(xw, yTop, back);
      const leg = s => { const q = lerp(yK, q1, s); return [lf(q), q]; }, hol = s => { const q = lerp(q1, yTop, s); return [lerp(a1, a2, s) - 0.055 * Math.sin(PI * s), q]; }, o = stretches([[q1 - yK, leg], [yTop - q1, hol]], 50), R = s => [c + o.f(s)[0], o.f(s)[1]], L = s => [c - o.f(s)[0], o.f(s)[1]], wq = th => yTop - dip * Math.pow(Math.cos(PI / 2 * clamp((th - c) / a2, -1, 1)), 1.4), id = 'brief' + k, e = (n, s) => ({ ['leg' + s]: [n, 0, o.at[1]], ['hol' + s]: [n, o.at[1], 1] });
      pieces.push({ id, name, chart: tc, grain: c, nu: 30, nv: 50, B: lin([c - t0, yK], [c + t0, yK]), T: fnp(c - a2, c + a2, wq), L, R, segs: { ...e('L', back ? 'L' : 'R'), ...e('R', back ? 'R' : 'L'), crotch: ['B', 0, 1], waist: ['T', 0, 1] } });
      edgeOf[k] = { a1, q1, a2, yTop };
      for (const [sg, s, sn] of sides) { const m = back ? -sg : sg, th = f => u => [c + m * f(u)[0], f(u)[1]]; lace(`laceL${k}${s}`, `Lace, leg ${back ? 'back' : 'front'} ${sn}`, tc, th(leg), m, `${id}.leg${s}`, 0.55); lace(`laceH${k}${s}`, `Lace, side ${back ? 'back' : 'front'} ${sn}`, tc, th(hol), m, `${id}.hol${s}`, 0.55); }
      lace('laceW' + k, `Lace, waist ${back ? 'back' : 'front'}`, tc, u => { const t = lerp(c - a2, c + a2, u); return [t, wq(t)]; }, -1, id + '.waist', 0.6);
    }
    // a strap over the hip, from a corner of the front panel to one of the back panel, a band that lies on the body
    const band = (id, name, sg, aF, qF, aB, qB, rise) => {
      const w = 0.5, mid = u => { const a = lerp(aF - 0.04, PI - aB + 0.04, u); return [sg * a, lerp(qF, qB, u) + rise * Math.sin(PI * u)]; }, side = d => u => { const p = mid(Math.max(0, u - 0.01)), n = mid(Math.min(1, u + 0.01)), c = mid(u), r = wide(Math.max(y.crotch, c[1])) * 0.9, dx = (n[0] - p[0]) * r, dq = n[1] - p[1], l = Math.hypot(dx, dq) || 1, k = d * w * sg; return [c[0] - k * dq / l / r, c[1] + k * dx / l]; };
      const lowE = side(-1), topE = side(1), rv = f => u => f(1 - u), B = sg > 0 ? lowE : rv(lowE), T = sg > 0 ? topE : rv(topE);
      pieces.push({ id, name, chart: tc, grain: sg * H, nu: 60, nv: 2, layer: 0.8, rot: true, small: true, fab: LACE, B, T, L: lin(B(0), T(0)), R: lin(B(1), T(1)), segs: { low: ['B', 0, 1], top: ['T', 0, 1], endA: ['L', 0, 1], endB: ['R', 0, 1] } }); links.push(id);
    };
    for (const [sg, s, sn] of sides) { band('hipU' + s, `Upper hip strap, ${sn}`, sg, edgeOf.F.a2, edgeOf.F.yTop - 0.3, edgeOf.B.a2, edgeOf.B.yTop - 0.3, fit.hips); band('hipD' + s, `Lower hip strap, ${sn}`, sg, edgeOf.F.a1, edgeOf.F.q1, edgeOf.B.a1, edgeOf.B.q1, fit.hips * 0.75); }
    { const yG = Math.min(y.crotch + 5, edgeOf.F.q1 - 1), gs = fnq(q => lc.F(q) * 0.94, yK, yG); pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.94, yK], [t0 * 0.94, yK]), T: lin([-lc.F(yG) * 0.94, yG], [lc.F(yG) * 0.94, yG]), L: mir(gs), R: gs }); }
    const linkIds = [1, 2, 3].flatMap(i => [`link${i}L`, `link${i}R`]), bands = links.filter(i => /^hip/.test(i));
    const ops = [
      { name: 'Side seams of the bra', machine: 'overlock4', seam: 'superimposed', bring: ['cupL', 'cupR', 'braB'], joins: LR(s => [J(`cup${s}.side`, `braB.side${s}`, 0.3)]), note: 'Two fronts and a narrow back. The photos show the front only; the back here is a plain band and is a guess.' },
      { name: 'Baste in the crotch lining', machine: 'zigzag', seam: 'superimposed', lay: true, bring: ['gusset', 'briefF'], caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam of the brief', machine: 'overlock4', seam: 'superimposed', bring: ['briefB'], joins: [J('briefF.crotch', 'briefB.crotch')], note: 'The only seam in the brief: the sides are held by the straps alone.' },
      { name: 'Sew the lace round every edge', machine: 'zigzag', thread: COL, seam: 'elastic', bring: laces, joins, stitch: laces.map(i => ({ e: i + '.sewn', in: 0.16 })), note: 'Narrow stretch lace, laid on the raw edge and zigzagged, stretched a little so that it draws the edge in. Its scalloped side stands past the edge.' },
      { name: 'Sew on the straps across the middle', machine: 'bartack', thread: COL, seam: 'bartack', bring: [...linkIds, ...hearts], caught: linkIds.flatMap(i => [i + '.ring', i + '.sewn', i + '.low', i + '.top']), tacks: linkIds.map(i => [i, 0.8, 0.5]), note: 'Three pairs of short lace straps, each pair looped round a metal heart and bartacked to the edge of the opening.' },
      { name: 'Attach the shoulder straps and the hip straps', machine: 'bartack', thread: COL, seam: 'bartack', bring: links, caught: bands.flatMap(i => [i + '.endA', i + '.endB', i + '.low', i + '.top']), tacks: [...['strapL', 'strapR'].flatMap(i => [[i, 0.5, 0.02], [i, 0.5, 0.98]]), ...bands.flatMap(i => [[i, 0.02, 0.5], [i, 0.98, 0.5]])], note: 'All of them are lengths of the same lace, tacked on at both ends. On each hip two run from the front panel to the back one, and the gap between them is the opening.' },
    ];
    return { pieces, trims, ops };
  }

  // Two-piece in a shiny stretch cloth: a short top with a tall neck band, its armholes cut away to the neck, and a brief cut
  // high over the hips.
  function neckset(body, fit) {
    const bot = bikini(body, { rise: fit.rise, side: fit.side, cup: 100 }, { bottomOnly: true, highSides: body.y.hip + fit.hips, backCut: 1.1, legF: 1.25 });
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), wide = q => shell(H, q)[0], yHem = y.under - fit.low, yU = Math.max(yHem + 4, y.armpit - 5), yT = y.neck + 1.3, aN = 1.15, neckF = a => yT - 1.0 * Math.pow(Math.max(0, Math.cos(a)), 1.5), neckB = a => yT - 0.5 * Math.pow(Math.max(0, Math.cos(a)), 2), pieces = [...bot.pieces], LR = f => ['L', 'R'].flatMap(f);
    const half = (back, neck, pw) => { const yN = neck(aN), xN = shell(back ? PI - aN : aN, yN)[0]; return stretches([[yU - yHem, s => [H, lerp(yHem, yU, s)]], [yN - yU, s => { const q = lerp(yU, yN, s); return [s <= 0 ? H : s >= 1 ? aN : angOut(shell, q, lerp(wide(yU), xN, underarm(s, pw)), back), q]; }]], 60); };
    const panel = (id, name, back, neck, pw) => { const c = back ? PI : 0, o = half(back, neck, pw), R = s => [c + o.f(s)[0], o.f(s)[1]], L = s => [c - o.f(s)[0], o.f(s)[1]], e = (n, s) => ({ ['side' + s]: [n, 0, o.at[1]], ['arm' + s]: [n, o.at[1], 1] }); pieces.push({ id, name, chart: tc, grain: c, nu: 34, nv: 60, B: lin([c - H, yHem], [c + H, yHem]), T: fnp(c - aN, c + aN, th => neck(th - c)), L, R, segs: { ...e('L', back ? 'L' : 'R'), ...e('R', back ? 'R' : 'L'), hem: ['B', 0, 1], neck: ['T', 0, 1] } }); };
    panel('topF', 'Top front', false, neckF, 0.84); panel('topB', 'Top back', true, neckB, 0.8);
    const c0 = -PI + 0.005, c1 = PI - 0.005, bq = th => y.neck + 0.45 - (Math.cos(th) > 0 ? 1.1 : 0.6) * Math.pow(Math.abs(Math.cos(th)), 1.5), tq = y.neck + fit.collar, tv = th => tq - 1.4 * Math.pow(Math.max(0, Math.cos(th)), 2);
    pieces.push({ id: 'collar', name: 'Neck band', chart: torsoChart(SF.makeShell(body, { ease: 0.5, loose: 0 })), grain: 0, nu: 48, nv: 5, layer: 0.8, rot: true, B: fnp(c0, c1, bq), T: fnp(c0, c1, tv), L: lin([c0, bq(c0)], [c0, tq]), R: lin([c1, bq(c1)], [c1, tq]) });
    const hem = ['topF.hem', 'topB.hem', ...LR(s => ['topF.arm' + s, 'topB.arm' + s])];
    const ops = [
      { name: 'Side seams of the top', machine: 'overlock4', seam: 'superimposed', bring: ['topF', 'topB'], joins: LR(s => [J('topF.side' + s, 'topB.side' + s, 0.2)]), note: 'Short seams under the arms. The photo shows the front; the back is drawn with the same cut.' },
      { name: 'Elastic into the armholes and the hem', machine: 'zigzag', seam: 'elastic', stitch: hem.map(e => ({ e, in: 0.25, zig: true })), note: 'The armholes slant all the way from the side to the neck, so they carry the top. Elastic keeps them flat against the body.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: hem.map(e => ({ e, in: 0.7 })), note: 'Each edge is folded over its elastic and held by a coverstitch.' },
      { name: 'Attach the neck band', machine: 'cover', seam: 'hem', bring: ['collar'], caught: ['topF.neck', 'topB.neck', 'collar.l', 'collar.r'], stitch: [{ e: 'collar.b', in: 0.35 }, { e: 'collar.t', in: 0.35 }], note: 'A folded band, joined at the nape and stretched on round the neck edge of front and back; between them, over the shoulders, it runs free. It goes on over the head.' },
      ...bot.ops,
    ];
    return { pieces, trims: bot.trims, ops };
  }

  // Close knitted dress: no sleeves, a mock neck, straight down from the hip.
  function knitdress(body, fit) {
    const y = body.y, H = PI / 2, yHem = Math.max(6, y.hip - fit.length), shell = SF.makeShell(body, { ease: fit.ease, loose: 1, hangTop: y.hip - 1, soft: true, full: true }), tc = torsoChart(shell), big = Math.max(0, body.M.chest * 0.052 - 4.8), yU = y.armpit - 3 - big, yT = y.neck + 1.2, ynF = neckFn(yT, 1.1, 1.6), ynB = neckFn(yT, 0.7, 2);
    // The armholes are cut well in: round from the side seam to a line halfway along the shoulder, then straight up to its crest.
    const wideH = q => shell(H, q)[0], x0 = wideH(yU), xs = Math.min(x0 - 2, Math.max(body.sect(y.neck).a + 3.5, body.sect(y.shoulder).a * 0.66)); let yS = y.shoulder; { let lo = yU + 6, hi = yT - 0.4; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (wideH(m) > xs) lo = m; else hi = m; } yS = (lo + hi) / 2; }
    const arm = back => q => { if (q <= yU || q >= yS) return H; const u = (q - yU) / (yS - yU); return angOut(shell, q, lerp(x0, xs, 1 - Math.pow(1 - u, 4)), back); }, aF = arm(false), aB = arm(true);
    // The rows lie closer together over the shoulder, where the armhole's edge crosses from front to back within little height.
    const NV = 126, up = 42, m = clamp(Math.round(up * 4 / (4 + yT - yS)), 8, 34), yD = yS - (yT - yS) * m / (up - m), vD = 1 - up / NV, qOf = v => v < vD ? lerp(yHem, yD, v / vD) : lerp(yD, yT, (v - vD) / (1 - vD)), vOf = q => q < yD ? vD * frac(q, yHem, yD) : lerp(vD, 1, frac(q, yD, yT));
    const fr = (a, b) => [vOf(a), vOf(b)], sF = v => [aF(qOf(v)), qOf(v)], sB = v => [PI - aB(qOf(v)), qOf(v)], sg = (e, s) => ({ ['side' + s]: [e, ...fr(yHem, yU)], ['arm' + s]: [e, ...fr(yU, yS)], ['sh' + s]: [e, ...fr(yS, yT)] });
    const c0 = -PI + 0.005, c1 = PI - 0.005, bq = th => y.neck - 0.45 - (Math.cos(th) > 0 ? 0.55 : 0.15) * Math.pow(Math.abs(Math.cos(th)), 1.5), tv = th => y.neck + fit.collar - 1.4 * Math.pow(Math.max(0, Math.cos(th)), 2);
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: 30, nv: NV, B: lin([-H, yHem], [H, yHem]), T: fnp(-H, H, ynF), L: mir(sF), R: sF, segs: { ...sg('L', 'R'), ...sg('R', 'L'), hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: 30, nv: NV, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, ynB), L: sB, R: mir(sB, PI), segs: { ...sg('L', 'L'), ...sg('R', 'R'), hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'collar', name: 'Mock neck', chart: torsoChart(SF.makeShell(body, { ease: 0.6, loose: 0 })), grain: 0, nu: 48, nv: 6, layer: 0.8, B: fnp(c0, c1, bq), T: fnp(c0, c1, tv), L: lin([c0, bq(c0)], [c0, tv(c0)]), R: lin([c1, bq(c1)], [c1, tv(c1)]) }];
    const LR = f => ['L', 'R'].flatMap(f), ops = [
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', bring: ['front', 'back'], joins: LR(s => [J('front.sh' + s, 'back.sh' + s, 0.3)]), note: 'A knitwear factory links shoulders loop to loop, with a tape caught in so that they do not grow; the overlock is the cut-and-sew way.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J('front.side' + s, 'back.side' + s, 0.12)]), note: 'From the armhole to the hem. Both pieces are knitted to shape, so there is nearly nothing to trim.' },
      { name: 'Attach the mock neck', machine: 'overlock4', seam: 'superimposed', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.35 }], caught: ['collar.l', 'collar.r', 'front.neck', 'back.neck'], lay: true, note: 'A doubled band of the same knit, linked on round the neck. It stretches over the head.' },
      { name: 'Finish the armholes', machine: 'cover', seam: 'hem', stitch: LR(s => ['front.arm' + s, 'back.arm' + s]).map(e => ({ e, in: 0.6 })), note: 'A few rows of the edge are turned in and caught.' },
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['front.hem', 'back.hem'].map(e => ({ e, in: 1.6, rows: 2 })), note: 'A single turned hem. The photo ends at the waist, so the length is a guess.' },
    ];
    return { pieces, trims: [], ops };
  }
