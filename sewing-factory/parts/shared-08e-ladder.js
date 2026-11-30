  // -------- two catsuits with a ladder of straps across an open back, and leggings ruched at the ankle, after the owner's
  // reference photos

  // Cloth that is longer than the limb it is on lies in level folds towards its end. wave(p, q): how far it stands off.
  const limbFolds = (chart, wave) => { const f = chart.f, sg = chart.orient * (chart.flipY ? -1 : 1); return { ...chart, f0: chart.f0 || f, f: (p, q) => {
    const P = f(p, q), r = wave(p, q); if (Math.abs(r) < 1e-3) return P;
    const n = norm(cross(sub(f(p + 0.012, q), f(p - 0.012, q)), sub(f(p, q + 0.4), f(p, q - 0.4)))); return [P[0] + n[0] * r * sg, P[1] + n[1] * r * sg, P[2] + n[2] * r * sg];
  } }; };
  // the folds of a trouser leg above its hem, and of a sleeve above the wrist: closest together and deepest at the end
  const ruched = (end, len, amp, dir, turn) => (p, q) => { const d = (q - end) * dir; if (d <= 0.2 || d >= len) return 0; const a = turn * p, ph = 2.9 * d - 0.05 * d * d + 0.9 * Math.sin(a) + 0.5 * Math.sin(2 * a + 1.3); return amp * (0.75 * Math.sin(ph) + 0.35 * Math.sin(1.7 * ph + 2 * Math.sin(a + 0.6))) * smooth(len, len * 0.25, d) * smooth(0.2, 1.4, d); };
  const ruchedLegs = (pieces, yH, len, amp) => pieces.map(p => /^(front|back)[LR]$/.test(p.id) && p.chart.f0 ? { ...p, chart: limbFolds(p.chart, ruched(yH, len, amp, 1, TAU)) } : p);

  function ruchedleggings(body, fit) {
    const low = trousers(body, fit, { knit: true, high: true, close: true, long: true, bandH: 3.2 }), yH = low.pieces.find(p => p.id === 'frontL').L(0)[1], op = n => low.ops.find(o => n.test(o.name));
    op(/waistband/).note = 'A casing: the top edge is folded over a narrow elastic, cut shorter than the waist and stretched to fit as it is sewn, so the band lies slightly gathered when nobody is wearing it.';
    op(/leg hems/).note += ' The legs are cut about 10 cm longer than the wearer’s, and the extra length is pushed up into folds round the ankle.';
    return { ...low, pieces: fit.ruche > 0.5 ? ruchedLegs(low.pieces, yH, fit.ruche, 0.36) : low.pieces };
  }

  // Catsuit with an open back bridged by straps. o.sleeves: long sleeves and a scoop neck, folds at wrists and ankles; without
  // it, wide shoulder straps, a seam down the front, and a short zip below the opening.
  function ladderback(body, fit, o = {}) {
    const y = body.y, H = PI / 2, yW = y.waist, full = swimChart(body, false), soft = swimChart(body, true), low = trousers(body, { length: fit.length, rise: 2.5, ease: 0.4 }, { knit: true, high: true, close: true, long: true });
    const yS = y.shoulder + 0.6, yC = yS + 2.6, near = (a, b) => (th, q) => q <= yS ? a(th, q) : SF.vec.lerp3(a(th, q), b(th, q), smooth(yS, yC, q));   // sleeves need the fuller shoulder; from there the suit closes in on the body towards the neck
    const shell = o.sleeves ? near(full.shell, soft.shell) : soft.shell, tc = o.sleeves ? { ...full.chart, f: near(full.chart.f, soft.chart.f), f0: full.chart.f0 ? near(full.chart.f0, soft.chart.f0) : undefined } : soft.chart;
    const wide = q => shell(H, q)[0], LR = f => ['L', 'R'].flatMap(f), yH = low.pieces.find(p => p.id === 'frontL').L(0)[1], yU = y.armpit - (o.sleeves ? 3.5 : 3), W = fit.open / 2 * Math.sqrt(body.M.chest / 92), rr = 3.2, yW0 = yW - 0.5;   // yW0: the bodice laps the legs a little
    let pieces = low.pieces.filter(p => p.id !== 'band'); const lowOps = low.ops.filter(q => !/waistband/.test(q.name)), pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    // half the width of the opening: as asked, but always leaving a strip at the side, and round in the bottom corners
    const xB = q => { const x = Math.min(W, 0.86 * wide(q)), t = clamp((q - yW) / rr, 0, 1); return x - rr * (1 - Math.sqrt(1 - (1 - t) * (1 - t))); }, aB = q => angOut(shell, q, xB(q), true);
    let neckEnd = [], armE = [], sh = [];
    if (o.sleeves) {
      const sc = sleeveScoop(body, shell, 0.4, yU, yS), xN = Math.min(W, wide(yS) - 3), atX = x => { let lo = yS, hi = y.neck + 0.2; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (wide(m) > x) lo = m; else hi = m; } return (lo + hi) / 2; }, qN = atX(xN), qC = qN - fit.neck, aE = q => H - sc(q), NV = armRows(frac(yS, yW0, qN), 70, 88), fr = (a, b) => [frac(a, yW0, qN), frac(b, yW0, qN)];
      const neck = s => { const x = xN * Math.pow(Math.sin(H * s), 0.92), q = qN - fit.neck * Math.pow(Math.cos(H * s), 1.1); return [s >= 1 ? H : angOut(shell, q, x, false), q]; }, inn = stretches([[qC - yW0, s => [0, lerp(yW0, qC, s)]], [1.2 * (qN - qC), neck]], NV);
      pair('bodF', 'Bodice front', false, { nu: 26, nv: NV, layer: 0.25, inn: inn.f, out: fnq(aE, yW0, qN), B: lin([0, yW0], [H, yW0]), T: lin([H, qN], [H, qN]), edges: { cf: ['in', 0, inn.at[1]], neck: ['in', inn.at[1], 1], side: ['out', ...fr(yW0, yU)], arm: ['out', ...fr(yU, yS)], sh: ['out', ...fr(yS, qN)], waist: ['B', 0, 1] } });
      const edge = q => q >= qN - 1e-6 ? H : Math.min(aB(q), H - 1e-3);
      pair('bodB', 'Back side', true, { nu: 16, nv: NV, layer: 0.25, inn: fnq(edge, yW0, qN), out: fnq(aE, yW0, qN), B: lin([aB(yW0), yW0], [H, yW0]), T: lin([H, qN], [H, qN]), edges: { open: ['in', 0, 1], side: ['out', ...fr(yW0, yU)], arm: ['out', ...fr(yU, yS)], sh: ['out', ...fr(yS, qN)], waist: ['B', 0, 1] } });
      for (const sgn of [1, -1]) {
        const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d), tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = clamp(fit.sleeve, tU + 4, body.armLen - 1);
        const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(2.7, 0.45, smooth(1, 17, t)), rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);
        pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: tEnd > 40 && fit.ruche > 0.5 ? limbFolds(ac, ruched(tEnd, fit.ruche * 0.75, 0.24, -1, 1)) : ac, grain: 0, nu: 44, nv: 130, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
          segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: closeHole(shell, sc, yU, yS, sgn), fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); }, depth: 0.16, ball: 0.8, over: headOver(body, shell, sc, yU, yS, sgn) } });
      }
      sh = [qN];
    } else {
      const st = { at: 0.66, x: 0.56, w: fit.strap }, ST = strapTop(body, shell, yU, st), yA = ST.yA, xs = body.sect(y.shoulder).a * st.x, aI = angOut(shell, yA, Math.max(2, xs - st.w / 2), false), nF = a => yA - fit.neck * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(a) / aI), 3.4)), 1 / 1.9);
      const out = stretches([[yU - yW0, s => [H, lerp(yW0, yU, s)]], [yA - yU, s => { const q = lerp(yU, yA, s); return [H - ST.armF(q), q]; }]], 70);
      pair('bodF', 'Bodice front', false, { nu: 26, nv: 70, layer: 0.25, inn: lin([0, yW0], [0, nF(0)]), out: out.f, B: lin([0, yW0], [H, yW0]), T: fnp(0, ST.tF, nF), edges: { cf: ['in', 0, 1], side: ['out', 0, out.at[1]], arm: ['out', out.at[1], 1], neck: ['T', 0, 1], waist: ['B', 0, 1] } });
      const yT = yU + 1.6, e = q => Math.min(aB(q), H - 0.02);
      pair('bodB', 'Back side', true, { nu: 12, nv: 56, layer: 0.25, inn: fnq(e, yW0, yT), out: fnq(() => H, yW0, yU), B: lin([e(yW0), yW0], [H, yW0]), T: lin([e(yT), yT], [H, yU]), edges: { open: ['in', 0, 1], side: ['out', 0, 1], top: ['T', 0, 1], waist: ['B', 0, 1] } });
      for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) pieces.push({ ...wideStrap(body, shell, ST, sgn, 'strap' + s, `Shoulder strap, ${sn}`, fit.strap, xB(yU) + fit.strap / 2 + 0.15, yU - 0.6, 0.5, yA - 0.5) });
    }
    // the straps across: bars on the back's own surface, their ends under the edges they bridge
    const rungs = [], rung = (q, x, n) => { const w = fit.rung / 2, e = v => angOut(shell, v, Math.min(x(v), 0.97 * wide(v)), true); pieces.push({ id: 'rung' + n, name: `Back strap ${n}`, chart: tc, grain: PI, nu: 26, nv: 4, layer: 0.3, rot: true, small: true, B: lin([PI - e(q - w), q - w], [PI + e(q - w), q - w]), T: lin([PI - e(q + w), q + w], [PI + e(q + w), q + w]), L: s => [PI - e(lerp(q - w, q + w, s)), lerp(q - w, q + w, s)], R: s => [PI + e(lerp(q - w, q + w, s)), lerp(q - w, q + w, s)], segs: { low: ['B', 0, 1], top: ['T', 0, 1], endL: ['L', 0, 1], endR: ['R', 0, 1] } }); rungs.push('rung' + n); };
    if (o.sleeves) { const N = Math.round(fit.rungs), top = sh[0] - fit.rung / 2 - 0.1; for (let i = 0; i < N; i++) rung(lerp(yW, top, (N - i) / N), q => Math.min(W, 0.86 * wide(q)) + 0.8, i + 1); }
    else { [0.79, 0.55, 0.3].forEach((t, i) => rung(lerp(yW, yU, t), q => xB(q) + 0.8, i + 1)); const p = pieces.find(q => q.id === 'strapL'), pts = p.path.filter(c => c[2] < 0), at = q => { let b = pts[0]; for (const c of pts) if (Math.abs(c[1] - q) < Math.abs(b[1] - q)) b = c; return Math.abs(b[0]) - 0.6; }; [0.4, 0.66].forEach((t, i) => rung(lerp(yU, y.shoulder, t), at, i + 4)); }
    // the top of each back leg is sewn to the back side only at its outer end; from there to the middle it is the bottom of the opening
    const x0 = xB(yW);
    pieces = pieces.map(p => { if (!/^back[LR]$/.test(p.id)) return p; let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, c = p.T(m); if (Math.abs((p.chart.f0 || p.chart.f)(c[0], c[1])[0]) > x0) lo = m; else hi = m; } return { ...p, segs: { ...p.segs, topSide: ['T', 0, lo], topOpen: ['T', lo, 1] } }; });
    if (o.sleeves && fit.ruche > 0.5) pieces = ruchedLegs(pieces, yH, fit.ruche, 0.32);
    if (!o.sleeves) { const path = []; for (let i = 0; i <= 16; i++) { const q = lerp(yW - 13, yW - 0.2, i / 16); path.push([0, q, body.lower(1, 1, q)[2] - lerp(0.75, 0.6, i / 16)]); } pieces.push({ id: 'zip', name: 'Back zip', kind: 'zip', hidden: true, ribbon: true, width: 0.35, nv: 30, path, out: () => [0, 0, -1] }); }
    const hemmed = o.sleeves ? [...LR(s => [`bodF${s}.neck`, `bodB${s}.open`]), 'backL.topOpen', 'backR.topOpen'] : [...LR(s => [`bodF${s}.neck`, `bodF${s}.arm`, `bodB${s}.open`, `bodB${s}.top`]), 'backL.topOpen', 'backR.topOpen'];
    const ops = [
      { name: 'Centre front seam', machine: 'overlock4', seam: 'superimposed', bring: ['bodFL', 'bodFR'], joins: [J('bodFL.cf', 'bodFR.cf')], ...(o.sleeves ? { stitch: [] } : {}), note: o.sleeves ? 'The photo shows no seam down the front. The bodice front is drafted in two halves here, and the seam is not drawn.' : 'One seam runs from the neckline straight down the front to the crotch; this is its upper part.' },
      ...(o.sleeves ? [
        { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', bring: ['bodBL', 'bodBR'], joins: LR(s => [J(`bodF${s}.sh`, `bodB${s}.sh`, 0.3)]), note: 'Narrow seams with clear elastic caught in: they and the top strap are all that holds the wide neck on the shoulders.' },
        { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`sleeve${s}.cap`, `bodF${s}.arm+bodB${s}.arm`, 0.3)]), note: 'The sleeves go in flat while the sides are still open.' },
        { name: 'Side and underarm seams of the bodice', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`bodF${s}.side`, `bodB${s}.side`, 0.15), J(`sleeve${s}.underA`, `sleeve${s}.underB`)]), note: 'One run from the waist, through the armpit and down to the wrist.' },
      ] : [{ name: 'Side seams of the bodice', machine: 'overlock4', seam: 'superimposed', bring: ['bodBL', 'bodBR'], joins: LR(s => [J(`bodF${s}.side`, `bodB${s}.side`, 0.2)]), note: 'From the waist to the underarm. The back is only a narrow strip on each side.' }]),
      ...lowOps,
      { name: 'Waist seam', machine: 'overlock4', seam: 'superimposed', joins: [J('bodFR.waist+bodFL.waist', 'frontR.waist+frontL.waist', 0.2), ...LR(s => [J(`bodB${s}.waist`, `back${s}.topSide`, 0.35)])], stitch: [], note: 'Bodice and legs are cut apart here and joined at the waist; the photos show no seam there, so it is not drawn. At the back it runs only from the side to the corner of the opening.' },
      { name: 'Hem the opening and the neckline', machine: 'cover', seam: 'hem', stitch: hemmed.map(e => ({ e, in: 0.6 })), note: 'Every free edge is turned once over narrow elastic. Along the opening the elastic is cut short, or so big a hole would gape.' },
      ...(o.sleeves ? [] : [{ name: 'Attach the shoulder straps', machine: 'lock', seam: 'topstitch', bring: ['strapL', 'strapR'], stitch: LR(s => [{ p: 'strap' + s, uv: [[0.1, 0.02], [0.9, 0.02]] }, { p: 'strap' + s, uv: [[0.1, 0.98], [0.9, 0.98]] }]), note: 'Wide double straps run from the corners of the front over the shoulders and out to the back sides under the arms.' }]),
      { name: 'Sew in the straps of the ladder', machine: 'bartack', seam: 'bartack', bring: rungs, caught: rungs.flatMap(r => [r + '.endL', r + '.endR']), stitch: rungs.flatMap(r => [{ e: r + '.low', in: 0.3 }, { e: r + '.top', in: 0.3 }]), tacks: rungs.flatMap(r => [[r, 0.03, 0.5], [r, 0.97, 0.5]]), note: 'Each strap is a folded band, a little shorter than the gap it bridges. Its ends go under the turned edges of the opening and are bartacked: the straps are what keeps the sides from sliding apart.' },
      ...(o.sleeves ? [{ name: 'Coverstitch the wrists', machine: 'cover', seam: 'hem', stitch: LR(s => [{ e: `sleeve${s}.wrist`, in: 0.7, rows: 2 }]), note: 'The sleeve ends are turned once and coverstitched, like the leg hems. Sleeves and legs are cut long, and the extra length lies in folds.' }]
        : [{ name: 'Set the zip into the centre back', machine: 'lock', seam: 'topstitch', bring: ['zip'], tacks: [['zip', 0.5, 0.03], ['zip', 0.5, 0.97]], note: 'A short concealed zip below the opening, in the centre back seam. Without it the waist would not go over the hips: the coated cloth stretches less than it seems.' }]),
    ];
    return { pieces, trims: [], ops, legs: low.legs };
  }
