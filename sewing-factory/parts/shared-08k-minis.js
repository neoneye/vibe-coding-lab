  // -------- two mini dresses after the owner's reference photos: one strapless and ruched, one a draped halter over a ruched skirt

  // Cloth drawn up along a seam lies in folds that run across from it and die out. How far they stand off, d being how strongly the
  // cloth is drawn up there (0 to 1): two sets of ridges that drift against each other, so they fork and run out, as gathers do.
  const rucheWave = (th, q, d) => d * (0.36 * Math.pow(0.5 + 0.5 * Math.sin(2.3 * q + 2.6 * Math.sin(2 * th + 0.4) + 1.5 * Math.sin(0.43 * q + 3 * th)), 1.6) + 0.2 * Math.pow(0.5 + 0.5 * Math.sin(3.7 * q - 2.2 * Math.sin(2 * th + 0.5) + 0.9 * Math.sin(0.31 * q)), 2) - 0.08);

  // Strapless mini dress, ruched all the way down both side seams and along a keyhole that plunges from the top edge nearly to the
  // waist. A wire in the edge of the keyhole holds its shape; it ends in a small metal ball at each point of the top.
  function keyholemini(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0.12, hangTop: y.waist, soft: true, full: true }), tc = torsoChart(shell), K = body.M.chest / 92, yHem = Math.max(y.knee + 4, y.crotch + 8 - fit.length), yV = Math.min(y.waist + fit.deep, y.bust - 8), yP = y.bust + fit.top, ySd = y.armpit - 3, NV = 240, pieces = [], trims = [];
    // the keyhole: a slot with a round end, which opens out under the bust and closes in a little towards the top
    const gap = q => { if (q <= yV) return 0; const d = q - yV, s = Math.min(1, d / 1.5), slot = 1.45 * Math.sqrt(Math.max(0, 1 - (1 - s) * (1 - s))), yO = yV + 6.5; return K * (slot + 2.75 * smooth(yO, yO + 7, q) - 0.5 * smooth(yP - 5, yP, q)); }, aG = q => gap(q) < 0.02 ? 0 : angOut(shell, q, gap(q), false);
    const topF = a => lerp(yP, ySd, Math.pow(clamp((a - aG(yP)) / (H - aG(yP)), 0, 1), 0.85)), topB = th => ySd - 1.6 * Math.pow(Math.max(0, -Math.cos(th)), 1.2);
    const near = (th, q) => { const a = Math.atan2(Math.sin(th), Math.cos(th)), b = Math.abs(a), side = Math.exp(-Math.pow((b - H) / 0.62, 2)), key = b < H ? 0.8 * Math.exp(-Math.max(0, b - aG(Math.max(q, yV))) / 0.42) * smooth(yV - 5, yV + 1, q) : 0; return (0.2 + Math.max(side, key)) * (b < H && q > yV ? smooth(0, 0.08, b - aG(q)) : 1) /* the wired edge itself is smooth */ * smooth(yHem + 4, yHem + 9, q) * smooth(ySd + 0.5, ySd - 2, Math.min(q, ySd + (b < H ? -2 : 0.5))); };
    const rc = folded(tc, (th, q) => rucheWave(th, q, near(th, q)));
    const inn = stretches([[yV - yHem, s => [0, lerp(yHem, yV, s)]], [(yP - yV) * 1.15, s => { const q = lerp(yV, yP, s); return [aG(q), q]; }]], NV);
    for (const s of ['L', 'R']) pieces.push({ chart: rc, ...place(s, false, { nu: 40, nv: NV, inn: inn.f, out: v => [H, lerp(yHem, ySd, v)], B: lin([0, yHem], [H, yHem]), T: u => { const a = lerp(aG(yP), H, u); return [a, topF(a)]; }, edges: { cf: ['in', 0, inn.at[1]], key: ['in', inn.at[1], 1], side: ['out', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } }), id: 'front' + s, name: `Front, ${s === 'L' ? 'left' : 'right'}` });
    pieces.push({ id: 'back', name: 'Back', chart: rc, grain: PI, nu: 64, nv: NV, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, topB), L: lin([H, yHem], [H, ySd]), R: lin([3 * H, yHem], [3 * H, ySd]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    // the wired edge, and a ball at the end of each wire
    const wires = []; for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) { const path = []; for (let i = 0; i <= 70; i++) { const q = lerp(yV + 0.05, yP, Math.pow(i / 70, 1.5)), a = aG(q), P = shell(sgn * a, q), n = outOf(P); path.push([P[0] + n[0] * 0.12, P[1], P[2] + n[2] * 0.12]); } const E = path[70], D = path[69], up = norm(sub(E, D)); path.push([0, 1, 2].map(k => E[k] + up[k] * 0.7));
      pieces.push({ id: 'wire' + s, name: `Wired edge, ${sn}`, ribbon: true, width: 0.55, nv: 90, small: true, path }); wires.push('wire' + s);
      const Q = path[71]; trims.push({ ...button('ball' + s, 'front' + s, [Q[0] + up[0] * 0.3, Q[1] + up[1] * 0.3, Q[2] + up[2] * 0.3 - 0.35], [0, 0, 1], 0.5, 'ball'), colour: '#a9abb2' }); wires.push('ball' + s); }
    { const push = legPush(body); if (push) for (const p of pieces) if (!p.ribbon) p.push = push; }   /* a folded surface has to be told about the legs' stance itself */
    const ops = [
      { name: 'Centre front seam, up to the keyhole', machine: 'overlock4', seam: 'superimposed', bring: ['frontL', 'frontR'], joins: [J('frontL.cf', 'frontR.cf', 0.1)], stitch: [], note: 'The front is drafted in two halves here, joined up to the bottom of the keyhole; in the photos no seam can be seen under the folds.' },
      { name: 'Ruche the side seams', machine: 'overlock4', seam: 'elastic', bring: ['back'], joins: [J('frontL.side', 'back.sideL', 0.4), J('frontR.side', 'back.sideR', 0.4)], stitch: [], note: 'Front and back are cut half as long again as the dress. Clear elastic is stretched along each side seam as it is sewn; let go, it draws the seam up and lays the cloth in folds across the body.' },
      { name: 'Wire the edge of the keyhole', machine: 'lock', seam: 'topstitch', bring: wires, caught: ['frontL.key', 'frontR.key'], stitch: [], note: 'A narrow casing is sewn along each edge of the keyhole, gathering it as it goes, and a springy wire is pushed through. The wire is bent to the shape of the opening and stands up a little past the top, where a ball is screwed on so that it cannot scratch.' },
      { name: 'Turn the top edge', machine: 'cover', seam: 'hem', stitch: ['frontL.top', 'frontR.top', 'back.top'].map(e => ({ e, in: 0.5 })), note: 'Turned over elastic with a strip of silicone on it, because there are no straps to hold the dress up.' },
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['frontL.hem', 'frontR.hem', 'back.hem'].map(e => ({ e, in: 1.2 })), note: 'The last few centimetres are not ruched, so the hem lies flat.' },
    ];
    return { pieces, trims, ops };
  }

  // Draped halter dress: two loose fronts that lap below the waist and part in a deep V up to a band round the neck, a low scooped
  // back, the whole bodice blousing over a seam round the hips, and below it a short, close, ruched skirt.
  function drapehalter(body, fit) {
    const y = body.y, H = PI / 2, yD = y.waist - fit.drop, yHem = Math.max(y.knee + 4, Math.min(yD - 12, y.crotch + 6 - fit.length)), tight = SF.makeShell(body, { ease: 0.5, loose: 0.12, hangTop: y.waist, soft: true, full: true }), tc = torsoChart(tight), hang = SF.makeShell(body, { ease: 1.1, loose: 0.8, hangTop: y.bust + 2, soft: true, full: true }), pieces = [];
    const yT = y.neck - 4.5, xT = Math.min(body.sect(y.neck).a + 1.9, body.sect(y.shoulder).a * 0.52), yS = lerp(y.under, y.bust, 0.5), B = fit.blouse;
    // the bodice as it hangs: free of the body from the bust down, bagging over the seam, where the cloth turns in again
    const topB = th => lerp(y.waist + fit.back, yS, Math.pow(Math.min(1, Math.abs(th - PI) / H), 2)), inTo = (th, q) => Math.cos(th) < 0 ? smooth(topB(th), topB(th) - 7, q) : 1 - smooth(0.75, 1.5, Math.abs(Math.atan2(Math.sin(th), Math.cos(th)))) * smooth(yS - 7, yS, q);   /* the edges of the back and the armholes are held in to the body */
    const soft = (th, q) => { const d = q - yD, t = clamp(d / 4, 0, 1), k = Math.pow(Math.sin(PI / 2 * t), 0.75), A = tight(th, Math.max(q, yD)), G = hang(th, q), n = outOf(G), bag = B * Math.pow(smooth(yD + 15, yD + 2, q), 1.3), f = smooth(yD + 22, yD + 3, q) * inTo(th, q) * (0.22 * Math.sin(15 * th + 1.5 * Math.sin(4 * th) + 0.05 * q) + 0.14 * Math.sin(27 * th + 2 * Math.sin(3 * th) - 0.07 * q)) * k, free = smooth(yT - 4, y.bust, q) * inTo(th, q), P = lerp3(A, [G[0] + n[0] * bag, G[1], G[2] + n[2] * bag], k * free); return [P[0] + n[0] * f, P[1] - B * 0.95 * Math.sin(PI * Math.pow(t, 0.7)) * (1 - 0.4 * t), P[2] + n[2] * f]; };
    const bc = { orient: 1, yq: true, f: soft, f0: hang }, wideS = hang(H, yS)[0], fr = q => frac(q, yD, yT);
    const A = (x, q) => (x < 0 ? -1 : 1) * angOut(tight, q, Math.abs(x), false), inner = q => { const x = lerp(-3.2, xT - 1.5, Math.pow(fr(q), 0.9)); return A(x, q); }, outer = q => { if (q <= yS) return H; const t = (q - yS) / (yT - yS); return A(lerp(tight(H, yS)[0], xT + 1.5, 1 - Math.pow(1 - t, 1.35)), q); };
    const NV = 90, fo = (a, b) => [frac(a, yD, yT), frac(b, yD, yT)];
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
      const m = f => sgn > 0 ? f : mir(f), sp = { id: 'bod' + s, name: `Bodice front, ${sn}`, chart: bc, grain: sgn * 0.6, nu: 60, nv: NV, layer: sgn > 0 ? 0.9 : 0, B: m(lin([inner(yD), yD], [H, yD])), T: m(lin([inner(yT), yT], [outer(yT), yT])), L: m(fnq(inner, yD, yT)), R: m(fnq(outer, yD, yT)), segs: { vee: ['L', 0, 1], side: ['R', ...fo(yD, yS)], arm: ['R', ...fo(yS, yT)], waist: ['B', 0, 1], top: ['T', 0, 1] } };
      if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); sp.segs = { vee: ['R', 0, 1], side: ['L', ...fo(yD, yS)], arm: ['L', ...fo(yS, yT)], waist: ['B', 0, 1], top: ['T', 0, 1] }; }
      pieces.push(sp, { id: 'tie' + s, name: `Neck band, ${sn}`, ribbon: true, width: 3, nv: 60, small: true, path: haltPath(body, tight, sgn, angOut(tight, yT, xT, false), yT) });
    }
    pieces.push({ id: 'bodB', name: 'Bodice back', chart: bc, grain: PI, nu: 80, nv: 50, B: lin([H, yD], [3 * H, yD]), T: fnp(H, 3 * H, topB), L: lin([H, yD], [H, yS]), R: lin([3 * H, yD], [3 * H, yS]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], waist: ['B', 0, 1], top: ['T', 0, 1] } });
    const rc = folded(tc, (th, q) => { const b = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); return rucheWave(th, q + 31, (0.3 + 0.85 * Math.exp(-Math.pow((b - H) / 0.7, 2))) * smooth(yHem + 1.5, yHem + 5, q) * smooth(yD + 1, yD - 1.5, q)); });
    for (const [id, name, p0, p1, a, b] of [['skF', 'Skirt, front', -H, H, 'sideR', 'sideL'], ['skB', 'Skirt, back', H, 3 * H, 'sideL', 'sideR']]) pieces.push({ id, name, chart: rc, grain: (p0 + p1) / 2, nu: 60, nv: 130, B: lin([p0, yHem], [p1, yHem]), T: lin([p0, yD], [p1, yD]), L: lin([p0, yHem], [p0, yD]), R: lin([p1, yHem], [p1, yD]), segs: { [a]: ['L', 0, 1], [b]: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    { const push = legPush(body); if (push) for (const p of pieces) if (/^sk/.test(p.id)) p.push = push; }
    const ops = [
      { name: 'Turn the edges of the fronts', machine: 'lock', seam: 'hem', bring: ['bodL', 'bodR'], stitch: ['bodL.vee', 'bodR.vee', 'bodL.arm', 'bodR.arm'].map(e => ({ e, in: 0.5 })), note: 'A narrow turned hem along the V and the armhole of each front, sewn while they are still flat.' },
      { name: 'Side seams of the bodice', machine: 'overlock4', seam: 'superimposed', bring: ['bodB'], joins: [J('bodL.side', 'bodB.sideL', 0.2), J('bodR.side', 'bodB.sideR', 0.2)], stitch: [], note: 'Short seams, from the hip up to under the arm.' },
      { name: 'Turn the scoop of the back', machine: 'lock', seam: 'hem', stitch: [{ e: 'bodB.top', in: 0.5 }], note: 'Turned over a strip of clear elastic, so that the low back does not gape.' },
      { name: 'Ruche the side seams of the skirt', machine: 'overlock4', seam: 'elastic', bring: ['skF', 'skB'], joins: [J('skF.sideL', 'skB.sideL', 0.4), J('skF.sideR', 'skB.sideR', 0.4)], stitch: [], note: 'The skirt pieces are cut longer than the skirt. Elastic stretched along each side seam as it is sewn draws them up into folds.' },
      { name: 'Gather the bodice on to the skirt', machine: 'overlock4', seam: 'elastic', joins: [J('bodL.waist+bodR.waist', 'skF.top', 0.6), J('bodB.waist', 'skB.top', 0.6)], stitch: [], note: 'The two fronts are lapped, left over right, and the whole bodice, which is cut wider and longer than it looks, is gathered on to the top of the skirt. The extra length is what blouses over the seam and hides it.' },
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['skF.hem', 'skB.hem'].map(e => ({ e, in: 0.9 })), note: 'A narrow hem, left free of the ruching.' },
      { name: 'Attach the neck band', machine: 'bartack', seam: 'bartack', caught: ['bodL.top', 'bodR.top'], bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.02], ['tieR', 0.5, 0.02], ['tieL', 0.5, 0.98]], note: 'Each front runs up into a band of the same cloth; the two meet at the nape.' },
    ];
    return { pieces, trims: [], ops };
  }

