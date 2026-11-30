  // Sequin romper after the owner's reference photo: the catsuit cut off at the thigh, with an opening at the front that runs
  // straight down from a choker round the neck and then curves in to a point between the breasts. The bodice front is cut in two
  // halves that meet in a seam below the point, and the back in two halves with a zip between them, from the top of the choker to the
  // waist; the opening and the wrists are bound.
  function sequinromper(body, fit) {
    const y = body.y, H = PI / 2, yW = y.waist, { shell, chart: tc } = swimChart(body, false), g = catsuit(body, { length: fit.length, sleeve: fit.sleeve, zip: 0 }, { noCollar: true }), BIND = { cloth: 'satinlycra', print: 'solid', colour: '#f6cfc2' };
    const yN = y.neck + 0.2, F = g.pieces.find(p => p.id === 'front'), K = g.pieces.find(p => p.id === 'back'), yS = y.shoulder + 0.6, yU = y.armpit - 3.5;
    // half the width of the opening, and the point on the shoulder where its edge arrives; there the shoulder seam begins
    const a = Math.max(body.sect(y.neck).a + 0.65, fit.open / 2); let qS = yN; { let lo = y.shoulder + 1.2, hi = yN + 1; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (shell(H, m)[0] > a) lo = m; else hi = m; } qS = (lo + hi) / 2; }
    const NV = armRows(frac(yS, yW, qS), 96, 120), yV = yW + Math.round(frac(Math.max(yW + 3, qS - fit.depth), yW, qS) * NV) / NV * (qS - yW), yB = lerp(yV, qS, 0.46);   // yB: above this the edges run straight up
    const key = q => q <= yV ? 0 : q >= qS - 1e-6 ? H : SF.angOut(shell, q, a * (q >= yB ? 1 : 1 - Math.pow(1 - (q - yV) / (yB - yV), 1.6)), false);
    const side = s => F.R(frac(lerp(yW, qS, s), yW, yN)), L = fnq(key, yW, qS), f = q => frac(q, yW, qS), fv = f(yV), sd = (e, s) => ({ ['side' + s]: [e, 0, f(yU)], ['arm' + s]: [e, f(yU), f(yS)], ['sh' + s]: [e, f(yS), 1] }), tip = () => [H, qS];
    const half = { name: 'Bodice front', chart: tc, grain: 0, nu: 22, nv: NV };
    const bod = [
      { ...half, id: 'bodR', name: 'Bodice front, right', L: mir(side), R: mir(L), B: lin([-H, yW], [0, yW]), T: mir(tip), segs: { ...sd('L', 'R'), cf: ['R', 0, fv], key: ['R', fv, 1], waist: ['B', 0, 1] } },
      { ...half, id: 'bodL', name: 'Bodice front, left', L, R: side, B: lin([0, yW], [H, yW]), T: tip, segs: { ...sd('R', 'L'), cf: ['L', 0, fv], key: ['L', fv, 1], waist: ['B', 0, 1] } },
    ];
    // the back neck: a shallow curve seen from behind, under the choker
    const y3 = shell(H, qS)[1], D = Math.max(0.3, y3 - shell(PI, yN - 0.2)[1]), tab = []; for (let k = 0; k <= 60; k++) { const th = H + H * k / 60; let lo = y.shoulder, hi = yN + 2; for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2, P = shell(th, m); if (Math.pow(Math.abs(P[0]) / a, 2.3) + Math.pow(Math.max(0, y3 - P[1]) / D, 2.3) > 1) lo = m; else hi = m; } tab.push((lo + hi) / 2); }
    const ynB = th => { const x = clamp(1 - Math.abs(th - PI) / H, 0, 1) * 60, k = Math.min(59, Math.floor(x)); return lerp(tab[k], tab[k + 1], x - k); }, sideB = s => K.L(frac(lerp(yW, qS, s), yW, yN));
    const qB = ynB(PI), backs = [
      { ...K, id: 'bodBL', name: 'Bodice back, left', nu: 18, nv: NV, trueInset: true, L: sideB, R: lin([PI, yW], [PI, qB]), B: lin([H, yW], [PI, yW]), T: fnp(H, PI, ynB), segs: { ...sd('L', 'L'), cb: ['R', 0, 1], waist: ['B', 0, 1], neck: ['T', 0, 1] } },
      { ...K, id: 'bodBR', name: 'Bodice back, right', nu: 18, nv: NV, trueInset: true, L: lin([PI, yW], [PI, qB]), R: mir(sideB, PI), B: lin([PI, yW], [3 * H, yW]), T: fnp(PI, 3 * H, ynB), segs: { ...sd('R', 'R'), cb: ['L', 0, 1], waist: ['B', 0, 1], neck: ['T', 0, 1] } },
    ];
    g.pieces.splice(g.pieces.indexOf(F), 1, ...bod); g.pieces.splice(g.pieces.indexOf(K), 1, ...backs);
    // a binding along the edge of the opening, its width measured square to the edge on the body
    const w = 0.75, C = s => { const q = lerp(yV, qS, s); return [key(q), q]; }, out = s => {
      if (s <= 0) { const A = shell(...C(0)), B = shell(...C(0.02)), l = dist(A, B) || 1; return [0, yV - w / Math.max(0.35, Math.abs(B[0] - A[0]) / l)]; }
      const c = C(s), e = 1e-3, p0 = shell(...C(Math.max(0, s - 0.012))), p1 = shell(...C(Math.min(1, s + 0.012))), T = norm(sub(p1, p0)), fp = [0, 1, 2].map(i => (shell(c[0] + e, c[1])[i] - shell(c[0] - e, c[1])[i]) / (2 * e)), fq = [0, 1, 2].map(i => (shell(c[0], c[1] + 0.05)[i] - shell(c[0], c[1] - 0.05)[i]) / 0.1);
      const n = norm(cross(fp, fq)); let d = norm(cross(T, n)); if (dot(d, fp) < 0) d = [-d[0], -d[1], -d[2]]; d = d.map(v => v * w); const E = dot(fp, fp), M = dot(fp, fq), G = dot(fq, fq), b1 = dot(fp, d), b2 = dot(fq, d), det = E * G - M * M || 1;
      return [Math.max(0, c[0] + (b1 * G - b2 * M) / det), Math.min(qS, c[1] + (b2 * E - b1 * M) / det)]; };
    const outT = []; for (let k = 0; k <= 80; k++) outT.push(out(k / 80)); outT[80] = [H, outT[80][1]]; const O = s => { const x = clamp(s, 0, 1) * 80, k = Math.min(79, Math.floor(x)); return [lerp(outT[k][0], outT[k + 1][0], x - k), lerp(outT[k][1], outT[k + 1][1], x - k)]; };
    for (const sgn of [1, -1]) { const A = sgn > 0 ? C : mir(O), B = sgn > 0 ? O : mir(C); g.pieces.push({ id: sgn > 0 ? 'bindL' : 'bindR', name: `Binding, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: 0, nu: 3, nv: 80, layer: 0.9, small: true, fab: BIND, full: { seg: sgn > 0 ? 'l' : 'r', times: 1, w }, L: A, R: B, B: lin(A(0), B(0)), T: lin(A(1), B(1)) }); }
    const wrists = []; for (const s of ['L', 'R']) { const sl = g.pieces.find(p => p.id === 'sleeve' + s); if (!sl) continue; const t1 = sl.B(0)[1]; wrists.push('wrist' + s); g.pieces.push({ id: 'wrist' + s, name: `Wrist binding, ${s === 'L' ? 'left' : 'right'}`, chart: sl.chart, grain: 0, nu: 30, nv: 2, layer: 0.8, small: true, fab: BIND, straightU: w, straightAt: 0,  B: lin([-PI, t1 + 0.1], [PI, t1 + 0.1]), T: lin([-PI, t1 - w], [PI, t1 - w]), L: lin([-PI, t1 + 0.1], [-PI, t1 - w]), R: lin([PI, t1 + 0.1], [PI, t1 - w]) }); }
    // the choker: a straight band round the neck, open at the back, where the zip runs up it; it stands on the back neck and the tops of the shoulders, and is free in front
    const c0 = yN - 0.5, dip = th => 0.65 * Math.pow(Math.max(0, Math.cos(th)), 1.6), h = fit.collar;
    g.pieces.push({ id: 'choker', name: 'Choker', chart: torsoChart(SF.makeShell(body, { ease: 0.7, loose: 0 })), grain: 0, nu: 56, nv: 4, layer: 1, straightU: h, doubled: true, trueInset: true, fold: ['t'], segs: { nR: ['B', 0, 0.25], free: ['B', 0.25, 0.75], nL: ['B', 0.75, 1] }, B: fnp(-PI, PI, th => c0 - dip(th) - 0.55 * Math.max(0, -Math.cos(th))), T: fnp(-PI, PI, th => c0 + h - 0.7 * dip(th)), L: lin([-PI, c0 - 0.55], [-PI, c0 + h]), R: lin([PI, c0 - 0.55], [PI, c0 + h]) });
    // the zip: up the middle of the back from the waist, and on up the choker to its top edge
    { const cs = SF.makeShell(body, { ease: 0.7, loose: 0 }), yJ = c0 - 0.4, path = []; for (let i = 0; i <= 16; i++) { const q = lerp(yW + 0.4, yJ, i / 16); path.push([0, q, shell(PI, q)[2] - 0.5]); } for (let i = 1; i <= 4; i++) { const q = lerp(yJ, c0 + h - 0.1, i / 4); path.push([0, q, cs(PI, q)[2] - 0.75]); }
      g.pieces.push({ id: 'zip', name: 'Back zip', kind: 'zip', zipStyle: 'rose', ribbon: true, width: 1.5, nv: 60, path: path.reverse(), out: () => [0, 0, -1] });
      const P = path[0]; g.trims.push({ ...button('pull', 'choker', [0, P[1] - 1.1, P[2] - 0.12], [0, 0, -1], 0.5, 'pull'), colour: '#e2bd84' }); }
    const J1 = e => e.flatMap(([id, sg]) => id !== 'front' && id !== 'back' ? [[id, sg]] : (f => /[LR]$/.test(sg) ? [[f + sg.slice(-1), sg]] : [[f + 'R', sg], [f + 'L', sg]])(id === 'front' ? 'bod' : 'bodB'));
    for (const q of g.ops) { if (q.bring) q.bring = q.bring.flatMap(i => i === 'front' ? ['bodR', 'bodL'] : i === 'back' ? ['bodBR', 'bodBL'] : [i]); if (q.joins) q.joins = q.joins.map(j => ({ ...j, a: J1(j.a), b: J1(j.b) })); }
    g.ops.unshift({ name: 'Centre front seam, up to the opening', machine: 'overlock4', seam: 'superimposed', bring: ['bodL', 'bodR'], joins: [J('bodL.cf', 'bodR.cf', 0.1)], note: 'The sequins are first unpicked from the seam allowances, or the needle breaks on them. The two bodice fronts are joined from the waist up to the point of the opening.' });
    g.ops.splice(g.ops.findIndex(q => q.name === 'Finish the neckline'), 1,
      { name: 'Bind the opening', machine: 'cover', seam: 'hem', bring: ['bindL', 'bindR'], joins: [J('bindL.l', 'bodL.key', 1), J('bindR.r', 'bodR.key', 1)], stitch: ['bindL.r', 'bindR.l'].map(e => ({ e, in: 0.1 })), note: 'A strip of stretch satin is wrapped round each edge of the opening, with a mitre at the point. The sequins are unpicked from the edge first.' },
      { name: 'Attach the choker', machine: 'cover', seam: 'hem', bring: ['choker'], joins: [J('choker.nL', 'bodBL.neck', 1), J('choker.nR', 'bodBR.neck', 1)], stitch: [{ e: 'choker.b', in: 0.35 }], note: 'A band folded along its top edge is sewn to the back neck, from the zip opening to the top of each shoulder, and is left free across the front.',
        how: (g, cm) => { const c = g.byId.choker, q = c.w / 4; return [`The choker is a doubled band, drawn as it is cut: ${cm(2 * h + 2)} high and ${cm(c.w + 2)} long with its allowances, for a finished height of ${cm(h)}. Its length lies across the roll, so the greatest stretch goes round the neck. Unpick the sequins from its allowances.`,
          `Fold it in half lengthwise, wrong sides together, with the fold along the top, and mark the two shoulder points on the bottom edge: ${(q + 1).toFixed(1)} cm from each cut end, which is ${q.toFixed(1)} cm from the stitching line.`,
          'Lay one raw edge of it on the back neck, right sides together, the ends level with the back opening and the marks at the tops of the shoulder seams. Sew 1 cm in, from each end to its mark, with a stitch that stretches.',
          'Between the two marks, across the front, turn both raw edges 1 cm in towards each other. At the back turn the inner raw edge under so that it covers the seam. Baste.',
          `Coverstitch close to the bottom edge from one end to the other, ${cm(c.w)} in all. The short ends stay open: the zip shuts them in.`]; } },
      { name: 'Set in the back zip', machine: 'lock', seam: 'zip', bring: ['zip', 'pull'], stitch: [{ e: 'bodBL.cb', in: 0.95 }, { e: 'bodBR.cb', in: 0.95 }, { e: 'choker.l', in: 0.95 }, { e: 'choker.r', in: 0.95 }], note: 'A zip from the waist seam up the middle of the back to the top of the choker. It is set between the two back halves and the two ends of the choker with a zipper foot and a plain lockstitch, after the sequins have been unpicked along both edges so that they cannot catch in the teeth.' });
    const iw = g.ops.findIndex(q => q.name === 'Coverstitch the wrists'); if (iw >= 0) g.ops.splice(iw, 1, { name: 'Bind the wrists', machine: 'cover', seam: 'hem', bring: wrists, joins: ['L', 'R'].map(s => J(`wrist${s}.b`, `sleeve${s}.wrist`, 1)), caught: wrists.flatMap(i => [i + '.l', i + '.r']), stitch: wrists.map(i => ({ e: i + '.t', in: 0.12 })), note: 'The sleeve ends are bound with the same strip, joined into a ring. It is coverstitched, so it stretches over the hand.' });
    return g;
  }

