  // -------- two red dresses after the owner's reference photos

  // Halter skater dress in wet-look vinyl: two gathered bodice halves that part into a deep V and run up into a band round the
  // neck, a smooth midriff from a seam under the bust to a dropped waist, and a short skirt flaring in waves. The back is bare
  // down to a low scoop.
  function skaterhalter(body, fit) {
    const y = body.y, H = PI / 2, yE = y.under - 0.6, yD = y.waist - fit.drop, yHem = Math.max(y.knee, yD - fit.length), yTb = y.neck - 4.5, K = body.M.chest / 92;
    const shell = SF.makeShell(body, { ease: 0.5, loose: 0, soft: true, full: true }), tc = torsoChart(shell), xT = Math.min(body.sect(y.neck).a + 1.8, body.sect(y.shoulder).a * 0.5), tb = angOut(shell, yTb, xT, false), hang = SF.makeShell(body, { ease: 0.5, loose: 1, hangTop: yD + 0.5, full: true });
    const wideE = shell(H, yE)[0], fr = q => frac(q, yE, yTb), inner = q => angOut(shell, q, lerp(0.5, xT - 1.6, Math.pow(fr(q), 1.3)), false), outer = q => { const t = fr(q); return t <= 0 ? H : angOut(shell, q, lerp(wideE * (1 + 0.1 * Math.sin(PI * Math.min(1, t * 2))), xT + 1.6, Math.pow(t, 1.15)), false); }, share = shareIn(inner, outer, yE, yTb);
    const gc = folded(tc, (th, q) => { const a = Math.abs(th), t = share(a, q), g = 0.5 + 0.5 * Math.sin(t * 58 + 2 * Math.sin(t * 9)); return 0.34 * g * (smooth(yTb - 2, y.bust + 1, q) * smooth(1, 0.86, t) + 0.55 * smooth(yE + 9, yE, q)); });
    const pieces = [];
    for (const sgn of [1, -1]) {
      const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', m = f => sgn > 0 ? f : mir(f);
      const sp = { id: 'bod' + sd, name: `Bodice, ${side}`, chart: gc, grain: sgn * tb, nu: 76, nv: 60, layer: 0.5, B: m(lin([inner(yE), yE - 0.4], [outer(yE), yE - 0.4])), T: m(lin([inner(yTb), yTb], [outer(yTb), yTb])), L: m(fnq(inner, yE - 0.4, yTb)), R: m(fnq(outer, yE - 0.4, yTb)) };
      if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); }
      pieces.push(sp, { id: 'tie' + sd, name: `Neck band, ${side}`, ribbon: true, width: 3.2, nv: 60, small: true, path: haltPath(body, shell, sgn, tb, yTb) });
    }
    const dipB = th => lerp(y.waist + fit.back, yE, Math.pow(Math.min(1, Math.abs(th - PI) / H), 2.2));
    pieces.push({ id: 'midF', name: 'Midriff, front', chart: tc, grain: 0, nu: 34, nv: 26, B: lin([-H, yD], [H, yD]), T: lin([-H, yE], [H, yE]), L: lin([-H, yD], [-H, yE]), R: lin([H, yD], [H, yE]), segs: { sideR: ['L', 0, 1], sideL: ['R', 0, 1], drop: ['B', 0, 1], top: ['T', 0, 1] } });
    pieces.push({ id: 'midB', name: 'Midriff, back', chart: tc, grain: PI, nu: 34, nv: 26, B: lin([H, yD], [3 * H, yD]), T: fnp(H, 3 * H, dipB), L: lin([H, yD], [H, yE]), R: lin([3 * H, yD], [3 * H, yE]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], drop: ['B', 0, 1], top: ['T', 0, 1] } });
    const L = yD - yHem, fl = fit.flare / 100, sk = { orient: 1, yq: true, f: (th, q) => { const P = hang(th, q), n = outOf(P), d = Math.max(0, yD - q), r = fl * d + 2.3 * Math.pow(Math.min(1, d / L), 0.85) * (0.5 + 0.5 * Math.sin(13 * th + 0.9 * Math.sin(3 * th) + 0.5 * Math.sin(5 * th + 1))); return [P[0] + n[0] * r, q, P[2] + n[2] * r]; } };
    for (const [id, name, p0, p1, a, b] of [['skF', 'Skirt, front', -H, H, 'sideR', 'sideL'], ['skB', 'Skirt, back', H, 3 * H, 'sideL', 'sideR']]) pieces.push({ id, name, chart: sk, grain: (p0 + p1) / 2, nu: 84, nv: 24, B: lin([p0, yHem], [p1, yHem]), T: lin([p0, yD], [p1, yD]), L: lin([p0, yHem], [p0, yD]), R: lin([p1, yHem], [p1, yD]), segs: { [a]: ['L', 0, 1], [b]: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const ops = [
      { name: 'Gather the bodice halves on to the midriff', machine: 'lock', seam: 'elastic', bring: ['bodL', 'bodR', 'midF'], joins: [J('bodL.b+bodR.b', 'midF.top', 0.5)], stitch: [{ e: 'midF.top', in: 0.35 }], note: 'Each half is cut wider at the bottom than the seam it goes into; a row of long stitches inside the seam allowance is drawn up into gathers (in vinyl every needle hole stays, so it must not show). The two are set side by side, meeting at the centre. Above that seam they are not joined to each other: that is the V.' },
      { name: 'Side seams of the midriff', machine: 'overlock4', seam: 'superimposed', bring: ['midB'], joins: [J('midF.sideL', 'midB.sideL', 0.1), J('midF.sideR', 'midB.sideR', 0.1)], note: 'The cloth stretches, so the dress pulls on and needs no zip.' },
      { name: 'Side seams of the skirt', machine: 'overlock4', seam: 'superimposed', bring: ['skF', 'skB'], joins: [J('skF.sideL', 'skB.sideL', 0.1), J('skF.sideR', 'skB.sideR', 0.1)], note: 'The skirt is a wide part of a circle: its top edge fits the dropped waist, and its hem is much longer, so it falls into waves.' },
      { name: 'Sew the skirt to the midriff', machine: 'overlock4', seam: 'superimposed', joins: [J('midF.drop', 'skF.top', 0.12), J('midB.drop', 'skB.top', 0.12)], note: 'One seam round the top of the hips.' },
      { name: 'Turn the free edges', machine: 'lock', seam: 'hem', stitch: ['midB.top', 'bodL.l', 'bodL.r', 'bodR.l', 'bodR.r'].map(e => ({ e, in: 0.5 })), note: 'The scoop of the back and both edges of each half are folded over narrow elastic and stitched once.' },
      { name: 'Hem the skirt', machine: 'lock', seam: 'hem', stitch: ['skF.hem', 'skB.hem'].map(e => ({ e, in: 0.8 })), note: 'A narrow hem, glued before it is sewn: vinyl cannot be pressed or pinned.' },
      { name: 'Attach the neck band', machine: 'bartack', seam: 'bartack', caught: ['bodL.t', 'bodR.t'], bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.02], ['tieR', 0.5, 0.02], ['tieL', 0.5, 0.98]], note: 'Each half narrows into a band of the same cloth. The two meet at the nape, where they are joined.' },
    ];
    return { pieces, trims: [], ops };
  }

  // One-shoulder mini dress in a coated stretch cloth, cut away over the belly, the left side and the back: the top and the
  // skirt hang together only at the wearer's right side. A rounded opening over the chest, closed above by a thin band with a
  // slide on it, and one thin string round the bare waist.
  function cutdress(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.45, loose: 0.12, hangTop: y.waist, soft: true, full: true }), tc = torsoChart(shell), wide = q => shell(H, q)[0], K = body.M.chest / 92, NV = 150;
    const yHem = Math.max(y.knee + 4, y.crotch - fit.length + 6), yUR = y.armpit - 2.2, yUL = y.armpit - 3.5, yLow = y.under - 0.4, yHip = y.hip + fit.hip, yS = y.waist - 0.5, ST = strapTop(body, shell, yUL, { at: 0.72, x: 0.56, w: 3.2 }), yA = ST.yA, xIn = body.sect(y.shoulder).a * 0.56 - 1.6, xOut = xIn + 3.2;
    // Both sides are drafted in a, the angle from the centre (positive towards the wearer's left). inn is the right side seam, out the long
    // way round: up the left side of the skirt, in along the skirt's top edge to the strip, up the strip, out under the bust, up the left side and the armhole.
    const half = back => {
      const A = (x, q) => (x < 0 ? -1 : 1) * angOut(shell, q, Math.abs(x), back), xW = -(back ? 0.5 : 0.42) * wide(yS), aW = A(xW, yS);
      const out = stretches([
        [0.2, s => [H, lerp(yHem, yHip, s)]],
        [0.28, s => { const a = lerp(H, aW, 1 - Math.pow(1 - s, 1.25)), k = (H - a) / (H - aW); return [a, lerp(yHip, yS, Math.pow(k, 2.6))]; }],
        [0.24, s => { const a = lerp(aW, H, Math.pow(s, 1.25)), k = (a - aW) / (H - aW); return [a, lerp(yS, yLow, 1 - Math.pow(1 - k, 2.6))]; }],
        [0.1, s => [H, lerp(yLow, yUL, s)]],
        [0.18, s => { const q = lerp(yUL, yA, s); return [s <= 0 ? H : A(lerp(wide(yUL), xOut, 1 - Math.pow(1 - s, 2)), q), q]; }]], NV);
      // the right side keeps below the ruling lines while the other edge runs in, and above them while it runs out
      const qR = [[0, yHem], [out.at[1], Math.max(yHem + 2, yHip - 9)], [out.at[2], yS - 0.5], [out.at[3], yLow + 1.2], [1, yUR]], inn = s => { let i = 0; while (i < 3 && s > qR[i + 1][0]) i++; const t = (s - qR[i][0]) / (qR[i + 1][0] - qR[i][0]); return [-H, lerp(qR[i][1], qR[i + 1][1], t)]; };
      // the top edge: a slant from the right underarm to the strap, and in front, dipped round the lower part of the opening
      const aT = A(xIn, yA), slant = a => { const t = clamp((a + H) / (aT + H), 0, 1); return lerp(yUR, yA, 0.45 * t + 0.55 * Math.pow(t, 2.2)); }, k0 = A(-5.2 * K, y.bust + 5), k1 = A(8 * K, y.bust + 7);
      const top = a => { const t = (a - k0) / (k1 - k0); return slant(a) - (back || t <= 0 || t >= 1 ? 0 : fit.hole * Math.pow(Math.sin(PI * Math.pow(t, 0.85)), 0.8)); };
      const aE = out.f(1)[0], T = s => s < 0.88 ? (a => [a, top(a)])(lerp(-H, aT, s / 0.88)) : [lerp(aT, aE, (s - 0.88) / 0.12), yA];
      // straight rulings from edge to edge, and above the waist opening the shape of the top edge fading in
      const fill = (u, v) => { const l = inn(v), r = out.f(v), w = Math.pow(clamp((v - out.at[3] - 0.02) / (1 - 0.02 - out.at[3]), 0, 1), 1.5), t = T(u), l1 = inn(1), r1 = out.f(1); return [0, 1].map(k => lerp(l[k], r[k], u) + w * (t[k] - lerp(l1[k], r1[k], u))); };
      return { A, out, inn, T, slant, k0, k1, aT, aW, fill };
    };
    const F = half(false), B = half(true), pieces = [], at = F.out.at, seg = side => ({ skL: [side, 0, at[1]], cut: [side, at[1], at[3]], sideL: [side, at[3], at[4]], arm: [side, at[4], 1] });
    pieces.push({ id: 'front', name: 'Front', chart: tc, grain: 0, nu: 64, nv: NV, fill: F.fill, B: lin([-H, yHem], [H, yHem]), T: F.T, L: F.inn, R: F.out.f, segs: { ...seg('R'), sideR: ['L', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const bk = f => s => { const p = f(s); return [PI - p[0], p[1]]; }, rv = f => s => f(1 - s);
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 64, nv: NV, fill: (u, v) => { const p = B.fill(1 - u, v); return [PI - p[0], p[1]]; }, B: lin([H, yHem], [3 * H, yHem]), T: rv(bk(B.T)), L: bk(B.out.f), R: bk(B.inn), segs: { ...seg('L'), sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    // the strap, tacked to the top corner of the back
    const mB = B.A(xIn + 1.6, yA - 0.5), strap = strapOver(body, shell, ST, 1, 'strap', 'Shoulder strap, left', 3.2, mB, yA - 1); pieces.push(strap);
    const on = (a, q, d = 0.45) => { const P = shell(a, q), n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
    // the band over the opening, and the string round the waist
    const bp = []; for (let i = 0; i <= 24; i++) { const a = lerp(F.k0 - 0.1, F.k1 + 0.12, i / 24); bp.push(on(a, F.slant(a) - 0.6, 0.55)); } pieces.push({ id: 'bar', name: 'Band over the opening', ribbon: true, width: 1.2, nv: 40, small: true, path: bp });
    const sp = [], yStr = yS; for (let i = 0; i <= 60; i++) sp.push(on(lerp(F.aW - 0.08, PI - B.aW + 0.08, i / 60), yStr, 0.5)); pieces.push({ id: 'string', name: 'Waist string', ribbon: true, width: 0.75, nv: 120, small: true, path: sp });
    const mid = bp[10], trims = [{ ...button('slide', 'front', [mid[0], mid[1], mid[2] + 0.1], norm([mid[0], 0, mid[2]]), 0.8, 'ring'), colour: '#d9b25c' }];
    // a narrow binding round every cut edge
    const bound = [], joins = [], bind = (id, name, f, inward, to, nv = 60) => { pieces.push({ ...bindAlong(tc, f, inward, { id, name, layer: 0.6 }, 0.75), nv }); bound.push(id); joins.push(J(id + '.edge', to, 1)); }, part = (f, a, b) => s => f(lerp(a, b, s));
    bind('bindCF', 'Binding, waist opening, front', part(F.out.f, at[1], at[3]), 1, 'front.cut', 140); bind('bindCB', 'Binding, waist opening, back', bk(part(B.out.f, at[1], at[3])), -1, 'back.cut', 140);
    bind('bindAF', 'Binding, armhole, front', part(F.out.f, at[4], 1), 1, 'front.arm'); bind('bindAB', 'Binding, armhole, back', bk(part(B.out.f, at[4], 1)), -1, 'back.arm');
    bind('bindTF', 'Binding, top, front', F.T, -1, 'front.top', 140); bind('bindTB', 'Binding, top, back', bk(B.T), 1, 'back.top');
    const ops = [
      { name: 'Right side seam', machine: 'overlock4', seam: 'superimposed', bring: ['front', 'back'], joins: [J('front.sideR', 'back.sideR', 0.15)], note: 'The only seam that runs the whole way, from the hem to the underarm: everything hangs from it.' },
      { name: 'Left side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.skL', 'back.skL', 0.15), J('front.sideL', 'back.sideL', 0.2)], note: 'A short seam at the hip for the skirt, and another under the arm for the top. Between them the side is bare.' },
      { name: 'Bind every cut edge', machine: 'cover', seam: 'hem', bring: bound, joins, stitch: bound.map(i => ({ e: i + '.sewn', in: 0.12 })), note: 'A dress cut away this far only stays put if its edges grip: a narrow strip of the cloth, stretched a little over elastic, is folded over each edge and stitched down in one pass.' },
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['front.hem', 'back.hem'].map(e => ({ e, in: 0.9 })), note: 'A narrow hem.' },
      { name: 'Attach the strap, the band and the string', machine: 'bartack', seam: 'bartack', bring: ['strap', 'bar', 'string', 'slide'], tacks: [['strap', 0.5, 0.03], ['strap', 0.5, 0.97], ['bar', 0.5, 0.03], ['bar', 0.5, 0.97], ['string', 0.5, 0.01], ['string', 0.5, 0.99]], note: 'All three are thin tubes of the same cloth. The strap goes over the left shoulder; the band closes the opening over the chest, with a metal slide on it; the string runs round the bare side from the edge of the front to the edge of the back.' },
    ];
    return { pieces, trims, ops };
  }

