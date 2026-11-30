  // Monokini: a one-piece cut away at the sides. The front is two halves, each a cup that narrows to a strip at
  // the waist and widens again into the bottom front; they are seamed together below the bust. The back is only a
  // bottom back, joined to the front by a short chain over each hip. Thin straps go over the shoulders and straight
  // down to the top of the back. o.keyhole: an oval opening below the bust; o.bow / o.ring: what covers the join
  // between the cups; o.chainStraps: the straps are chain too.
  function monokini(body, fit, o = {}) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), bt = body.bustTh, CH = { cloth: 'chainmail', print: 'solid', colour: o.metal || '#c9ccd2' };
    const yK = y.crotch - SWIM_U, yW = y.waist, hS = o.sideSeam ? 2.2 : 0, yLeg = Math.min(y.hip + fit.leg, yW - 3), yBk = yLeg + (hS || 3.5),   /* o.sideSeam: front and back both taper to the side and meet there in a short seam, hS cm long, with no tie between them */
    yR = y.bust - 1, yU2 = y.under + 0.5, yV = o.vee ? yR + 0.6 : o.plunge ? yW + 3 : y.under + 1.2, k0 = o.vee ? yBk - 1.5 : o.gap ? yLeg - 1 : yW - (o.keyLow ?? 2), k1 = o.vee ? yR : o.plunge ? yW + 1.5 : y.under - 1.2, nk = o.keyhole === 2 ? 2 : 1;   /* o.plunge: the neckline opens right down to the waist; o.keyhole: 2 = two openings, one above the other */
    const at = o.tall ?? clamp((y.bust + 9.5 - y.armpit) / (y.shoulder - y.armpit), 0.05, 0.7), ST = strapTop(body, shell, y.armpit - 3, { at, x: 0.5, w: 1 })   /* o.tall: the cups are long triangles that run up to the shoulders, so only a short tie is left */, yA = ST.yA, tO = ST.tF, tI = Math.max(0.1, tO - 0.14);
    const lcF = legCurve(body, shell, y.crotch, yLeg, 2.3), lcB = legCurve(body, shell, y.crotch, yLeg, 0.85), t0 = lcF(yK), wHip = hS ? H : 1.12, wW = fit.waist / 100, cO = bt + 0.5;
    // o.vee: the front is a V. A narrow strip rises from the crotch to a point at the chain; there it splits into two
    // bands that run up and out to the sides of the bust, leaving the belly bare between them. Each band turns into
    // a cup whose lower edge climbs back to the middle, where a ring joins the two cups.
    const wP = 0.4, iMax = cO - 0.34;
    const outer = q => o.vee ? (q <= k0 ? lerp(t0, wP, frac(q, y.crotch - 2, k0)) : q <= yU2 ? lerp(wP, cO, Math.pow(frac(q, k0, yU2), 0.9)) : q <= y.bust ? cO : lerp(cO, tO, Math.pow(frac(q, y.bust, yA), 1.3)))
      : q <= yLeg ? t0 + (wHip - t0) * (lcF(q) - t0) / (H - t0) : q <= yW ? (hS ? wW + (H - wW) * (1 - Math.pow(1 - Math.pow(1 - frac(q, yLeg + hS + 0.6, yLeg + hS + Math.min(7, yW - yLeg - hS)), 2.4), 1 / 2.4)) : lerp(wHip, wW, smooth(yLeg + hS, yW, q)))   /* with a side seam the cut-out is deep: its edge leaves the seam level, turns a round corner and runs straight up at the waist's width */
      : q <= y.bust ? lerp(wW, cO, smooth(yW, y.bust, q)) : lerp(cO, tO, Math.pow(frac(q, y.bust, yA), 1.3));
    const inner = q => o.vee ? (q <= k0 ? 0 : q <= yU2 ? iMax * Math.pow(frac(q, k0, yU2), 0.9) : q < k1 ? iMax * Math.pow(1 - frac(q, yU2, k1), 0.8) : q <= yV ? 0 : tI * Math.pow(frac(q, yV, yA), 1.15))
      : o.gap && q > k0 ? Math.max(o.gap * Math.pow(1 - Math.pow(1 - frac(q, k0, k0 + 5), 2.6), 1 / 2.6), tI * Math.pow(clamp((q - yV) / (yA - yV), 0, 1), 1.15))   /* o.gap: the cups do not meet. The opening is a long slot with a round bottom at the hips; the cups' inner edges run up side by side from it, and a short strap bridges the gap */
      : q <= k0 ? 0 : q < k1 ? (o.keyhole ? (o.gap || (nk === 2 ? 0.17 : 0.2)) * Math.pow(Math.sin(PI * ((frac(q, k0, k1) * nk) % 1)), 0.8) : 0) : q <= yV ? 0 : tI * Math.pow(frac(q, yV, yA), 1.15);
    const fr = (a, b) => [frac(a, yK, yA), frac(b, yK, yA)], inF = fnq(inner, yK, yA), outF = fnq(outer, yK, yA), fb = (a, b) => [frac(a, yK, yBk), frac(b, yK, yBk)], sideB = fnq(q => PI - lcB(q), yK, yBk);
    const segs = (inS, outS) => ({ cf: [inS, ...fr(yK, k0)], key: [inS, ...fr(k0, k1)], join: [inS, ...fr(k1, yV)], neck: [inS, ...fr(yV, yA)], leg: [outS, ...fr(yK, yLeg)], cut: [outS, ...fr(yLeg, y.bust)], arm: [outS, ...fr(y.bust, yA)], crotch: ['B', 0, 1], top: ['T', 0, 1] });
    const pieces = [
      { id: 'frontL', name: 'Front, left', chart: tc, grain: 0, nu: 14, nv: o.vee ? 90 : 56, B: lin([0, yK], [t0, yK]), T: lin([tI, yA], [tO, yA]), L: inF, R: outF, segs: segs('L', 'R') },
      { id: 'frontR', name: 'Front, right', chart: tc, grain: 0, nu: 14, nv: o.vee ? 90 : 56, B: lin([-t0, yK], [0, yK]), T: lin([-tO, yA], [-tI, yA]), L: mir(outF), R: mir(inF), segs: segs('R', 'L') },
      { id: 'back', name: 'Bottom back', chart: tc, grain: PI, nu: 20, nv: 16, B: lin([PI - t0, yK], [PI + t0, yK]), T: fnp(H, 3 * H, th => yBk - 2.2 * Math.pow(Math.cos(th - PI), 2)), L: sideB, R: mir(sideB, PI), segs: { legL: ['L', ...fb(yK, yLeg)], sideL: ['L', ...fb(yLeg, yBk)], legR: ['R', ...fb(yK, yLeg)], sideR: ['R', ...fb(yLeg, yBk)], crotch: ['B', 0, 1], top: ['T', 0, 1] } },
    ];
    const yBr = y.under + 2.5;
    if (o.split) {   // each front half is cut in two at the height of the ring: a cup above and a lower front below, four pieces that can each take their own fabric
      const lo = fnq(inner, yK, yBr), ro = fnq(outer, yK, yBr), lc = fnq(inner, yBr, yA), rc = fnq(outer, yBr, yA), f1 = (a, b) => [frac(a, yK, yBr), frac(b, yK, yBr)], f2 = (a, b) => [frac(a, yBr, yA), frac(b, yBr, yA)];
      const sLo = (inS, outS) => ({ cf: [inS, ...f1(yK, k0)], key: [inS, ...f1(k0, k1)], join: [inS, ...f1(k1, yBr)], leg: [outS, ...f1(yK, yLeg)], side: [outS, ...f1(yLeg, yLeg + hS)], cut: [outS, ...f1(yLeg + hS, yBr)], crotch: ['B', 0, 1], top: ['T', 0, 1] });
      const sCup = (inS, outS) => ({ neck: [inS, 0, 1], cut: [outS, ...f2(yBr, y.bust)], arm: [outS, ...f2(y.bust, yA)], bottom: ['B', 0, 1], top: ['T', 0, 1] });
      const iB = inner(yBr), oB = outer(yBr);
      pieces.splice(0, 2,
        { id: 'frontL', name: 'Lower front, left', chart: tc, grain: 0, nu: 14, nv: 90, B: lin([0, yK], [t0, yK]), T: lin([iB, yBr], [oB, yBr]), L: lo, R: ro, segs: sLo('L', 'R') },
        { id: 'frontR', name: 'Lower front, right', chart: tc, grain: 0, nu: 14, nv: 90, B: lin([-t0, yK], [0, yK]), T: lin([-oB, yBr], [-iB, yBr]), L: mir(ro), R: mir(lo), segs: sLo('R', 'L') },
        { id: 'cupL', name: 'Cup, left', chart: tc, grain: 0, nu: 14, nv: 28, B: lin([iB, yBr], [oB, yBr]), T: lin([tI, yA], [tO, yA]), L: lc, R: rc, segs: sCup('L', 'R') },
        { id: 'cupR', name: 'Cup, right', chart: tc, grain: 0, nu: 14, nv: 28, B: lin([-oB, yBr], [-iB, yBr]), T: lin([-tO, yA], [-tI, yA]), L: mir(rc), R: mir(lc), segs: sCup('R', 'L') });
    }
    const yG = y.crotch + 7, gs = fnq(q => outer(q) * 0.94, yK, yG);
    pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.94, yK], [t0 * 0.94, yK]), T: lin([-outer(yG) * 0.94, yG], [outer(yG) * 0.94, yG]), L: mir(gs), R: gs });
    const trims = [], extra = [];
    for (const sgn of [1, -1]) {
      const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right';
      if (o.block || o.blockLow) {   // colour blocking: each half is one fabric above the join and another below it (o.block: turn about; o.blockLow: the same below on both sides)
        const yJ = (k1 + yV) / 2, f = sgn > 0 ? { id: 'lowL', B: lin([0, yK], [t0, yK]), T: lin([inner(yJ), yJ], [outer(yJ), yJ]), L: fnq(inner, yK, yJ), R: fnq(outer, yK, yJ) } : { id: 'lowR', B: lin([-t0, yK], [0, yK]), T: lin([-outer(yJ), yJ], [-inner(yJ), yJ]), L: mir(fnq(outer, yK, yJ)), R: mir(fnq(inner, yK, yJ)) };
        pieces.push({ ...f, name: `Front, lower ${side}`, chart: tc, grain: 0, nu: 14, nv: 40, layer: 0.5, fab: o.blockLow || (sgn > 0 ? {} : o.block) }); extra.push(f.id);
      }
      if (o.halter) {   // a string from each cup up beside the neck; the two are tied in a bow at the nape and the ends hang a little
        const path = haltPath(body, shell, sgn, (tI + tO) / 2, yA), N = path[path.length - 1], zN = N[2];
        path.push([N[0] + sgn * 2.6, N[1] + 1.4, zN - 1.1], [N[0] + sgn * 5.2, N[1] + 0.6, zN - 1.3], [N[0] + sgn * 2.8, N[1] - 0.7, zN - 1.3], [N[0] + sgn * 0.5, N[1] - 0.3, zN - 1.5], [N[0] + sgn * 1.6, N[1] - 4, zN - 1.1], [N[0] + sgn * 2.4, N[1] - 8, zN - 0.6]);
        pieces.push({ id: 'strap' + sd, name: `Neck tie, ${side}`, ribbon: true, width: 1, nv: 60, small: true, ...(o.lace || o.trim ? { fab: o.lace || o.trim } : {}), path, out: P => P[2] < zN - 0.9 ? [0, 0, -1] : [P[0], 0, P[2]] });
      } else pieces.push({ ...strapOver(body, shell, ST, sgn, 'strap' + sd, `Shoulder strap, ${side}`, o.chainStraps ? 0.7 : 1, 0.6, yBk - 2.2 * Math.pow(Math.cos(0.6), 2) - 0.9 /* on the brief, whose top edge dips towards the middle */), ...(o.chainStraps ? { fab: CH } : o.trim ? { fab: o.trim } : {}) });
      if (!o.belt && !hS) {
        const path = []; for (let i = 0; i <= 8; i++) { const P = shell(sgn * lerp(wHip - 0.04, H + 0.12, i / 8), lerp(yLeg + 0.3, yBk - 0.8, i / 8)), n = outOf(P); path.push([P[0] + n[0] * 0.4, P[1], P[2] + n[2] * 0.4]); }
        pieces.push({ id: 'chain' + sd, name: o.side ? `Hip tie, ${side}` : `Hip chain, ${side}`, ribbon: true, width: o.side ? o.sideW || 1 : 0.7, nv: 16, small: true, fab: o.side ? (o.blockLow || o.side) : CH, path });
        if (o.hipRings) { const P = shell(sgn * (wHip - 0.04), yLeg + 0.3), n = outOf(P); trims.push(button('hipring' + sd, 'front' + sd, [P[0] + n[0] * 0.5, P[1], P[2] + n[2] * 0.5], [n[0], 0, n[2]], 1.7, 'ring')); extra.push('hipring' + sd); }
      }
    }
    if (o.belt) {   // one chain: from one top corner of the back, round the front (lying over it, not fixed to it), to the other
      const path = []; for (let i = 0; i <= 40; i++) { const th = lerp(H + 0.12, -H - 0.12, i / 40), P = shell(th, yBk - 0.8 - 2.2 * Math.pow(Math.max(0, Math.cos(th)), 1.5)), n = outOf(P); path.push([P[0] + n[0] * 0.7, P[1], P[2] + n[2] * 0.7]); }
      pieces.push({ id: 'chain', name: 'Waist chain', ribbon: true, width: 0.7, nv: 80, small: true, fab: CH, path });
    }
    const zp = (q, d = 0.9) => { const P = shell(0, q); return [0, q, P[2] + d]; };
    if (o.bow) { pieces.push({ id: 'bow', name: 'Bow', ribbon: true, width: 1.2, nv: 24, small: true, out: () => [0, 0, 1], path: [[-3.2, yV - 1.6, zp(yV)[2] - 0.2], [-0.4, yV, zp(yV)[2]], [-3, yV + 1.3, zp(yV)[2] - 0.2], [0, yV + 0.2, zp(yV)[2] + 0.1], [3, yV + 1.3, zp(yV)[2] - 0.2], [0.4, yV, zp(yV)[2]], [3.2, yV - 1.6, zp(yV)[2] - 0.2]] }); extra.push('bow'); }
    if (o.gap && o.tieBack) {   // one long lace at the height of the ring: across the front over both cups, round the sides and tied in a bow at the middle of the back
      const path = [], zB = shell(PI, yBr)[2] - 0.9;
      for (const sgn of [1, -1]) {   /* two laces, each knotted to its side of the ring and run round its own side to the bow */
        const pth = [[sgn * 1.35, yBr, zp(yBr, 1.3)[2]]];
        for (let i = 0; i <= 40; i++) { const P = shell(sgn * lerp(0.05, PI - 0.03, i / 40), yBr), n = outOf(P); if (Math.abs(P[0]) > 2.3 || i > 6) pth.push([P[0] + n[0] * 0.6, P[1], P[2] + n[2] * 0.6]); }
        const id = 'bridge' + (sgn > 0 ? 'L' : 'R'); pieces.push({ id, name: `Lace, ${sgn > 0 ? 'left' : 'right'}`, ribbon: true, width: 0.6, nv: 80, small: true, path: pth }); extra.push(id);
      }
      pieces.push({ id: 'tiebow', name: 'Bow of the lace', ribbon: true, width: 0.6, nv: 60, small: true, out: () => [0, 0, -1], path: [[1.2, yBr - 8, zB + 0.3], [0.5, yBr - 3, zB + 0.1], [0.2, yBr, zB], [3.6, yBr + 1.5, zB - 0.2], [3.8, yBr - 1.3, zB - 0.2], [0, yBr, zB - 0.3], [-3.8, yBr - 1.3, zB - 0.2], [-3.6, yBr + 1.5, zB - 0.2], [-0.2, yBr, zB], [-0.5, yBr - 3, zB + 0.1], [-1.2, yBr - 8, zB + 0.3]] }); extra.push('tiebow');
    } else if (o.gap) { const path = []; for (let i = 0; i <= 8; i++) { const P = shell(lerp(-o.gap - 0.04, o.gap + 0.04, i / 8), yBr), n = outOf(P); path.push([P[0] + n[0] * 0.5, P[1], P[2] + n[2] * 0.5]); }
      pieces.push({ id: 'bridge', name: 'Strap between the cups', ribbon: true, width: 1, nv: 16, small: true, path }); extra.push('bridge'); }
    if (o.ring) { trims.push(button('ring', 'frontL', zp(o.gap ? yBr : (k1 + yV) / 2, o.gap ? 1 : 0.6), [0, 0, 1], 1.5, 'ring')); extra.push('ring'); }
    if (o.ring2) { trims.push(button('ring2', 'frontL', zp((k0 + k1) / 2, 0.6), [0, 0, 1], 1.3, 'ring')); extra.push('ring2'); }
    if (o.block) pieces.find(p => p.id === 'frontL').fab = o.block;
    if (o.blockLow) for (const id of ['back', 'gusset']) pieces.find(p => p.id === id).fab = o.blockLow;
    if (o.backBand) {   // a band round the back at the height of the under-bust, from the outside of one cup to the outside of the other
      const yBd = y.bust - Math.max(1.5, 0.6 + o.backBand / 2), path = [], a0 = outer(yBd) - 0.03;   /* the band or tie starts on the cup's outer edge near its widest, so it is attached; lower down it hung free under the cup */
      for (let i = 0; i <= 40; i++) { const P = shell(lerp(a0, TAU - a0, i / 40), yBd), n = outOf(P); path.push([P[0] + n[0] * 0.5, P[1], P[2] + n[2] * 0.5]); }
      pieces.push({ id: 'bband', name: o.backBand < 2 ? 'Back tie' : 'Back band', ribbon: true, width: o.backBand, nv: 60, small: true, ...(o.trim ? { fab: o.trim } : {}), path }); extra.push('bband');
    }
    if (o.backFab) for (const id of ['back', 'gusset']) pieces.find(p => p.id === id).fab = o.backFab;
    if (o.waistBand) {   // a narrow belt of the trim cloth right round the waist, lying over the front
      const path = []; for (let i = 0; i <= 64; i++) { const P = shell(-PI + TAU * i / 64, yW - 1), n = outOf(P); path.push([P[0] + n[0] * 0.8, P[1], P[2] + n[2] * 0.8]); }
      pieces.push({ id: 'wbelt', name: 'Waist belt', ribbon: true, width: o.waistBand, nv: 96, small: true, ...(o.trim ? { fab: o.trim } : {}), path }); extra.push('wbelt');
    }
    if (o.lace) {   // a cord laced to and fro across the open front, tied in a bow at the bottom
      const path = [], N = 7, zl = (th, q, d = 0.9) => { const P = shell(th, q), n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
      path.push(zl(-0.5, yV - 7), zl(-0.12, yV - 0.5), zl(0.34, yV - 1.6), zl(0.02, yV + 0.2));
      for (let i = 0; i <= N; i++) { const q = lerp(yV + 1.6, y.bust - 1.5, i / N); path.push(zl((i & 1 ? -1 : 1) * (inner(q) + 0.05), q)); }
      pieces.push({ id: 'lace', name: 'Front lacing', ribbon: true, width: 0.8, nv: 120, small: true, fab: o.lace, path }); extra.push('lace');
    }
    const edge = (o.split ? ['frontL', 'frontR'].flatMap(p => ['leg', 'cut', 'key', 'join'].map(e => p + '.' + e)).concat(['cupL', 'cupR'].flatMap(p => ['cut', 'arm', 'neck'].map(e => p + '.' + e))) : ['frontL', 'frontR'].flatMap(p => ['leg', 'cut', 'arm', 'neck', ...(o.keyhole || o.vee ? ['key'] : []), ...(o.gap ? ['join'] : [])].map(e => p + '.' + e))).concat(['back.legL', 'back.legR', 'back.top']);
    const ops = [
      { name: 'Centre front seam', machine: 'overlock4', seam: 'superimposed', joins: o.gap ? [J('frontL.cf', 'frontR.cf')] : [J('frontL.cf', 'frontR.cf'), J('frontL.join', 'frontR.join')], bring: ['frontL', 'frontR'], note: o.gap ? 'The two front halves are joined only from the crotch up to the waist. Above that they stay apart all the way up: the opening carries on between the cups, whose inner edges run side by side.' : o.vee ? 'The two front halves are joined only from the crotch up to the point of the V. Above it they part into two bands that run up and out to the sides of the bust; the belly is bare between them.' : o.keyhole ? 'The two front halves are joined from the crotch up to the waist and again just under the bust. Between those two seams they stay apart, which makes the oval opening.' : 'The two front halves are joined down the centre from just under the bust to the crotch. Above that they part into the two cups.' },
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('frontR.crotch+frontL.crotch', 'back.crotch', 0.15)], bring: ['back'], note: 'This short seam is the only place where the front and the back are sewn to each other. Everything else that joins them is strap or chain.' },
      { name: 'Apply elastic to every edge', machine: 'zigzag', seam: 'elastic', stitch: edge.map(e => ({ e, in: 0.25, zig: true })), note: 'A suit cut away this far is mostly edge. Narrow elastic is stretched slightly and zigzagged round every one, so the cut-outs hold their shape against the body.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: edge.map(e => ({ e, in: 0.7, rows: 2 })), note: 'The elasticated edge is folded under and held by a coverstitch.' },
      o.belt ? { name: 'Attach the waist chain to the back', machine: 'bartack', seam: 'bartack', bring: ['chain'], tacks: [['chain', 0.5, 0.02], ['chain', 0.5, 0.98]], note: 'A small loop of cloth is bartacked to each top corner of the back, and the two ends of one chain are linked to them. The chain goes round the front of the body lying over the suit, but is not fixed to the front: it is what holds the back up, and the front hangs free under it.' }
        : { name: 'Attach the hip chains', machine: 'bartack', seam: 'bartack', bring: ['chainL', 'chainR'], tacks: [['chainL', 0.5, 0.05], ['chainL', 0.5, 0.95], ['chainR', 0.5, 0.05], ['chainR', 0.5, 0.95]], note: 'A small loop of cloth is bartacked to the front at each hip and to each top corner of the back. A length of chain is linked between them, so the suit has no side seams at all.' },
      { name: o.halter ? 'Attach the neck ties' : 'Attach the shoulder straps', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR', ...extra], tacks: o.halter ? [['strapL', 0.5, 0.02], ['strapR', 0.5, 0.02]] : [['strapL', 0.5, 0.02], ['strapL', 0.5, 0.98], ['strapR', 0.5, 0.02], ['strapR', 0.5, 0.98]], note: `${o.halter ? 'A long string is bartacked to the point of each cup. The wearer ties the two in a bow behind the neck; that bow holds the whole front up, and nothing runs down the back.' : (o.chainStraps ? 'Chain straps link' : 'Thin straps run') + ' from the point of each cup over the shoulder and down to the top of the back.'} ${o.gap && o.tieBack ? 'An open metal ring sits in the gap between the cups. A lace is knotted to each side of it and caught to the cup it crosses; the two run on round the sides and the wearer ties them in a bow at the back. Drawn tight, they hold the cups against the body.' : o.gap ? 'A short strap with a ring at its middle is bartacked across the gap between the cups, and is all that holds them together.' : o.bow ? 'A small bow covers the join between the cups.' : o.ring ? 'A metal ring is caught between the cups where they meet.' : ''}` },
    ];
    if (hS) ops.splice(ops.findIndex(q => q.name === 'Attach the hip chains'), 1, { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.side', 'back.sideL', 0.2), J('frontR.side', 'back.sideR', 0.2)], note: 'The front and the back each narrow to a point at the hip, and the two points are joined in a seam only a couple of centimetres long. Above it the side is bare up to the lace; below it is the leg opening.' });
    if (o.side) { const q = ops.find(q => q.name === 'Attach the hip chains'); q.name = 'Attach the hip ties'; q.note = `A narrow band of cloth with elastic inside runs from the front at each hip to the top corner of the back${o.hipRings ? ', through a metal ring at the front' : ''}. It takes the place of a side seam, so the hips stay bare.`; }
    if (o.split) ops.splice(1, 0, { name: 'Join the cups to the lower fronts', machine: 'overlock4', seam: 'superimposed', joins: [J('cupL.bottom', 'frontL.top'), J('cupR.bottom', 'frontR.top')], bring: ['cupL', 'cupR'], note: 'Each front half is cut in two at the height of the ring: a cup above and a lower front below. The two are joined in a level seam under the bust, which the lace later lies along. Because they are separate pieces, each of the four can be cut from its own fabric.' });
    if (o.block || o.blockLow) ops.splice(1, 0, { name: 'Join the upper and lower fronts', machine: 'overlock4', seam: 'superimposed', bring: ['lowL', 'lowR'], stitch: [{ e: 'lowL.t', in: 0.3 }, { e: 'lowR.t', in: 0.3 }], note: `Each front half is cut in two at the ring, the upper part from one fabric and the lower from another${o.blockLow ? '' : ', turn about'}, and the two are joined there. Here the lower parts are drawn as a second layer over a full-length half.` });
    return { pieces, trims, ops };
  }

  // Swimwear lies on the torso shell, and round the hips on the body itself. The body's crotch has length from
  // front to back, so the cloth cannot stop at the crotch line: below it the chart carries on *under* the body,
  // SWIM_U centimetres of cloth from the front (and from the back) to the middle of the crotch, where the two
  // meet in the crotch seam. Most of that strip lies between the thighs.
  const SWIM_U = 10;
  const swimChart = (body, soft = true) => {
    const base = SF.makeShell(body, { ease: 0.45, loose: 0, soft }), yc = body.y.crotch, zmid = body.legSect(yc).cz;
    const hugAt = (th, yy) => {
      const P = base(th, yy); if (yy > yc + 11) return P;
      const back = Math.cos(th) < 0, zs = body.legSurf(P[0], yy, back); if (zs === null) return P;
      P[2] = lerp(P[2], back ? Math.min(P[2], zs - 0.6) : Math.max(P[2], zs + 0.6), 1 - smooth(yc + 8, yc + 11, yy)); return P;
    };
    // Below the crotch line the cloth first follows the body down to where the thighs part (D cm), then turns
    // under and runs level to the middle.
    const D = 3.6, tD = D / SWIM_U;
    const bodyZ = (x, yy, back) => body.legSurf(x, yy, back) ?? body.legSurf(body.lower(1, 0, yy)[0] + 0.45, yy, back) ?? zmid;
    const shell = (th, yy) => {
      if (yy >= yc) return hugAt(th, yy);
      const E = hugAt(th, yc), back = Math.cos(th) < 0, t = clamp((yc - yy) / SWIM_U, 0, 1);
      const sg = (back ? -1 : 1) * (0.6 + 0.5 * Math.min(1, t / (0.4 * tD))), x = E[0] * (1 - 0.3 * smooth(0, tD, t));   // the strip narrows a little as it goes between the thighs
      if (t <= tD) return [x, yy, bodyZ(x, yy, back) + sg];
      const u = (t - tD) / (1 - tD);
      return [x, yc - D - 0.4 * Math.sin(PI * u / 2), lerp(bodyZ(x, yc - D, back) + sg, zmid, u)];
    };
    // For the pattern the crotch strip is level from side to side. Worn, it is pushed in and out by the thighs; measured
    // along that, it came out three times as wide as it is, with a spike on each side.
    const flat = (th, yy) => { if (yy >= yc) return shell(th, yy); const E = hugAt(th, yc); return [E[0] * (1 - 0.3 * smooth(0, tD, clamp((yc - yy) / SWIM_U, 0, 1))), yy, E[2]]; };
    // worn, it follows the legs' stance as the body under it does; the pattern is unrolled from the resting shape
    return { shell, chart: { flat, f: (th, q) => { const P = shell(th, q); return body.poseLeg(P[0] >= 0 ? 1 : -1, P); }, f0: shell, orient: 1, yq: true } };
  };
  // Lower edge of a swimsuit or bikini bottom: the leg opening from the crotch strip out to the side seam.
  function legCurve(body, shell, yK, yLeg, expo, round = false) {   // round: the opening passes level over the hip, so front and back meet there in one curve and not in a peak
    const half = 3.3;
    return q => {
      if (q >= yLeg) return PI / 2;
      const a = Math.max(half + 0.5, body.sect(Math.min(q, body.y.hip)).a), th0 = Math.asin(clamp(half / a, 0, 1));
      const t = clamp((q - yK) / (yLeg - yK), 0, 1), f = Math.pow(t, expo);
      return th0 + (PI / 2 - th0) * (round ? 1 - Math.pow(1 - f, 0.6) : f);
    };
  }

  // Optional zip down the centre front or the centre back of a swimsuit (fit.zip: 0 none, 1 front, 2 back).
  // The panel is slashed from the neckline and the zip set into the slash. Returns the zip piece and its operation.
  function swimZip(which, body, shell, ynF, ynB, yK, yMin = -1e9) {
    if (!which) return null;
    const y = body.y, back = which === 2, th = back ? PI : 0, yTop = (back ? ynB(PI) : ynF(0)) - 0.3, yBot = Math.max(yMin, Math.min(yTop - 8, back ? y.hip + 5 : y.waist + 2)), sg = back ? -1 : 1;
    const path = []; for (let i = 0; i <= 12; i++) { const P = shell(th, lerp(yBot, yTop, i / 12)); path.push([0, P[1], P[2] + sg * 0.5]); }
    const id = back ? 'back' : 'front', v0 = frac(yBot, yK, yTop + 0.3), row = du => ({ p: id, uv: [[0.5 + du, v0], [0.5 + du, 0.985]] });
    return {
      piece: { id: 'zip', name: back ? 'Back zip' : 'Front zip', kind: 'zip', ribbon: true, width: 2.4, nv: 30, path, out: () => [0, 0, sg] },
      op: { name: back ? 'Set in the back zip' : 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], stitch: [row(-0.035), row(0.035), { p: id, uv: [[0.465, v0], [0.535, v0]] }],
        note: `The ${id} is slashed down the centre from the neckline and the zip is set into the slash with a zipper foot, then stitched across below its stop. A zip tape does not stretch, so this is the one place on a swimsuit sewn with a plain lockstitch. ${back ? 'A back zip gets a long pull cord so the wearer can reach it.' : 'A front zip gets a small flap of cloth behind it and a garage at the top to keep the slider off the skin.'}` },
    };
  }

  // Swimsuits made of separate panels: a bikini bottom, a top built from a few flat panels laid on the body, and
  // bands or straps that join the two. Unlike the other swimsuits these are not the same on both sides.
  //   'tricolor': a one-shoulder top in two colours, a slanting band round the waist, a bottom in a third colour
  //   'shoulder': a bandeau with a draped panel to one shoulder and one slanting strap down to the bottom
  //   'cross':    two panels that cross over the chest to tie behind the neck, on a wide band, with two sashes
  //               from the band to a high-waisted bottom
  function panelsuit(body, fit, kind) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), bt = body.bustTh;
    const bot = bikini(body, { rise: fit.rise, side: fit.side, cup: 100 }, { bottomOnly: true }), pieces = bot.pieces, ops = bot.ops, trims = [];
    const yTopB = y.hip + fit.rise, yUb = y.under - 1.5, yU = y.armpit - 3, top = [], bands = [], tacks = [];
    const zl = (th, q, d = 0.6) => { const P = shell(th, q), n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
    const rib = (id, name, width, pts, fab, nv = 40) => { pieces.push({ id, name, ribbon: true, width, nv, small: true, ...(fab ? { fab } : {}), path: pts.map(p => p.length === 3 && Math.abs(p[0]) > 7 ? p : zl(p[0], p[1], p[2])) }); bands.push(id); tacks.push([id, 0.5, 0.03], [id, 0.5, 0.97]); };
    // A band that lies on the body: a strip of the given width along a line of (angle, height) points. It is a panel on
    // the body's own surface, so it follows the waist in and out; a ribbon strung through the same points stood off
    // the body like a hoop wherever the surface leans.
    const strip = (id, name, width, pts, fab, layer = 0.5) => {
      const P = pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse(), a0 = P[0][0], a1 = P[P.length - 1][0];
      const mid = u => { const th = lerp(a0, a1, u); let i = 1; while (i < P.length - 1 && P[i][0] < th) i++; const A = P[i - 1], B = P[i], t = clamp((th - A[0]) / ((B[0] - A[0]) || 1), 0, 1), slope = (B[1] - A[1]) / (14 * ((B[0] - A[0]) || 1)); return [th, lerp(A[1], B[1], t), width / 2 * Math.min(1.6, Math.hypot(1, slope))]; };
      const edge = sg => u => { const c = mid(u); return [c[0], c[1] + sg * c[2]]; }, end = u => v => { const c = mid(u); return [c[0], c[1] + (2 * v - 1) * c[2]]; };
      pieces.push({ id, name, chart: tc, grain: (a0 + a1) / 2, nu: Math.max(16, Math.round(Math.abs(a1 - a0) * 16)), nv: 2, layer, rot: true, ...(fab ? { fab } : {}), B: edge(-1), T: edge(1), L: end(0), R: end(1) });
      bands.push(id); tacks.push([id, 0.03, 0.5], [id, 0.97, 0.5]);
    };
    const panel = (sp, fab, layer) => { pieces.push({ chart: tc, nu: 20, nv: 22, ...(fab ? { fab } : {}), ...(layer ? { layer } : {}), ...sp }); top.push(sp.id); };
    const gem = (id, host, th, q) => { const P = shell(th, q), n = outOf(P); trims.push(button(id, host, [P[0] + n[0] * 0.6, P[1], P[2] + n[2] * 0.6], n, 1.5, 'tack')); bands.push(id); };
    let note = '';
    if (kind === 'tricolor' || kind === 'shoulder') {
      const tri = kind === 'tricolor', sw = tri ? 3.6 : 2.6, ST = strapTop(body, shell, yU, { at: 0.5, x: 0.5, w: sw }), tF = ST.tF, yA = ST.yA, dw = sw / 26, B2 = tri ? { colour: '#ffe338' } : null;
      const yT = tri ? yU : y.bust + 5.5, sag = t => 2.2 * Math.sin(PI * t);
      // the top front: from the side seam under the strap arm, up the armhole to the shoulder, and down the slanting neckline to the other side
      const neckline = (a, t) => [lerp(a, H, t), lerp(yA, yT - 2, t) - sag(t)];
      if (tri) panel({ id: 'topF', name: 'Top front', grain: 0, nv: 26, B: lin([-H, yUb], [H, yUb]), R: lin([H, yUb], [H, yT - 2]),
        L: v => v < 0.45 ? [-H, lerp(yUb, yU, v / 0.45)] : [lerp(-H, -tF - dw, Math.pow((v - 0.45) / 0.55, 0.8)), lerp(yU, yA, (v - 0.45) / 0.55)],
        T: u => u < 0.15 ? [lerp(-tF - dw, -tF + dw, u / 0.15), yA] : neckline(-tF + dw, (u - 0.15) / 0.85) });
      else panel({ id: 'topF', name: 'Bandeau front', grain: 0, B: lin([-H, yUb], [H, yUb]), T: u => [lerp(-H, H, u), yT - 2 + 2 * Math.pow(Math.sin(PI * u), 0.6)], L: lin([-H, yUb], [-H, yT - 2]), R: lin([H, yUb], [H, yT - 2]) });
      panel({ id: 'topB', name: tri ? 'Top back' : 'Bandeau back', grain: PI, nv: 8, B: lin([H, yUb], [3 * H, yUb]), T: lin([H, yT - 2], [3 * H, tri ? yU : yT - 2]), L: lin([H, yUb], [H, yT - 2]), R: lin([3 * H, yUb], [3 * H, tri ? yU : yT - 2]) });
      // the second panel: from the shoulder, slanting down over the far breast to the far side
      const a1 = tri ? -tF : -tF - dw, a2 = -tF + dw, yS = tri ? yA - 0.3 : yA;
      panel({ id: 'drape', name: tri ? 'Slanting panel' : 'Draped panel', grain: 0.6, nv: 26, B: lin([tri ? 0.3 : -0.5, yUb + 1], [H, yUb + 0.5]), L: lin([tri ? 0.3 : -0.5, yUb + 1], [a1, yS]), T: lin([a1, yS], [a2, yS]),
        R: v => v < 0.3 ? [H, lerp(yUb + 0.5, yT - 2, v / 0.3)] : (t => [lerp(H, a2, t), lerp(yT - 2, yS, t) - sag(1 - t)])((v - 0.3) / 0.7) }, B2 || {}, 0.6);
      const strap = strapOver(body, shell, ST, -1, 'strap', 'Shoulder strap', sw, 0.8, (tri ? yU : yT - 2) - 0.6); pieces.push(strap); bands.push('strap'); tacks.push(['strap', 0.5, 0.03], ['strap', 0.5, 0.97]);
      if (tri) {
        // the waist band: a slanting loop, high under the top on one side and low on the bottom at the other hip. Round
        // each of those two places it runs level for a stretch, tucked under the edge it is sewn to.
        const hi = yUb + 0.6, lo = yTopB - 0.6, loop = []; for (let i = 0; i <= 64; i++) { const th = H - TAU + TAU * i / 64; loop.push([th, lerp(lo, hi, (1 + clamp(1.45 * Math.cos(th - H), -1, 1)) / 2)]); }
        strip('wband', 'Waist band', 3.2, loop, B2, -0.3); tacks.push(['wband', 0.5, 0.5]);
        const P = zl(-H, yTopB - 0.6, 0.9); rib('tie', 'Side tie', 1, [P, [P[0] - 2.6, P[1] + 2, P[2] + 0.6], [P[0] - 4.2, P[1] - 0.6, P[2] + 0.6], [P[0] - 1.2, P[1] - 1.2, P[2] + 0.4], [P[0] - 2.2, P[1] - 8, P[2] + 0.8], [P[0] - 2.8, P[1] - 14, P[2] + 0.5]], { colour: '#ff2f9c' });
        for (const id of ['botF', 'botB', 'gusset']) pieces.find(p => p.id === id).fab = { colour: '#ff2f9c' };
        tacks.push(['drape', 0.5, 0.97], ['drape', 0.95, 0.1]); note = 'The top is two panels: one from the shoulder down the strap side and round under the bust, and a second in another colour slanting from the same shoulder over the other breast. A band of the second colour runs round the waist on a slant, from under the top on one side to the bottom on the other, and is all that joins the two. On the real suit a slit is left open between the two panels below the shoulder; here the second panel simply lies over the first.';
      } else {
        strip('slant', 'Slanting strap', 2.4, [[0.06, yUb + 0.8], [-0.3 * H, lerp(yUb, yTopB, 0.4)], [-0.62 * H, lerp(yUb, yTopB, 0.75)], [-0.84 * H, yTopB - 0.8]], null, -0.3);
        gem('gem1', 'topF', 0.02, yUb + 3.2); gem('gem2', 'botF', -0.8 * H, yTopB - 0.8);
        note = 'A bandeau goes round the chest. A second panel is draped from one shoulder down over the far side of it and gathered at the centre under a metal ornament. One strap runs on a slant from that ornament down to the opposite hip, where a second ornament joins it to the bottom; nothing else joins top and bottom.';
      }
    } else {   // cross, or wrap: the same two crossing panels in one colour, with no band under them
      const wrap = kind === 'wrap', PINK = { colour: '#f22fc2' }, PURPLE = wrap ? {} : { colour: '#6a22b4' }, yX = lerp(y.armpit, y.shoulder, 0.78), bs = SF.makeShell(body, { ease: 0.5 }), b0 = yUb - 3.2, b1 = yUb + 1.4;
      if (!wrap) pieces.push({ id: 'band', name: 'Under-bust band', chart: torsoChart(bs), grain: PI, nu: 40, nv: 3, layer: 1.2, rot: true, fab: PINK, B: lin([0, b0], [TAU, b0]), T: lin([0, b1], [TAU, b1]), L: lin([0, b0], [0, b1]), R: lin([TAU, b0], [TAU, b1]) }); if (!wrap) top.push('band');
      for (const sgn of [1, -1]) {
        const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', m = f => sgn > 0 ? f : mir(f), bulge = (a, b, d) => v => { const c = lin(a, b)(v); return [c[0] + d * Math.sin(PI * Math.pow(v, 0.7)), c[1]]; };
        const sp = { id: 'cross' + sd, name: `Crossing panel, ${side}`, grain: sgn * 0.3, nv: 30, B: m(lin([0.05, yUb + 0.6], [bt + 0.62, yUb + 0.6])), T: m(lin([-0.36, yX], [-0.1, yX])), L: m(bulge([0.05, yUb + 0.6], [-0.36, yX], -0.06)), R: m(bulge([bt + 0.62, yUb + 0.6], [-0.1, yX], 0.2)) };
        if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); }
        panel(sp, sgn > 0 ? {} : PURPLE, sgn > 0 ? 0.6 : 1.0);
        const path = haltPath(body, shell, -sgn, 0.23, yX - 0.4); pieces.push({ id: 'tie' + sd, name: `Neck tie, ${side}`, ribbon: true, width: 2.6, nv: 50, small: true, fab: sgn > 0 ? {} : PURPLE, path, out: P => [P[0], 0, P[2]] }); bands.push('tie' + sd); tacks.push(['tie' + sd, 0.5, 0.03]);
        if (!wrap) strip('sash' + sd, `Sash, ${side}`, 3.2, [[sgn * 0.62, b0 + 1.2], [sgn * 0.3, lerp(b0, yTopB, 0.45)], [-sgn * 0.04, lerp(b0, yTopB, 0.85)], [-sgn * 0.14, yTopB - 1]], PINK, sgn > 0 ? 0.4 : 0.8);
      }
      if (wrap) {
        strip('btie', 'Back tie', 1.2, [[bt + 0.55, yUb + 1.4], [PI, yUb + 1.4], [TAU - bt - 0.55, yUb + 1.4]], null, 0.3);
        strip('side', 'Side strip', 2.6, [[0.42 * H, yTopB - 0.8], [0.6 * H, lerp(yTopB, yUb, 0.5)], [bt + 0.5, yUb + 1.2]], null, 0.3); gem('buckle', 'botF', 0.44 * H, yTopB + 0.6);
      } else {
        rib('knot', 'Centre loop', 2.4, [[0, yTopB + 2.6, 1.3], [0, yTopB + 0.6, 1.5], [0, yTopB - 1.6, 1.2]]);
        const P = shell(PI, yUb - 0.9); trims.push(button('clasp', 'band', [0, P[1], P[2] - 0.5], [0, 0, -1], 1.2, 'tack')); bands.push('clasp');
      }
      note = wrap ? 'Two panels of the same cloth cross over the chest and become ties behind the neck; a thin tie holds them round the back. On one side only, a strip runs down from the top to the bottom, joined to it by a metal buckle. The other side is bare from the bust to the hip. On the real suit the neck ties cross again down the back; here they are knotted at the nape.' : 'Two panels start at the band under each breast, cross over the middle of the chest and become ties that are knotted behind the neck. They sit on a wide band that closes with a clasp at the back. Two sashes run from the band down to the middle of the high-waisted bottom, where a loop of cloth gathers them; the belly shows between and beside them. On the real suit a curved wire runs under each cup and the bottom has a small opening below the loop; neither is modelled.';
    }
    const edges = top.filter(id => id !== 'band').flatMap(id => ['l', 'r', 't', 'b'].map(e => id + '.' + e));
    ops.push({ name: 'Elasticate and hem the panels of the top', machine: 'cover', seam: 'hem', bring: top, stitch: edges.map(e => ({ e, in: 0.5, rows: 2 })), note: 'Each panel of the top is finished on its own: elastic round the edges, turned under and coverstitched.' });
    if (top.includes('band')) ops.push({ name: 'Sew the panels into the band', machine: 'cover', seam: 'hem', stitch: [{ e: 'band.t', in: 0.3, rows: 2 }, { e: 'band.b', in: 0.3 }], note: 'The band is a folded strip with wide elastic inside; the lower edges of the two crossing panels are caught in its fold.' });
    ops.push({ name: 'Join top and bottom', machine: 'bartack', seam: 'bartack', bring: bands, tacks, note });
    return { pieces, trims, ops };
  }

  // Cross-wrap swimsuit: two wide halves that start at the sides of the bust, cross over the upper chest and narrow
  // into straps. Each strap goes over the far shoulder and comes back across the bare back, so the two cross there
  // too, and ends at its own half's outer corner. The bottom's sides rise in two narrow points to those same
  // corners, so top and bottom are joined with no strap between them.
  function crosswrap(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), bt = body.bustTh;
    // The bottom has no straps of its own: its sides are cut to rise in two narrow points that reach the top's outer corners.
    const yE = y.under - 0.5, yTb = y.neck - 3.5, tb = angX(shell, yTb, 4.6 * body.M.chest / 92), aS = H - 0.04, a0 = 0.34, yHi = yE + 0.8;
    const bot = bikini(body, { rise: fit.rise, side: fit.side, cup: 100 }, { bottomOnly: true, highSides: yHi, backCut: 2 }), pieces = bot.pieces, ops = bot.ops, trims = [];
    const fr = q => frac(q, yE, yTb), inner = q => lerp(a0, -tb - 0.08, Math.pow(fr(q), 0.6)), outer = q => lerp(aS, -tb + 0.08, Math.pow(fr(q), 1.35));
    const lift = (P, d = 0.5) => { const n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
    // the point of the front or the back surface that is x out from the middle at height q
    const onX = (x, q, back) => { const ax = Math.abs(x), sg = x < 0 ? -1 : 1; if (shell(H, q)[0] <= ax) return shell(sg * H, q); let lo = 0, hi = H; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (shell(back ? PI - m : m, q)[0] < ax) lo = m; else hi = m; } const m = (lo + hi) / 2; return shell(sg * (back ? PI - m : m), q); };
    const ids = [], tacks = [];
    for (const sgn of [1, -1]) {
      const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', m = f => sgn > 0 ? f : mir(f), sx = -sgn;
      const sp = { id: 'bod' + sd, name: `Crossing half, ${side}`, chart: tc, grain: sgn * 0.4, nu: 30, nv: 30, layer: sgn < 0 ? 1.1 : 0.5, B: m(u => [lerp(inner(yE), outer(yE), u), yE - 2.4 * Math.sin(PI * u)]), T: m(lin([inner(yTb), yTb], [outer(yTb), yTb])), L: m(fnq(inner, yE, yTb)), R: m(fnq(outer, yE, yTb)) };
      if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); }
      pieces.push(sp);
      // the strap: up the front to the far shoulder, over it, and straight across the back to this half's own side
      const A = shell(sx * tb, yTb), xA = Math.abs(A[0]); let lo = y.shoulder - 1, hi = y.neck; for (let i = 0; i < 18; i++) { const q = (lo + hi) / 2; if (shell(H, q)[0] > xA + 0.6) lo = q; else hi = q; }
      const qs = lo, path = [lift(shell(sx * tb, yTb - 0.8))];
      for (let i = 1; i <= 3; i++) path.push(lift(onX(sx * lerp(xA, xA + 0.6, i / 4), lerp(yTb, qs, i / 4), false)));
      { const S = shell(sx * H, qs); path.push([S[0], S[1] + 0.5, S[2]]); }
      const yS = yE - 0.3, xS = shell(H, yS)[0];
      for (let i = 1; i <= 34; i++) { const t = Math.pow(i / 34, 2.2) /* close together over the top of the shoulder, or the strap cuts through it */, q = lerp(qs, yS, t), L = lift(onX(lerp(sx * (xA + 0.6), -sx * xS, t), q, true)); path.push([L[0], L[1] + 0.5 * (1 - smooth(0, 5, qs - q)), L[2]]); }
      path.push(lift(shell(sgn * aS, yE + 0.2)));
      pieces.push({ id: 'strap' + sd, name: `Cross-back strap, ${side}`, ribbon: true, width: 1.6, nv: 120, small: true, path, out: c => { const b = smooth(6, 0, qs - c[1]); return norm([c[0] * (1 - b), b * 8, c[2]]); } }); ids.push('strap' + sd); tacks.push(['strap' + sd, 0.5, 0.02], ['strap' + sd, 0.5, 0.98]);
    }
    ops.push({ name: 'Elasticate and hem the crossing halves', machine: 'cover', seam: 'hem', bring: ['bodL', 'bodR'], stitch: ['bodL', 'bodR'].flatMap(id => ['l', 'r', 'b'].map(e => ({ e: id + '.' + e, in: 0.5, rows: 2 }))), note: 'Each half is finished on its own: narrow elastic round its three edges, turned under and coverstitched. The two are not sewn to each other anywhere; they simply cross, one lying over the other.' });
    ops.push({ name: 'Attach the straps and join top to bottom', machine: 'bartack', seam: 'bartack', bring: ids, tacks, note: 'Each half narrows into a strap. It goes over the far shoulder, comes straight back across the bare back and is bartacked to its own half\'s outer corner, so the straps cross twice, once on the chest and once on the back. The bottom has no straps of its own: its sides are cut to rise in two narrow points, and each point is bartacked to the same corner of the top, so the suit is one piece and the belly and the small of the back are bare.' });
    return { pieces, trims, ops };
  }

  function swimsuit(body, fit, o = {}) {   // o.front: the front panel's own fabric
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body);
    const yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3, ST = strapTop(body, shell, yU, o.st), yT = ST.yA, yS = yT, rise = lerp(y.shoulder, y.neck, 0.68) - yT;
    const lcF = legCurve(body, shell, y.crotch, yLeg, o.legF || 2.3), lcB = legCurve(body, shell, y.crotch, yLeg, 0.85);
    const nF = ST.neckF(Math.max(1.5, fit.neck - rise)), nB = ST.neckB(Math.max(1.5, fit.back - rise)), ynF = o.neck ? o.neck(ST, shell, fit) : (th => nF(th)), ynB = th => nB(th - PI);
    const fr = (a, b) => [frac(a, yK, yT), frac(b, yK, yT)];
    const segs = { legR: ['L', ...fr(yK, yLeg)], sideR: ['L', ...fr(yLeg, yU)], armR: ['L', ...fr(yU, yS)], legL: ['R', ...fr(yK, yLeg)], sideL: ['R', ...fr(yLeg, yU)], armL: ['R', ...fr(yU, yS)], crotch: ['B', 0, 1], neck: ['T', 0, 1] };
    const sideF = fnq(q => lcF(q) - ST.armF(q), yK, yT), sideB = fnq(q => PI - (lcB(q) - ST.armB(q)), yK, yT);
    const t0 = lcF(yK);
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: o.nu || 20, nv: 34, ...(o.front ? { fab: o.front, ...(o.frontPlace ? { place: true } : {}) } : {}), B: lin([-t0, yK], [t0, yK]), T: fnp(-ST.tF, ST.tF, ynF), L: mir(sideF), R: sideF, segs },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: 20, nv: 34, ...(o.backFab ? { fab: o.backFab } : {}), B: lin([PI - t0, yK], [PI + t0, yK]), T: fnp(PI - ST.tB, PI + ST.tB, ynB), L: sideB, R: mir(sideB, PI),
        segs: { legL: ['L', ...fr(yK, yLeg)], sideL: ['L', ...fr(yLeg, yU)], armL: ['L', ...fr(yU, yS)], legR: ['R', ...fr(yK, yLeg)], sideR: ['R', ...fr(yLeg, yU)], armR: ['R', ...fr(yU, yS)], crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
    ];
    const yG = y.crotch + 7, gs = fnq(q => lcF(q) * 0.96, yK, yG);
    pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.96, yK], [t0 * 0.96, yK]), T: lin([-lcF(yG) * 0.96, yG], [lcF(yG) * 0.96, yG]), L: mir(gs), R: gs });
    pieces.push({ ...ST.strap(1, 'strapL', 'Shoulder strap, left', o.strapW || 2.2), ...(o.strapFab ? { fab: o.strapFab } : {}) }, { ...ST.strap(-1, 'strapR', 'Shoulder strap, right', o.strapW || 2.2), ...(o.strapFab ? { fab: o.strapFab } : {}) });
    const binds = [];
    if (o.bind) {   // a visible binding in another cloth: a band along every edge, lying on the suit
      const w = o.bind.w || 1.6, d = w / 14, fab = o.bind.fab;
      const along = (id, name, q0, q1, f, inw) => { const a = q => f(q) + Math.min(0, inw) * d, b = q => f(q) + Math.max(0, inw) * d; pieces.push({ id, name, chart: tc, grain: f((q0 + q1) / 2), nu: 3, nv: 26, layer: 0.6, fab, L: fnq(a, q0, q1), R: fnq(b, q0, q1), B: lin([a(q0), q0], [b(q0), q0]), T: lin([a(q1), q1], [b(q1), q1]) }); binds.push(id); };
      const across = (id, name, a0, a1, yn) => { pieces.push({ id, name, chart: tc, grain: (a0 + a1) / 2, nu: 26, nv: 2, layer: 0.6, fab, rot: true, B: fnp(a0, a1, th => yn(th) - w), T: fnp(a0, a1, yn), L: lin([a0, yn(a0) - w], [a0, yn(a0)]), R: lin([a1, yn(a1) - w], [a1, yn(a1)]) }); binds.push(id); };
      const eF = q => lcF(q) - ST.armF(q), eB = q => PI - (lcB(q) - ST.armB(q));
      across('bindNF', 'Binding, front neck', -ST.tF, ST.tF, ynF); across('bindNB', 'Binding, back neck', PI - ST.tB, PI + ST.tB, ynB);
      for (const [nm, q0, q1] of [['leg', yK, yLeg], ['arm', yU, yT]]) {
        along(`bind${nm}FL`, `Binding, front ${nm} left`, q0, q1, eF, -1); along(`bind${nm}FR`, `Binding, front ${nm} right`, q0, q1, q => -eF(q), 1);
        along(`bind${nm}BL`, `Binding, back ${nm} left`, q0, q1, eB, 1); along(`bind${nm}BR`, `Binding, back ${nm} right`, q0, q1, q => TAU - eB(q), -1);
      }
    }
    const ruffles = [];
    if (o.ruffle) {   // a frill round each leg opening: a strip gathered on to the edge, standing away from the suit in small waves
      const w = o.ruffle.w || 2.4, d = w / 13, eF = q => lcF(q) - ST.armF(q), eB = q => PI - (lcB(q) - ST.armB(q)), base = tc.f0 || tc.f;
      const frill = (id, name, f, out, ph) => { const far = q => f(q) + out * d;
        // the strip lies on the body at its sewn edge and lifts off it towards its free edge, up and down as it goes
        const wave = (a, q) => { const P = base(a, q), t = clamp(Math.abs(a - f(q)) / d, 0, 1), r = Math.hypot(P[0], P[2]) || 1, lift = t * (0.45 + 0.6 * Math.sin(q * 3.4 + ph) + 0.25 * Math.sin(q * 7.9 + 2 * ph)); return [P[0] + P[0] / r * lift, P[1] - 0.25 * t, P[2] + P[2] / r * lift]; };
        pieces.push({ id, name, chart: { f0: base, f: wave, orient: tc.orient, yq: tc.yq }, grain: f((yK + yLeg) / 2), nu: 4, nv: 72, layer: 0.5, full: { seg: out > 0 ? 'l' : 'r', times: 1.8 }, ...(o.ruffle.fab ? { fab: o.ruffle.fab } : {}), L: fnq(out > 0 ? f : far, yK, yLeg), R: fnq(out > 0 ? far : f, yK, yLeg), B: lin([Math.min(f(yK), far(yK)), yK], [Math.max(f(yK), far(yK)), yK]), T: lin([Math.min(f(yLeg), far(yLeg)), yLeg], [Math.max(f(yLeg), far(yLeg)), yLeg]) }); ruffles.push([id, out > 0 ? 'l' : 'r', out > 0 ? 'r' : 'l']); };
      frill('ruffleFL', 'Leg ruffle, front left', eF, 1, 0); frill('ruffleFR', 'Leg ruffle, front right', q => -eF(q), -1, 1.3);
      frill('ruffleBL', 'Leg ruffle, back left', eB, -1, 2.1); frill('ruffleBR', 'Leg ruffle, back right', q => TAU - eB(q), 1, 3.4);
    }
    if (o.bow) {   // a drawstring bow at the centre of the neckline, with two long ends
      const q = ynF(0) - 1.2, z = shell(0, q)[2] + 0.9, zb = d => shell(0, q - d)[2] + 0.9;
      pieces.push({ id: 'bow', name: 'Drawstring bow', ribbon: true, width: 0.7, nv: 60, small: true, fab: o.bow, out: () => [0, 0, 1], path: [[-1.4, q - 15, zb(15)], [-0.9, q - 7, zb(7)], [-0.3, q, z], [-4.4, q + 1.6, z - 0.3], [-4.6, q - 0.6, z - 0.3], [0, q + 0.2, z + 0.1], [4.6, q - 0.6, z - 0.3], [4.4, q + 1.6, z - 0.3], [0.3, q, z], [1.2, q - 8, zb(8)], [1.9, q - 17, zb(17)]] });
    }
    const Z = swimZip(fit.zip | 0, body, shell, ynF, ynB, yK); if (Z) pieces.push(Z.piece);
    const ops = [
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], bring: ['front'], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('front.crotch', 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.1), J('front.sideR', 'back.sideR', 0.1)], note: 'The knife trims both edges level a hair in front of the needles.' },
      { name: 'Bartack the shoulder straps', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR'], tacks: [['strapL', 0.5, 0.03], ['strapL', 0.5, 0.97], ['strapR', 0.5, 0.03], ['strapR', 0.5, 0.97]], note: 'Each strap is a narrow tube of the same cloth with elastic inside. It runs over the shoulder from the top corner of the front to the top corner of the back, and a bartack holds each end.' },
      { name: 'Apply elastic to legs, neck and armholes', machine: 'zigzag', seam: 'elastic', stitch: ['front.legL', 'front.legR', 'back.legL', 'back.legR', 'front.neck', 'back.neck', 'front.armL', 'front.armR', 'back.armL', 'back.armR'].map(e => ({ e, in: 0.25, zig: true })), note: 'Narrow rubber or elastane tape is stretched slightly and zigzagged to the inside of every opening, so the edges grip the body.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: ['front.legL', 'front.legR', 'back.legL', 'back.legR', 'front.neck', 'back.neck', 'front.armL', 'front.armR', 'back.armL', 'back.armR'].map(e => ({ e, in: 0.7, rows: 2 })), note: 'The elasticated edge is folded under and held by a coverstitch: two needle rows on the outside, a looper thread zigzagging between them inside.' },
    ];
    if (Z) ops.splice(4, 0, Z.op);   // after the straps, before the edges are elasticated
    if (o.bind) ops.push({ name: 'Bind the edges', machine: 'cover', seam: 'hem', bring: binds, stitch: binds.map(id => ({ e: id + (/N[FB]$/.test(id) ? '.b' : /FL$|BR$/.test(id) ? '.l' : '.r'), in: 0.2 })), note: 'A strip of a second cloth is folded over each raw edge and coverstitched down, so the edge shows as a band of that colour. A folder on the machine wraps the strip round the edge as it is fed in. Here the bands lie on the suit as separate strips.' });
    if (o.ruffle) { const to = { ruffleFL: 'front.legL', ruffleFR: 'front.legR', ruffleBL: 'back.legL', ruffleBR: 'back.legR' };
      ops.push({ name: 'Roll-hem the ruffles', machine: 'overlock3', seam: 'edge', bring: ruffles.map(r => r[0]), stitch: ruffles.map(r => ({ e: r[0] + '.' + r[2], in: 0.15 })), note: 'Each ruffle is a strip of the suit cloth cut about twice as long as the leg edge it goes on. Its outer edge is finished first with a narrow rolled hem on the overlock: the edge curls over and is wrapped in thread.' });
      ops.push({ name: 'Gather the ruffles on to the leg openings', machine: 'overlock4', seam: 'elastic', joins: ruffles.map(r => J(r[0] + '.' + r[1], to[r[0]], 0.5)), stitch: ruffles.map(r => ({ e: r[0] + '.' + r[1], in: 0.3 })), note: 'A gathering foot pushes the long strip into small folds as it is sewn under the elasticated leg edge, so it stands out round the leg as a frill. Front and back strips meet at the side seam and at the crotch. The picture shows each strip already gathered; its pattern piece is 1.8 times as long as the edge.' }); }
    if (o.bow) ops.push({ name: 'Thread the drawstring', machine: 'bartack', seam: 'bartack', bring: ['bow'], tacks: [['bow', 0.5, 0.5]], note: 'A cord runs through a channel along the neckline and comes out at the centre, where it is tied in a bow. Pulling it gathers the neckline. A bartack at the centre back of the channel keeps the cord from being pulled out.' });
    return { pieces, trims: [], ops };
  }

  // Long-sleeved swimsuit: the swimsuit's lower half, a high neck with shoulder seams, and set-in sleeves.
  // Necklines and armholes seen head-on, for suits that have no sleeves; shared by the swimsuits and the unitard.
  // liftShoulder: on top of the shoulder the cloth lies level, where an ease measured outwards leaves no room over the skin;
  // it is lifted there (not along a zip at the back).
  function liftShoulder(body, SC, lift = 0.5) { const y = body.y, up = (P, th) => [P[0], P[1] + lift * smooth(y.armpit + 6, y.shoulder, P[1]) * (Math.cos(th) > 0 ? 1 : smooth(2, 7, Math.abs(P[0]))), P[2]]; return { shell: (th, q) => up(SC.shell(th, q), th), chart: { ...SC.chart, f: (th, q) => up(SC.chart.f(th, q), th) } }; }
  // ringNeck: the neck opening is half an oval in front and half an oval behind, seen head-on, both as wide as the neck and
  // a little more (out); they meet on the shoulder, where they run straight back. dF, dB: how far below yN the middles lie.
  // (A height for every angle, as other suits have it, runs out wide over the collarbones and comes to a point on the shoulder.)
  function ringNeck(body, shell, out, yN, dF, dB) {
    const y = body.y, H = PI / 2, a = body.sect(y.neck).a + out, find = f => { let lo = Math.min(y.shoulder - 8, yN - Math.max(dF, dB) - 1), hi = yN + 3; for (let k = 0; k < 34; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
    const qS = find(m => shell(H, m)[0] - a), yS = shell(H, qS)[1], DF = yS - shell(0, yN - dF)[1], DB = Math.max(0.15, yS - shell(PI, yN - dB)[1]);
    const at = th => find(m => { const P = shell(th, m); return Math.pow(Math.abs(P[0]) / a, 2.3) + Math.pow(Math.max(0, yS - P[1]) / (Math.cos(th) > 0 ? DF : DB), 2.3) - 1; }), tab = []; for (let k = 0; k <= 180; k++) tab.push(at(PI * k / 180));
    return { qS, at: th => { let u = Math.abs(((th + PI) % TAU + TAU) % TAU - PI) / PI * 180; const k = Math.min(179, Math.floor(u)); return lerp(tab[k], tab[k + 1], u - k); } };
  }
  // cutArm: the armhole is cut in from the side seam at yU in a round corner, at least `corner` high, and then runs straight up,
  // seen from the front, to the top of the shoulder well inside the arm; there front and back are joined in a short seam.
  // Front and back edges differ. share: how much of the shoulder's width is left; y0, yT: the piece's foot and top.
  function cutArm(body, shell, share, yU, y0, yT, NR = 220, corner = 8, meet = false) {   /* on top the surface lies so flat that rows of even height are far apart across it; so there are many, and the armhole ends on one */
    const y = body.y, H = PI / 2, xs0 = Math.min(body.sect(y.shoulder).a * share, shell(H, yU + 4)[0] - 0.4); let lo = y.armpit, hi = yT - 0.6; for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (shell(H, m)[0] > xs0) lo = m; else hi = m; }
    const qc = y0 + Math.ceil(frac((lo + hi) / 2, y0, yT) * NR) / NR * (yT - y0), xs = meet ? shell(H, qc)[0] : xs0 /* meet: the edge runs up exactly to the end of the shoulder seam */, hR = Math.min(qc - yU - 3, corner + 1.1 * Math.max(0, shell(H, yU)[0] - xs - 3)) /* a wide chest gets a taller corner */, xAt = (q, back) => { const u = clamp((q - yU) / hR, 0, 1), k = Math.sqrt(1 - (1 - u) * (1 - u)); return lerp(H, SF.angOut(shell, q, xs, back), k); };
    const edge = back => q => q <= yU || q >= qc - 1e-6 ? 0 : H - xAt(q, back);
    return { qc, NR, F: edge(false), B: edge(true) };
  }
  // calmEdge: at its top such an armhole turns out to the shoulder at once. The inside of the piece opens out gradually over the
  // last stretch, from vA up, instead; following the edge, it would fold over on itself beside a deep neckline.
  const calmEdge = (f, vA) => { const a = f(vA)[0], b = f(1)[0]; return v => [v <= vA ? f(v)[0] : lerp(a, b, (v - vA) / (1 - vA)), f(v)[1]]; };
  // tankFill: where that leaves only a narrow strap between a ring neck and a cut armhole, the grid (u, v) → [angle, height] of
  // the piece. Above the armhole's foot the columns are spaced by how far out they lie, seen from the front, as both edges are
  // drawn; spaced by angle, which leaps where the armhole turns onto the shoulder, they would fold or bulge over the edge.
  // edge(q): the angle from the middle to the side edge.
  function tankFill(shell, edge, at, y0, yT, qA, back) {
    const H = PI / 2, sh = (a, q) => shell(back ? PI - a : a, q)[0], xN = sh(H, yT), memo = new Map(), fan = s => 1 - (1 - s) ** 2.5 * (1 + 0.93 * s);
    const top = s => { let d = memo.get(s); if (d === undefined) { const X = xN * fan(s); let lo = 0, hi = H; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sh(m, at(back ? PI - m : m)) < X) lo = m; else hi = m; } memo.set(s, d = yT - at(back ? PI - lo : lo)); } return d; };   // how far the neck lies below the shoulder seam's inner end
    return (u, v) => {
      const s = Math.abs(2 * u - 1), g = Math.sign(2 * u - 1), q0 = lerp(y0, yT, v), E = edge(q0); let a = E, q = q0;
      if (s < 1 - 1e-9) {
        q -= v ** 3 * top(s); a = s * E;   // the rows stay level until they come near the neck
        const w = smooth(qA - 4, lerp(qA, yT, 0.45), q0), m = clamp((q0 - qA) / (yT - qA), 0, 1) ** 2, xE = sh(E, q0), xI = lerp(xE, xN, m);   // the columns lean in towards the neck and spread out along its curve, all but the outermost, which keep to the armhole
        if (w > 0) a = lerp(a, SF.angOut(shell, q, xI * lerp(s, fan(s), m) + s ** 10 * (xE - xI), back), w);
      }
      return [(back ? PI : 0) + g * a, q];
    };
  }
  function rashsuit(body, fit, o = {}) {   // o.plain: sleeves in the body colour; o.collar: a stand collar
    const y = body.y, H = PI / 2, SC = swimChart(body, !!o.sleeveless || !!o.one), { shell, chart: tc } = o.cutIn ? liftShoulder(body, SC) : SC;   // with sleeves: the fuller shoulder envelope, so the sleeve head clears the arm (o.one: the close one, or the single sleeve's shoulder stands up in a hump beside the bare neck)
    const yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3.5, yS = y.shoulder + (o.sleeveless ? 0.1 : 0.6), yN = y.neck + 0.2,
      // o.neckOut: an oval neck opening, seen head-on; o.cutIn: the armhole is cut in, and this share of the shoulder is left
      ring = o.neckOut !== undefined ? ringNeck(body, shell, o.neckOut, yN, fit.neck, o.collar ? 0.3 : 1.6) : null,
      yT = ring ? ring.qS : yN, sc = o.sleeveless ? roundScoop(0.44, yU, yS) : sleeveScoop(body, shell, 0.4, yU, yS);   /* sleeveless: the opening ends at the shoulder tip; higher up the body narrows and pinches it to a point */
    const cut = o.cutIn ? cutArm(body, shell, o.cutIn, yU, yK, yT) : null, yA = cut ? cut.qc : yS, scF = cut ? cut.F : sc, scB = cut ? cut.B : sc;
    const lcF = legCurve(body, shell, y.crotch, yLeg, o.legF || 2.3, !!o.legRound), lcB = legCurve(body, shell, y.crotch, yLeg, 0.85, !!o.legRound), nF1 = ring ? ring.at : neckFn(yT, fit.neck, 1.5), nB1 = ring ? ring.at : neckFn(yT, 1.6, 2);
    // o.one: on the sleeve's side the shoulder seam is short. It ends at yTR, part of the way from the shoulder tip
    // to the neck, and both the front and the back neck edge run to that point.
    const yTR = o.one ? lerp(y.shoulder, y.neck, 0.5) : yT;   /* the neck hole ends half way out along the shoulder, leaving the top of the shoulder beside the neck bare */
    // On that side the front edge, seen from the front, is a quarter of an ellipse: from the point beside the neck it
    // goes straight down at first and then rounds in to the centre in one curve, with no corner on the way. The back
    // eases up to the same point and arrives level, so the two do not meet in a peak.
    const uSide = th => { const d = fit.neck + yTR - yT, aW = Math.abs(shell(-H, yTR)[0]); let lo = yTR - d, hi = yTR; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (Math.abs(shell(th, m)[0]) > aW * Math.sqrt(Math.max(0, 1 - Math.pow((yTR - m) / d, 2)))) lo = m; else hi = m; } return (lo + hi) / 2; };
    // The bare side has no shoulder at all: the top edge slants from the neckline down to the underarm, front and
    // back, and a thin strap runs from the front edge over the shoulder to the back edge. The strap lies on the
    // close-fitting shell, not on the fuller one the sleeve needs.
    const soft = o.one ? swimChart(body, true).shell : null, ST1 = o.one ? strapTop(body, soft, y.armpit - 3.5, { at: 0.4, x: 0.56, w: 1.2 }) : null, yUL = o.one ? y.armpit - 2.7 : yT, y0F = yT - fit.neck;
    const bareF = th => th <= ST1.tF ? lerp(y0F, ST1.yA, smooth(0, 1, th / ST1.tF)) : lerp(ST1.yA, yUL, Math.pow((th - ST1.tF) / (H - ST1.tF), 0.9)), hiB = th => th < PI ? nB1(th) : nB1(th) + (yTR - yT) * (1 - Math.cos(PI * clamp((th - PI) / H, 0, 1))) / 2, thE = PI + 0.95, oldB = th => th < thE ? lerp(yUL, hiB(thE), Math.pow(clamp((th - H) / (thE - H), 0, 1), 1.7)) : hiB(th);
    // The back: one hollow line up from the bare underarm; past the middle of the back it leaves that line and climbs
    // in one smooth curve to the top of the sleeve-side shoulder, arriving level, so the shoulder blade on that side
    // is covered and the edge neither dips into a notch nor ends in a peak.
    const thM = PI + 0.1, yM = oldB(thM), sM = (oldB(thM + 0.01) - oldB(thM - 0.01)) / 0.02, bareB = th => { if (th <= thM) return oldB(th); const L = 3 * H - thM, u = clamp((th - thM) / L, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * yM + (u3 - 2 * u2 + u) * L * sM + (3 * u2 - 2 * u3) * yTR; };
    const ynF = o.one ? (th => th < 0 ? uSide(th) : bareF(th)) : nF1, ynB = o.one ? bareB : nB1;
    const fr = (a, b) => [frac(a, yK, yT), frac(b, yK, yT)], t0 = lcF(yK);
    const fq = top => (a, b) => [frac(a, yK, top), frac(b, yK, top)], topOf = n => n === 'R' ? yTR : o.one ? yUL : yT;   // each side edge runs up to its own top
    const sg = (a, b, topR) => { const tp = n => n === 'R' && topR !== undefined ? topR : topOf(n), fa = fq(tp(a)), fb = fq(tp(b)); return { ['leg' + a]: ['L', ...fa(yK, yLeg)], ['side' + a]: ['L', ...fa(yLeg, yU)], ['arm' + a]: ['L', ...fa(yU, yA)], ['sh' + a]: ['L', ...fa(yA, tp(a))], ['leg' + b]: ['R', ...fb(yK, yLeg)], ['side' + b]: ['R', ...fb(yLeg, yU)], ['arm' + b]: ['R', ...fb(yU, yA)], ['sh' + b]: ['R', ...fb(yA, tp(b))], crotch: ['B', 0, 1], neck: ['T', 0, 1] }; };
    const along = (pf, top) => fnq(pf, yK, top), sideF = along(q => lcF(q) - scF(q), yT), sideB = along(q => PI - (lcB(q) - scB(q)), yT), sideFR = along(q => lcF(q) - scF(q), yTR), sideBR = along(q => PI - (lcB(q) - scB(q)), yTR), sideFL = o.one ? fnq(q => lcF(q), yK, yUL) : sideF, sideBL = o.one ? fnq(q => PI - lcB(q), yK, yUL) : sideB;
    const calm = f => calmEdge(f, frac(cut ? cut.qc - 7 : lerp(yU, yS, 0.35), yK, yT));
    const rows = cut ? cut.NR : o.sleeveless ? (o.legRound ? 120 : 40) : o.legRound ? armRows(frac(yS, yK, yT), 112, 128) : ring ? armRows(frac(yS, yK, yT), 132, 150) : armRows(frac(yS, yK, yT), 76, 92);
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: cut ? 36 : ring ? 44 : 20, nv: rows, ...(ring ? { trueInset: true } : {}), ...(o.front ? { fab: o.front, place: true } : {}), B: lin([-t0, yK], [t0, yK]), T: fnp(-H, H, ynF), L: mir(sideFR), R: sideFL, ...(ring ? { Ls: calm(mir(sideFR)), Rs: calm(sideFL) } : {}), segs: sg('R', 'L') },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: cut ? 36 : ring ? 44 : 20, nv: rows, ...(ring ? { trueInset: true } : {}), ...(o.back ? { fab: o.back, place: true } : {}), B: lin([PI - t0, yK], [PI + t0, yK]), T: fnp(H, 3 * H, ynB), L: sideBL, R: mir(sideBR, PI), ...(ring ? { Ls: calm(sideBL), Rs: calm(mir(sideBR, PI)) } : {}), segs: sg('L', 'R') },
    ];
    const yG = o.shortGusset ? lerp(yK, y.crotch, 0.35) : y.crotch + 7 /* o.shortGusset: only under the crotch, so it does not black out a sheer panel that runs all the way down */, gs = fnq(q => lcF(q) * 0.96, yK, yG);
    pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.96, yK], [t0 * 0.96, yK]), T: lin([-lcF(yG) * 0.96, yG], [lcF(yG) * 0.96, yG]), L: mir(gs), R: gs });
    if (!o.sleeveless) for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d);
      const tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = clamp(fit.sleeve, tU + 4, body.armLen - 1);
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(2.7, 0.45, smooth(1, 17, t)) /* room over the top of the arm, skin-tight from the elbow down */, rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);
      const hole = closeHole(shell, sc, yU, yS, sgn);
      pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: ac, grain: 0, nu: 44, nv: 40, ...(o.plain ? {} : { fab: { colour: '#d3222b' } }), B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); } /* the garment's surface inside the armhole: k = 1 is the armhole edge, 0 its middle line */, depth: 0.16, ball: 0.8, over: headOver(body, shell, sc, yU, yS, sgn) } });   // the sleeve stays a tube round the arm until just before the seam, so the shoulder never shows through it
    }
    const hemE = ['front.legL', 'front.legR', 'back.legL', 'back.legR', 'front.neck', 'back.neck'];
    const ops = [
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], bring: ['front'], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('front.crotch', 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], note: 'A strip of clear elastic is caught in each shoulder seam so it cannot stretch out of shape.' },
      { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: [J('sleeveL.cap', 'front.armL+back.armL', 0.3), J('sleeveR.cap', 'front.armR+back.armR', 0.3)], note: o.plain ? 'The sleeves go in flat while the sides are still open.' : 'The sleeves, cut from a second colour, go in flat while the sides are still open. Colour blocking like this is simply pieces cut from different rolls.' },
      { name: 'Close side and underarm seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.1), J('front.sideR', 'back.sideR', 0.1), J('sleeveL.underA', 'sleeveL.underB'), J('sleeveR.underA', 'sleeveR.underB')], note: 'One run from the leg opening, up the side, through the armpit and down to the wrist.' },
      { name: 'Apply elastic to legs and neck', machine: 'zigzag', seam: 'elastic', stitch: hemE.map(e => ({ e, in: 0.25, zig: true })), note: 'Narrow elastic is stretched slightly and zigzagged to the inside of each opening, so the edges grip the body.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: [...hemE, 'sleeveL.wrist', 'sleeveR.wrist'].map(e => ({ e, in: 0.7, rows: 2 })), note: 'Every edge, wrists included, is folded under and held by a coverstitch that stretches with the cloth.' },
    ];
    const Z = swimZip(fit.zip | 0, body, shell, ynF, ynB, yK); if (Z) { pieces.push(Z.piece); ops.splice(5, 0, Z.op); }   // after the side seams, before the edges are elasticated
    if (o.collar) {   // stand collar: a straight band round the neck; it opens where the zip is
      const zf = (fit.zip | 0) === 1, c0 = zf ? 0.05 : -PI + 0.05, c1 = zf ? TAU - 0.05 : PI - 0.05, yc0 = y.neck - 0.6, yc1 = y.neck + 3;
      pieces.push({ id: 'collar', name: 'Stand collar', chart: torsoChart(SF.makeShell(body, { ease: 0.7, loose: 0 })), grain: zf ? PI : 0, nu: 36, nv: 3, layer: 1, rot: true, ...(o.collarFab ? { fab: o.collarFab } : {}), B: lin([c0, yc0], [c1, yc0]), T: lin([c0, yc1], [c1, yc1]), L: lin([c0, yc0], [c0, yc1]), R: lin([c1, yc0], [c1, yc1]) });
      ops.splice(5, 0, { name: 'Attach the stand collar', machine: 'cover', seam: 'hem', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.4, rows: 2 }, { e: 'collar.t', in: 0.4 }], note: 'A folded band sewn round the neckline and coverstitched down. The zip runs up through it.' });
    }
    if (o.vPanel) {   // the front is cut as three pieces: a V of a second cloth from the neck to the crotch, and a side front on each side of it
      const f0 = tc.flat, NQ = 120, lcap = (q, c) => lcF(q) * lerp(0.45 * c, 0.94, smooth(y.crotch - 4, y.crotch + 2, q)) /* under the crotch, where the thighs press the strip narrow, everything keeps to the middle */, half = q => lerp(fit.vEnd / 2, fit.vTop / 2, frac(q, yK, ynF(0)));   // half the V's width, measured on the body
      const line = (off, c) => { const tab = []; for (let k = 0; k <= NQ; k++) { const q = lerp(yK, yT, k / NQ), want = half(q) + off; let X = 0, p = 0, P = f0(0, q), hit = H * 0.98; while (p < H * 0.98) { const N = f0(p + 0.01, q), d = dist(P, N); if (X + d >= want) { hit = p + 0.01 * (want - X) / d; break; } X += d; P = N; p += 0.01; } tab.push(hit); }
        return q => { const x = frac(q, yK, yT) * NQ, n = Math.min(NQ - 1, Math.floor(x)); return Math.min(lerp(tab[n], tab[n + 1], x - n), lcap(q, c)); }; };
      const topAt = p => { let lo = yK, hi = yT; for (let n = 0; n < 26; n++) { const m = (lo + hi) / 2; if (m < ynF(p(m))) lo = m; else hi = m; } return lo; };
      const V = line(0, 0.4), qV = topAt(V), P = fnq(V, yK, qV), F = pieces[0], SL = { ...F.segs }, strip = d => Object.fromEntries(Object.entries(SL).filter(([k]) => k.endsWith(d) && !/^(crotch|neck)$/.test(k)));
      pieces.splice(0, 1,
        { ...F, id: 'frontR', name: 'Side front, right', nu: 22, T: fnp(-H, -V(qV), ynF), B: lin([-t0, yK], [-V(yK), yK]), R: mir(P), Ls: null, Rs: null, segs: { ...strip('R'), v: ['R', 0, 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
        { ...F, ...(o.vPanel.fab ? { fab: o.vPanel.fab } : {}), id: 'frontV', name: 'Centre front V', nu: 20, T: fnp(-V(qV), V(qV), ynF), B: lin([-V(yK), yK], [V(yK), yK]), L: mir(P), R: P, Ls: null, Rs: null, segs: { vR: ['L', 0, 1], vL: ['R', 0, 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
        { ...F, id: 'frontL', name: 'Side front, left', nu: 22, T: fnp(V(qV), H, ynF), B: lin([V(yK), yK], [t0, yK]), L: P, Ls: null, Rs: null, segs: { ...strip('L'), v: ['L', 0, 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] } });
      // every operation on the front now works on the parts of it
      const part = sg => /[LR]$/.test(sg) ? ['front' + sg.slice(-1)] : ['frontR', 'frontV', 'frontL'], side = e => e.flatMap(([id, sg]) => id === 'front' ? part(sg).map(n => [n, sg]) : [[id, sg]]);
      for (const q of ops) {
        if (q.bring) q.bring = q.bring.flatMap(id => id === 'front' ? ['frontR', 'frontV', 'frontL'] : [id]);
        if (q.joins) q.joins = q.joins.map(n => ({ ...n, a: side(n.a), b: side(n.b) }));
        if (q.stitch) q.stitch = q.stitch.flatMap(t => t.e && t.e.startsWith('front.') ? part(t.e.slice(6)).map(n => ({ ...t, e: n + t.e.slice(5) })) : [t]);
      }
      const add = [{ name: 'Set in the V', machine: 'overlock4', seam: 'superimposed', joins: [J('frontR.v', 'frontV.vR'), J('frontL.v', 'frontV.vL')], bring: ['frontV', 'frontR', 'frontL'], note: 'The V is cut from a second cloth and joined to the two side fronts in two long seams from the neck down to the crotch, while everything is still flat. The seam allowances are turned away from the V, so they do not show through it.' }];
      if (fit.ribbon > 0.2) {   // a shiny ribbon down each side of the V
        const w = fit.ribbon, pI = line(0.7, 0.55), pO = line(0.7 + w, 1), qI = topAt(pI), qO = topAt(pO), fab = { cloth: 'shinyribbon', print: 'solid', colour: '#2a2a30' };
        for (const sgn of [1, -1]) { const a = sgn > 0 ? pI : q => -pO(q), b = sgn > 0 ? pO : q => -pI(q), ta = sgn > 0 ? qI : qO, tb = sgn > 0 ? qO : qI;
          pieces.push({ id: sgn > 0 ? 'ribbonL' : 'ribbonR', name: `Ribbon, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: (a(y.waist) + b(y.waist)) / 2, nu: 4, nv: 100, layer: 0.6, fab, straight: w, B: lin([a(yK), yK], [b(yK), yK]), T: fnp(a(ta), b(tb), ynF), L: fnq(a, yK, ta), R: fnq(b, yK, tb) }); }
        add.push({ name: 'Sew on the ribbons', machine: 'cover', seam: 'hem', bring: ['frontL', 'frontR', 'ribbonL', 'ribbonR'], stitch: ['ribbonL.l', 'ribbonL.r', 'ribbonR.l', 'ribbonR.r'].map(e => ({ e, in: 0.1 })), note: 'A shiny elastic ribbon is laid beside each seam of the V, from the neck to the crotch, and sewn down along both edges with a stitch that stretches. It goes on while the front is still flat, so the crotch seam and the neck elastic catch its ends.' });
      }
      ops.unshift(...add);
    }
    if (o.swags) {   // lengths of chain hung in swags across one side of the front
      const ids = [], tk = [];
      for (let i = 0; i < 3; i++) { const qa = y.bust + 3 - i * 7.5, path = []; for (let k = 0; k <= 14; k++) { const t = k / 14, P = shell(lerp(-H * 0.86, 0.05, t), lerp(qa, qa - 4, t) - 3.4 * Math.sin(PI * t)), n = outOf(P); path.push([P[0] + n[0] * 0.8, P[1], P[2] + n[2] * 0.8]); }
        pieces.push({ id: 'swag' + (i + 1), name: `Chain ${i + 1}`, ribbon: true, width: 0.7, nv: 30, small: true, fab: { cloth: 'chainmail', print: 'solid', colour: '#d9b24a' }, path }); ids.push('swag' + (i + 1)); tk.push(['swag' + (i + 1), 0.5, 0.03], ['swag' + (i + 1), 0.5, 0.97]); }
      ops.push({ name: 'Bartack the chains', machine: 'bartack', seam: 'bartack', bring: ids, tacks: tk, note: 'Three lengths of chain hang in swags across one side of the front. Each end is linked to a small loop of cloth, and the loop is bartacked into the side seam or to the front.' });
    }
    if (o.one) {   // one sleeve only, on the right arm; the other side is cut away to the underarm and hangs from a thin strap
      const gone = p => p[0] === 'sleeveL' || p[1] === 'shL'; pieces.splice(pieces.findIndex(p => p.id === 'sleeveL'), 1);
      pieces.push(strapOver(body, soft, ST1, 1, 'strapL', 'Shoulder strap', 1.2, 0.5, bareB(PI - 0.5) - 0.3));
      for (const q of ops) {
        if (q.joins) q.joins = q.joins.filter(j => !j.a.concat(j.b).some(gone));
        if (q.stitch) q.stitch = q.stitch.filter(t => !/^sleeveL/.test(t.e || ''));
        if (q.name === 'Shoulder seams') { q.name = 'Shoulder seam'; q.note = 'Only the sleeve side has a shoulder. A strip of clear elastic is caught in its seam so it cannot stretch out of shape.'; }
        if (q.name === 'Set in the sleeves') { q.name = 'Set in the sleeve'; q.note = 'The one sleeve goes in flat while the sides are still open.'; }
      }
      ops.push({ name: 'Bartack the shoulder strap', machine: 'bartack', seam: 'bartack', bring: ['strapL'], tacks: [['strapL', 0.5, 0.03], ['strapL', 0.5, 0.97]], note: 'On the bare side the top edge slants from the neckline straight down to the underarm, front and back, and is elasticated like the neckline it is part of. A thin strap, a narrow tube of the cloth with elastic inside, runs from the front edge over the shoulder to the back edge; a bartack holds each end.' });
    }
    if (o.sleeveless) {   // no sleeves: drop their seams, and finish the armholes like the other edges
      const sl = p => /^sleeve/.test(p[0]), arm = [...(o.vPanel ? ['frontL.armL', 'frontR.armR'] : ['front.armL', 'front.armR']), 'back.armL', 'back.armR'], keep = ops.filter(q => q.name !== 'Set in the sleeves');
      for (const q of keep) {
        if (q.joins) q.joins = q.joins.filter(j => !j.a.concat(j.b).some(sl));
        if (q.stitch) q.stitch = q.stitch.filter(t => !/^sleeve/.test(t.e || ''));
        if (q.name === 'Close side and underarm seams') { q.name = 'Side seams'; q.note = 'From the leg opening up to the armhole.'; }
        if (/elastic to legs/.test(q.name)) { q.name = 'Apply elastic to legs, neck and armholes'; q.stitch.push(...arm.map(e => ({ e, in: 0.25, zig: true }))); }
        if (/Turn the edges/.test(q.name)) { q.note = 'Every edge is folded under and held by a coverstitch that stretches with the cloth.'; q.stitch.push(...arm.map(e => ({ e, in: 0.7, rows: 2 }))); }
      }
      return { pieces, trims: [], ops: keep };
    }
    return { pieces, trims: [], ops };
  }

  // Swimsuit with cut-outs: the front is two halves that touch only at rings, leaving teardrop openings down the
  // centre. Below the lowest opening the halves are seamed together. High neck, no sleeves.
  function cutoutsuit(body, fit, o = {}) {   // o.oval: one oval opening over the belly, and a zip from the neck down to it
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body);
    const yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - (o.oval ? 3.5 : 3), yT = o.oval ? y.neck - 0.3 : y.neck - 0.4, yS = o.oval ? lerp(y.shoulder, yT, 0.48) /* the armhole is cut in over the top of the shoulder, about half way to the neck, so the shoulder tip is bare */ : y.shoulder + 0.4 /* o.oval: the neck hole is wider, its side a little way out along the shoulder, which leaves room for a round hole */, sc = o.oval ? (q => { if (q <= yU || q >= yS) return 0; const t = (q - yU) / (yS - yU); return lerp(0.42, 0.72, smooth(0.25, 0.9, t)) * Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 2.3), 1 / 2.3); }) /* wider in its upper half, where it takes the cap of the shoulder with it */ : scoop(0.5, yU, yS);   /* o.oval: round armholes that end at the shoulder tip; carried higher, the body narrows and pinches the opening to a point */
    const lcF = legCurve(body, shell, y.crotch, yLeg, 2.3, !!o.oval), lcB = legCurve(body, shell, y.crotch, yLeg, 0.85, !!o.oval), nF0 = neckFn(yT, o.oval ? 3.3 : 3.6, 1.6), nB0 = neckFn(yT, fit.back, 2.2); let ynF = nF0, ynB = nB0;
    // o.oval: a round neck hole close round the base of the neck. A neckline drawn by height alone stays near the top
    // of the shoulder for a long way round and runs out along it to a point. A round neckline lies nearly in one
    // plane: here the front edge is the body cut by a plane through the two side points (right beside the neck) that
    // tilts down to the front depth, and the back edge the same with a shallower tilt. Leaving the side of the neck,
    // each edge then drops at once, forwards or backwards, instead of running out along the shoulder.
    // (A circle or an ellipse round the neck as seen from above does not work on this body: its upper chest lies
    // hardly further forward than the front of the neck, so such an edge runs far down the chest.)
    const planeNeck = (th0, d) => {
      const zS = shell(H, yT)[2], z0 = shell(th0, yT - d)[2], k = d / Math.max(0.5, Math.abs(z0 - zS));
      return th => { let lo = yT - d - 2.5, hi = yT; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (m - yT + k * Math.abs(shell(th, m)[2] - zS) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    };
    // The front: the plane cut met the slope of the shoulders far out and made the hole wide and flat there. Seen
    // from the front the edge is now half an ellipse: from each side point it first goes straight down, then
    // rounds in to the centre, d below the side points.
    const uNeck = d => { const aW = shell(H, yT)[0];
      return th => { let lo = yT - d, hi = yT; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (Math.abs(shell(th, m)[0]) > aW * Math.sqrt(Math.max(0, 1 - Math.pow((yT - m) / d, 2)))) lo = m; else hi = m; } return (lo + hi) / 2; }; };
    if (o.oval) { ynF = uNeck(3.4); ynB = planeNeck(PI, 1.2); }
    const fr = (a, b) => [frac(a, yK, yT), frac(b, yK, yT)], t0 = lcF(yK), yC = ynF(0), yB = o.oval ? y.waist - 7.5 : y.waist - 7, yN = o.oval ? y.under - 0.5 : yC - 2.6, big = fit.open / 100;
    // inner edge of a front half: three lobes, widest over the bust, closing to the centre line at each ring
    const lobes = o.oval ? [0.3] : [0.2, 0.3, 0.42], inner = q => { if (q <= yB || q >= yN) return 0; const t = (q - yB) / (yN - yB) * lobes.length, i = Math.min(lobes.length - 1, Math.floor(t)); return big * lobes[i] * (o.oval ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * (t - i) - 1), 2.6)), 1 / 2.6) /* a true oval, rounded at both ends */ : Math.pow(Math.sin(PI * (t - i)), 0.75)); };
    const fc = (a, b) => [frac(a, yK, yC), frac(b, yK, yC)], sideF = fnq(q => lcF(q) - sc(q), yK, yT), sideB = fnq(q => PI - (lcB(q) - sc(q)), yK, yT), inF = fnq(inner, yK, yC);
    const edge = (sd, s) => ({ ['leg' + s]: [sd, ...fr(yK, yLeg)], ['side' + s]: [sd, ...fr(yLeg, yU)], ['arm' + s]: [sd, ...fr(yU, yS)], ['sh' + s]: [sd, ...fr(yS, yT)] });
    const pieces = [
      { id: 'frontL', name: 'Front, left', chart: tc, grain: 0, nu: 12, nv: o.oval ? 132 : 44, B: lin([0, yK], [t0, yK]), T: fnp(0, H, ynF), L: inF, R: sideF, segs: { ...edge('R', 'L'), cf: ['L', ...fc(yK, yB)], open: ['L', ...fc(yB, yC)], crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'frontR', name: 'Front, right', chart: tc, grain: 0, nu: 12, nv: o.oval ? 132 : 44, B: lin([-t0, yK], [0, yK]), T: fnp(-H, 0, ynF), L: mir(sideF), R: mir(inF), segs: { ...edge('L', 'R'), cf: ['R', ...fc(yK, yB)], open: ['R', ...fc(yB, yC)], crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: 20, nv: o.oval ? 120 : 40, B: lin([PI - t0, yK], [PI + t0, yK]), T: fnp(H, 3 * H, ynB), L: sideB, R: mir(sideB, PI), segs: { ...edge('L', 'L'), ...edge('R', 'R'), crotch: ['B', 0, 1], neck: ['T', 0, 1] } },
    ];
    const yG = y.crotch + 7, gs = fnq(q => lcF(q) * 0.96, yK, yG);
    pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.96, yK], [t0 * 0.96, yK]), T: lin([-lcF(yG) * 0.96, yG], [lcF(yG) * 0.96, yG]), L: mir(gs), R: gs });
    const trims = o.oval ? [] : [1, 2].map(i => { const P = shell(0, yB + (yN - yB) * i / 3); return { ...button('ring' + i, 'frontL', [0, P[1], P[2] + 0.5], [0, 0, 1], 1.25, 'ring'), colour: '#cfd3d9' }; });
    const openE = ['frontL.open', 'frontR.open'], hemE = ['frontL.legL', 'frontR.legR', 'back.legL', 'back.legR', 'frontL.neck', 'frontR.neck', 'back.neck', 'frontL.armL', 'frontR.armR', 'back.armL', 'back.armR', ...openE];
    const ops = [
      { name: 'Centre front seam below the cut-outs', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.cf', 'frontR.cf')], bring: ['frontL', 'frontR'], note: 'The two front halves are joined only from the crotch up to the lowest opening. Above that they stay apart.' },
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.crotch+frontR.crotch', 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.shL', 'back.shL', 0.3), J('frontR.shR', 'back.shR', 0.3)], note: 'Short seams at the top of the high neck, with clear elastic caught in so they cannot stretch.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.sideL', 'back.sideL', o.oval ? 0.2 : 0.1), J('frontR.sideR', 'back.sideR', o.oval ? 0.2 : 0.1)] /* o.oval: the leg opening turns level into the side seam, and where the curve ends and the seam begins is only known to one mesh step */, note: 'The knife trims both edges level a hair in front of the needles.' },
      { name: 'Apply elastic to every edge', machine: 'zigzag', seam: 'elastic', stitch: hemE.map(e => ({ e, in: 0.25, zig: true })), note: 'Cut-outs only keep their shape if their edges are elasticated like the leg openings: narrow elastic is stretched slightly and zigzagged round each one.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: hemE.map(e => ({ e, in: 0.7, rows: 2 })), note: 'The elasticated edge is folded under and held by a coverstitch.' },
      { name: 'Bartack the rings between the cut-outs', machine: 'bartack', seam: 'bartack', bring: trims.map(t => t.id), note: 'Where two openings meet, each front half ends in a small loop of cloth folded through a metal ring and bartacked. The rings are all that joins the halves above the waist.' },
    ];
    if (o.oval) {
      const Z = swimZip(1, body, shell, ynF, ynB, yK, yN + 0.6), sN = frac(yN, yB, yC); pieces.push(Z.piece); ops.pop();
      // Vinyl is not elasticated with a zigzag: every edge is bound, which leaves a smooth line. (The zigzag, drawn in
      // black thread across a black edge, also made the edge itself look saw-toothed.)
      const el = ops.findIndex(q => /Apply elastic/.test(q.name)); ops.splice(el, 1);
      const hem = ops.find(q => /Turn the edges/.test(q.name)); hem.name = 'Bind every edge'; hem.stitch = hem.stitch.map(t => ({ e: t.e, in: 0.6 })); hem.note = 'Coated cloth does not fray and cannot be eased with a zigzag, which would perforate it. A narrow strip of the same cloth is folded over each edge by a folder on the machine and stitched down in one pass, which leaves a smooth, rounded edge round the neck, armholes, legs and the opening.';
      ops[0].name = 'Centre front seam below the opening'; ops[0].note = 'The two front halves are joined from the crotch up to the bottom of the oval opening. The opening is the gap left between them; above it they are closed by the zip.';
      ops.splice(5, 0, { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], stitch: [{ e: 'frontL.open', s: [sN, 1], in: 0.5 }, { e: 'frontR.open', s: [sN, 1], in: 0.5 }], note: 'The zip closes the two front halves from the top of the opening up to the neck. With a zipper foot the needle runs close beside the teeth, down one tape and up the other. A zip tape does not stretch, so this is sewn with a plain lockstitch.' });
    }
    return { pieces, trims, ops };
  }

