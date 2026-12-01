  // -------- shell: the body's torso pushed out by ease, optionally hanging from the widest point above and flared.
  // Returns fn(θ, y) → [x, y, z], valid from the floor to just above the neck base.
  SF.makeShell = function (body, o = {}) {
    const ease = o.ease ?? 1, loose = o.loose ?? 0, hangTop = o.hangTop ?? body.y.armpit, flare = o.flare ?? 0, flareTop = o.flareTop ?? body.y.waist, full = !!o.full, soft = !!o.soft;   // soft: on the figure's own rounded shoulders (sleeveless garments, whose straps must lie on them)
    const close = full && loose > 0 && loose < 0.6;
    const NT = 96, DY = 0.5, y1 = body.y.neck + 3, NY = Math.ceil(y1 / DY) + 2, yLow = body.y.crotch - body.CAP;
    const off = yLow - Math.floor(yLow / DY) * DY;   // the rows are aligned to the crotch line, so the keel is a row of its own whatever the inside leg
    const px = new Float32Array(NT * NY), pz = new Float32Array(NT * NY);
    for (let i = 0; i < NT; i++) {
      const th = -PI + TAU * i / NT;
      let run = 0, last = 0, dx = Math.sin(th), dz = Math.cos(th);
      for (let j = NY - 1; j >= 0; j--) {
        const yy = off + j * DY;
        let base = 0;
        if (yy >= yLow - 1e-9) {
          const p = body.torso(th, Math.min(yy, body.y.neck), full, soft), e = Math.hypot(p[0], p[2]);
          // a hanging shell keeps the direction of the widest section above it
          if (e > 0.4 && !(loose > 0 && yy <= hangTop && e + ease < run)) { dx = p[0] / e; dz = p[2] / e; }
          base = e + ease * Math.min(1, e / 1.5);   // where the body closes to nothing (the keel under the crotch) the ease does too, or it would hold front and back apart
        }
        let g = base;
        // Below the torso a hanging shell just keeps falling. A close one (loose < 1) lets go of the body little by little from
        // the hips down and falls on from what it has at the crotch; going over to the hips' full width there made a ledge.
        if (yy <= hangTop) { run = Math.max(run, base); if (yy >= yLow - 1e-9) last = g = lerp(base, run, close ? lerp(loose, 0.6, smooth(body.y.hip, yLow, yy)) : loose); else g = close ? last : loose > 0 ? run : 0; }
        g += flare * Math.max(0, flareTop - yy);
        px[j * NT + i] = dx * g; pz[j * NT + i] = dz * g;
      }
    }
    return (th, yy) => {
      let ft = ((th + PI) / TAU) % 1; if (ft < 0) ft += 1;
      ft *= NT; const i0 = Math.floor(ft) % NT, i1 = (i0 + 1) % NT, a = ft - Math.floor(ft);
      const fy = clamp((yy - off) / DY, 0, NY - 1.001), j0 = Math.floor(fy), b = fy - j0, r0 = j0 * NT, r1 = r0 + NT;
      return [
        lerp(lerp(px[r0 + i0], px[r0 + i1], a), lerp(px[r1 + i0], px[r1 + i1], a), b), yy,
        lerp(lerp(pz[r0 + i0], pz[r0 + i1], a), lerp(pz[r1 + i0], pz[r1 + i1], a), b),
      ];
    };
  };

  // -------- charts: f(p, q) → 3D. orient = +1 when ∂p × ∂q points out of the body.
  const torsoChart = shell => ({ f: shell, orient: 1, yq: true });
  // One side of the lower body. p: 0 = centre front / inside leg, 0.5 = side seam, 1 = centre back / inside leg.
  function lowerChart(body, shell, legG, sgn) {
    const yc = body.y.crotch, BZ = body.CAPH;   // the crotch curve rounds in over the same height as the pelvis under it, so it always clears it
    // worn = true: the cloth as it lies on the body. false: the same cloth as drafted, where the strip under the
    // crotch keeps its length up the rise, so the flat pattern gets the usual smooth crotch curve and fork.
    const surf = worn => (p, q) => {
        const S = legG(Math.min(q, yc));
        // the cloth follows the thigh in to the centre line under the crotch, as the body does
        const pe = worn ? body.pEff(p, q) : p, cs = Math.cos(TAU * pe), lx = body.ringX(S, cs, Math.min(q, yc), -0.5), sn = Math.sin(TAU * pe);
        const L = [sgn * lx, q, body.hipBack(lx, S.cz + S.rz * sn - body.legBack(p, q), sn, q, S.ease + 0.3, S.sharp || 9, S.cx + S.rx)];   // the cheek runs down on to the back of the thigh, and the cloth with it
        if (q <= yc) return L;
        const T = shell(sgn * body.thOf(p, q), q), s = (q - yc) / BZ;
        if (s >= 1) return T;
        const B = lerp3(L, T, body.blendB(p, s)), half = lerp(S.cx + S.rx, shell(PI / 2, q)[0], body.blendB(0.5, s));
        if (sn < 0) B[2] = lerp(B[2], Math.min(B[2], body.backOutline(B[0], q, half, S.ease + 0.3)), Math.min(1, -sn * 9));   // still outside the cheek at the place the blend has moved it to
        else B[2] = lerp(B[2], Math.max(B[2], body.frontOutline(B[0], q, half, S.ease + 0.3)), Math.min(1, sn * 9));
        return B;
    };
    // f0 is the drafted surface at rest, which the flat pattern is unrolled from; f is the worn surface in the figure's pose
    // Close-cut stretch garments are worn skin-tight: the body's own surface pushed out along its normal by the
    // ease, so the cloth goes into the cleft and tucks under each buttock instead of spanning across them.
    const tight = legG(yc).close, e0 = (legG(yc).ease || 0) + 0.15, { sub, cross, len } = SF.vec;
    const hugF = (p, q) => {
      const P = body.lower(sgn, p, q), S = body.legSect(Math.min(q, yc)), r = [P[0] - sgn * S.cx * (1 - smooth(yc, yc + BZ, q)), 0, P[2] - S.cz];
      let n = cross(sub(body.lower(sgn, Math.min(1, p + 0.004), q), body.lower(sgn, Math.max(0, p - 0.004), q)), sub(body.lower(sgn, p, q + 0.15), body.lower(sgn, p, q - 0.15)));
      let l = len(n); if (l < 1e-7) { n = r; l = len(r) || 1; }
      if (n[0] * r[0] + n[2] * r[2] < 0) l = -l;
      const bw = legG(Math.min(q, yc)).bell || 0, rl = Math.hypot(r[0], r[2]) || 1, x = P[0] + n[0] / l * e0 + r[0] / rl * bw;   // a flared leg stands off the calf, evenly all round
      return [sgn * Math.max(-0.3, sgn * x), P[1] + n[1] / l * e0 * 0.5, P[2] + n[2] / l * e0 + r[2] / rl * bw];
    };
    const wornF = tight ? hugF : surf(true);
    return { orient: sgn, yq: true, f0: surf(false), f: (p, q) => body.poseLeg(sgn, wornF(p, q)) };
  }
  // Keeps a skirt outside the legs. A skirt, dress or coat is drawn on the torso's hanging surface, which does not
  // know about the stance: with the feet apart the thighs swung straight out through the cloth. At each height the
  // cloth has to go round both legs, so it is pushed out (from the middle of the figure) to the band stretched round
  // the two posed legs: over the thighs, and straight across between them. Nothing moves when the feet are together.
  const legPush = (body, m = 0.7) => {
    if (!body.legSwing(1) && !body.legSwing(-1)) return null;
    const y = body.y, NB = 72, NA = 120, top = y.crotch + body.CAPH, rings = new Map(), levels = new Map();
    // The resting leg's outline at one height, as a radius for each direction from the middle of the thigh. Taken
    // from the body's own surface, so the seat and the top of the thigh (which are fuller than a plain ring) count.
    const ring = (sgn, j) => {
      const key = sgn * (j + 1000); let T = rings.get(key); if (T) return T;
      const q = j * 0.5, S = body.legSect(Math.min(q, y.crotch)); T = new Float32Array(NB);
      for (let i = 0; i < 4 * NB; i++) {
        const L = body.lower(sgn, i / (4 * NB), q), dx = sgn * L[0] - S.cx, dz = L[2] - S.cz, r = Math.hypot(dx, dz);
        const f = (Math.atan2(dz, dx) / TAU + 1) % 1 * NB, i0 = Math.floor(f) % NB, i1 = (i0 + 1) % NB;
        if (r > T[i0]) T[i0] = r; if (r > T[i1]) T[i1] = r;
      }
      rings.set(key, T); return T;
    };
    // The posed leg's outline where it crosses the level Y. A leaning leg is cut at a slant, so each line down the
    // leg crosses the level at its own height (and near the hip, where the swing fades, it can cross more than once).
    // Each leg is laid out once as a grid of posed points, and a level picks its crossings out of that.
    const grids = {}, grid = sgn => {
      if (grids[sgn]) return grids[sgn];
      const j0 = Math.floor((y.ankle - 2) * 2), j1 = Math.ceil(top * 2), G = [];
      for (let i = 0; i < NB; i++) {
        const an = i / NB * TAU, cs = Math.cos(an), sn = Math.sin(an), row = [];
        for (let j = j0; j <= j1; j++) {
          const q = Math.min(j * 0.5, top), S = body.legSect(Math.min(q, y.crotch)), r = ring(sgn, j)[i] + m * (1 - smooth(y.crotch, top, q));   /* the margin dies out towards the hip, where the legs do not swing */
          row.push(body.poseLeg(sgn, [sgn * (S.cx + r * cs), q, S.cz + r * sn]));
        }
        G.push(row);
      }
      return grids[sgn] = G;
    };
    const cut = (sgn, Y, out) => {
      for (const row of grid(sgn)) for (let k = 0; k + 1 < row.length; k++) {
        const A = row[k], B = row[k + 1]; if ((A[1] - Y) * (B[1] - Y) > 0 || A[1] === B[1]) continue;
        const t = (Y - A[1]) / (B[1] - A[1]); out.push([lerp(A[0], B[0], t), lerp(A[2], B[2], t)]);
      }
    };
    const level = j => {
      if (levels.has(j)) return levels.get(j);
      const pts = []; cut(1, j * 0.5, pts); cut(-1, j * 0.5, pts); let L = null;
      if (pts.length) {
        pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
        for (const p of pts) { while (H.length >= 2 && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); }
        const n0 = H.length + 1;
        for (let i = pts.length - 2; i >= 0; i--) { const p = pts[i]; while (H.length >= n0 && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); }
        H.pop();
        let cz = 0; for (const p of H) cz += p[1]; cz /= H.length;
        const R = new Float32Array(NA);
        for (let k = 0; k < NA; k++) {   // how far out the band lies in each direction from the middle
          const an = k / NA * TAU, ux = Math.cos(an), uz = Math.sin(an);
          for (let i = 0; i < H.length; i++) {
            const A = H[i], B = H[(i + 1) % H.length], ex = B[0] - A[0], ez = B[1] - A[1], den = ux * ez - uz * ex; if (Math.abs(den) < 1e-9) continue;
            const t = (A[0] * ez - (A[1] - cz) * ex) / den, w = (A[0] * uz - (A[1] - cz) * ux) / den;
            if (t > 0 && w >= -1e-6 && w <= 1 + 1e-6 && t > R[k]) R[k] = t;
          }
        }
        L = { cz, R };
      }
      levels.set(j, L); return L;
    };
    const rad = (L, f) => { const i0 = Math.floor(f) % NA, i1 = (i0 + 1) % NA, u = f - Math.floor(f); return lerp(L.R[i0], L.R[i1], u); };
    return P => {
      if (P[1] > top + 4) return P;
      const j = Math.floor(P[1] * 2), t = P[1] * 2 - j, A = level(j), B = level(j + 1); if (!A && !B) return P;
      const La = A || B, Lb = B || A, cz = lerp(La.cz, Lb.cz, t), dx = P[0], dz = P[2] - cz, d = Math.hypot(dx, dz); if (d < 1e-6) return P;
      const f = (Math.atan2(dz, dx) / TAU + 1) % 1 * NA, need = lerp(rad(La, f), rad(Lb, f), t) * (A && B ? 1 : (A ? 1 - t : t));
      if (d >= need) return P;
      const k = need / d; return [dx * k, P[1], cz + dz * k];
    };
  };
  const armChart = (body, rg, sgn) => ({ orient: sgn, face: -sgn /* along the arm the grid runs up from the wrist, so its own normal points in */, flipY: true, yq: true, f: (p, q) => body.armPoint(sgn, p, q, rg(q)) });

  // -------- boundary helpers. A boundary is fn(s ∈ [0,1]) → [p, q].
  const lin = (a, b) => s => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
  const fnq = (pf, q0, q1) => s => { const q = lerp(q0, q1, s); return [pf(q), q]; };
  const fnp = (p0, p1, qf) => s => { const p = lerp(p0, p1, s); return [p, qf(p)]; };
  const mir = (f, c = 0) => s => { const r = f(s); return [2 * c - r[0], r[1]]; };
  const frac = (q, q0, q1) => clamp((q - q0) / (q1 - q0), 0, 1);

  // -------- build one piece: grid over the Coons patch, worn positions, unrolled flat pattern
  SF.buildPiece = function (spec, stretch = [1, 1]) {
    if (spec.ribbon) return buildRibbon(spec);
    const nu = spec.nu || 14, nv = spec.nv || 22, W = nu + 1, N = W * (nv + 1), ch = spec.chart;
    const P00 = spec.B(0), P10 = spec.B(1), P01 = spec.T(0), P11 = spec.T(1);
    const pq = spec.fill || ((u, v) => {   // spec.fill: a piece whose outline is too bent for the patch below gives its own (u, v) → [p, q]
      // spec.Ls, Rs: softened side edges that the inside of the piece follows, so a sharp turn of the edge does not run on as a crease right across it
      const l0 = spec.L(v), r0 = spec.R(v), l = spec.Ls ? spec.Ls(v) : l0, r = spec.Rs ? spec.Rs(v) : r0, b = spec.B(u), t = spec.T(u), o = [];
      for (let k = 0; k < 2; k++) o[k] = (1 - u) * l[k] + u * r[k] + (1 - v) * b[k] + v * t[k]
        - ((1 - u) * (1 - v) * P00[k] + u * (1 - v) * P10[k] + (1 - u) * v * P01[k] + u * v * P11[k]) + (1 - u) ** 10 * (l0[k] - l[k]) + u ** 10 * (r0[k] - r[k]);
      return o;
    });
    const pos = new Float32Array(N * 3), flat = new Float32Array(N * 2), par = new Float32Array(N * 2);
    // length along the grain line, tabulated over the piece's q range
    let qa = Infinity, qb = -Infinity;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const c = pq(i / nu, j / nv), k = j * W + i; par[2 * k] = c[0]; par[2 * k + 1] = c[1];
      qa = Math.min(qa, c[1]); qb = Math.max(qb, c[1]);
    }
    const pc = spec.grain, NQ = 64, ytab = [0], fF = ch.flat || ch.f0 || ch.f;   // unroll the surface at rest
    for (let k = 1; k <= NQ; k++) ytab.push(ytab[k - 1] + dist(fF(pc, lerp(qa, qb, (k - 1) / NQ)), fF(pc, lerp(qa, qb, k / NQ))));
    const Yof = q => { if (ch.yq) return q; const f = frac(q, qa, qb) * NQ, k = Math.min(NQ - 1, Math.floor(f)); return lerp(ytab[k], ytab[k + 1], f - k); };
    const hand = ch.orient * (ch.flipY ? -1 : 1);
    for (let k = 0; k < N; k++) {
      const p = par[2 * k], q = par[2 * k + 1], P = ch.f(p, q);
      pos[3 * k] = P[0]; pos[3 * k + 1] = P[1]; pos[3 * k + 2] = P[2];
      let X = 0, prev = fF(pc, q); const NS = 10;
      for (let s = 1; s <= NS; s++) { const c = fF(lerp(pc, p, s / NS), q); X += dist(prev, c); prev = c; }
      X *= Math.sign(p - pc) * hand * stretch[0];
      let Y = Yof(q) * (ch.flipY ? -1 : 1) * stretch[1];
      if (spec.rot) { const t = X; X = Y; Y = -t; }
      flat[2 * k] = X; flat[2 * k + 1] = Y;
    }
    if (spec.flatPart) for (let k = 0; k < N; k++) { const c = spec.flatPart(par[2 * k], par[2 * k + 1]); flat[2 * k] = c[0] * stretch[0]; flat[2 * k + 1] = c[1] * stretch[1]; }   // a piece that is gathered on both sides is drawn flat by its own rule
    if (spec.unrollFrom) {   // from this row up the piece is laid flat by the lengths it really has, along the grid and across its squares: unrolled along level lines, a strap that lies across the top of the shoulder comes out hooked
      const j0 = Math.round(spec.unrollFrom * nv), R = []; for (let k = 0; k < N; k++) R.push((ch.f0 || ch.f)(par[2 * k], par[2 * k + 1]));
      const con = []; for (let j = j0 + 1; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i; for (const [di, dj] of [[1, 0], [0, -1], [1, -1], [-1, -1]]) if (i + di <= nu && i + di >= 0) con.push([k, k + dj * W + di, dist(R[k], R[k + dj * W + di])]); }
      for (let k = 0; k < N; k++) { flat[2 * k] /= stretch[0]; flat[2 * k + 1] /= stretch[1]; }
      const sx = Math.sign((flat[2 * (j0 * W + nu)] - flat[2 * j0 * W]) * (R[j0 * W + nu][0] - R[j0 * W][0])) || 1;   // a first try: sideways as seen from the front, and up by the length that goes up and over
      for (let j = j0 + 1; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i, A = R[k - W], B = R[k]; flat[2 * k] = flat[2 * (k - W)] + sx * (B[0] - A[0]); flat[2 * k + 1] = flat[2 * (k - W) + 1] + Math.hypot(B[1] - A[1], B[2] - A[2]) * (B[1] < A[1] ? -1 : 1); }
      const nc = con.length, A = Int32Array.from(con, c => 2 * c[0]), B = Int32Array.from(con, c => 2 * c[1]), L = Float64Array.from(con, c => c[2]), below = 2 * (j0 + 1) * W, F = Float64Array.from(flat);
      for (let it = 0; it < 240; it++) for (let n = 0; n < nc; n++) { const c = it & 1 ? nc - 1 - n : n, a = A[c], b = B[c], dx = F[b] - F[a], dy = F[b + 1] - F[a + 1], d = Math.sqrt(dx * dx + dy * dy) || 1e-9, held = b < below, f = (d - L[c]) / d * (held ? 1 : 0.5); F[a] += f * dx; F[a + 1] += f * dy; if (!held) { F[b] -= f * dx; F[b + 1] -= f * dy; } }
      flat.set(F);
      for (let k = 0; k < N; k++) { flat[2 * k] *= stretch[0]; flat[2 * k + 1] *= stretch[1]; }
    }
    if (spec.straightU) {   // the same for a band whose length runs across the piece
      const m = spec.straightAt !== undefined ? Math.round(spec.straightAt * nv) : nv >> 1, P = i => (ch.f0 || ch.f)(par[2 * (m * W + i)], par[2 * (m * W + i) + 1]); let X = 0; for (let i = 0; i <= nu; i++) { if (i) X += dist(P(i - 1), P(i)) * stretch[0]; for (let j = 0; j <= nv; j++) { flat[2 * (j * W + i)] = X; flat[2 * (j * W + i) + 1] = j / nv * spec.straightU; } }
    }
    if (spec.straight) {   // a ribbon or tape laid on in a curve: it is cut straight, as wide as it is and as long as the line it follows
      let Y = 0; for (let j = 0; j <= nv; j++) { const m = n => { const o = (j - n) * W + (spec.straightAt !== undefined ? Math.round(spec.straightAt * nu) : nu >> 1); /* straightAt: measured along that edge of it, the one it is sewn to */ return (ch.f0 || ch.f)(par[2 * o], par[2 * o + 1]); }; if (j) Y += dist(m(0), m(1)) * stretch[1]; for (let i = 0; i <= nu; i++) { flat[2 * (j * W + i)] = (i / nu - 0.5) * spec.straight; flat[2 * (j * W + i) + 1] = Y; } }
    }
    if (spec.weld) {
      const dep = spec.weld.depth || 0.45;
      for (let i = 0; i <= nu; i++) {
        const k1 = nv * W + i, tg = spec.weld.fn(i / nu), d = [tg[0] - pos[3 * k1], tg[1] - pos[3 * k1 + 1], tg[2] - pos[3 * k1 + 2]];
        for (let j = 0; j <= nv; j++) {
          const w = smooth(1 - dep, 1, j / nv); if (w <= 0) continue;
          const k = j * W + i; pos[3 * k] += d[0] * w; pos[3 * k + 1] += d[1] * w; pos[3 * k + 2] += d[2] * w;
        }
      }
      if (spec.weld.over) for (let k = 0; k < W * nv; k++) { const Q = spec.weld.over([pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]]); pos[3 * k] = Q[0]; pos[3 * k + 1] = Q[1]; pos[3 * k + 2] = Q[2]; }   // all but the seam itself
    }
    if (spec.push) for (let k = 0; k < pos.length; k += 3) { const Q = spec.push([pos[k], pos[k + 1], pos[k + 2]]); pos[k] = Q[0]; pos[k + 1] = Q[1]; pos[k + 2] = Q[2]; }   // worn shape only: the flat pattern is already drawn
    return finishPiece(spec, nu, nv, pos, flat, ch.face ?? ch.orient);   // face: which way the outside is, where that is not the way the pattern is laid
  };

  function buildRibbon(spec) {
    const nv = spec.nv || 16, nu = 2, W = 3, N = W * (nv + 1), pos = new Float32Array(N * 3), flat = new Float32Array(N * 2);
    const pts = spec.path, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const L = cum[cum.length - 1], at = d => { let i = 1; while (i < pts.length - 1 && cum[i] < d) i++; return lerp3(pts[i - 1], pts[i], clamp((d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), 0, 1)); };
    for (let j = 0; j <= nv; j++) {
      const d = L * j / nv, P = at(d), T = norm(sub(at(Math.min(L, d + 0.5)), at(Math.max(0, d - 0.5))));
      let O = spec.out ? spec.out(P) : [P[0], 0, P[2]]; if (len(O) < 1e-3) O = [0, 0, 1]; O = norm(O);
      let Wd = cross(T, O); if (len(Wd) < 1e-3) Wd = [1, 0, 0]; Wd = norm(Wd);
      for (let i = 0; i <= 2; i++) {
        const k = j * W + i, a = (i - 1) * (spec.widthAt ? spec.widthAt(j / nv) : spec.width) / 2;   /* widthAt: a ribbon that tapers */
        pos[3 * k] = P[0] + Wd[0] * a; pos[3 * k + 1] = P[1] + Wd[1] * a; pos[3 * k + 2] = P[2] + Wd[2] * a;
        const Y = spec.cut ? spec.cut * j / nv : d;   /* cut: how long it is at rest, where the pose changes the way it runs */ if (spec.rot) { flat[2 * k] = Y; flat[2 * k + 1] = -a; } else { flat[2 * k] = a; flat[2 * k + 1] = Y; }
      }
    }
    if (spec.push) for (let k = 0; k < pos.length; k += 3) { const Q = spec.push([pos[k], pos[k + 1], pos[k + 2]]); pos[k] = Q[0]; pos[k + 1] = Q[1]; pos[k + 2] = Q[2]; }   // worn shape only: its cut length is already measured
    return finishPiece(spec, nu, nv, pos, flat, 1, true);
  }

  function finishPiece(spec, nu, nv, pos, flat, orient, ribbon) {
    const W = nu + 1, N = W * (nv + 1), nor = new Float32Array(N * 3);
    const P = k => [pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * W + i, a = P(j * W + Math.min(nu, i + 1)), b = P(j * W + Math.max(0, i - 1)), c = P(Math.min(nv, j + 1) * W + i), d = P(Math.max(0, j - 1) * W + i);
      let n = cross(sub(a, b), sub(c, d));
      if (len(n) < 1e-6) n = [nor[3 * k - 3] || 0, nor[3 * k - 2] || 0, nor[3 * k - 1] || 1];
      n = norm(n);
      if (ribbon) { const o = spec.out ? spec.out(P(k)) : [pos[3 * k], 0, pos[3 * k + 2]]; if (dot(n, o) < 0) n = [-n[0], -n[1], -n[2]]; }
      else if (orient < 0) n = [-n[0], -n[1], -n[2]];
      nor[3 * k] = n[0]; nor[3 * k + 1] = n[1]; nor[3 * k + 2] = n[2];
    }
    const off = (spec.layer || 0) * 0.28;
    if (off) for (let k = 0; k < N * 3; k++) pos[k] += nor[k] * off;
    if (spec.turned) for (let j = 0; j <= nv; j++) if (j / nv > spec.turned) for (let i = 0; i < 3 * W; i++) nor[3 * j * W + i] *= -1;   // turned: from this far up it is folded over (the fall of a collar), and its outside is the other face
    if (spec.turnedAt) for (let k = 0; k < N; k++) if (spec.turnedAt((k % W) / nu, Math.floor(k / W) / nv)) for (let c = 0; c < 3; c++) nor[3 * k + c] *= -1;   // the same for a part that is not a whole run of rows (a lapel)
    // flat: centre on the bounding box, measure the area
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < N; k++) { x0 = Math.min(x0, flat[2 * k]); x1 = Math.max(x1, flat[2 * k]); y0 = Math.min(y0, flat[2 * k + 1]); y1 = Math.max(y1, flat[2 * k + 1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let k = 0; k < N; k++) { flat[2 * k] -= cx; flat[2 * k + 1] -= cy; }
    let area = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]; let s = 0;
      for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4]; s += flat[2 * a] * flat[2 * b + 1] - flat[2 * b] * flat[2 * a + 1]; }
      area += Math.abs(s) / 2;
    }
    const bil = (arr, n, u, v) => {
      const fu = clamp(u, 0, 1) * nu, fv = clamp(v, 0, 1) * nv, i = Math.min(nu - 1, Math.floor(fu)), j = Math.min(nv - 1, Math.floor(fv)), a = fu - i, b = fv - j, o = [];
      for (let c = 0; c < n; c++) o.push(lerp(lerp(arr[n * (j * W + i) + c], arr[n * (j * W + i + 1) + c], a), lerp(arr[n * ((j + 1) * W + i) + c], arr[n * ((j + 1) * W + i + 1) + c], a), b));
      return o;
    };
    const piece = {
      spec, id: spec.id, name: spec.name, nu, nv, pos, nor, flat, area, w: x1 - x0, h: y1 - y0,
      at: (u, v) => bil(pos, 3, u, v), norAt: (u, v) => norm(bil(nor, 3, u, v)), flatAt: (u, v) => bil(flat, 2, u, v),
    };
    const segs = { l: ['L', 0, 1], r: ['R', 0, 1], b: ['B', 0, 1], t: ['T', 0, 1], ...(spec.segs || {}) };
    piece.segs = segs;
    // uv along a named edge segment, moved in from the edge by `inset` cm
    piece.edgeUV = (name, inset = 0, n = 0) => {
      const sg = segs[name]; if (!sg) throw new Error(`${spec.id}: no edge "${name}"`);
      const [side, s0, s1] = sg, across = side === 'L' || side === 'R';
      const steps = n || Math.max(4, Math.round((across ? nv : nu) * Math.abs(s1 - s0)) * 2);
      const d = inset ? clamp(inset / Math.max(1, across !== !!spec.rot ? (piece.worn || piece).w : (piece.worn || piece).h), 0, 0.45) : 0, out = [];
      for (let k = 0; k <= steps; k++) {
        const s = lerp(s0, s1, k / steps);
        if (inset && spec.trueInset === 'square') {   // straight away from the edge, over the worn piece: for a piece whose rows run off from the edge at a slant
          const e = t => { const c = clamp(t, Math.min(s0, s1), Math.max(s0, s1)); return side === 'L' ? [0, c] : side === 'R' ? [1, c] : side === 'B' ? [c, 0] : [c, 1]; }, h = 0.5 / (across ? nv : nu), P = piece.at(...e(s)), T = norm(sub(piece.at(...e(s + 2 * h)), piece.at(...e(s - 2 * h)))), k2 = 1 / (across ? nu : nv);
          const I = piece.at(...(side === 'L' ? [k2, s] : side === 'R' ? [1 - k2, s] : side === 'B' ? [s, k2] : [s, 1 - k2])), D = sub(I, P), t = dot(D, T), n = norm([D[0] - t * T[0], D[1] - t * T[1], D[2] - t * T[2]]), G = [P[0] + n[0] * inset, P[1] + n[1] * inset, P[2] + n[2] * inset];
          let c = e(s); for (let it = 0; it < 14; it++) {   // where on the piece that point is
            const u0 = Math.max(0, c[0] - 0.4 / nu), u1 = Math.min(1, c[0] + 0.4 / nu), v0 = Math.max(0, c[1] - 0.4 / nv), v1 = Math.min(1, c[1] + 0.4 / nv), A = sub(piece.at(u1, c[1]), piece.at(u0, c[1])), B = sub(piece.at(c[0], v1), piece.at(c[0], v0)), R = sub(G, piece.at(...c));
            const aa = dot(A, A), bb = dot(B, B), ab = dot(A, B), ar = dot(A, R), br = dot(B, R), det = aa * bb - ab * ab; if (det < 1e-12) break;
            c = [clamp(c[0] + 0.8 * (ar * bb - br * ab) / det * (u1 - u0), 0, 1), clamp(c[1] + 0.8 * (br * aa - ar * ab) / det * (v1 - v0), 0, 1)];
          }
          out.push(c); continue;
        }
        if (inset && spec.trueInset) {   // measured on the worn piece, for a piece whose rows lie much further apart in one place than in another
          const at = x => side === 'L' ? [x, s] : side === 'R' ? [1 - x, s] : side === 'B' ? [s, x] : [s, 1 - x]; let x = 0, L = 0, P = piece.at(...at(0)); const st = 0.5 / (across ? nu : nv);
          while (x < 0.45) { const Q = piece.at(...at(x + st)), l = dist(P, Q); if (L + l >= inset) { x += st * (inset - L) / l; break; } L += l; x += st; P = Q; }
          out.push(at(x)); continue;
        }
        out.push(side === 'L' ? [d, s] : side === 'R' ? [1 - d, s] : side === 'B' ? [s, d] : [s, 1 - d]);
      }
      return out;
    };
    piece.edgeFlat = name => piece.edgeUV(name).map(c => piece.flatAt(c[0], c[1]));
    piece.edgeLen = name => { const e = piece.edgeFlat(name); let L = 0; for (let i = 1; i < e.length; i++) L += dist(e[i - 1], e[i]); return L; };
    // outline of the flat piece (anticlockwise or clockwise as drafted)
    piece.outline = () => {
      const o = [];
      for (let i = 0; i <= nu; i++) o.push([flat[2 * i], flat[2 * i + 1]]);
      for (let j = 1; j <= nv; j++) { const k = j * W + nu; o.push([flat[2 * k], flat[2 * k + 1]]); }
      for (let i = nu - 1; i >= 0; i--) { const k = nv * W + i; o.push([flat[2 * k], flat[2 * k + 1]]); }
      for (let j = nv - 1; j >= 1; j--) { const k = j * W; o.push([flat[2 * k], flat[2 * k + 1]]); }
      return o;
    };
    // frame for the exploded view: flat axes ex, ey expressed in the world, and the worn centre
    const frame = () => { const c = piece.at(0.5, 0.5), h = 0.15;
    const d1 = sub(piece.flatAt(0.5 + h, 0.5).concat(0), piece.flatAt(0.5 - h, 0.5).concat(0)), w1 = sub(piece.at(0.5 + h, 0.5), piece.at(0.5 - h, 0.5));
    const d2 = sub(piece.flatAt(0.5, 0.5 + h).concat(0), piece.flatAt(0.5, 0.5 - h).concat(0)), w2 = sub(piece.at(0.5, 0.5 + h), piece.at(0.5, 0.5 - h));
    const det = (d1[0] * d2[1] - d1[1] * d2[0]) || 1;
    return {
      c, n: piece.norAt(0.5, 0.5),
      ex: norm([0, 1, 2].map(k => (d2[1] * w1[k] - d1[1] * w2[k]) / det)),
      ey: norm([0, 1, 2].map(k => (-d2[0] * w1[k] + d1[0] * w2[k]) / det)),
    }; };
    piece.frame = frame(); piece.reframe = () => { piece.frame = frame(); };
    return piece;
  }

  // Seam allowance: push a closed outline outwards by d (simple vertex-normal offset).
  SF.offsetOutline = function (o, d) {
    let A = 0; const n = o.length;
    for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
    const sg = A > 0 ? 1 : -1, out = [];
    for (let i = 0; i < n; i++) {
      const a = o[(i + n - 1) % n], b = o[(i + 1) % n]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1;
      out.push([o[i][0] + sg * ty / l * d, o[i][1] - sg * tx / l * d]);
    }
    return out;
  };

