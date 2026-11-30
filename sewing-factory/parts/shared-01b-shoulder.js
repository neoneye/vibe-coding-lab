// ============================================================ the shoulder: where the arm joins the torso
// Torso and arm are two shapes that run into each other, and the line where they met was a hard crease in every pose but
// the resting one. Here they are one shape with a rounded join. dT is how far a point is outside the torso, dA how far
// it is outside the arm, and f is a smooth minimum of the two: the skin is where f = 0. Away from the join f is just the
// nearer of the two, so nothing else changes.
(() => {
  const { lerp, clamp, smooth, PI, TAU } = SF;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const NB = 128, DY = 0.5, POSES = new Set([...SF.POSE, ...SF.POSE_R].map(d => d.key));
  let last = null;   // the torso's table, kept as long as the measurements are the same: a pose does not change it
  function torsoTable(body) {
    const key = JSON.stringify(Object.entries(body.M).filter(([k]) => !POSES.has(k)));
    if (last && last.key === key) return last;
    const y0 = body.y.armpit - 18, n = Math.ceil((body.y.neck + 1.5 - y0) / DY) + 1, R = new Float32Array(n * NB), NT = 96;
    for (let j = 0; j < n; j++) {
      const yy = Math.min(y0 + j * DY, body.y.neck + 1.5), ang = [], rad = [];
      for (let i = 0; i <= NT; i++) { const p = body.torso(-PI + TAU * i / NT, yy, false, true); ang.push(i === 0 ? -PI : i === NT ? PI : Math.atan2(p[0], p[2])); rad.push(Math.hypot(p[0], p[2])); }
      for (let b = 0, i = 0; b < NB; b++) { const a = -PI + TAU * b / NB; while (i < NT - 1 && ang[i + 1] < a) i++; R[j * NB + b] = lerp(rad[i], rad[i + 1], clamp((a - ang[i]) / ((ang[i + 1] - ang[i]) || 1), 0, 1)); }
    }
    return last = { key, y0, n, R };
  }
  SF.shoulderField = function (body) {
    const { y0, n, R } = torsoTable(body), r0 = body.armR(0), K = 1.55 * r0, yTop = y0 + (n - 1) * DY;
    const at = (a, yy) => { const v = clamp((yy - y0) / DY, 0, n - 1.001), j = Math.floor(v), g = v - j, u = ((a + PI) / TAU * NB + NB) % NB, i = Math.floor(u) % NB, i1 = (i + 1) % NB, h = u - Math.floor(u); return lerp(lerp(R[j * NB + i], R[j * NB + i1], h), lerp(R[(j + 1) * NB + i], R[(j + 1) * NB + i1], h), g); };
    // Distance outside the torso, and the way out of it. In the upright plane through the point the torso is a curve, and
    // the nearest place on it is looked for up and down: on the slope of the shoulder that is a long way from straight in.
    const torso = P => {
      const r = Math.hypot(P[0], P[2]) || 1e-6, a = Math.atan2(P[0], P[2]), c = at(a, P[1]); let yy = P[1], e = r - c, w = Math.min(12, Math.abs(e));
      if (w > 0.4) { let best = e * e, m = yy; for (const step of [w / 3, w / 8, w / 24]) { const y1 = m, n = step === w / 3 ? 3 : 1; for (let i = -n; i <= n; i++) { if (!i) continue; const q = y1 + i * step, D = (r - at(a, q)) ** 2 + (P[1] - q) ** 2; if (D < best) { best = D; m = q; } } } yy = m; w = Math.sqrt(best); }
      const da = 0.07, dy = 0.7, ra = (at(a + da, yy) - at(a - da, yy)) / (2 * da) / Math.max(at(a, yy), 2), ry = (at(a, yy + dy) - at(a, yy - dy)) / (2 * dy);
      const s = P[0] / r, k = P[2] / r, g = [s - ra * k, -ry, k + ra * s], l = len(g), d = w > 0.4 ? Math.sign(e) * w / Math.sqrt(1 + ra * ra) : e / l;
      return { d, n: [g[0] / l, g[1] / l, g[2] / l] };
    };
    const hang = Object.fromEntries([1, -1].map(g => [g, smooth(0.6, 0.95, -body.arms[g].d[1])]));   // 1: the arm hangs at the side
    const rArm = (sgn, t, o = 0) => { const q = clamp((t + 3.5) / 16.5, 0, 1); return body.armR(Math.max(0, t)) * (1 + 0.24 * q * q * (3 - 2 * q) * Math.exp(-Math.pow((t - 2) / 6, 2))) * (1 - 0.24 * hang[sgn] * (1 - smooth(0, 9, t)) * o * o); };   // the shoulder muscle swells over the top of the arm; with the arm down its root lies inside the shoulder in front and behind. o: how far a direction points to the front or the back
    const tEnd = 0.5 * body.armLen - 4;
    const arm = (sgn, P) => { const A = body.arms[sgn], v = [P[0] - A.S[0], P[1] - A.S[1], P[2] - A.S[2]], t = clamp(dot(v, A.d), 0, tEnd), w = [v[0] - A.d[0] * t, v[1] - A.d[1] * t, v[2] - A.d[2] * t], l = len(w) || 1e-6; return { d: l - rArm(sgn, t, dot(w, A.w) / l), n: [w[0] / l, w[1] / l, w[2] / l], t }; };
    // The join is as wide as the two surfaces are turned to each other: widest where they meet at a right angle, nothing
    // where they lie along each other (or it would swell) or face each other (or the arm would grow on to the side).
    // where the middle of each arm comes out of the torso: on a wide chest that is a good way down the arm
    const exit = Object.fromEntries([1, -1].map(g => { const A = body.arms[g]; let t = 0; while (t < tEnd - 5 && torso([A.S[0] + A.d[0] * t, A.S[1] + A.d[1] * t, A.S[2] + A.d[2] * t]).d < 0) t += 0.5; return [g, t]; }));
    // A hanging arm has only a narrow join, and it ends a hand's width below the armpit.
    const width = (sgn, T, A) => { const c = dot(T.n, A.n), h = hang[sgn]; return K * lerp(1, 0.28, h) * Math.sqrt(Math.max(0, 1 - c * c)) * (1 - smooth(Math.min(tEnd - 5, Math.max(lerp(9, 4, h), exit[sgn] + lerp(5, 0, h))), Math.min(tEnd - 0.5, Math.max(lerp(17, 13, h), exit[sgn] + lerp(12, 8, h))), A.t)); };   // it has died out where the arm's own mesh takes over
    const join = (T, A, k) => { if (k < 0.02) return Math.min(T.d, A.d); const h = Math.max(0, k - Math.abs(T.d - A.d)) / k; return Math.min(T.d, A.d) - h * h * k / 4; };
    const f = (sgn, P) => { const T = torso(P), A = arm(sgn, P); return join(T, A, width(sgn, T, A)); };
    // the way out of the skin: the torso's and the arm's own, in the shares they have in the join (not a unit length)
    const mixN = (T, A, k) => { const w = clamp(0.5 + 0.5 * (A.d - T.d) / Math.max(0.05, k), 0, 1); return [0, 1, 2].map(i => A.n[i] + (T.n[i] - A.n[i]) * w); };
    // For the light: the normal, and how far it counts (0: the crease there is a real one, as under a hanging arm). Where the
    // two surfaces lie almost along each other they are shaded as one, however the meshes cross.
    const shade = (sgn, P) => { const T = torso(P), A = arm(sgn, P), k = width(sgn, T, A), along = smooth(0.2, 0.7, dot(T.n, A.n)); return { n: norm(mixN(T, A, Math.max(0.3, k, 1.8 * along))), w: Math.max(smooth(0.3, 1.8, k), along) }; };
    // moves P on to the skin (`off` outside it): along dir, or along the join's own way out, and no further than the join is deep
    const settle = (sgn, P, dir, off = 0) => {
      let Q = P, most = 0;
      for (let i = 0; i < 7; i++) {
        const T = torso(Q), A = arm(sgn, Q), k = width(sgn, T, A), v = join(T, A, k) - off; if (!i) { most = (dir ? 0.62 : 1.3) * k + off; if (v >= 0) return P; } if (Math.abs(v) < 0.015) break;
        const n = dir || mixN(T, A, k), l = dir ? 1 : Math.max(0.35, len(n)); let D = [0, 1, 2].map(c => Q[c] - n[c] / l * v / l - P[c]); const m = len(D); if (m > most) D = D.map(x => x * most / m); Q = [P[0] + D[0], P[1] + D[1], P[2] + D[2]];
        if (m > most * 1.5) break;
      }
      return Q;
    };
    return { K, y0, yTop, torso, arm, rArm, f, width, shade, settle, exit, hang };
  };
  // Cloth over the join is lifted with it. skip(sgn): the sides that have a sleeve, which covers the join itself.
  SF.shoulderPush = function (body, skip) {
    const F = SF.shoulderField(body);
    return P => {
      const sgn = P[0] >= 0 ? 1 : -1; if (skip(sgn) || P[1] < F.y0 + 1 || P[1] > F.yTop) return P;
      const A = F.arm(sgn, P); if (A.d > F.K + 1) return P;
      const T = F.torso(P); if (T.d < -0.4 || T.d > 3) return P;
      // only what lies in the join: cloth that the arm simply covers, as under a hanging arm, stays where it is
      const k = F.width(sgn, T, A), w = smooth(-0.9 * k - 0.2, -0.35 * k, A.d) * (1 - smooth(1.5, 3, T.d)) * (1 - F.hang[sgn]); if (w <= 0) return P;
      const Q = F.settle(sgn, P, null, clamp(T.d, 0.15, 0.5));
      return [0, 1, 2].map(i => lerp(P[i], Q[i], w));
    };
  };
})();
