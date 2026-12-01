  // -------- shared drafting blocks
  // Bodice side boundary for the +x side: side seam, armhole scoop, shoulder. dir = +1 front (scoop towards θ = 0), −1 back.
  const scoop = (W, yU, yS) => q => q <= yU || q >= yS ? 0 : W * Math.pow(Math.sin(PI * (q - yU) / (yS - yU)), 0.75);
  // Armhole of a sleeveless garment: an oval. A superellipse profile stays nearly full width round the arm and closes
  // quickly at the top and bottom; the sine scoop narrowed steadily and came to a point on the shoulder (a teardrop).
  // A set-in sleeve has to go into its armhole. The sleeve head is the top edge of a tube round the arm, and how long
  // that edge is on the flat pattern depends on how wide the tube is there; the armhole's length is fixed by the body
  // pieces. So the sleeve is narrowed over the upper arm until its head is as long as the armhole plus a little ease
  // (2 %), and widens back to the garment's own sleeve width a hand's length below the underarm. Without this the head
  // came out about a fifth too long, which no seam can take up.
  const holeLen = (shell, sc, yU, yS, sgn) => { const H = PI / 2, arcAt = (q, th0, th1) => { let L = 0, pr = shell(sgn * th0, q); for (let i = 1; i <= 10; i++) { const P = shell(sgn * lerp(th0, th1, i / 10), q); L += Math.hypot(P[0] - pr[0], P[2] - pr[2]); pr = P; } return L; };
    let hole = 0; for (const back of [false, true]) { let pr = null; for (let i = 0; i <= 20; i++) { const q = lerp(yU, yS, i / 20), X = back ? arcAt(q, PI, H + sc(q)) : arcAt(q, 0, H - sc(q)); if (pr) hole += Math.hypot(X - pr[0], q - pr[1]); pr = [X, q]; } } return hole; };
  const headLen = (r, tTop, tU) => { let L = 0, pr = null; for (let i = 0; i <= 64; i++) { const a = lerp(-PI, PI, i / 64), t = lerp(tTop, tU, (1 - Math.cos(a)) / 2), X = r(t) * a; if (pr) L += Math.hypot(X - pr[0], t - pr[1]); pr = [X, t]; } return L; };
  const fitSleeve = (body, shell, sc, yU, yS, sgn, rg, tTop, tU, ease = 0.985) => {   /* these quick lengths read the head a few per cent short of the drafted pattern, so aiming just under gives about 2 % of ease */
    const hole = holeLen(shell, sc, yU, yS, sgn), fitted = d => t => Math.max(body.armR(clamp(t, 0, body.armLen)) + 0.3, rg(t) - d * (1 - smooth(tU + 2, tU + 14, t)));
    if (headLen(rg, tTop, tU) <= hole * ease) return rg;
    let lo = 0, hi = 6; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (headLen(fitted(m), tTop, tU) > hole * ease) lo = m; else hi = m; }
    return fitted((lo + hi) / 2);
  };
  // The armhole of a garment with set-in sleeves: at least W wide, and wider if it has to be to take a sleeve that still
  // has room for the arm (0.8 cm all round). A fuller arm needs a bigger armhole; a fixed one left nothing for the sleeve to fit.
  const sleeveScoop = (body, shell, W, yU, yS, most = 0.27) => {   /* most: how much wider than W it may become */
    const H = PI / 2, A0 = body.rest.arms[1], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d), tU = tOf(shell(H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(H, yS)));
    const need = headLen(t => body.armR(clamp(t, 0, body.armLen)) + 0.8, tTop, tU) / 0.985, len = w => holeLen(shell, scoop(w, yU, yS), yU, yS, 1);
    if (len(W) >= need) return scoop(W, yU, yS);
    let lo = W, hi = W + most; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (len(m) < need) lo = m; else hi = m; }
    return scoop(hi, yU, yS);
  };
  // A close sleeve, as worn, kept outside the body: where its straight way from the arm to the armhole would cut through
  // the shoulder it lies on the bodice's own surface instead (on a full chest the arm's tube ran wholly inside the
  // shoulder there), and lower down it clears the swell of the shoulder muscle. Both are soft maxima, so no crease.
  const softMax = (a, b, k) => { const t = (a - b) / k; return t > 20 ? a : b + k * Math.log(1 + Math.exp(t)); };
  const headOver = (body, shell, sc, yU, yS, sgn) => {
    // the shell as [direction, distance, θ] at whole half centimetres of height, worked out once for each height that is asked for
    const N = 60, rows = new Map(), rowAt = n => { let r = rows.get(n); if (!r) { r = []; for (let i = 0; i <= N; i++) { const th = PI * i / N, S = shell(sgn * th, n / 2); r.push([Math.atan2(sgn * S[0], S[2]), Math.hypot(S[0], S[2]), th]); } rows.set(n, r); } return r; };
    const inRow = (n, at) => { const r = rowAt(n); let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r[m][0] < at) lo = m; else hi = m; } const k = clamp((at - r[lo][0]) / ((r[hi][0] - r[lo][0]) || 1), 0, 1); return [lerp(r[lo][1], r[hi][1], k), lerp(r[lo][2], r[hi][2], k)]; };
    return P => {
      const A = body.arms[sgn], t = SF.vec.dot(SF.vec.sub(P, A.S), A.d);
      if (t > 0 && t < 18) {
        const c = [0, 1, 2].map(i => A.S[i] + A.d[i] * t), v = SF.vec.sub(P, c), r = SF.vec.len(v), q = clamp((t + 3.5) / 16.5, 0, 1), need = body.armR(t) * (1 + 0.24 * q * q * (3 - 2 * q) * Math.exp(-Math.pow((t - 2) / 6, 2))) + 0.4, k = smooth(1, 6, t) * (1 - smooth(13, 18, t));
        if (r > 0.5) { const g = 1 + k * (softMax(r, need, 0.15) / r - 1); P = c.map((x, i) => x + v[i] * g); }
      }
      const w = smooth(yU - 5, yU - 0.5, P[1]); if (w <= 0 || P[1] > yS + 2 || sgn * P[0] <= 0) return P;
      const at = Math.atan2(sgn * P[0], P[2]), n = Math.floor(P[1] * 2), f = P[1] * 2 - n, a = inRow(n, at), b = inRow(n + 1, at), R = lerp(a[0], b[0], f), th = lerp(a[1], b[1], f);   // the shell in the same direction
      const off = Math.abs(th - PI / 2), open = sc(Math.min(P[1], yS - 0.3)), lie = lerp(0.15, -0.35, smooth(1.06 * open + 0.02, 1.08 * open + 0.09, off));   // on the bodice's surface inside the armhole, just under the bodice past its edge
      const r = Math.hypot(P[0], P[2]), g = 1 + w * (softMax(r, R + lie, 0.15) / r - 1);
      return [P[0] * g, P[1], P[2] * g];
    };
  };
  // Where the head of a close sleeve is sewn: a little over the bodice's armhole edge, just proud of it.
  const closeHole = (shell, sc, yU, yS, sgn) => u => {
    const a = lerp(-PI, PI, u), q = lerp(yU, yS + 0.3, (1 + Math.cos(a)) / 2) /* at the top it laps the end of the shoulder seam */, sn = Math.sin(a), P = shell(sgn * (PI / 2 - (1.08 * sc(q) + 0.04 * Math.min(1, 3 * Math.abs(sn))) * Math.sign(sn)), q), o = outOf(P);
    return [P[0] + o[0] * 0.3, P[1], P[2] + o[2] * 0.3];
  };
  // Mesh rows for a panel with an armhole: fine, and with a row (almost) at the height where the armhole ends at the shoulder.
  const armRows = (f, n0, n1) => { let best = n0, e = 1; for (let n = n0; n <= n1; n++) { const d = Math.abs(f * n - Math.round(f * n)); if (d < e - 1e-6) { e = d; best = n; } } return best; };
  const roundScoop = (W, yU, yS) => q => q <= yU || q >= yS ? 0 : W * Math.pow(1 - Math.pow(Math.abs(2 * (q - yU) / (yS - yU) - 1), 3.5), 1 / 3.5);
  // A neck opening drawn as it is seen head-on: half an oval in front and half an oval behind, both a wide to each side, meeting on the shoulder at
  // height yT. (neckFn gives a height for every angle; on a garment that stands out on the shoulders that runs far out over the collarbones.)
  const neckOval = (body, shell, yT, drop, dropB, n = 2.3) => { const H = PI / 2, a = shell(H, yT)[0], yS = shell(H, yT)[1], D = [Math.max(0.2, yS - shell(0, yT - drop)[1]), Math.max(0.2, yS - shell(PI, yT - dropB)[1])], tab = [];
    for (let k = 0; k <= 180; k++) { const th = PI * k / 180, d = D[th <= H ? 0 : 1]; let lo = yT - Math.max(drop, dropB) - 4, hi = yT; for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2, P = shell(th, m); if (Math.pow(Math.abs(P[0]) / a, n) + Math.pow(Math.max(0, yS - P[1]) / d, n) > 1 + 1e-9) lo = m; else hi = m; } tab.push((lo + hi) / 2); }
    tab[90] = yT; return th => { const u = Math.abs(((th + PI) % TAU + TAU) % TAU - PI) / PI * 180, k = Math.min(179, Math.floor(u)); return lerp(tab[k], tab[k + 1], u - k); }; };
  const neckFn = (yT, drop, k = 1.6) => th => yT - drop * Math.pow(Math.abs(Math.cos(th)), k);

  // Sleeveless tops, as they are really made: front and back each end in a corner on the upper chest and on the
  // shoulder blade, and a separate strap runs flat over the shoulder from one corner to the other, part-way
  // between neck and shoulder tip. (Carrying the body panels themselves over the shoulder pinched them to a point.)
  function strapTop(body, shell, yU, o = {}) {
    const y = body.y, H = PI / 2, yA = lerp(y.armpit, y.shoulder, o.at ?? 0.5), xs = body.sect(y.shoulder).a * (o.x ?? 0.6);
    // angle from the centre line (front or back) at which the surface is xs out from the middle, at height q; null above the shoulder there
    const ang = (q, back, x = xs) => {
      if (shell(H, q)[0] < x) return null;
      let lo = 0, hi = H; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (shell(back ? PI - m : m, q)[0] < x) lo = m; else hi = m; }
      return (lo + hi) / 2;
    };
    // The panel's top corner is at the strap's *outer* edge and its top runs level for the strap's width (the
    // neckline's high exponent), so the whole end of the strap sits on cloth, not on a point.
    const hw = (o.w ?? 2.2) / 2, tF = ang(yA, false, xs + hw) ?? H, tB = ang(yA, true, xs + hw) ?? H;
    const ease = q => q <= yU ? 0 : Math.pow(Math.sin(PI / 2 * clamp((q - yU) / (yA - yU), 0, 1)), 0.8);
    const neck = (tC, drop, k) => d => yA - drop * Math.pow(Math.max(0, Math.cos(PI / 2 * clamp(d / tC, -1, 1))), k);
    const strap = (sgn, id, name, width) => {
      const pts = [], P = (q, back) => { const m = ang(q, back); return m === null ? null : shell(sgn * (back ? PI - m : m), q); };
      let q = yA - 1.6; for (; q < y.neck + 6; q += 0.4) { const c = P(q, false); if (!c) break; pts.push(c); }   /* capped: on a very narrow shoulder the strap line never leaves the body */
      const qTop = q - 0.4, n0 = pts.length;
      for (q = qTop; q >= yA - 1.6 - 1e-6; q -= 0.4) { const c = P(q, true); if (c) pts.push(c); }
      const zr = (pts[n0 - 1][2] + pts[n0][2]) / 2, out = c => norm([0, 2.5 * smooth(qTop - 3.5, qTop + 0.5, c[1]), c[2] - zr]);
      return { id, name, ribbon: true, width, nv: 26, small: true, out, path: pts.map(c => { const n = out(c); return [c[0] + n[0] * 0.45, c[1] + n[1] * 0.45, c[2] + n[2] * 0.45]; }) };
    };
    return { yA, tF, tB, armF: q => (H - tF) * ease(q), armB: q => (H - tB) * ease(q), neckF: (drop, k = 3) => neck(tF, drop, k), neckB: (drop, k = 3) => neck(tB, drop, k), strap };
  }

  function button(id, host, P, n, r, style) { return { id, type: 'button', host, pos: [P[0] + n[0] * 0.35, P[1] + n[1] * 0.35, P[2] + n[2] * 0.35], n, r, style: style || 'sewn' }; }
  const outOf = P => norm([P[0], 0, P[2]]);
  const J = (a, b, tol) => ({ a: a.split('+').map(s => s.split('.')), b: b.split('+').map(s => s.split('.')), tol });

  // -------- trousers (jeans and shorts share the block)
  // o.denim: yokes, patch pockets, belt loops, felled seams, tack button. o.long: full-length, tapered leg.
  // o.knit: stretch cloth, no fly, elastic waistband, overlock and coverstitch. o.high: waistband on the natural waist.
  // o.close: no flare or extra room in the leg. o.cuff: a turn-up at the hem.
  function trousers(body, fit, o = {}) {
    const jeans = !!o.denim, long = !!o.long, knit = !!o.knit;
    const y = body.y, e = fit.ease, yc = y.crotch;
    const shell = SF.makeShell(body, { ease: e, loose: 0, full: true });
    const band = o.bandH || (knit ? 5 : jeans ? 4 : 3.5), yTop = o.high ? y.waist + 2.5 - band + (fit.rise || 0) : o.low ? y.waist - 9 + (fit.rise || 0) /* o.low: worn on the hips */ : y.waist - (jeans ? 5 : 2.5);
    const yH = long ? clamp(y.ankle + 2 + (100 - fit.length) * 0.01 * (yc - y.ankle), y.ankle, yc - 6) : yc - fit.length;
    // for the shoes: where the legs end, and whether they are loose there. A loose leg is worn over a boot, a close one inside it.
    const legs = { hem: yH, loose: !o.close || !!o.bell };
    // the hem of short shorts is cut higher at the side of the thigh than at the inside leg
    const cut = fit.cut || 0, hemQ = p => yH + cut * (1 - Math.cos(TAU * p)) / 2;
    const kneeR = body.legSect(y.knee).rx + e + 1.2, hemR = (fit.hem || 40) / TAU;
    const legG = q => {
      const S = body.legSect(q); let rx = S.rx + e, rz = S.rz + e;
      if (o.wide) {   // o.wide: the leg opens out from the crotch to its full width (the Hem setting) and stays there; 'balloon' draws it in again at the hem
        let c = lerp(S.rx + e + 1, hemR, smooth(yc + 1, yc - 16, q)); if (o.wide === 'balloon') c *= 1 - 0.3 * Math.pow(smooth(yH + 14, yH, q), 1.3); rx = Math.max(rx, c); rz = Math.max(rz, c * 0.92); }
      else if (long && !o.close) { const c = q < y.knee ? lerp(hemR, kneeR, clamp((q - yH) / (y.knee - yH), 0, 1)) : kneeR - 0.4; rx = Math.max(rx, c); rz = Math.max(rz, c); }
      else if (!o.close) { const w = (yc - q) * (fit.flare || 0) * 0.0004 * S.rx; rx += 0.4 + w; rz += 0.4 + w; }
      // The cloth needs room on the inside of the leg too. With none, it lay exactly on the skin along the inseam
      // and the skin showed through in a strip. The two legs' cloth may overlap a little at the very top.
      // Close-cut shorts follow the thigh nearly as the body's own surface does (sharp 3); looser cloth spans
      // straight across from the hip instead, like a skirt (sharp 9), and stands away from the thigh at the hem.
      // o.bell: tight to the knee, then flaring to the hem (the extra radius there is the Flare setting)
      const bell = o.bell ? (fit.flare || 0) * Math.pow(smooth(y.knee + 5, yH, q), 1.25) : 0;
      rx += bell; rz += bell;
      return { cx: S.cx + (rx - S.rx) - Math.max(0.6, 0.6 * e) - 0.55 * bell, rx, rz, cz: S.cz, ease: e, sharp: o.close ? 3 : 9, close: !!o.close, bell };
    };
    legs.sect = legG;   // the leg of the trousers at a height, for a boot that has to go over it or under it
    // o.vband: the waistband dips to a V at the centre front, and the front legs are cut down to meet it
    const dip = o.vband ? 3.2 : 0, vF = th => dip * Math.exp(-Math.pow(th / 0.85, 2)), topF = p => yTop - vF(p * PI);
    /* a longer leg needs more rows, or the cloth cuts straight across where the body turns quickly at the crotch */
    const rowK = long && o.close ? Math.max(1, (yTop - yH) / 105 * 5.4) /* skin-tight: about two rows to a centimetre, or the cloth gapes where the legs part */ : clamp(Math.pow((yTop - yH) / 105, 1.8), 1, 3);
    const pieces = [], trims = [], sC = frac(yc, yH, topF(0));
    const yk = [yTop - 3, yTop - 7.5];
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', ch = lowerChart(body, shell, legG, sgn);
      pieces.push({
        id: 'front' + s, name: `Front leg, ${side}`, chart: ch, grain: 0.25, nu: o.smooth ? 56 : 22, nv: Math.round((o.smooth ? 60 : 34) * rowK),
        B: u => [0.5 * u, hemQ(0.5 * u)], T: u => [0.5 * u, topF(0.5 * u)], L: lin([0, yH], [0, topF(0)]), R: lin([0.5, yH + cut], [0.5, topF(0.5)]),
        segs: { inseam: ['L', 0, sC], rise: ['L', sC, 1], side: ['R', 0, 1], hem: ['B', 0, 1], waist: ['T', 0, 1] },
      });
      const yT = jeans ? yk : [yTop, yTop], sB = frac(yc, yH, yT[1]);
      pieces.push({
        id: 'back' + s, name: `Back leg, ${side}`, chart: ch, grain: 0.75, nu: o.smooth ? 56 : 22, nv: Math.round((o.smooth ? 60 : 34) * rowK),
        B: u => [0.5 + 0.5 * u, hemQ(0.5 + 0.5 * u)], T: lin([0.5, yT[0]], [1, yT[1]]), L: lin([0.5, yH + cut], [0.5, yT[0]]), R: lin([1, yH], [1, yT[1]]),
        segs: { side: ['L', 0, 1], inseam: ['R', 0, sB], seat: ['R', sB, 1], hem: ['B', 0, 1], top: ['T', 0, 1] },
      });
      if (jeans) {
        pieces.push({
          id: 'yoke' + s, name: `Back yoke, ${side}`, chart: ch, grain: 0.75, nu: 10, nv: 4,
          B: lin([0.5, yk[0]], [1, yk[1]]), T: lin([0.5, yTop], [1, yTop]), L: lin([0.5, yk[0]], [0.5, yTop]), R: lin([1, yk[1]], [1, yTop]),
          segs: { side: ['L', 0, 1], seat: ['R', 0, 1], bottom: ['B', 0, 1], waist: ['T', 0, 1] },
        });
        // Back pocket: a U-shaped patch on the cheek, with straight sides that taper a little and a rounded bottom.
        // It is placed by its sideways position as seen from behind, not by angle round the body: the back is
        // nearly flat, so an even share of the angle put the pocket half way round to the side, and towards the
        // crotch the chart's lines run in under the seat and dragged the bottom of the pocket with them.
        // Its width follows the hips; it sits just under the yoke and ends on the seat, above the crotch line.
        const pt = yTop - 7.8, pb = Math.max(pt - 15, yc + 1.5), rr = Math.min(3.8, 0.4 * (pt - pb)), NS = 64;
        const xs = new Map(), xrow = k => {   // sideways position of the cloth for NS steps of p from 1 (seat seam) down to 0.5 (side), at height k / 4
          let A = xs.get(k); if (A) return A;
          A = []; for (let i = 0; i <= NS; i++) A.push(sgn * ch.f0(1 - 0.5 * i / NS, k / 4)[0]);
          xs.set(k, A); return A;
        };
        const pRow = (k, x) => { const A = xrow(k); let i = 1; while (i < NS && A[i] < x) i++; return 1 - 0.5 * (i - 1 + clamp((x - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]), 0, 1)) / NS; };
        const pAt = (q, x) => { const k = Math.floor(q * 4), t = q * 4 - k; return lerp(pRow(k, x), pRow(k + 1, x), t); };
        // the pocket's own chart: across it, centimetres from the seat seam as seen from behind (negative, so it runs the same way as the leg's)
        const pch = { orient: ch.orient, yq: true, f0: (a, q) => ch.f0(pAt(q, -a), q), f: (a, q) => ch.f(pAt(q, -a), q) };
        const hw = xrow(Math.round(y.hip * 4))[NS], pw = clamp(0.56 * hw, 9.5, 13.5), pm = 0.2 * hw + pw / 2;   // width as seen from behind, and where its middle lies from the seat seam
        const px = (u, q) => -(pm + (0.5 - u) * pw * lerp(0.86, 1, clamp((q - pb) / (pt - pb), 0, 1)));   // u = 0 is the edge towards the side
        const pbot = u => pb + rr * (1 - Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 2.6), 1 / 2.6));
        pieces.push({
          id: 'pocket' + s, name: `Back pocket, ${side}`, chart: pch, grain: -pm, nu: 14, nv: 12, layer: 1,
          B: u => [px(u, pbot(u)), pbot(u)], T: u => [px(u, pt), pt],
          L: v => { const q = lerp(pb + rr, pt, v); return [px(0, q), q]; }, R: v => { const q = lerp(pb + rr, pt, v); return [px(1, q), q]; },
        });
        if (o.heart && s === 'R') { const q = lerp(pb, pt, 0.55); var heartAt = pch.f(px(0.5, q), q); }   /* o.heart: a rhinestone heart on the wearer's right back pocket */
      }
      // mesh side panel: an open-knit strip down the whole outside of the leg, from the waistband to the hem.
      // Its width is set in centimetres over the cloth, measured from the side line at each height: narrowest at
      // the ankle, widest at the hip, a little less at the top. As a share of the angle round the leg (which the
      // leg chart counts in) the same strip swelled and pinched with every change in the leg's girth.
      if (o.mesh) {
        const m0 = yH, m1 = yTop, NS = 40, SP = 0.22, rows = new Map();
        const row = k => {   // distance over the cloth from the side line, for p from 0.5 - SP to 0.5 + SP, at height k / 4
          let A = rows.get(k); if (A) return A;
          const pts = []; for (let i = 0; i <= 2 * NS; i++) pts.push(ch.f0(0.5 + SP * (i - NS) / NS, k / 4));
          A = new Float32Array(2 * NS + 1);
          for (let i = NS + 1; i <= 2 * NS; i++) A[i] = A[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
          for (let i = NS - 1; i >= 0; i--) A[i] = A[i + 1] - Math.hypot(pts[i][0] - pts[i + 1][0], pts[i][2] - pts[i + 1][2]);
          rows.set(k, A); return A;
        };
        const pRow = (k, d) => { const A = row(k); let i = 1; while (i < 2 * NS && A[i] < d) i++; return 0.5 + SP * (i - 1 + clamp((d - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]), 0, 1) - NS) / NS; };
        const pAt = (q, d) => { const k = Math.floor(q * 4), t = q * 4 - k; return lerp(pRow(k, d), pRow(k + 1, d), t); };
        const mch = { orient: ch.orient, yq: true, f0: (a, q) => ch.f0(pAt(q, a), q), f: (a, q) => ch.f(pAt(q, a), q) };
        const ws = clamp(body.girth(y.hip) / 96, 0.9, 1.3), wHip = 8 * ws, wAnk = 4.4 * ws, wTop = 6.4 * ws;
        const mw = q => q < y.hip ? lerp(wAnk, wHip, smooth(m0, y.hip, q)) : lerp(wHip, wTop, smooth(y.hip, m1, q));
        const edge = sd => v => { const q = lerp(m0, m1, v); return [sd * mw(q) / 2, q]; };
        pieces.push({
          id: 'mesh' + s, name: `Mesh side panel, ${side}`, chart: mch, grain: 0, nu: 10, nv: Math.round(34 * rowK) /* as many rows as the leg it lies on, or the leg shows through between them */, layer: 1, fab: { print: 'mesh' },
          B: lin([-mw(m0) / 2, m0], [mw(m0) / 2, m0]), T: lin([-mw(m1) / 2, m1], [mw(m1) / 2, m1]), L: edge(-1), R: edge(1),
        });
        // The leg is cut away under the strip, or the holes in the mesh would only show the same cloth behind them. Its edges
        // lie a little way in under the strip's, as a seam allowance does.
        const F = pieces.find(p => p.id === 'front' + s), K = pieces.find(p => p.id === 'back' + s), pE = sd => { const seen = new Map(); return q => { if (!seen.has(q)) seen.set(q, pAt(q, sd * (mw(q) / 2 - 0.35))); return seen.get(q); }; }, pF = pE(-1), pK = pE(1);
        Object.assign(F, { B: lin([0, m0], [pF(m0), m0]), T: lin([0, m1], [pF(m1), m1]), R: v => { const q = lerp(m0, m1, v); return [pF(q), q]; } });
        Object.assign(K, { B: lin([pK(m0), m0], [1, m0]), T: lin([pK(m1), m1], [1, m1]), L: v => { const q = lerp(m0, m1, v); return [pK(q), q]; } });
      }
      if (o.cargo) { const c0 = clamp(y.knee + 7, yH + 6, yc - 22), c1 = c0 + 17; pieces.push({   // cargo pocket: a big patch pocket on the outside of the thigh
        id: 'cargo' + s, name: `Cargo pocket, ${side}`, chart: ch, grain: 0.5, nu: 8, nv: 10, layer: 1.6, B: lin([0.42, c0], [0.58, c0]), T: lin([0.42, c1], [0.58, c1]), L: lin([0.42, c0], [0.42, c1]), R: lin([0.58, c0], [0.58, c1]) }); }
      // o.ribCuff: a deep ribbed cuff knitted on to the leg. It hangs down as a straight tube, or is turned up once, so that its lower
      // half lies outside the upper. The flat piece is the same either way: the whole length of the rib.
      if (o.ribCuff) { const h = fit.cuffH || 6.5, up = !fit.cuffs, yF = yH - h, yB = yH - 2 * h, c0 = lowerChart(body, shell, q => ({ ...legG(yH) }), sgn);
        // worn, it is the ring of the leg's own hem carried down along the leg, d outside it
        const axis = q => { const A = body.legSect(q); return body.poseLeg(sgn, [sgn * A.cx, q, A.cz]); }, hemP = new Map(), hemAt = p => { const key = Math.round(p * 2000); if (!hemP.has(key)) { const P = ch.f(p, yH), C = axis(yH); hemP.set(key, [P[0] - C[0], P[1] - C[1], P[2] - C[2]]); } return hemP.get(key); };
        const ring = (p, q, d) => { const v = hemAt(p), C = axis(q), r = len(v) || 1, g = 1 + d / r; return [C[0] + v[0] * g, C[1] + v[1], C[2] + v[2] * g]; };
        const worn = (p, q) => { if (!up || q >= yF) return ring(p, q, 0.25 + (up ? 0.25 * clamp((yH - q) / h, 0, 1) : 0.15 * clamp((yH - q) / h, 0, 2))); const t = clamp((yF - q) / 0.9, 0, 1), a = t * PI / 2, q2 = Math.min(yH + 0.6, 2 * yF - q); return ring(p, t < 1 ? yF - 0.3 * Math.sin(2 * a) : q2, lerp(0.5, 1.35, Math.sin(a) ** 2) - 0.25 * clamp((q2 - yF) / h, 0, 1)); };
        pieces.push({ id: 'cuff' + s, name: `Ribbed cuff, ${side}`, chart: { orient: sgn, yq: true, f0: c0.f0, f: worn },
          grain: 0.5, nu: 64, nv: 40, fab: o.ribCuff, free: ['b'], B: lin([0, yB], [1, yB]), T: lin([0, yH], [1, yH]), L: lin([0, yB], [0, yH]), R: lin([1, yB], [1, yH]) }); }
      // o.sidePocket: one patch pocket on the wearer's right hip, rounded at the bottom, with a ribbed mouth and a ribbed rim that
      // stands proud of the cloth. Its place is measured in centimetres over the cloth from the side line.
      if (o.sidePocket && s === 'R') {
        const NS = 60, SP = 0.3, rows = new Map(), row = k => { let A = rows.get(k); if (A) return A; const pts = []; for (let i = 0; i <= 2 * NS; i++) pts.push(ch.f0(0.5 + SP * (i - NS) / NS, k / 4)); A = new Float32Array(2 * NS + 1); for (let i = NS + 1; i <= 2 * NS; i++) A[i] = A[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); for (let i = NS - 1; i >= 0; i--) A[i] = A[i + 1] - Math.hypot(pts[i][0] - pts[i + 1][0], pts[i][2] - pts[i + 1][2]); rows.set(k, A); return A; };
        const pR = (k, d) => { const A = row(k); let i = 1; while (i < 2 * NS && A[i] < d) i++; return 0.5 + SP * (i - 1 + clamp((d - A[i - 1]) / Math.max(1e-6, A[i] - A[i - 1]), 0, 1) - NS) / NS; }, pA = (q, d) => { const k = Math.floor(q * 4), t = q * 4 - k; return lerp(pR(k, d), pR(k + 1, d), t); };
        const pc = { orient: ch.orient, yq: true, f0: (a, q) => ch.f0(pA(q, a), q), f: (a, q) => ch.f(pA(q, a), q) };
        const kW = clamp(body.girth(y.hip) / 100, 0.85, 1.35), hw = 5.9 * kW, m = -6.4 * kW, t1 = yTop - 1.4, t0 = t1 - 14.5 * kW, r = 4.6 * kW, rim = 1.5;
        // the U of the pocket, w in from its edge: down one side, round the bottom and up the other
        const U = w => { const a = hw - w, rr = r - w * 0.6, b = t0 + w, L1 = t1 - b - rr, arc = PI / 2 * rr, fl = 2 * (a - rr), tot = 2 * L1 + 2 * arc + fl; return t => { let d = t * tot; if (d < L1) return [m - a, t1 - d]; d -= L1; if (d < arc) { const g = d / rr; return [m - a + rr * (1 - Math.cos(g)), b + rr * (1 - Math.sin(g))]; } d -= arc; if (d < fl) return [m - a + rr + d, b]; d -= fl; if (d < arc) { const g = d / rr; return [m + a - rr + rr * Math.sin(g), b + rr * (1 - Math.cos(g))]; } d -= arc; return [m + a, b + rr + d]; }; };
        const uo = U(0), ui = U(rim), half = (fn, n) => { const pts = [...Array(81)].map((_, i) => fn(i / 80)); return q => { let x = n < 0 ? Infinity : -Infinity; for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i]; if ((A[1] - q) * (B[1] - q) <= 0 && Math.abs(A[1] - B[1]) > 1e-9) { const v = lerp(A[0], B[0], (q - A[1]) / (B[1] - A[1])); x = n < 0 ? Math.min(x, v) : Math.max(x, v); } } return isFinite(x) ? x : m; }; };
        const xl = half(uo, -1), xr = half(uo, 1), ySide = t0 + 0.02, yMid = t0 + r;
        pieces.push({ id: 'pocketR', name: 'Patch pocket, right', chart: pc, grain: m, nu: 16, nv: 16, layer: 2, B: u => { const x = lerp(m - hw, m + hw, u), d = Math.max(0, Math.abs(x - m) - (hw - r)); return [x, t0 + r - Math.sqrt(Math.max(0, r * r - d * d))]; }, T: lin([m - hw, t1], [m + hw, t1]), L: lin([m - hw, yMid], [m - hw, t1]), R: lin([m + hw, yMid], [m + hw, t1]) });
        pieces.push({ id: 'pocketTopR', name: 'Ribbed pocket mouth', chart: pc, grain: m, nu: 14, nv: 4, layer: 3.4, fab: o.sidePocket, B: lin([m - hw + rim, t1 - 3.4], [m + hw - rim, t1 - 3.4]), T: lin([m - hw + rim, t1], [m + hw - rim, t1]), L: lin([m - hw + rim, t1 - 3.4], [m - hw + rim, t1]), R: lin([m + hw - rim, t1 - 3.4], [m + hw - rim, t1]) });
        pieces.push({ id: 'pocketRimR', name: 'Ribbed pocket rim', chart: pc, grain: m, nu: 60, nv: 3, layer: 4.2, fab: o.sidePocket, B: u => uo(u), T: u => ui(u), L: v => [lerp(uo(0)[0], ui(0)[0], v), t1], R: v => [lerp(uo(1)[0], ui(1)[0], v), t1] });
      }
      if (o.cuff) { const cH = o.hemBind ? 0.9 : 2.3; pieces.push({   /* o.hemBind: instead of a turn-up, a narrow binding in this fabric round the leg hem */
        id: 'cuff' + s, name: o.hemBind ? `Hem binding, ${side}` : `Turn-up cuff, ${side}`, chart: ch, grain: 0.5, nu: 36, nv: 2, layer: 1.1, ...(o.hemBind ? { fab: o.hemBind } : {}),
        B: u => [u, hemQ(u) - 0.35], T: u => [u, hemQ(u) + cH], L: lin([0, yH - 0.35], [0, yH + cH]), R: lin([1, yH - 0.35], [1, yH + cH]),
      }); }
    }
    const bandShell = SF.makeShell(body, { ease: e + 0.1, loose: 0 });
    // a waistband with a button laps over itself at the centre front; an elastic one is a closed ring joined at the centre back
    const b0 = o.frontZip ? 0 : knit ? -PI : -0.06, b1 = o.frontZip ? TAU : knit ? PI : TAU + 0.16;   // with a zip down the front the band opens there
    pieces.push({
      id: 'band', name: o.ribBand ? 'Ribbed waistband' : o.frontZip ? 'Waistband' : knit ? 'Elastic waistband' : 'Waistband', chart: o.ribBand ? { ...torsoChart(bandShell), f0: (th, q) => { const P = bandShell(th, yTop - 0.4); return [P[0], q, P[2]]; } } /* knitted as a straight strip: the rib draws itself in to the waist */ : torsoChart(bandShell), grain: knit && !o.frontZip ? 0 : PI, nu: 40, nv: 3, layer: 1, rot: !o.ribBand /* the ribs run up and down, along the knitting */, ...(o.bandFab ? { fab: o.bandFab } : {}),
      B: u => { const th = lerp(b0, b1, u); return [th, yTop - 0.4 - (knit ? vF(th) : 0)]; }, T: lin([b0, yTop + band], [b1, yTop + band]),
      L: lin([b0, yTop - 0.4], [b0, yTop + band]), R: lin([b1, yTop - 0.4], [b1, yTop + band]),
    });
    const loops = [];
    // o.loops: belt loops on plain trousers too, seven of them, standing off the band far enough for a wide belt
    if (jeans || o.loops) (jeans ? [0.55, -0.55, 2.0, -2.0, PI] : [0.62, -0.62, 1.55, -1.55, 2.5, -2.5, PI]).forEach((th, i) => {
      const id = 'loop' + (i + 1); loops.push(id);
      const pt = (q, d = 0.75) => { const P = bandShell(th, q), o = outOf(P); return [P[0] + o[0] * d, P[1], P[2] + o[2] * d]; };
      pieces.push(jeans ? { id, name: 'Belt loop', ribbon: true, width: 1.3, nv: 4, path: [pt(yTop - 1), pt(yTop + band / 2), pt(yTop + band + 0.5)], small: true }
        : { id, name: 'Belt loop', ribbon: true, width: 1.7, nv: 8, path: [pt(yTop - 1.3, 0.45), pt(yTop + band * 0.2, 1.25), pt(yTop + band * 0.8, 1.25), pt(yTop + band + 0.7, 0.45)], small: true });
    });
    if (o.tie) for (const sg of [1, -1]) {   // drawstring: two ends hanging from the centre front of the waistband
      const P = bandShell(sg * 0.05, yTop + band * 0.45), z = P[2] + 0.7;
      pieces.push({ id: 'tie' + (sg > 0 ? 'L' : 'R'), name: 'Drawstring end', ribbon: true, width: 1.2, nv: 10, small: true, out: () => [0, 0, 1], path: [[P[0], P[1], z], [P[0] + sg * 1.3, P[1] - 4.5, z + 0.9], [P[0] + sg * 2.1, P[1] - 12, z + 0.2]] });
    }
    const ops = [];
    const both = f => ['L', 'R'].map(f);
    const hems = both(s => [`front${s}.hem`, ...(o.mesh ? [`mesh${s}.b`] : []), `back${s}.hem`]).flat();
    if (knit) {
      // stretch cloth: every seam is a four-thread overlock, every hem a coverstitch, and there is no fly
      ops.push({ name: 'Front and back rise seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.rise', 'frontR.rise'), J('backL.seat', 'backR.seat')], bring: ['frontL', 'frontR', 'backL', 'backR'], note: 'The two fronts are joined down the centre, then the two backs. A four-thread overlock seams and neatens at once, and its looped threads stretch with the cloth.' });
      ops.push({ name: 'Inside leg seam', machine: 'overlock4', seam: 'superimposed', joins: both(s => J(`front${s}.inseam`, `back${s}.inseam`, o.close ? 0.25 : 0.16)), note: 'One run from hem to hem through the crotch, where four layers meet.' });
      if (o.mesh) ops.push({ name: 'Set in the mesh side panels', machine: 'overlock4', seam: 'superimposed', bring: ['meshL', 'meshR'], joins: both(s => [J(`mesh${s}.l`, `front${s}.side`, 0.15), J(`mesh${s}.r`, `back${s}.side`, 0.15)]).flat(), note: 'There is no side seam: a strip of open mesh runs down the outside of the leg from the waistband to the hem, and the fronts and backs are sewn to its two edges.' });
      else ops.push({ name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: both(s => J(`front${s}.side`, `back${s}.side`)), note: 'Closing the side seams turns the panels into two tubes.' });
      if (o.scrunch) ops.push({ name: 'Gather the back seam with elastic', machine: 'zigzag', seam: 'elastic', stitch: [{ e: 'backL.seat', s: [0.25, 0.9], in: 0.3, zig: true }], note: 'A short length of narrow elastic is stretched and zigzagged along the inside of the back seam. When it relaxes it gathers the seam into the "scrunch" that draws the cloth in between the buttocks.' });
      if (o.cargo) ops.push({ name: 'Sew on the cargo pockets', machine: 'lock', seam: 'topstitch', bring: ['cargoL', 'cargoR'], stitch: both(s => [`cargo${s}.l`, `cargo${s}.b`, `cargo${s}.r`]).flat().map(e => ({ e, in: 0.3, rows: 2 })), note: 'A large patch pocket is topstitched to the outside of each thigh, across the side seam, on three sides. On real cargo trousers it goes on before the inside leg is closed, while the leg still lies flat, and often has a pleat down its middle so it can bulge.' });
      if (o.mesh) ops.push({ name: 'Coverstitch the mesh side panels', machine: 'cover', seam: 'topstitch', stitch: both(s => [{ e: `mesh${s}.l`, in: 0.3, rows: 2 }, { e: `mesh${s}.r`, in: 0.3, rows: 2 }]).flat(), note: 'On seamless sportswear the open mesh is knitted into the tube on a circular machine. Cut-and-sew leggings get the same look from a strip of mesh; its seams are coverstitched flat, so they do not rub.' });
      if (o.sidePocket) ops.push({ name: 'Link the pocket on', machine: 'lock', seam: 'topstitch', lay: true, bring: ['pocketR', 'pocketTopR', 'pocketRimR'], stitch: [{ e: 'pocketR.l', in: 0.3 }, { e: 'pocketR.b', in: 0.3 }, { e: 'pocketR.r', in: 0.3 }, { e: 'pocketRimR.b', in: 0.25 }, { e: 'pocketRimR.t', in: 0.25 }, { e: 'pocketTopR.b', in: 0.25 }, { e: 'pocketTopR.t', in: 0.25 }, { e: 'pocketTopR.l', in: 0.2 }, { e: 'pocketTopR.r', in: 0.2 }, { e: 'pocketR.t', in: 0.25 }], note: 'The pocket is knitted to shape. A ribbed strip finishes its mouth and a ribbed rim runs round the other three sides; the rim is what holds it to the hip. In a knitwear factory this is done loop by loop on a linking machine; here it is shown as a plain row of stitching.' });
      if (o.ribBand) ops.push({ name: 'Link on the ribbed waistband', machine: 'overlock4', seam: 'elastic', bring: ['band'], stitch: [{ e: 'band.b', in: 0.35 }], note: 'A deep band of two-by-two rib, knitted narrower than the hips it has to pass over. The rib itself is the elastic: its columns close up like a concertina and hold the shorts at the waist.' });
      else if (o.frontZip) ops.push({ name: 'Attach the waistband', machine: 'overlock4', seam: 'elastic', bring: ['band'], stitch: [{ e: 'band.b', in: 0.35 }], note: 'A doubled strip of the same stretch cloth, cut a little shorter than the waist. It is left open at the centre front for the zip.' });
      else ops.push({ name: 'Attach the elastic waistband', machine: 'overlock4', seam: 'elastic', bring: ['band'], stitch: [{ e: 'band.b', in: 0.35 }], note: 'The band is a folded strip with wide elastic inside, cut shorter than the waist it goes on and stretched to fit as it is sewn on. That is what holds the garment up.' });
      if (o.tie) ops.push({ name: 'Bartack the drawstring', machine: 'bartack', seam: 'bartack', bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.04], ['tieR', 0.5, 0.04]], note: 'The drawstring is a narrow tube of the same cloth, threaded through the waistband and out of two eyelets at the centre front. A bartack at the centre back stops it being pulled out; here the tack is shown at the eyelets.' });
      if (o.frontZip) {   // an exposed zip, its teeth and tape on the outside, from the top of the waistband to well below the hip
        const zB = yc + 0.4 * (yTop + band - yc), zT = yTop + band - 0.15, P0 = q => { const P = q > yTop - 0.3 ? bandShell(0, q) : shell(0, q); return [0, P[1], P[2] + (q > yTop - 0.3 ? 0.5 : 0.55)]; }, path = []; for (let i = 0; i <= 14; i++) path.push(P0(lerp(zB, zT, i / 14)));
        pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', ribbon: true, width: 2.1, nv: 24, path, out: () => [0, 0, 1] });
        const Q = P0(zT - 0.9); trims.push(button('pull', 'zip', [Q[0], Q[1], Q[2] + 0.2], [0, 0, 1], 0.75, 'pull'));
        const v0 = frac(zB, yH, yTop), row = (id, u, a, b) => ({ p: id, uv: [[u, a], [u, b]] });
        ops.push({ name: 'Set the zip into the front', machine: 'lock', seam: 'zip', bring: ['zip', 'pull'], stitch: [row('frontL', 0.075, v0, 0.995), row('frontR', 0.075, v0, 0.995), row('band', 0.0155, 0.06, 0.97), row('band', 0.9845, 0.06, 0.97)], note: 'The centre-front seam is left open above the zip stop. The zip goes on the outside, with its tape and metal teeth showing, and is sewn down each side with a zipper foot. The tape does not stretch, so this is the one place sewn with a plain lockstitch. Coated cloth keeps every needle hole: the tape is taped in place, not pinned.' });
      }
      if (o.ribCuff) {
        ops.push({ name: 'Close the cuffs into tubes', machine: 'overlock4', seam: 'superimposed', joins: both(s => J(`cuff${s}.l`, `cuff${s}.r`)), bring: ['cuffL', 'cuffR'], note: 'Each cuff is a flat piece of rib, joined into a tube along the inside leg.' });
        ops.push({ name: 'Link the cuffs to the legs', machine: 'overlock4', seam: 'superimposed', joins: both(s => J(`front${s}.hem+back${s}.hem`, `cuff${s}.t`, 0.2)), note: fit.cuffs ? 'The rib is linked to the leg, loop to loop, and hangs down over the thigh. Its lower edge is the cast-on edge of the knitting and needs no hem.' : 'The rib is linked to the leg, loop to loop. Its lower edge is the cast-on edge of the knitting and needs no hem. The wearer turns the cuff up once, which is how it is shown here.' });
      } else ops.push({ name: 'Coverstitch the leg hems', machine: 'cover', seam: 'hem', stitch: hems.map(e => ({ e, in: 1.1, rows: 2 })), note: 'The hem is turned up once and held by a coverstitch: two needle rows outside, a looper thread covering the raw edge inside. A lockstitch hem would snap the first time the leg stretched.' });
      return { pieces, trims, ops, legs };
    }
    // zip fly: the tape sits behind the centre-front edge; the J-stitch is the visible sign of it
    const zl = Math.min(13, yTop - yc - 7), zp = q => { const P = shell(0, q); return [0, P[1], P[2] - 0.25]; };
    pieces.push({ id: 'zip', name: 'Fly zip', kind: 'zip', ribbon: true, width: 2.6, nv: 10, path: [zp(yTop - zl), zp(yTop - zl / 2), zp(yTop - 0.3)], out: () => [0, 0, 1] });
    const bp = bandShell(0.04, yTop + band / 2);
    trims.push(button('btn', 'band', [bp[0], bp[1], bp[2] + 0.4], [0, 0, 1], o.bigButton ? 1.1 : jeans ? 0.85 : 0.75, jeans ? 'tack' : 'sewn'));
    if (o.btn2) { const b2 = bandShell(0.04, yTop - 1.9); trims.push(button('btn2', 'frontL', [b2[0], b2[1], b2[2] + 0.5], [0, 0, 1], 0.8, 'tack')); }   /* o.btn2: a second button below the first, on the fly */
    if (o.heart && heartAt) trims.push(button('heart', 'pocketR', [heartAt[0], heartAt[1], heartAt[2] - 0.45], [0, 0, -1], 2.3, 'heart'));
    const fly = [[0.16, 1], [0.16, 0.86], [0.155, 0.78], [0.12, 0.72], [0.04, 0.685], [0, 0.68]].map(c => [c[0], lerp(sC, 1, (c[1] - 0.68) / 0.32 * (zl + 2.5) / (yTop - yc) + (1 - (zl + 2.5) / (yTop - yc)))]);
    if (jeans) {
      ops.push({ name: 'Sew on the back pockets', machine: 'lock', seam: 'topstitch', stitch: both(s => [`pocket${s}.l`, `pocket${s}.b`, `pocket${s}.r`]).flat().map(e => ({ e, in: 0.35, rows: 2 })), bring: ['backL', 'backR'], note: 'Patch pockets go on while the back legs are still flat. Two rows of topstitching in thick thread.' });
      ops.push({ name: 'Bartack the pocket corners', machine: 'bartack', seam: 'bartack', tacks: both(s => [[`pocket${s}`, 0.04, 0.97], [`pocket${s}`, 0.96, 0.97]]).flat(), note: 'A pocket tears at its top corners first, so each gets a dense bar of about 28 stitches.' });
      ops.push({ name: 'Join yokes to back legs', machine: 'felled', seam: 'felled', joins: both(s => J(`yoke${s}.bottom`, `back${s}.top`)), note: 'A lap-felled seam: both edges are folded round each other and stitched twice in one pass, so no raw edge shows on either side.' });
      ops.push({ name: 'Seat seam', machine: 'felled', seam: 'felled', joins: [J('yokeL.seat+backL.seat', 'yokeR.seat+backR.seat')], note: 'Joins the two back halves. The curved seat takes the most strain in the garment, hence the felled seam again.' });
    } else {
      ops.push({ name: 'Overlock the raw edges', machine: 'overlock3', seam: 'edge', stitch: both(s => [`front${s}.side`, `front${s}.inseam`, `back${s}.side`, `back${s}.inseam`]).flat().map(e => ({ e, in: 0.2 })), note: 'Woven cloth frays. The three-thread overlock trims each edge and wraps it in thread before any seam is sewn.' });
      ops.push({ name: 'Seat seam', machine: 'safety5', seam: 'superimposed', joins: [J('backL.seat', 'backR.seat')], note: 'A five-thread safety stitch seams and neatens in one pass: a chainstitch row with an overlock beside it.' });
    }
    ops.push({ name: 'Set the zip into the fly', machine: 'lock', seam: 'zip', bring: ['frontL', 'frontR', 'zip'], stitch: [{ p: 'frontL', uv: fly, rows: jeans ? 2 : 1 }], parts: [{ name: 'Fly facing', n: 1, w: 6, h: zl + 4 }, { name: 'Fly shield, folded lengthwise', n: 1, w: 9, h: zl + 4 }], note: 'A narrow zipper foot lets the needle run right beside the teeth. The J-shaped topstitch you see on every fly holds the zip facing in place.' });
    ops.push({ name: 'Front rise below the fly', machine: jeans ? 'felled' : 'safety5', seam: jeans ? 'felled' : 'superimposed', joins: [J('frontL.rise', 'frontR.rise')], stitch: [{ e: 'frontL.rise', s: [0, 0.42], in: 0.2, rows: jeans ? 2 : 1 }], note: 'Closes the short curve between the bottom of the zip and the crotch point.' });
    ops.push({ name: 'Inside leg seam', machine: jeans ? 'felled' : 'safety5', seam: jeans ? 'felled' : 'superimposed', joins: both(s => J(`front${s}.inseam`, `back${s}.inseam`, o.close ? 0.25 : 0.16)), note: jeans ? 'Sewn as one run from hem to hem through the crotch on a feed-off-the-arm machine: the finished tube slides off the end of the arm.' : 'One run from hem to hem through the crotch.' });
    ops.push({ name: 'Side seams', machine: 'safety5', seam: 'superimposed', joins: both(s => J(`front${s}.side`, jeans ? `back${s}.side+yoke${s}.side` : `back${s}.side`)), note: 'Closing the side seams turns the flat panels into two tubes. Safety stitch: strong chainstitch plus overlocked edges.' });
    ops.push({ name: 'Attach the waistband', machine: 'lock', seam: 'topstitch', stitch: [{ e: 'band.b', in: 0.3 }, { e: 'band.t', in: 0.3 }], note: 'Large factories use a dedicated two-needle chainstitch waistband machine with a folder; a lockstitch does the same job more slowly.' });
    if (o.hemBind) ops.push({ name: 'Bind the leg hems', machine: 'cover', seam: 'hem', bring: ['cuffL', 'cuffR'], stitch: [...both(s => ({ e: `cuff${s}.t`, in: 0.25, rows: 2 })), ...hems.map(e => ({ e, in: 0.4 }))], note: 'A strip of light rib knit is folded round each leg hem by a binding folder and coverstitched on in one pass. It covers the raw edge and draws the hem in a little.' });
    else if (o.cuff) {
      ops.push({ name: 'Sew on the turn-up cuffs', machine: 'lock', seam: 'topstitch', bring: ['cuffL', 'cuffR'], stitch: both(s => ({ e: `cuff${s}.t`, in: 0.3 })), note: 'On real cut-offs the cuff is the leg itself, cut longer and rolled up twice. Here it is a separate band, so the turn-up can be seen as its own piece on the cutting table.' });
      ops.push({ name: 'Bartack the cuffs at the seams', machine: 'bartack', seam: 'bartack', tacks: both(s => [[`cuff${s}`, 0.5, 0.5], [`cuff${s}`, 0.02, 0.5]]).flat(), note: 'A short bartack at the side seam and the inside leg seam stops the turn-up from rolling down.' });
      ops.push({ name: 'Hem the legs under the cuffs', machine: 'lock', seam: 'hem', stitch: hems.map(e => ({ e, in: 0.6 })), note: 'The raw edge is turned in and stitched, hidden behind the cuff.' });
    } else ops.push({ name: 'Hem the legs', machine: 'lock', seam: 'hem', stitch: hems.map(e => ({ e, in: 1.2 })), note: 'The raw edge is rolled twice by a hemming folder and stitched down.' });
    if (loops.length) ops.push({ name: 'Bartack the belt loops', machine: 'bartack', seam: 'bartack', bring: loops, tacks: loops.map(l => [[l, 0.5, 0.12], [l, 0.5, 0.88]]).flat(), note: 'Each loop is held by a bartack at the top and bottom.' });
    ops.push({ name: 'Buttonhole in the waistband', machine: 'buttonhole', seam: 'buttonhole', holes: [['band', 0.985, 0.5, 0]], note: jeans ? 'Jeans use a keyhole-shaped eyelet buttonhole; the principle is the one shown: a zigzag bead round a slot, cut by a knife.' : 'A zigzag bead is sewn round the slot, then a knife cuts it open.' });
    ops.push(jeans
      ? { name: o.btn2 ? 'Press on the tack buttons' : 'Press on the tack button', machine: null, seam: 'button', bring: o.btn2 ? ['btn', 'btn2'] : ['btn'], note: o.btn2 ? 'A jeans button is not sewn. A press drives a metal tack through the cloth into the back of the button. The second one sits just below the waistband, at the top of the fly.' : 'A jeans button is not sewn. A press drives a metal tack through the cloth into the back of the button.' }
      : { name: 'Sew on the button', machine: 'buttonsew', seam: 'button', bring: ['btn'], note: 'A single-thread chainstitch through the holes, about 16 stitches, then the thread is cut.' });
    if (o.heart && heartAt) ops.push({ name: 'Heat-press the rhinestone heart', machine: null, seam: 'topstitch', lay: true, bring: ['heart'], note: 'The heart comes as a sheet of glass stones held in place on a clear film, with heat-activated glue on their backs. It is laid on the pocket and pressed at about 160 °C for fifteen seconds; the film is peeled off when cold.' });
    return { pieces, trims, ops, legs };
  }

