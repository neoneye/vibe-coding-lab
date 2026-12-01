  // -------- zebra, after zebra-pattern/: a stripe carrier multiplied by complex noise; the zeros of the product are forks
  const zN = waves(11, 1.5, 4.5, 9), zB = waves(23, 1, 2.2, 5);
  function zebraAt(x, y) {
    const n = 7, b = zB(x, y), ph = TAU * (n * y + x) + 1.5 * b[0] + 0.8 * Math.sin(TAU * x + 2 * b[1]);
    const N = zN(x, y), fr = 1 + 0.62 * N[0], fi = 0.62 * N[1], c = Math.cos(ph), s = Math.sin(ph);
    const re = c * fr - s * fi, im = s * fr + c * fi, m = Math.hypot(re, im) || 1e-6, fm = Math.hypot(fr, fi);
    const taper = Math.pow(Math.max(0, 1 - Math.min(1, fm)), 2);
    return smooth(-0.08, 0.08, re / m - 0.1 - 1.1 * taper);
  }
  // -------- python: rows of rounded saddles with a dark rim, every other row larger, paler and broken open, with small dark
  // lozenges in the gaps. Everything is decided scale by scale on a lattice of small six-sided scales, so each edge is
  // stepped along the scales, and each scale has its own dark outline.
  const yW = waves(91, 2, 6, 10);
  function pythonAt(x, y, g) {
    const NX = 76, NY = 90, v = y * NY, r0 = Math.floor(v); let best = 9, cx = 0, cy = 0, sec = 9;
    for (let dr = -1; dr <= 1; dr++) { const r = r0 + dr, off = (r & 1) * 0.5, c0 = Math.floor(x * NX - off); for (let dc = -1; dc <= 1; dc++) { const px = c0 + dc + 0.5 + off, d = Math.hypot((x * NX - px) * 1.05, v - (r + 0.5)); if (d < best) { sec = best; best = d; cx = px / NX; cy = (r + 0.5) / NY; } else if (d < sec) sec = d; } }
    const line = smooth(0.34, 0.04, sec - best), id = hash2(((Math.round(cx * NX * 2) % (2 * NX)) + 2 * NX) % (2 * NX), ((Math.floor(cy * NY) % NY) + NY) % NY, 7), w = yW(cx, cy), X = cx + 0.02 * w[0], Y = cy + 0.016 * w[1], R = 6, rv = Y * R, r = Math.floor(rv), rr = ((r % R) + R) % R, big = rr & 1, n = big ? 3 : 4, fy = rv - r - 0.5;
    const u = X * n + hash2(rr, 3, 91) * 2, k = Math.floor(u), fx = u - k - 0.5, kk = ((k % n) + n) % n, h = i => hash2(kk, rr, 92, i);
    const sx = (big ? 0.47 : 0.39) * (0.85 + 0.25 * h(1)), sy = (big ? 0.56 : 0.43) * (0.9 + 0.16 * h(2)), dx = (fx + 0.06 * (h(7) - 0.5)) / sx, dy = (fy + 0.12 * (h(3) - 0.5)) / sy, ang = Math.atan2(dy, dx), d = Math.pow(Math.pow(Math.abs(dx), 2.7) + Math.pow(Math.abs(dy), 2.7), 1 / 2.7) * (1 + 0.1 * Math.sin(3 * ang + 6 * h(8)));
    const inside = smooth(1.06, 0.94, d + 0.14 * (id - 0.5)), ringy = Math.sin(ang * (big ? 2 : 1) + 6 * h(5)), rim = inside * smooth(big ? 0.76 : 0.6, big ? 0.9 : 0.72, d + 0.2 * (id - 0.5)) * (big ? smooth(-0.15, 0.4, ringy + 0.7 * (id - 0.5)) : smooth(-1.3, -0.7, ringy + 0.5 * (id - 0.5)));
    // lozenges in the gaps between two small cells
    const ex = Math.abs(u - Math.round(u)), lozd = ex / 0.2 + Math.abs(Math.abs(fy) - 0.46) / 0.16, loz = big ? 0 : smooth(1.1, 0.85, lozd + 0.3 * (id - 0.5)) * (hash2(((Math.round(u) % n) + n) % n, rr + (fy > 0 ? 7 : 0), 95) > 0.3 ? 1 : 0) * (1 - inside);
    const soft = 0.5 + 0.28 * w[0], pale = mix(g, [236, 212, 196], 0.36 + 0.14 * soft), mid = mix(g, [126, 88, 76], 0.5), dark = [58, 40, 42];
    let c = mix(pale, mid, inside * (big ? 0.3 : 0.62) * smooth(0, 0.8, d)); c = mix(c, dark, clamp(0.92 * Math.max(rim, loz * (0.55 + 0.45 * smooth(0.35, 0.6, lozd))), 0, 1) * (0.82 + 0.18 * id));
    return mix(c, mix(c, [44, 30, 30], 0.46), line * (0.55 + 0.35 * inside));
  }
  // -------- oil-film bloom: what a thin film on dark metal looks like where it has begun to react. The film's thickness is a
  // height field, and the colour is read off it: violet where it is thinnest, then olive, then green, then blue, the order
  // in which a film steps through its colours as it thickens. So every green flake has an olive rim, and the blue lies
  // inside the green. The flakes are slivers with sharp ends, because the field is folded where two slopes meet.
  const oW = waves(61, 2, 6, 9), oA = waves(67, 5, 10, 12), oB = waves(73, 13, 30, 18), oP = waves(71, 1, 3, 7);
  function oilAt(x, y, g) {
    const w = oW(x, y), X = x + 0.035 * w[0], Y = y + 0.035 * w[1], a = oA(X, Y), b = oB(X, Y), p = oP(x, y), tri = v => Math.abs(v) < 1 ? Math.abs(v) : 1;
    const t = 0.15 + 0.56 * Math.max(0, 0.75 * Math.abs(a[0]) - 0.55 * Math.abs(a[1])) + 0.36 * Math.max(0, Math.abs(b[0]) * 0.8 - 0.55 * Math.abs(b[1])) - 0.16 * tri(b[1]) + 0.24 * p[0] + 0.11 * (hash2(Math.round(x * 512), Math.round(y * 512), 5) - 0.5);
    const S = [[-0.2, [112, 44, 160]], [0.1, [150, 44, 158]], [0.22, [146, 54, 122]], [0.31, [126, 104, 60]], [0.44, [104, 140, 60]], [0.55, [40, 138, 108]], [0.68, [26, 110, 152]], [0.86, [34, 70, 176]], [1.2, [66, 48, 176]]];
    let i = 0; while (i < S.length - 2 && t > S[i + 1][0]) i++;
    return mix(mix(S[i][1], S[i + 1][1], clamp((t - S[i][0]) / (S[i + 1][0] - S[i][0]), 0, 1)), g, 0.1);
  }
  // -------- leopard, the procedural rosettes of leopard-pattern/
  const LP = { cells: 6, breakup: 0.45, thickness: 0.3, flecks: 0.45, irregular: 0.6, seed: 7 };
  function cellFeature(cx, cy, o) {
    const m = o.cells, wx = ((cx % m) + m) % m, wy = ((cy % m) + m) % m, j = 0.35 * o.irregular, h = k => hash2(wx, wy, o.seed, k);
    const lx = 0.5 + (h(1) - 0.5) * 2 * j, ly = 0.5 + (h(2) - 0.5) * 2 * j, r = 0.34 * (1 + (h(3) - 0.5) * 0.6 * (0.3 + o.irregular));   // lx, ly: where in its square; out: its fleck lies clear of it
    return { x: cx + lx, y: cy + ly, lx, ly, r, out: Math.hypot(h(8) - lx, h(9) - ly) > r + 0.12, arcs: 3 + Math.floor(h(4) * 3), phase: h(5) * TAU, wob: h(6) * TAU, thick: h(10) * TAU, fleck: h(7), fx: h(8), fy: h(9) };
  }
  let LPF = null; const cellAt = (cx, cy) => { const m = LP.cells; if (!LPF) { LPF = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) LPF.push(cellFeature(i, j, LP)); } return LPF[((cy % m) + m) % m * m + ((cx % m) + m) % m]; };   // the rosettes, worked out once
  function leopardAt(x, y) {
    const o = LP, m = o.cells, a = 0.016 * o.irregular, s = o.seed * 0.618;
    const wx = x + a * (Math.sin(TAU * (3 * y + 2 * x) + s) + 0.5 * Math.sin(TAU * (5 * y - x) + 2 * s)), wy = y + a * (Math.sin(TAU * (3 * x - 2 * y) + 3 * s) + 0.5 * Math.sin(TAU * (4 * x + 3 * y) + s));
    const px = wx * m, py = wy * m, cx = Math.floor(px), cy = Math.floor(py);
    let pigment = 0, inner = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const f = cellAt(cx + dx, cy + dy), FX = cx + dx + f.lx, FY = cy + dy + f.ly, ex = px - FX, ey = py - FY, d = Math.sqrt(ex * ex + ey * ey); if (f.fleck < o.flecks) { const fx = cx + dx + f.fx, fy = cy + dy + f.fy; if (f.out) { const fr = 0.045 + 0.05 * f.fleck, qx = px - fx, qy = py - fy, q = Math.sqrt(qx * qx + qy * qy); if (q < fr) pigment = Math.max(pigment, smooth(fr, fr * 0.55, q)); } }
      if (d > 1.51 * f.r) continue; const ang = Math.atan2(ey, ex);   // beyond the reach of this rosette
      const rr = f.r * (1 + 0.16 * o.irregular * Math.sin(3 * ang + f.wob) + 0.08 * o.irregular * Math.sin(5 * ang - f.wob));
      const th = o.thickness * f.r * (0.75 + 0.45 * Math.sin(2 * ang + f.thick));
      const arc = 0.5 + 0.5 * Math.cos(f.arcs * ang + f.phase), taper = smooth(o.breakup - 0.06, o.breakup + 0.16, arc);
      if (taper > 0.02) pigment = Math.max(pigment, smooth(1, 0.72, Math.abs(d - rr) / (th * Math.sqrt(taper))));
      inner = Math.max(inner, smooth(rr, rr * 0.55, d));
    }
    return [pigment, inner];
  }
  // -------- drawn prints
  const wrapD = d => { d -= Math.round(d); return d; };
  function dotsAt(x, y) {   // half-drop repeat, 6 × 6 per tile
    const n = 6, u = x * n, v = y * n; let best = 1;
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.75]]) best = Math.min(best, Math.hypot(wrapD(u - ox), wrapD(v - oy)));
    return smooth(0.2, 0.17, best);
  }
  const FL = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) FL.push({ x: (i + 0.2 + 0.6 * hash2(i, j, 5, 1)) / 4, y: (j + 0.2 + 0.6 * hash2(i, j, 5, 2)) / 4, r: 0.045 + 0.035 * hash2(i, j, 5, 3), rot: hash2(i, j, 5, 4) * TAU, c: Math.floor(hash2(i, j, 5, 5) * 3), leaf: hash2(i, j, 5, 6) * TAU });
  const FCOL = [[226, 93, 122], [244, 190, 80], [236, 232, 220]];
  function floralAt(x, y, ground) {
    let col = ground;
    for (const f of FL) {
      const dx = wrapD(x - f.x), dy = wrapD(y - f.y), d = Math.hypot(dx, dy); if (d > 0.17) continue;
      const a = Math.atan2(dy, dx);
      // two leaves
      for (const s of [0, 2.4]) { const la = f.leaf + s, lx = dx - Math.cos(la) * f.r * 1.5, ly = dy - Math.sin(la) * f.r * 1.5, u = lx * Math.cos(la) + ly * Math.sin(la), v = -lx * Math.sin(la) + ly * Math.cos(la), k = smooth(1, 0.8, Math.hypot(u / (f.r * 0.9), v / (f.r * 0.38))); if (k > 0) col = mix(col, [70, 122, 84], k); }
      const pr = f.r * (0.62 + 0.38 * Math.abs(Math.cos(2.5 * (a - f.rot)))), k = smooth(pr, pr * 0.86, d);
      if (k > 0) col = mix(col, mix(FCOL[f.c], [255, 255, 255], 0.25 * smooth(f.r, 0, d)), k);
      const c = smooth(f.r * 0.26, f.r * 0.2, d); if (c > 0) col = mix(col, [120, 70, 30], c);
    }
    return col;
  }
  const cN1 = waves(31, 1, 3, 7), cN2 = waves(47, 1.5, 4, 7), cN3 = waves(59, 2, 5, 7);
  function camoAt(x, y, ground) {
    let col = ground;
    if (cN1(x, y)[0] > 0.25) col = [58, 66, 42];
    if (cN2(x, y)[0] > 0.55) col = [128, 112, 78];
    if (cN3(x, y)[1] > 0.75) col = [28, 30, 24];
    return col;
  }
  // Rainbow tie-dye: soft bands of colour running mostly along the grain, bent and smeared by noise, over a pink ground.
  const rN = waves(71, 1, 3, 6), rM = waves(83, 1, 2.4, 5);
  const RAINBOW = [[255, 84, 152], [255, 128, 96], [255, 226, 124], [150, 236, 172], [140, 176, 255], [206, 134, 236], [255, 84, 152]];
  function rainbowAt(x, y, g) {
    const n = rN(x, y), m = rM(x, y);
    let t = 2 * x + 0.34 * n[0] + 0.2 * m[1] + 0.1 * Math.sin(TAU * (y + 0.25 * n[1])); t = (t - Math.floor(t)) * (RAINBOW.length - 1);
    const i = Math.min(RAINBOW.length - 2, Math.floor(t)), c = mix(RAINBOW[i], RAINBOW[i + 1], smooth(0, 1, t - i));
    return mix(mix(c, g, 0.3 + 0.25 * smooth(-0.6, 0.8, m[0])), [255, 244, 248], 0.22 * smooth(0.1, 1, n[1]));
  }
  // Paisley stripes: lengthwise bands in turn teal (the ground colour), terracotta and charcoal, each carrying a
  // column of teardrop motifs, with dotted borders between the bands.
  const BOHO = [null, [214, 122, 72], [52, 56, 66], null, [52, 56, 66], [214, 122, 72]];
  function bohoAt(x, y, g) {
    const u = x * 6 + 0.5, k = Math.floor(u) % 6, fx = u - Math.floor(u) - 0.5, base = BOHO[k] || g, ink = BOHO[k] ? (k % 3 === 1 ? [240, 232, 214] : [80, 196, 188]) : [214, 122, 72];
    const v = y * (k % 2 ? 6 : 4) + k * 0.37, fy = v - Math.floor(v) - 0.5, flip = Math.floor(v) & 1 ? -1 : 1;
    // teardrop: an egg whose tip curls to one side
    const px = fx * flip + 0.1 * Math.sin(fy * 3.1), d = Math.hypot(px * 2.7, fy * 1.9 + 0.22 * px * px * 14) , ring = smooth(0.06, 0, Math.abs(d - 0.62)) + smooth(0.05, 0, Math.abs(d - 0.34)) + smooth(0.14, 0.1, d);
    let c = mix(base, ink, clamp(ring, 0, 1) * 0.9);
    const edge = 0.5 - Math.abs(fx), dot = (Math.floor(y * 48) & 1) ? 1 : 0;
    if (edge < 0.075) c = mix(c, edge < 0.03 ? [36, 38, 46] : [240, 236, 224], edge < 0.03 ? 1 : dot * 0.9);
    return c;
  }
  // Red dragon brocade: sinuous scaled bodies winding across the cloth, with cloud curls between them.
  const dN = waves(97, 1, 2.2, 5), dM = waves(113, 2, 4, 6);
  function dragonAt(x, y, g) {
    const n = dN(x, y), m = dM(x, y), red = [200, 44, 36];
    const body = smooth(0.2, 0.09, Math.abs(n[0])) * smooth(-0.9, -0.2, n[1]);                 // a band following a wandering contour: the dragon's body
    const sc = 0.5 + 0.5 * Math.sin(TAU * (26 * x + 3 * n[1])) * Math.sin(TAU * (26 * y + 3 * n[0]));   // scales along it
    const curl = smooth(0.1, 0.03, Math.abs(Math.hypot(m[0], m[1]) - 0.75)) * smooth(0.25, 0.5, Math.abs(n[0]));   // cloud rings in the gaps
    return mix(mix(g, red, body * (0.55 + 0.45 * sc)), red, 0.85 * curl);
  }
  // an open net of diamonds, N across a tile and a little taller than wide; what shows in the holes is the skin
  function netAt(x, y, g, N) {
    const u = x * N, v = y * N * 0.75, a = u + v - Math.floor(u + v), b = u - v - Math.floor(u - v), w = 0.05 + 0.003 * Math.min(N, 72);
    return mix(SKIN, g, Math.max(smooth(w, w * 0.5, Math.min(a, 1 - a)), smooth(w, w * 0.5, Math.min(b, 1 - b))));
  }
  // Shell-stitch rows, 36 to a tile and 18 shells across: which row a point is in, and how far into the shell it is (0 at its
  // edge, 1 in its middle). The border between two rows waves, half a shell out of step from border to border, so a row is a string of beads.
  SF.shellAt = (x, y) => {
    const R = 36, N = 18, v = y * R, u = x * N, b = k => k + 0.36 * Math.cos(TAU * (u + (((k % 2) + 2) % 2) * 0.5)); let k = Math.floor(v); if (v < b(k)) k--; else if (v >= b(k + 1)) k++;
    const lo = b(k), hi = b(k + 1), t = (v - lo) / Math.max(0.05, hi - lo), c = 0.5 + 0.5 * Math.cos(TAU * (u + ((((k % 2) + 2) % 2) + 1) * 0.5));   // c: 1 in the middle of a bead, 0 where it is pinched
    return [((k % R) + R) % R, Math.sin(Math.PI * clamp(t, 0, 1)) * (0.25 + 0.75 * c), t, u];
  };
  // A scrollwork motif of sequins, for an appliqué: strokes that curl up at their ends, each filled with rows of small discs that follow
  // it. Drawn once into a picture S across, 13.5 by 21 cm of cloth: how far inside the motif each point is, and how light it is.
  const SCROLL = [   // [widest half width in cm, points], measured off the owner's photo (its pixels, 250 x 391 of them)
    [0.36, [[848, 680], [826, 702], [815, 730], [818, 775], [833, 825], [850, 870], [864, 915], [868, 958], [850, 1005], [812, 1040], [765, 1052], [722, 1050], [698, 1062]]], [0.3, [[818, 728], [829, 708], [850, 705], [861, 724], [850, 742], [838, 733]]], [0.3, [[834, 818], [826, 782], [800, 759], [774, 762], [767, 784], [783, 799], [797, 788]]], [0.22, [[836, 812], [851, 795], [838, 758]]],
    [0.32, [[862, 905], [845, 880], [815, 866], [788, 876], [781, 898], [797, 915], [812, 905]]], [0.24, [[786, 884], [768, 897], [747, 900]]], [0.28, [[854, 880], [874, 872], [883, 853], [868, 838], [852, 850]]], [0.28, [[866, 935], [889, 922], [902, 898], [888, 880], [872, 892]]], [0.2, [[868, 960], [885, 972], [884, 958]]], [0.28, [[864, 940], [842, 918], [820, 926], [820, 947], [836, 948]]],
    [0.34, [[703, 1052], [691, 1018], [698, 980], [722, 952], [752, 948]]], [0.24, [[730, 950], [750, 950], [768, 933]]], [0.34, [[735, 1046], [777, 1036], [803, 1008], [805, 972], [782, 953], [763, 965], [766, 984]]], [0.34, [[700, 1012], [690, 996], [674, 990], [659, 998], [657, 1014], [668, 1024], [681, 1018], [679, 1008]]], [0.26, [[780, 1034], [762, 1022], [756, 1004], [766, 990]]], [0.2, [[702, 1048], [716, 1062], [722, 1050]]],
  ];
  let scrollPic = null;
  SF.scrollMotif = function () {
    if (scrollPic) return scrollPic;
    const S = 768, W = 13.5, H = 21, cov = new Float32Array(S * S), lum = new Float32Array(S * S).fill(0.35), best = new Float32Array(S * S).fill(9), rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    SCROLL.forEach(([hw, raw], si) => {
      const pt = raw.map(([a, b]) => [(a - 646) * 13.5 / 268, (b - 670) * 21 / 404]), line = [];   // a smooth line through the points
      for (let i = 0; i + 1 < pt.length; i++) { const p0 = pt[Math.max(0, i - 1)], p1 = pt[i], p2 = pt[i + 1], p3 = pt[Math.min(pt.length - 1, i + 2)]; for (let k = 0; k < 14; k++) { const t = k / 14; line.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t))); } } line.push(pt[pt.length - 1]);
      const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = cum[cum.length - 1];
      const half = s => 1.22 * hw * (0.3 + 0.7 * Math.min(1, s / 1.2)) * (0.4 + 0.6 * Math.min(1, (L - s) / 0.9)) + 0.09 * Math.exp(-Math.pow((L - s - 0.3) / 0.35, 2));   // slim at its root, rounded off where it curls up
      for (let i = 1; i < line.length; i++) { const A = line[i - 1], B = line[i], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1e-6, R = 1.22 * hw + 0.3;
        for (let y = Math.max(0, Math.floor((Math.min(A[1], B[1]) - R) / H * S)); y <= Math.min(S - 1, Math.ceil((Math.max(A[1], B[1]) + R) / H * S)); y++) for (let x = Math.max(0, Math.floor((Math.min(A[0], B[0]) - R) / W * S)); x <= Math.min(S - 1, Math.ceil((Math.max(A[0], B[0]) + R) / W * S)); x++) {
          const X = (x + 0.5) / S * W, Y = (y + 0.5) / S * H, t = Math.min(1, Math.max(0, ((X - A[0]) * dx + (Y - A[1]) * dy) / (l * l))), qx = A[0] + t * dx, qy = A[1] + t * dy, d = Math.hypot(X - qx, Y - qy), s = cum[i - 1] + t * l, h2 = half(s), k = y * S + x, e = d - h2; if (e >= best[k]) continue; best[k] = e;
          cov[k] = Math.min(1, Math.max(0, 0.5 - e / 0.03));
          // discs in rows along the stroke, one row where it is slim and two where it is wide
          const side = ((X - qx) * dy - (Y - qy) * dx) >= 0 ? d : -d, two = h2 > 0.25, row = two ? (side >= 0 ? 0.19 : -0.19) : 0, n = Math.floor(s / 0.3 + (two && side < 0 ? 0.5 : 0)), c = (n + 0.5 - (two && side < 0 ? 0.5 : 0)) * 0.3, r = Math.hypot(s - c, side - row) / 0.185, v = rnd(n, si * 7 + (side >= 0 ? 1 : 2));
          lum[k] = e > -0.07 ? 0.62 + 0.14 * rnd(Math.floor(s / 0.09), si) : r < 0.2 ? 0.4 : r < 1 ? (0.82 + 0.6 * v * v) * (1.08 - 0.26 * r) + 0.22 * Math.max(0, (s - c + (side - row)) / 0.185) * (v - 0.2) : 0.5; } }
    });
    return scrollPic = { S, cov, lum };
  };
  function printAt(print, x, y, g) {
    switch (print) {
      case 'dragon': return dragonAt(x, y, g);
      case 'boho': return bohoAt(x, y, g);
      case 'zebragrey': return mix(g, [26, 26, 30], zebraAt(x, y));
      case 'rainbow': return rainbowAt(x, y, g);
      // heather yarn: fibres of two shades spun together, which shows as short flecks along the courses
      case 'crochetstripe': { const [k, d, t, u] = SF.shellAt(x, y), C = [[92, 28, 50], [212, 150, 48], g, [160, 137, 124]][k % 4], i = Math.floor(x * 512), j = Math.floor(y * 512), n = hash2(i >> 1, j >> 1, 5), yarn = 0.5 + 0.5 * Math.cos(TAU * (3 * u + (u % 1 < 0.5 ? 1 : -1) * t * 1.2)); return mix(mix(C, [20, 10, 8], 0.34 * (1 - smooth(0, 0.26, d)) + 0.08 * yarn), [245, 235, 220], 0.16 * n * n); }
      case 'greycheck': { const yarn = t => { const s0 = t * 17 + 0.85, u = s0 - Math.floor(s0); return u < 0.22 ? [58, 54, 62] : u > 0.34 && u < 0.4 ? [66, 62, 70] : u > 0.52 && u < 0.68 ? [232, 230, 228] : g; }, A = yarn(x), B = yarn(y), w = ((Math.floor(x * 512) + Math.floor(y * 512)) & 1) ? 0.56 : 0.44; return mix(A, B, w); }   // a small plaid: dark, pale and middle yarns both ways
      case 'ladderlace': { const fx = x * 40 - Math.floor(x * 40), fy = y * 40 - Math.floor(y * 40); return Math.abs(fx - 0.5) < 0.28 && Math.abs(fy - 0.5) < 0.3 ? [...SKIN, 0] : mix(g, [255, 255, 255], 0.08 * fy); }   // a net of small square holes
      // fine heather: a few per cent of dark and of white fibre in the yarn; along each course the share of it swells and fades, so it shows as short level streaks
      case 'heather': { const j = Math.floor(y * 512), run = (n, sd, r) => { const X = x * n + hash2(r, 3, sd) * n, i = Math.floor(X), t = X - i, u = t * t * (3 - 2 * t), w = k => hash2(((k % n) + n) % n, r, sd); return lerp(w(i), w(i + 1), u); };
        const a = run(40, 11, j), b = run(22, 12, j >> 1), d = run(64, 13, j >> 1), c = run(9, 14, j >> 2); return mix(mix(g, [250, 250, 252], clamp(1.1 * (a - 0.45), 0, 1) * 0.5 + 0.12 * c), [104, 108, 124], Math.pow(clamp(1.5 * (b * 0.6 + d * 0.4) - 0.55, 0, 1), 1.5) * 0.55); }
      case 'melange': { const i = Math.floor(x * 512), j = Math.floor(y * 512), a = hash2(i >> 2, j, 5), b = hash2(i >> 3, j >> 1, 6); return mix(mix(g, [235, 238, 245], 0.34 * a * a), [20, 22, 30], 0.22 * b * b); }
      // open mesh: a lattice of diamond holes; what shows through them is the skin
      case 'mesh': { const N = 20, u = x * N, v = y * 16, r = Math.floor(v), fx = Math.abs((((u + (r & 1) * 0.5) % 1) + 1) % 1 - 0.5), fy = Math.abs(v - r - 0.5); return mix(g, SKIN, smooth(0.5, 0.36, fx * 1.25 + fy)); }
      case 'zebra': return mix(g, [22, 20, 20], zebraAt(x, y));
      case 'leopard': { const [p, inn] = leopardAt(x, y); return mix(mix(g, [150, 92, 40], inn * 0.85), [34, 22, 16], p); }
      case 'pinkleopard': { const [p, inn] = leopardAt(x, y); return mix(mix(g, [240, 84, 104], inn * 0.9), [26, 16, 20], p); }
      case 'dots': return mix(g, lum(g) > 0.6 ? [30, 34, 60] : [248, 246, 240], dotsAt(x, y));
      case 'harlequin': { const u = x * 3, v = y * 2, d = Math.abs(u - Math.floor(u) - 0.5) + Math.abs(v - Math.floor(v) - 0.5); return d < 0.5 ? g : [34, 30, 28]; }   // diamonds of the ground colour on black
      case 'pastel': { const C = [[246, 170, 190], [250, 200, 160], [250, 236, 160], [200, 232, 170], [170, 226, 200], [166, 204, 240], [190, 184, 238], [226, 180, 226]], t = x * 16, f = t - Math.floor(t), i = ((Math.floor(t) % 8) + 8) % 8; return mix(C[i], [252, 250, 246], smooth(0.36, 0.5, Math.abs(f - 0.5))); }   // eight pastel stripes with a fine white line between; 16 per tile, so the tile wraps
      case 'fishnet1': case 'fishnet2': case 'fishnet3': case 'fishnet4': case 'fishnet5': { return netAt(x, y, g, [8, 16, 32, 64, 96][+print.slice(-1) - 1]); }
      case 'edgelace': { const u = x * 48, v = y * 48, r = Math.floor(v), fx = u + (r & 1) * 0.5 - Math.floor(u + (r & 1) * 0.5) - 0.5, fy = v - r - 0.5; return mix(mix(g, [255, 255, 255], 0.14 * smooth(0.1, 0.3, Math.abs(fy))), [70, 20, 50], 0.22 * smooth(0.22, 0.12, Math.hypot(fx, fy))); }   // a close ground with rows of tiny eyelets
      case 'picot': {   // a narrow elastic with loops along its edge: rows of small rings on a close net
        const u = x * 40, v = y * 40, fx = u - Math.floor(u) - 0.5, fy = v - Math.floor(v) - 0.5, d = Math.hypot(fx, fy);
        return mix(SKIN, g, Math.max(smooth(0.1, 0.02, Math.abs(d - 0.36)), smooth(0.14, 0.06, Math.abs(fy)) * 0.9)); }
      case 'guipure': {   // heavy flowers joined edge to edge by a few bars, with fans and open net in the gaps
        const N = 8, v = y * N, r = Math.floor(v), u = x * N + (r & 1) * 0.5, k = Math.floor(u), fx = u - k - 0.5, fy = v - r - 0.5, d = Math.hypot(fx, fy), a = Math.atan2(fy, fx) + hash2(((k % N) + N) % N, ((r % N) + N) % N, 17) * TAU;
        const R = 0.5 * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.6)), petal = smooth(0.02, -0.03, d - R), vein = 1.06 - 0.1 * smooth(0.06, 0.01, Math.abs(Math.sin(2.5 * a)) * d) - 0.22 * smooth(0.03, 0.01, Math.abs(d - 0.1));
        const hole = smooth(0.035, 0.06, Math.hypot(d - 0.3, 0.32 * Math.cos(2.5 * a) * 0.5));   // an eyelet in the middle of every petal
        const gx = u + 0.5 - Math.floor(u + 0.5) - 0.5, gap = Math.hypot(gx, fy), fan = smooth(0.035, 0.01, Math.abs(gap - 0.17)) + smooth(0.03, 0.01, Math.abs(gx * 0.3 - fy * (gx > 0 ? 1 : -1)) ) * smooth(0.2, 0.1, gap);
        const net = netAt(x, y, g, 32), c = mix(net, g, Math.min(1, Math.max(petal * Math.max(0.35, hole), Math.min(1, fan) * 0.9)));
        const l = petal > 0.5 ? vein : 1; return c.length > 3 ? [c[0] * l, c[1] * l, c[2] * l, c[3]] : [c[0] * l, c[1] * l, c[2] * l]; }
      case 'floralnet': {   // a fine net carrying flowers and leaves knitted solid, in offset rows
        const u = x * 6, v = y * 6, r = Math.floor(v), uu = u + (r & 1) * 0.5, fx = uu - Math.floor(uu) - 0.5, fy = v - r - 0.5, d = Math.hypot(fx, fy), a = Math.atan2(fy, fx) + r * 0.7;
        const petal = smooth(0.025, -0.025, d - 0.34 * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.7))), vein = smooth(0.02, 0.05, Math.abs(Math.sin(2.5 * a)) * d) * 0.25 + 0.75;
        const leaf = smooth(0.035, 0, Math.abs(Math.abs(fx) - 0.5 + 0.13 * Math.cos(fy * TAU)) - 0.04) * smooth(0.1, 0.2, Math.abs(fy));
        return mix(netAt(x, y, g, 32), g, Math.min(1, petal * vein + 0.9 * leaf)); }
      case 'bandstripe': { const v = y * 6 + 0.5, f = v - Math.floor(v); return (Math.floor(v) & 1) ? mix([232, 228, 216], [0, 0, 0], 0.05 * smooth(0.9, 1, f)) : g; }   // woven bands as wide as a hand, the cloth's colour and unbleached white turn about
      case 'tickstripe': { const u = x * 12 + 0.5, k = Math.floor(u) % 3, f = u - Math.floor(u); return k === 0 ? g : k === 1 ? [226, 224, 214] : (f < 0.3 ? g : [226, 224, 214]); }   // a broad stripe, a white one, then a narrow stripe: mattress ticking
      case 'mintfront': return mintAt('front', x, y, g);
      case 'mintback': return mintAt('back', x, y, g);
      case 'mintdense': return mintAt('dense', x, y, g);
      case 'mintspray': return mintAt('spray', x, y, g);
      case 'foilsnake': return foilSnakeAt(x, y, g);
      case 'python': return pythonAt(x + 0.004, y + 0.005, g);
      case 'oilbloom': return oilAt(x, y, g);
      case 'nightscales': { const K = SF.snakeSkin(), q = skinPx(x, y), h = K.id[q], f = 0.5 + 0.25 * Math.sin(TAU * (x + 0.4 * Math.sin(TAU * y))) + 0.25 * Math.sin(TAU * (2 * y - x)); return mix(g, h > 0.992 ? [78, 34, 46] : mix([40, 44, 62], mix([32, 66, 106], [28, 84, 104], smooth(0.5, 0.9, h)), clamp(1.25 * f - 0.25 + 0.25 * (h - 0.5), 0, 1)), 0.75); }   // dark blue scales, each its own shade, with a red one here and there
      case 'holodots': return holoDotsAt(x, y, g);
      case 'pinksnake': {   // Python skin, printed the way the cloth is: every scale is one flat colour. A large dark pattern of
        // saddles and blotches, the same on both sides of a centre line, is decided scale by scale, so its edges are
        // stepped along the scales; along those edges some scales are dark and some light, which grades the tone.
        const dk = mix(g, [104, 16, 40], 0.92), sa = x * 40 + y * 48, sb = x * 40 - y * 48, ia = Math.floor(sa), ib = Math.floor(sb), fa = sa - ia, fb = sb - ib;
        const cx = (ia + ib + 1) / 80, cy = (ia - ib) / 96, X = Math.abs(cx - Math.floor(cx) - 0.5), hs = Math.sin(ia * 127.1 + ib * 311.7) * 43758.5453, rnd = hs - Math.floor(hs);
        const v = 0.62 * Math.sin(TAU * (cy * 3 + 0.9 * Math.cos(TAU * X * 2))) + 0.6 * Math.cos(TAU * (X * 3 + 0.19 * Math.sin(TAU * cy * 2))) + 0.34 * Math.sin(TAU * (cy * 5 + X * 4));
        const dark = v > 0.16 + 0.34 * (rnd - 0.5) * smooth(0.3, 0, Math.abs(v - 0.16)) * 2, edge = Math.min(fa, 1 - fa, fb, 1 - fb), rim = smooth(0.13, 0.05, edge), mid = smooth(0.2, 0.5, edge);
        return dark ? mix(mix(dk, g, 0.1 * mid), [60, 8, 22], 0.5 * rim) : mix(mix(g, [255, 240, 244], 0.22 * mid), dk, (v > -0.2 ? 0.5 : 0.26) * rim); }
      case 'lasercut': {   // pairs of leaf-shaped holes along the lines of a diamond lattice; the skin shows through them
        const a = (x + y) * 2, b = (x - y) * 2; let hole = 0;
        for (const [p, t] of [[a, b], [b, a]]) { const dl = Math.abs(p - Math.round(p)), near = Math.abs(t - Math.round(t)); if (near < 0.13 || near > 0.46) continue; const tt = t * 6, s = tt - Math.floor(tt) - 0.5; hole = Math.max(hole, smooth(1, 0.75, Math.pow(s / 0.38, 2) + Math.pow((dl - 0.075 - 0.05 * s) / 0.045, 2))); }
        return mix(g, SKIN, hole); }
      case 'yincats': {   // One picture for the whole front, built like a yin-yang: the left half dark, the right half white, and
        // each half swelling into a round head on the other's side. Turned half round about its middle the picture is the
        // same with the two colours exchanged, exactly: the white cat is the dark cat's shape evaluated at the opposite point.
        const W = [250, 250, 248], X = x - 0.5, Y = (y - 0.5) * 1.55, c = 0.19, ca = Math.cos(0.7), sa = Math.sin(0.7);
        const cat = (px, py) => {   // the dark cat, whose head is the upper bulb: 1 = head or ear, 2 = a line of the face
          const dx = px, dy = py + c, lx = dx * ca + dy * sa, ly = dx * sa - dy * ca;   // the head's own axes, tilted so both ears stand out against the white
          let inside = Math.hypot(dx, dy) < c;
          for (const sx of [-1, 1]) { const t = (ly - 0.6 * c) / (0.75 * c); if (t > 0 && t < 1 && Math.abs(lx - sx * 0.52 * c) < 0.36 * c * (1 - t)) inside = true; }
          if (!inside) return 0;
          let line = Math.hypot(lx, ly + 0.2 * c) < 0.07 * c;   // nose
          for (const sx of [-1, 1]) {
            if (Math.abs(Math.hypot(lx - sx * 0.38 * c, ly - 0.2 * c) - 0.19 * c) < 0.04 * c && ly < 0.2 * c) line = true;   // a closed eye
            const t = sx * lx - 0.3 * c; if (t > 0 && t < 0.55 * c) for (const k of [-0.3, 0, 0.3]) if (Math.abs(ly + 0.28 * c - k * t) < 0.028 * c) line = true;   // whiskers
          }
          return line ? 2 : 1;
        };
        const d = cat(X, Y); if (d) return d === 2 ? W : g;
        const l = cat(-X, -Y); if (l) return l === 2 ? g : W;
        return X < 0 ? g : W; }
      case 'yincats2': {   // The back's picture: two cats curled head to tail in a disc. Inside the disc the lower half is dark
        // and the upper white, each swelling into a round head beside the other's; outside it the colours are the other
        // way up, which is what makes the disc show. Turned half round it is again the same picture with the colours exchanged.
        const W = [250, 250, 248], X = x - 0.5, Y = (y - 0.5) * 1.55, R = 0.31, c = R / 2;
        const cat = (px, py) => {   // the dark cat, whose head is the bulb on the right, ears up: 1 = head or ear, 2 = a line of the face
          const lx = px - c, ly = -py; let inside = Math.hypot(lx, ly) < c;
          for (const sx of [-1, 1]) { const t = (ly - 0.62 * c) / (0.62 * c); if (t > 0 && t < 1 && Math.abs(lx - sx * 0.5 * c) < 0.34 * c * (1 - t)) inside = true; }
          if (!inside) return 0;
          let line = Math.hypot(lx, ly + 0.22 * c) < 0.07 * c;   // nose
          for (const sx of [-1, 1]) {
            if (Math.abs(Math.hypot(lx - sx * 0.38 * c, ly - 0.16 * c) - 0.19 * c) < 0.04 * c && ly < 0.16 * c) line = true;   // a closed eye
            const t = sx * lx - 0.3 * c; if (t > 0 && t < 0.5 * c) for (const k of [-0.3, 0, 0.3]) if (Math.abs(ly + 0.3 * c - k * t) < 0.028 * c) line = true;   // whiskers
          }
          return line ? 2 : 1;
        };
        const d = cat(X, Y); if (d) return d === 2 ? W : g;
        const l = cat(-X, -Y); if (l) return l === 2 ? g : W;
        return (Math.hypot(X, Y) < R) === (Y > 0) ? g : W; }
      case 'cherries': {   // pairs of cherries on a forked stalk with a leaf, in offset rows
        const u = x * 4, v = y * 4, r = Math.floor(v), uu = u + (r & 1) * 0.5, ci = Math.floor(uu), fl = ((ci * 7 + r * 3) & 1) ? -1 : 1, fx = (uu - ci - 0.5) * fl, fy = v - r - 0.5;
        const seg = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((fx - ax) * dx + (fy - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(fx - ax - dx * t, fy - ay - dy * t); };
        let c = g; const stem = Math.min(seg(-0.15, 0.1, 0.04, -0.26), seg(0.13, 0.16, 0.04, -0.26)); c = mix(c, [70, 120, 60], smooth(0.022, 0.01, stem));
        c = mix(c, [86, 170, 84], smooth(1, 0.8, Math.pow((fx - 0.16) / 0.12, 2) + Math.pow((fy + 0.27) / 0.055, 2)));
        for (const [cx, cy] of [[-0.15, 0.14], [0.13, 0.2]]) { const d = Math.hypot(fx - cx, fy - cy); c = mix(c, [214, 28, 44], smooth(0.135, 0.12, d)); c = mix(c, [255, 190, 196], 0.8 * smooth(0.04, 0.02, Math.hypot(fx - cx + 0.045, fy - cy + 0.045))); }
        return c; }
      // dark cherries, scattered: each pair turned its own way, painted wet, with a blotched skin, a curl of stalk and half a leaf
      case 'darkcherries': { const NX = 3, NY = 4, ci = Math.floor(x * NX), cj = Math.floor(y * NY); let c = g;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = ci + di, b = cj + dj, i = ((a % NX) + NX) % NX, j = ((b % NY) + NY) % NY; if (hash2(i, j, 71) < 0.25) continue;
          const px = (x * NX - a - 0.5 - 0.5 * ((b & 1) ? 0.5 : -0.5) - 0.24 * (hash2(i, j, 72) - 0.5)) * 10.5 / NX, py = (y * NY - b - 0.5 - 0.3 * (hash2(i, j, 73) - 0.5)) * 10.5 / NY; if (px * px + py * py > 4.6) continue;
          const t = TAU * hash2(i, j, 74), fl = hash2(i, j, 75) < 0.5 ? -1 : 1, u = (px * Math.cos(t) + py * Math.sin(t)) * fl, v = -px * Math.sin(t) + py * Math.cos(t), wob = 0.06 * Math.sin(5 * u + 3 * v + 9 * hash2(i, j, 76));
          const stalk = (ax, bend) => { const k = clamp((v + 1.25) / 1.55, 0, 1); return Math.abs(u - (ax * k + bend * Math.sin(TAU / 2 * k))) + (v < -1.25 || v > 0.3 ? 1 : 0); };
          c = mix(c, [122, 96, 62], 0.75 * smooth(0.055, 0.02, Math.min(stalk(-0.42, -0.18), stalk(0.4, 0.2))));
          if (hash2(i, j, 77) < 0.6) { const lu = u - 0.55, lv = v + 1.2, e = Math.pow(lu / 0.55, 2) + Math.pow((lv + 0.12 * lu) / 0.2, 2); c = mix(c, mix([52, 128, 92], [112, 168, 78], smooth(-0.3, 0.4, lu)), 0.9 * smooth(1.1, 0.75, e + wob)); }
          for (const [cx, cy, r, sd] of [[-0.45, 0.52, 0.46, 0], [0.44, 0.62, 0.42, 1]]) { const d = Math.hypot(u - cx, (v - cy) * 1.06) / r + wob; if (d > 1.1) continue; const sh = smooth(-0.6, 0.7, (u - cx) / r * 0.6 + (v - cy) / r * 0.5 + 0.35 * Math.sin(7 * u - 5 * v + sd * 2)); c = mix(c, mix([150, 26, 34], [44, 10, 16], sh), smooth(1.06, 0.9, d)); c = mix(c, [228, 196, 190], 0.6 * smooth(0.2, 0.08, Math.hypot((u - cx + 0.14) / 0.9, (v - cy + 0.12) / 1.5))); } }
        return c; }
      case 'windowplaid': { const bar = t => { t = t * 4 - Math.floor(t * 4); return (t > 0.08 && t < 0.15) || (t > 0.24 && t < 0.44) || (t > 0.53 && t < 0.6); }; return bar(x) !== bar(y) ? [30, 32, 48] : g; }   // bars thin, thick, thin both ways; where two bars cross the ground shows again
      case 'slantbands': { const X = x - 0.5, P = [255, 31, 138], G = [96, 226, 30], K = [22, 23, 30]; return y < 0.3 - 0.3 * X ? P : y < 0.46 - 0.02 * X ? G : y < 0.55 ? K : y < 0.635 + 0.04 * X ? P : y < 0.75 + 0.3 * X ? G : K; }   // one picture for a whole piece: pink, green and black bands, two of them on a slant
      case 'hourglass': { const X = x - 0.5, w = 0.085 + 2.4 * Math.pow(y - 0.47, 2), u = X / w, k = Math.sign(u) * Math.pow(Math.abs(u), 0.8) * 3.6; return (Math.floor(k + 0.5) & 1) ? [18, 18, 20] : g; }   // one picture for a whole piece: stripes drawn in at the waist and fanning out above and below
      case 'heartlace': {   // a fine net with rows of embroidered hearts in red and a scalloped line between the rows
        const R = [206, 26, 44], u = x * 6, v = y * 6, r = Math.floor(v), uu = u + (r & 1) * 0.5, hx = (uu - Math.floor(uu) - 0.5) * 3.1, hy = -(v - r - 0.5) * 3.1 + 0.25, hf = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * hy * hy * hy;
        const heart = smooth(0.05, -0.05, hf) * (0.45 + 0.55 * smooth(-0.25, -0.02, hf)), sc = Math.abs((v - r) - 0.06 - 0.07 * Math.abs(Math.sin(Math.PI * uu * 3)));
        return mix(mix(mix(netAt(x, y, g, 64), g, 0.35), R, heart), R, smooth(0.03, 0.012, sc)); }
      case 'diamondnet': {   // a net knitted in columns of diamonds: solid lines along a coarse lattice, open net inside each diamond
        const a = (x + y * 0.75) * 6, b = (x - y * 0.75) * 6, big = Math.min(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b))), col = Math.abs(x * 6 - Math.round(x * 6));
        return mix(netAt(x, y, g, 36), g, Math.max(smooth(0.11, 0.06, big), smooth(0.06, 0.03, col))); }
      case 'meshswirl': {   // one picture for a whole front: the solid cloth, with curved bands of sheer mesh sweeping down each side
        const X = Math.abs(x - 0.5), sw = X * 3.4 + (y - 0.42) * 2.1 + 0.25 * Math.sin(y * 7), f = sw - Math.floor(sw), band = y > 0.34 && y < 0.93 && X > 0.07 ? smooth(0.42, 0.5, f) * smooth(0.88, 0.8, f) : 0;
        const dot = ((Math.floor(x * 90) + Math.floor(y * 130)) & 1) ? 0.5 : 0.3; return mix(g, mix(SKIN, g, dot), band); }
      case 'ladder': { const u = x * 4, fx = Math.abs(u - Math.floor(u) - 0.5), v = y * 26, fy = v - Math.floor(v); return fx < 0.035 && fy < 0.62 ? SKIN : fx < 0.06 ? mix(g, [0, 0, 0], 0.12) : g; }   // lines of small slots, like the rungs of a ladder; the skin shows through
      case 'sheerv': { const X = Math.abs(x - 0.5), w = 0.005 + 0.132 * Math.max(0, 1 - y * 1.1); return mix(mix(SKIN, g, 0.4 + 0.07 * Math.sin(TAU * x * 128) * Math.sin(TAU * y * 170)), g, smooth(w - 0.0015, w + 0.0015, X)); }   // one picture for a whole front: a V of sheer mesh from the neck to a point at the crotch
      case 'goldscroll': case 'goldscroll2': { const M = SF.scrollMotif(), X = print === 'goldscroll' ? x : 1 - x, k = Math.min(M.S - 1, Math.floor(y * M.S)) * M.S + Math.min(M.S - 1, Math.max(0, Math.floor(X * M.S))), l = M.lum[k]; return [g[0] * l, g[1] * l, g[2] * l]; }
      case 'vestsuit': {   // one picture for a whole front: a waistcoat with buttons, open at the top over a white shirt and a dark tie
        const X = x - 0.5, AX = Math.abs(X), open = y < 0.34 && AX < 0.17 * (1 - y / 0.34) + 0.004;
        if (open) return AX < 0.022 + 0.012 * Math.sin(y * 9) ? [26, 26, 32] : [247, 247, 245];
        if (y < 0.36 && AX < 0.17 * (1 - y / 0.36) + 0.03) return mix(g, [0, 0, 0], 0.3);   // the lapel edge
        for (const by of [0.42, 0.52, 0.62]) if (Math.hypot(X, (y - by) * 1.5) < 0.016) return [247, 247, 245];
        if (y > 0.36 && AX < 0.004) return mix(g, [0, 0, 0], 0.3);
        return g; }
      case 'yokeblock': { const AX = Math.abs(x - 0.5); return y < 0.45 - 0.11 * Math.cos(AX * 6.2) ? [226, 190, 52] : AX > 0.4 ? [245, 245, 242] : g; }   // one picture for a whole bodice piece: a yellow yoke across the top and a white stripe down each side
      case 'tiers': { const v = y * 16, f = v - Math.floor(v); return mix(mix(g, [0, 0, 0], 0.34 * smooth(0.16, 0, f)), [255, 255, 255], 0.1 * smooth(0.5, 1, f)); }   // overlapping strips: a shadow under each fold, a little light on its edge; 16 per tile, so the tile wraps
      case 'lace': { const u = x * 12, v = y * 12, r = Math.floor(v), fx = u + (r & 1) * 0.5 - Math.floor(u + (r & 1) * 0.5) - 0.5, fy = v - r - 0.5, d = Math.hypot(fx, fy), pet = Math.abs(Math.cos(3 * Math.atan2(fy, fx))); return mix(g, [255, 255, 255], 0.2 * smooth(0.2, 0.08, Math.abs(d - 0.3 - 0.1 * pet)) + 0.1 * smooth(0.1, 0.02, d)); }   // a net of scalloped rings with a dot in each, a little lighter than the ground
      case 'eyelet': { const u = x * 16, v = y * 16, r = Math.floor(v), fx = u + (r & 1) * 0.5, d = Math.hypot(fx - Math.floor(fx) - 0.5, v - r - 0.5); return d < 0.3 ? SKIN : mix(g, [255, 255, 255], 0.5 * smooth(0.44, 0.31, d)); }   // punched holes (the skin shows through), each ringed with stitching
      case 'stripes': { const k = smooth(0.04, 0.07, Math.abs(wrapD(x * 16)) ); return mix(lum(g) > 0.6 ? [70, 100, 160] : [240, 238, 230], g, k); }
      case 'gingham': { const a = (x * 12 + 0.25) % 1 < 0.5 ? 1 : 0, b = (y * 12 + 0.25) % 1 < 0.5 ? 1 : 0; return mix([250, 250, 246], g, (a + b) / 2 * 0.92 + 0.04); }
      case 'floral': return floralAt(x, y, g);
      case 'embroidery': return embroideryAt(x, y, g);
      case 'camo': return camoAt(x, y, g);
    }
    return g;
  }
  // Embossed scales: an offset lattice of rounded tiles. Returns 0 at a scale's centre rising to 1 in the grooves
  // between scales. The 3D view builds its relief from the same function, so shading and colour line up.
  // Crocodile skin, as leather is embossed with it: rows of tiles that are large and nearly square along the belly and
  // shrink to small rounded scales towards the flanks, no two rows alike. The tile repeats in both directions. Returns
  // [d, k, big]: d runs from 0 at the middle of a scale to 1 in the groove round it, k is that scale's own random
  // number, big says how far it is a belly tile (1) or a flank scale (0).
  let CROC = null;
  SF.crocAt = (x, y) => {
    if (!CROC) {
      const R = 38, size = k => 1.05 + 0.42 * Math.cos(TAU * (k + 0.5) / R) + 0.14 * Math.cos(TAU * 2 * (k + 3.5) / R) + 0.16 * (hash2(k, 3, 71) - 0.5), tot = Array.from({ length: R }, (_, k) => size(k)).reduce((a, b) => a + b, 0), rows = []; let y0 = 0;
      for (let k = 0; k < R; k++) {
        const h = size(k) / tot, n = Math.max(6, Math.round(1 / (h * (1.15 + 0.5 * hash2(k, 5, 72))))), w = Array.from({ length: n }, (_, i) => 0.7 + 0.6 * hash2(k, i, 73)), sw = w.reduce((a, b) => a + b, 0), b = [0]; for (let i = 0; i < n; i++) b.push(b[i] + w[i] / sw);
        const look = new Uint8Array(512); for (let q = 0, i = 0; q < 512; q++) { const xx = (q + 0.5) / 512; while (b[i + 1] < xx) i++; look[q] = i; }
        rows.push({ y0, h, n, b, look, off: hash2(k, 9, 74), big: clamp((size(k) - 0.65) / 0.8, 0, 1) }); y0 += h;
      }
      const ylook = new Uint8Array(1024); for (let q = 0, k = 0; q < 1024; q++) { const yy = (q + 0.5) / 1024; while (k < R - 1 && rows[k].y0 + rows[k].h < yy) k++; ylook[q] = k; }
      CROC = { rows, ylook };
    }
    // the lines of a hide are never ruled: both directions wander a little
    let yy = y + 0.006 * Math.sin(TAU * (3 * x + 0.2)) + 0.004 * Math.sin(TAU * (7 * x + 0.7)); yy -= Math.floor(yy);
    let k = CROC.ylook[Math.min(1023, Math.floor(yy * 1024))]; let r = CROC.rows[k]; if (yy < r.y0 && k > 0) r = CROC.rows[--k]; else if (yy >= r.y0 + r.h && k < CROC.rows.length - 1) r = CROC.rows[++k];
    let xx = x + r.off + 0.005 * Math.sin(TAU * (4 * y + r.off)); xx -= Math.floor(xx);
    let i = r.look[Math.min(511, Math.floor(xx * 512))]; if (xx < r.b[i] && i > 0) i--; else if (xx >= r.b[i + 1] && i < r.n - 1) i++;
    const fx = Math.abs((xx - r.b[i]) / (r.b[i + 1] - r.b[i]) - 0.5) * 2, fy = Math.abs((yy - r.y0) / r.h - 0.5) * 2, pw = lerp(2.6, 7, r.big);
    return [Math.pow(Math.pow(fx, pw) + Math.pow(fy, pw), 1 / pw), hash2(k, i, 75), r.big];
  };
  // Painted flowers: lilies, roses and carnations with leaves, each petal shaded and outlined in a darker tone. A picture is a
  // list of them, drawn in order. Tiles ('dense', 'spray') wrap; 'front' and 'back' are one picture for a whole piece, the same on both sides of the middle.
  const FLW = {}, FLK = [[[247, 205, 70], [214, 120, 28]], [[206, 58, 44], [126, 22, 28]], [[226, 178, 158], [140, 88, 84]], [[240, 186, 62], [178, 70, 30]], [[122, 182, 196], [58, 110, 140]]];
  function mintList(kind) {
    if (FLW[kind]) return FLW[kind]; const L = [], h = (i, k) => hash2(i, k, 307 + kind.length), put = (x, y, r, t, i) => { const n = 2 + Math.floor(h(i, 5) * 3); for (let k = 0; k < n; k++) L.push({ leaf: 1, x, y, a: h(i, 6) * TAU + k * TAU / n + 0.7 * h(i, 7 + k), r: r * (1.5 + 0.5 * h(i, 11 + k)), w: r * 0.36, g: h(i, 15 + k) }); L.push({ x, y, r, t, rot: h(i, 8) * TAU, i }); };
    if (kind === 'dense' || kind === 'spray') { const N = kind === 'dense' ? 6 : 3; let i = 0; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++, i++) { const r = kind === 'dense' ? 0.062 + 0.03 * h(i, 1) : 0.045 + 0.026 * h(i, 1); put((a + 0.5 * (b & 1) + 0.3 + 0.35 * h(i, 2)) / N, (b + 0.3 + 0.35 * h(i, 3)) / N, r, Math.floor(h(i, 4) * (kind === 'dense' ? 5 : 4)), i); if (kind === 'spray') for (let k = 0; k < 2; k++) put((a + 0.5 * (b & 1) + 0.3 + 0.35 * h(i, 2)) / N + 0.07 * Math.cos(i + 2.4 * k), (b + 0.3 + 0.35 * h(i, 3)) / N + 0.07 * Math.sin(i + 2.4 * k), r * 0.6, Math.floor(h(i, 20 + k) * 4), 100 + i * 2 + k); } }
    else { // x runs from the middle (0) to the side (0.5), in shares of the piece's width; y from the top
      let i = 0; const col = (x0, n, r, jx, y0, y1) => { for (let k = 0; k < n; k++, i++) put(x0 + jx * (h(i, 2) - 0.5), lerp(y0, y1, (k + 0.5 + 0.4 * (h(i, 3) - 0.5)) / n), r * (0.75 + 0.5 * h(i, 1)), Math.floor(h(i, 4) * 4), i); };
      if (kind === 'front') { col(0.37, 26, 0.046, 0.16, 0.16, 1); col(0.24, 7, 0.036, 0.1, 0.28, 0.98); col(0.165, 7, 0.032, 0.05, 0.1, 0.98); col(0.3, 7, 0.042, 0.2, 0.06, 0.24); col(0.048, 18, 0.013, 0.014, 0.1, 1); }
      else { col(0.23, 24, 0.05, 0.12, 0.06, 1); col(0.36, 18, 0.036, 0.12, 0.14, 1); col(0.15, 12, 0.018, 0.03, 0.06, 1); } }
    return FLW[kind] = L;
  }
  // The flowers sorted into a grid, each into every square it reaches, in their own order: a point then looks only at the few near it, not at
  // all several hundred. (Without this the four prints of the mint shirt took six seconds.)
  const MG = 40, FLG = {}, mintCell = v => ((Math.floor(v * MG) % MG) + MG) % MG;
  function mintGrid(kind) {
    if (FLG[kind]) return FLG[kind]; const G = Array.from({ length: MG * MG }, () => []), tile = kind === 'dense' || kind === 'spray', asp = tile ? 1 : 1.25;
    for (const f of mintList(kind)) { const R = (f.leaf ? f.r : f.r * 1.05) + 1e-6, rx = Math.floor((f.x - R) * MG), sx = Math.floor((f.x + R) * MG), ry = Math.floor((f.y - R / asp) * MG), sy = Math.floor((f.y + R / asp) * MG);
      for (let a = ry; a <= sy; a++) for (let b = rx; b <= sx; b++) { if (!tile && (a < 0 || b < 0 || a >= MG || b >= MG)) continue; G[((a % MG) + MG) % MG * MG + ((b % MG) + MG) % MG].push(f); } }
    return FLG[kind] = G;
  }
  function mintAt(kind, x, y, g) {
    const tile = kind === 'dense' || kind === 'spray', asp = tile ? 1 : 1.25, X = tile ? x : Math.abs(x - 0.5), Y = y; let c = g;
    // whatever lies under a flower that covers this point completely need not be drawn: start from the topmost such flower
    const W = tile ? wrapD : v => v, L = mintGrid(kind)[mintCell(Y) * MG + mintCell(X)]; let from = 0;
    for (let n = L.length - 1; n >= 0; n--) { const f = L[n]; if (f.leaf) continue; const dx = W(X - f.x), dy = W(Y - f.y) * asp, q = f.r * (f.t === 1 ? 0.75 : f.t === 2 ? 0.71 : 0.54); if (dx * dx + dy * dy < q * q) { from = n; break; } }
    if (from === 0 && kind === 'dense') c = mix(g, [38, 104, 72], 0.4 + 0.2 * Math.sin(TAU * (2 * x + y)) * Math.sin(TAU * (3 * y - x)));
    if (!tile && from === 0) {   // the borders: a pair of gold lines with a chain of small leaves between, beside the zip (front) or down the middle (back)
      for (const b of kind === 'front' ? [[0.028, 0.068]] : [[0, 0.016], [0.034, 0.05], [0.07, 0.086]]) { const m = (b[0] + b[1]) / 2, w = (b[1] - b[0]) / 2, d = Math.abs(X - m); if (d < w + 0.008) { c = mix(c, [128, 196, 190], smooth(w, w * 0.7, d) * 0.7); c = mix(c, [206, 170, 62], smooth(0.004, 0.0015, Math.abs(d - w))); const v = Y * 34, f = v - Math.floor(v) - 0.5; c = mix(c, Math.floor(v) & 1 ? [214, 104, 60] : [64, 128, 84], smooth(1, 0.7, Math.hypot((X - m) / (w * 0.5), f / 0.3)) * (kind === 'back' ? 1 : 0.5)); } }
      const s = Math.sin(Y * 30), vine = Math.abs(X - (kind === 'front' ? 0.1 : 0.12) - 0.012 * s); c = mix(c, [78, 140, 92], smooth(0.004, 0.0015, vine) * 0.8); const gl = Math.abs(X - 0.3 - 0.05 * Math.sin(Y * 9 + 1)); c = mix(c, [222, 200, 96], smooth(0.006, 0.002, gl) * 0.35);
    }
    let r = c[0], gr = c[1], b = c[2];
    // paint (p, q, v), k of it, over what is there; in plain numbers, because a list made for every dab of every pixel is what takes the time
    for (let n = from; n < L.length; n++) { const f = L[n];
      const dx = W(X - f.x), dy = W(Y - f.y) * asp, R = f.leaf ? f.r : f.r * 1.05; if (dx > R || dx < -R || dy > R || dy < -R) continue;
      if (f.leaf) { const ca = f.ca ?? (f.ca = Math.cos(f.a)), sa = f.sa ?? (f.sa = Math.sin(f.a)), u = (dx * ca + dy * sa) / f.r, v = (-dx * sa + dy * ca) / f.w; if (u < 0 || u > 1 || v > 1.1 || v < -1.1) continue; const e = Math.abs(v) / Math.max(0.02, Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.8)), k = smooth(1, 0.86, e); if (k <= 0) continue;
        const t = 0.7 * f.g + 0.3 * (v > 0 ? 1 : 0), d2 = 0.7 * smooth(0.12, 0.03, Math.abs(v)) + 0.6 * smooth(0.7, 0.95, e), l0 = lerp(lerp(52, 128, t), 30, d2), l1 = lerp(lerp(112, 174, t), 74, d2), l2 = lerp(lerp(58, 78, t), 46, d2); r = lerp(r, l0, k); gr = lerp(gr, l1, k); b = lerp(b, l2, k); continue; }
      const d = Math.sqrt(dx * dx + dy * dy) / f.r; if (d > 1) continue; const a = Math.atan2(dy, dx) + f.rot, c0 = FLK[f.t][0], c1 = FLK[f.t][1];
      if (f.t === 1) { const sp = a + 5.5 * d + 0.5 * Math.sin(3 * a), q = 0.5 + 0.5 * Math.sin(2.5 * sp + 9 * d), k = smooth(1, 0.93, d / (0.9 + 0.08 * Math.cos(5 * a))), m = 0.35 * (1 - q) * d, z = 0.75 * q; r = lerp(r, lerp(lerp(c0[0], c1[0], z), 244, m), k); gr = lerp(gr, lerp(lerp(c0[1], c1[1], z), 150, m), k); b = lerp(b, lerp(lerp(c0[2], c1[2], z), 120, m), k); }   // a rose: petals wound in a spiral
      else { const T2 = f.t === 2; let on = 0;
        for (let li = 0; li < (T2 ? 3 : 2); li++) { const N = T2 ? 14 - 3 * li : 7 - li, sz = T2 ? (li === 0 ? 1 : li === 1 ? 0.78 : 0.52) : li === 0 ? 1 : 0.66; if (d > sz) continue; const p = (a + li * 0.9) * N / TAU, fr = p - Math.floor(p) - 0.5, w = Math.abs(fr) * 2, tip = sz * (T2 ? 0.88 + 0.12 * Math.cos(TAU * p * 3) : 1 - 0.42 * Math.pow(w, 1.4)), k = smooth(tip, tip * 0.95, d); if (k <= 0) continue;
          const t = d / tip, m = smooth(0.1, 0.75, t), z = 0.75 * smooth(0.1, 0.02, Math.abs(fr)) * smooth(0.95, 0.4, t) + 0.7 * smooth(0.8, 0.98, w) + 0.55 * smooth(0.9, 1, t); r = lerp(r, lerp(lerp(c1[0], c0[0], m), c1[0], z), k); gr = lerp(gr, lerp(lerp(c1[1], c0[1], m), c1[1], z), k); b = lerp(b, lerp(lerp(c1[2], c0[2], m), c1[2], z), k); on = 1; }
        if (on && d < 0.2) { const k = smooth(0.2, 0.1, d), h = f.t === 4; r = lerp(r, h ? 240 : 112, k); gr = lerp(gr, h ? 214 : 60, k); b = lerp(b, h ? 120 : 24, k); } }
    }
    return [r, gr, b];
  }
  // The holographic foil of dotted party lycra: a stamp of small mirror facets 4 cm square, repeated edge to edge. The facets lie in nested
  // chevrons; each is tilted its own way, the same in every repeat, so where the cloth faces the light the stamp shows as a column of bright
  // Vs. Gives the facet's number, where in it a point is, and which side of the V it is on.
  SF.holoFacet = (x, y) => { const u = x * 6, v = y * 6, fu = u - Math.floor(u), fv = v - Math.floor(v), side = fu < 0.5 ? 0 : 1, a = Math.abs(fu - 0.5) * 2, w = fv + 0.42 * (1 - a) + 1, b = w * 6, n = Math.floor(b), k = a * 5 + (n % 2) * 0.5, m = Math.floor(k); return [(n % 6) * 14 + m * 2 + side, k - m - 0.5, b - n - 0.5, side, n % 6]; };
  function holoDotsAt(x, y, g) {
    // the dots: a close hexagonal lattice, 96 to the tile across
    const NX = 96, NY = 112, r = Math.floor(y * NY), cx = x * NX + (r & 1) * 0.5, c = Math.floor(cx), d = Math.hypot((cx - c - 0.5) * 24 / NX, (y * NY - r - 0.5) * 24 / NY), [id, , , , band] = SF.holoFacet((c + 0.5 - (r & 1) * 0.5) / NX, (r + 0.5) / NY);
    const p = hash2(id, 1, 91), q = hash2(c % NX, r, 92), pal = (band & 1) === (p < 0.12 ? 1 : 0) ? (p < 0.5 ? [206, 172, 104] : p < 0.8 ? [178, 152, 86] : [224, 204, 150]) : (p < 0.45 ? [132, 86, 46] : p < 0.75 ? [122, 102, 56] : [124, 62, 36]);
    let col = mix(pal, g, 0.35); if (q > 0.985) col = [128, 178, 146]; else if (q > 0.97) col = [176, 164, 204]; else if (q < 0.04) col = [142, 52, 34];
    return mix([40, 27, 19], col, smooth(0.112, 0.085, d));
  }
  // Embroidery scattered on a cloth, 24 cm to the tile: red poppies each with a small cream flower and a spray of berries, loose
  // cream flowers stitched in gold, and pairs of curved teal leaves like a swallow's wings. Drawn in satin stitch. The colour carries
  // `raised`: how far the stitching covers the cloth, so that the cloth's own texture does not show through it.
  const EMB = (() => { const L = [];
    const leaf = (x, y, a, r, w, bend) => L.push({ k: 'leaf', x, y, a, r, w, bend }), pair = (x, y, a, r) => { leaf(x, y, a, r, r * 0.19, -0.3); leaf(x, y, a + 2.1, r * 0.82, r * 0.17, 0.3); L.push({ k: 'stem', x, y, a: a + 4.2, r: r * 0.6 }); };
    const daisy = (x, y, r, s) => L.push({ k: 'daisy', x, y, r, s }), poppy = (x, y, r, a) => { leaf(x + 0.6 * r * Math.cos(a), y + 0.6 * r * Math.sin(a), a - 0.5, r * 1.0, r * 0.26, 0.25); leaf(x + 0.6 * r * Math.cos(a), y + 0.6 * r * Math.sin(a), a + 0.5, r * 0.9, r * 0.24, -0.25); for (let i = 0; i < 4; i++) L.push({ k: 'berry', x: x + r * (1.1 + 0.14 * (i & 1)) * Math.cos(a + 2.2 + 0.2 * i), y: y + r * (1.1 + 0.14 * (i & 1)) * Math.sin(a + 2.2 + 0.2 * i), r: 0.26 }); L.push({ k: 'poppy', x, y, r, a }); daisy(x + 0.62 * r * Math.cos(a + 2.5), y + 0.62 * r * Math.sin(a + 2.5), r * 0.5, 1); };
    poppy(5.2, 6, 2.5, -1.3); poppy(17.4, 16.6, 2.7, -2); daisy(14.6, 4.2, 1.9, 0); daisy(4.2, 18.6, 1.6, 0); daisy(22.2, 10.4, 1.1, 1);
    pair(11.2, 8.6, 0.4, 2.6); pair(20.4, 3, 2.5, 2.4); pair(1.2, 12.6, -0.7, 2.4); pair(9.6, 15.6, 2.1, 2.3); pair(12.4, 21.4, -0.2, 2.5); pair(22.6, 21.2, 1.4, 2.2); pair(17.2, 9.8, -2.2, 1.9);
    return L; })();
  let EMG = null; const embGrid = () => { if (EMG) return EMG; EMG = Array.from({ length: 24 * 24 }, () => []); for (const e of EMB) { const R = e.r * 1.35 + 0.2; for (let a = Math.floor(e.y - R); a <= e.y + R; a++) for (let b = Math.floor(e.x - R); b <= e.x + R; b++) EMG[((a % 24) + 24) % 24 * 24 + ((b % 24) + 24) % 24].push(e); } return EMG; };   // sorted into squares of a centimetre
  function embroideryAt(x, y, g) {
    const X = x * 24, Y = y * 24, wr = d => d - 24 * Math.round(d / 24); let c = g, m = 0; const put = (k, col, sh) => { if (k <= 0) return; c = mix(c, mix(col, [0, 0, 0], sh), k); m = Math.max(m, k); };
    for (const e of embGrid()[((Math.floor(Y) % 24) + 24) % 24 * 24 + ((Math.floor(X) % 24) + 24) % 24]) { const dx = wr(X - e.x), dy = wr(Y - e.y), R = e.r * 1.35 + 0.2; if (Math.abs(dx) > R || Math.abs(dy) > R) continue; const th = (u, n) => 0.1 * (0.5 + 0.5 * Math.sin(TAU * u * n));
      if (e.k === 'leaf') { const u = (dx * Math.cos(e.a) + dy * Math.sin(e.a)) / e.r; if (u < 0 || u > 1) continue; const v = (-dx * Math.sin(e.a) + dy * Math.cos(e.a)) - e.bend * e.r * Math.sin(Math.PI * u) * 0.8, w = e.w * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.8), q = v / Math.max(0.02, w), top = q * Math.sign(e.bend) > -0.1; put(smooth(1, 0.82, Math.abs(q)), top ? mix([58, 168, 186], [120, 206, 214], smooth(0.2, 0.9, Math.abs(q))) : mix([16, 66, 88], [28, 98, 122], u), th(u * e.r + 0.6 * Math.abs(v), 7) * 1.6); }
      else if (e.k === 'stem') { const u = (dx * Math.cos(e.a) + dy * Math.sin(e.a)) / e.r, v = -dx * Math.sin(e.a) + dy * Math.cos(e.a) - 0.12 * Math.sin(Math.PI * u); if (u > 0 && u < 1) put(smooth(0.12, 0.06, Math.abs(v)), [36, 70, 84], 0); }
      else if (e.k === 'berry') put(smooth(e.r, e.r * 0.7, Math.hypot(dx, dy)), [206, 44, 46], th(dx, 8));
      else { const d = Math.hypot(dx, dy) / e.r, an = Math.atan2(dy, dx) + (e.a || 0);
        if (e.k === 'poppy') { const n = 5, p = an * n / TAU + 0.06 * Math.sin(4 * d), fr = Math.abs(p - Math.floor(p) - 0.5) * 2, tip = 1 - 0.26 * Math.pow(fr, 2.5) + 0.05 * Math.sin(17 * an) + 0.03 * Math.sin(29 * an + 2); put(smooth(tip, tip - 0.06, d), mix(mix([226, 48, 44], [246, 92, 76], smooth(0.45, 0.95, d)), [158, 18, 28], 0.75 * smooth(0.6, 1, fr) * smooth(1.2, 0.6, d) + 0.55 * smooth(0.34, 0.1, d)), th(an, 34) * 1.4); if (d < 0.16) put(smooth(0.16, 0.1, d), [60, 22, 26], 0); }
        else { const n = 7, p = an * n / TAU, fr = Math.abs(p - Math.floor(p) - 0.5) * 2, tip = 1 - 0.45 * Math.pow(fr, 2), k = smooth(tip, tip - 0.08, d); put(k * (e.s ? 1 : 0.94), mix(mix([246, 234, 206], [226, 200, 150], 0.7 * smooth(0.6, 1, fr)), [190, 140, 66], e.s ? 0.3 * smooth(0.5, 0.2, d) : 0.75 * smooth(0.62, 0.2, d + 0.12 * Math.sin(an * 21))), th(d * e.r, 6)); if (d < 0.26) put(smooth(0.26, 0.18, d), [196, 142, 52], th(an, 8)); }
      }
    }
    c = c.slice(0, 3); c.raised = m; return c;
  }
  // Pressed snake scales: a fine, irregular net, and down the tile a winding belt of large rounded scales. Gives how near a point is to its scale's edge
  // (0 in the middle, 1 on it), a random number for the scale, and whether it is one of the large ones. It has nothing to do with the print over it.
  const NETS = {}, netPts = (NX, NY, jit, seed) => { const key = seed * 1e4 + NX, K = NETS[key]; if (K) return K; const P = new Float64Array(NX * NY * 2); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { P[2 * (j * NX + i)] = 0.5 + 0.5 * (j & 1) - 0.25 + jit * (hash2(i, j, seed) - 0.5); P[2 * (j * NX + i) + 1] = 0.5 + jit * (hash2(i, j, seed, 1) - 0.5); } return (NETS[key] = P); };   // where in its square each point of a net lies, worked out once
  const netAt2 = (x, y, NX, NY, jit, seed) => { const NP = netPts(NX, NY, jit, seed), gx = x * NX, gy = y * NY, ix = Math.floor(gx), iy = Math.floor(gy); let d1 = 9, d2 = 9, bi = 0, bj = 0, px = 0, py = 0, qx = 0, qy = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = iy + b, i = ix + a, wi = ((i % NX) + NX) % NX, wj = ((j % NY) + NY) % NY, cx = i + NP[2 * (wj * NX + wi)], cy = j + NP[2 * (wj * NX + wi) + 1], dx = gx - cx, dy = gy - cy, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; qx = px; qy = py; d1 = d; bi = wi; bj = wj; px = cx; py = cy; } else if (d < d2) { d2 = d; qx = cx; qy = cy; } } const L = Math.hypot(px - qx, py - qy) || 1; return [Math.max(0, 1 - (d2 - d1) / (L * L)), hash2(bi, bj, seed + 5), px / NX, py / NY, Math.sqrt(d1)]; };
  SF.snakeScaleAt = (x, y) => { const B = netAt2(x, y, 22, 24, 0.22, 401), m = Math.abs(wrapD(B[2] - 0.36 - 0.05 * Math.sin(TAU * B[3]))); if (m < 0.1 + 0.02 * Math.sin(TAU * 3 * B[3])) return [Math.min(1, Math.pow(Math.pow(B[0], 5) + Math.pow(B[4] / 0.56, 5), 0.2)), B[1], 1]; /* rounded: the corners between three are part of the groove */ const S = netAt2(x, y, 46, 54, 0.5, 433); return [S[0], S[1], 0]; };
  // The print: a black ground with soft, mottled brown patches, and round them, in the black, lines in bronze: thin and wandering, with small peaks,
  // swelling here and there into a patch of gold, with a few little triangles and eyes. They are drawn by hand after the photo, in centimetres
  // on the 24 cm tile: each stroke is a list of [x, y, half its width].
  const fsW = waves(131, 2, 5, 12), fsV = waves(77, 5, 11, 16), PATCH = [[5.4, 6.4, 2.5, 3.1], [14.2, 4.6, 2.5, 2.1], [20.9, 8.8, 2, 3], [10.4, 12.2, 1.9, 2.3], [3.6, 15.2, 2, 2.1], [17.3, 14.6, 2.2, 2.4], [9.2, 19.4, 2.6, 2.2], [22.6, 15.8, 1.3, 1.7], [2.2, 21.6, 1.9, 1.7], [15, 22, 1.7, 1.5], [22, 2.2, 1.7, 1.5], [9.2, 1.4, 1.5, 1.2], [15.6, 8.2, 1.2, 1.1]];
  const STROKE = [
    [[4.8, 1.5, 0.3], [4.9, 2.3, 0.5], [3.7, 3.2, 0.15], [2.6, 4.2, 0.12], [2.2, 6.1, 0.13], [2.5, 7.9, 0.12], [3.3, 9.1, 0.13], [4.5, 10.1, 0.22], [4.9, 10.9, 0.12]], [[4.9, 2.3, 0.5], [6.2, 2.9, 0.15], [7.6, 3.4, 0.15], [8.2, 4.3, 0.25], [8.5, 5.4, 0.14], [9.1, 4.5, 0.2], [9.9, 3.6, 0.55], [10.5, 2.5, 0.28]],
    [[0.2, 11, 0.24], [1.4, 10.6, 0.42], [3.2, 11, 0.34], [2.6, 12.3, 0.2], [1.8, 13.6, 0.36], [1.1, 13.2, 0.22], [1.2, 12.2, 0.18], [0.2, 11, 0.24]],
    [[12.1, 6.5, 0.5], [12.5, 8, 0.72], [13.1, 9.2, 0.5], [14.5, 9.9, 0.2], [15.8, 10.5, 0.16], [15.2, 11.9, 0.18], [13.5, 11.3, 0.14], [12.8, 11.5, 0.14], [13.1, 13.1, 0.15], [12.7, 13.9, 0.2], [12.2, 13.1, 0.12]],
    [[6.5, 13.7, 0.12], [6.8, 15.1, 0.13], [8, 16.3, 0.12], [9.4, 16.5, 0.16], [10, 15.9, 0.32], [10.6, 16.4, 0.16], [12, 16.5, 0.12], [13.3, 15.8, 0.14], [14.1, 14.4, 0.2], [14.3, 13.2, 0.42], [14.7, 12.4, 0.16]],
    [[18, 3.4, 0.16], [18.6, 2.9, 0.22], [19.2, 3.7, 0.16], [18.9, 4.9, 0.22], [18.2, 4.7, 0.16], [18, 3.4, 0.16]], [[18.5, 5, 0.34], [18.1, 6, 0.46], [18.2, 7.2, 0.22], [17.5, 8.4, 0.13], [17.5, 10, 0.14], [18.3, 11.3, 0.12], [18.9, 12.2, 0.25], [19.6, 12, 0.46], [20.3, 11.9, 0.16], [21.4, 12.4, 0.12]], [[18, 3.4, 0.16], [17, 2.3, 0.26], [16.3, 2.5, 0.36], [15.4, 1.6, 0.13], [14, 1.5, 0.12]],
    [[23.2, 11.6, 0.44], [22.9, 12.7, 0.3], [22.7, 13.4, 0.36], [21.2, 14.2, 0.13], [20.6, 15.4, 0.14], [20.9, 17, 0.13], [22, 18.1, 0.14], [23.3, 18.6, 0.26], [24.4, 18.1, 0.13], [25.5, 18.7, 0.12]], [[22.7, 13.4, 0.36], [24, 13.2, 0.16], [25, 13.9, 0.13]],
    [[16.6, 18.6, 0.26], [17.8, 18.2, 0.46], [19.4, 18.6, 0.54], [19.1, 19.8, 0.26], [18.4, 21.3, 0.4], [17.7, 20.9, 0.22], [17.8, 20, 0.18], [16.6, 18.6, 0.26]],
    [[5.2, 17.2, 0.18], [5.6, 18.4, 0.36], [5.2, 19.6, 0.26], [5.4, 20.9, 0.14], [6.3, 22, 0.12], [7.8, 22.6, 0.2], [8.5, 23.3, 0.46], [9.2, 22.7, 0.24], [11, 22.5, 0.12], [12.2, 21.6, 0.14], [12.6, 20.2, 0.28], [12.4, 19, 0.14], [13.2, 18, 0.12]],
    [[9.1, 7.2, 0.22], [8.8, 8.4, 0.34], [9.1, 9.5, 0.2], [8.6, 10.6, 0.14]], [[7, 9.8, 0.26], [7.3, 10.9, 0.34], [7.1, 12.1, 0.2], [7.4, 12.9, 0.14]], [[14.9, 18, 0.22], [15.3, 18.8, 0.36], [15, 19.5, 0.2]], [[0.8, 17.4, 0.4], [1.2, 18.4, 0.26], [0.5, 19.2, 0.16], [0.7, 19.9, 0.24]],
    [[11.8, 0, 0.16], [12.4, -0.6, 0.22], [12.9, 0.3, 0.17], [12.5, 1.2, 0.22], [11.9, 0.9, 0.16], [11.8, 0, 0.16]], [[12.5, 1.2, 0.28], [12.1, 2.2, 0.16], [11.5, 3.1, 0.12], [11.4, 4.6, 0.13], [11.9, 5.6, 0.2]],
    [[20.2, 20, 0.13], [20, 21.6, 0.17], [20.6, 22.8, 0.36], [21.3, 23.7, 0.18], [22.8, 23.4, 0.12], [23.9, 22.4, 0.17], [24.3, 21.2, 0.32], [24.2, 20, 0.14]], [[20.2, 4.9, 0.13], [21.2, 4.6, 0.24], [21.9, 5.1, 0.5], [22.9, 5.2, 0.2], [23.6, 6.4, 0.13], [23.7, 8, 0.14], [23.2, 9.6, 0.24]], [[16.2, 6.2, 0.28], [15.6, 6, 0.13], [14.4, 7, 0.12]], [[10.5, 2.5, 0.28], [11, 1.2, 0.14], [11.8, 0.9, 0.16]], [[3.2, 11, 0.34], [4.4, 11.6, 0.14], [5.4, 12.8, 0.12], [6.5, 13.7, 0.14]], [[15.8, 10.5, 0.16], [16.6, 11.4, 0.12], [16.2, 12.6, 0.13]], [[1.8, 13.6, 0.36], [1.6, 15, 0.13], [1.1, 16.4, 0.14], [0.8, 17.4, 0.4]], [[13.2, 18, 0.12], [14.1, 17.2, 0.14], [14.9, 18, 0.22], [16.6, 18.6, 0.2]], [[0.7, 19.9, 0.24], [0.3, 21, 0.14], [0.2, 21.8, 0.26], [4, 23.6, 0.12], [4.8, 25.5, 0.3]], [[18.4, 21.3, 0.4], [18.6, 22.6, 0.14], [18, 24, 0.13], [17.4, 25.4, 0.16], [17, 26.3, 0.26]]];
  let FSG = null;   // the strokes, cut into segments and sorted into a grid of centimetre-and-a-half squares
  function strokeGrid() { if (FSG) return FSG; const n = 16; FSG = Array.from({ length: n * n }, () => []); for (const st of STROKE) { const P = []; for (let i = 0; i + 1 < st.length; i++) for (let k = 0; k < 6; k++) { const t = k / 6, c = q => { const a = (st[i - 1] || st[i])[q], b = st[i][q], d = st[i + 1][q], e = (st[i + 2] || st[i + 1])[q]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }; P.push([c(0), c(1), Math.max(0.08, c(2))]); } P.push(st[st.length - 1]); for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], r = Math.max(a[2], b[2]) + 0.9; for (let gy = Math.floor((Math.min(a[1], b[1]) - r) / 1.5); gy <= (Math.max(a[1], b[1]) + r) / 1.5; gy++) for (let gx = Math.floor((Math.min(a[0], b[0]) - r) / 1.5); gx <= (Math.max(a[0], b[0]) + r) / 1.5; gx++) { const I = ((gx % n) + n) % n, Jn = ((gy % n) + n) % n; FSG[Jn * n + I].push([...a, ...b, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 1.7 * Math.max(a[2], b[2])]); } } } return FSG; }
  function foilSnakeAt(x, y, g) {
    const [d, id, big] = SF.snakeScaleAt(x, y), w = fsW(x, y), v = fsV(x, y), X = (x + 0.007 * w[0] + 0.0055 * v[0]) * 24, Y = (y + 0.007 * w[1] + 0.0055 * v[1]) * 24, fold = q => ((Math.floor(q / 1.5) % 16) + 16) % 16, wr = q => q - 24 * Math.round(q / 24);
    let m = 9; const near = strokeGrid()[fold(Y) * 16 + fold(X)], wide = 0.95 + 0.22 * v[1]; for (let n = 0; n < near.length; n++) { const G = near[n], hx = wr(X - G[6]), hy = wr(Y - G[7]), lim = m + G[8]; if (lim <= 0 || hx * hx + hy * hy > lim * lim) continue;   /* too far off to come closer than the nearest so far */
      const px = wr(X - G[0]), py = wr(Y - G[1]), ex = G[3] - G[0], ey = G[4] - G[1], t = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1), 0, 1), qx = px - ex * t, qy = py - ey * t; m = Math.min(m, Math.sqrt(qx * qx + qy * qy) - lerp(G[2], G[5], t) * wide); }
    const gold = smooth(0.03, -0.03, m);
    let pt = 0; for (const [cx, cy, rx, ry] of PATCH) { const dx = wr(X - cx + 0.75 * w[0] + 0.35 * v[0]), dy = wr(Y - cy + 0.75 * w[1] + 0.35 * v[1]); if (Math.abs(dx) > 5 || Math.abs(dy) > 5) continue; const ex = dx / (rx * 1.3), ey = dy / (ry * 1.28), e2 = ex * ex + ey * ey; if (e2 > 3.3) continue; const a = Math.atan2(dy, dx), q = Math.sqrt(e2) * (1 + 0.12 * Math.sin(3 * a + cx * 7) + 0.07 * Math.sin(5 * a + cy * 5)); pt = Math.max(pt, smooth(1.12, 0.8, q + 0.26 * (id - 0.5) + 0.06 * v[0])); }
    pt *= smooth(0.1, 0.55 + 0.25 * v[0], m);   // a margin of black beside every line
    const mott = clamp(0.5 + 0.26 * w[0] + 0.24 * v[1] + 0.5 * (id - 0.5), 0, 1), black = mix([14, 13, 14], [31, 29, 30], id), brown = mix([46, 29, 18], mix([134, 86, 50], g, 0.1), mott); let c = mix(black, brown, pt * (0.7 + 0.3 * id));
    c = mix(c, brown, 0.22 * smooth(0.7, 1.5, w[1] + 0.4 * v[0]) * id * (1 - gold));
    if (gold > 0) c = mix(c, mix([150, 106, 62], [232, 186, 128], clamp(0.2 + 0.65 * id + 0.2 * v[0], 0, 1)), gold);
    const line = smooth(big ? 0.8 : 0.64, big ? 0.97 : 0.9, d); return mix(c, gold > 0.3 ? [36, 24, 14] : pt > 0.3 ? [15, 10, 8] : [7, 7, 8], line * (gold > 0.3 ? 0.92 : 0.85));
  }
  // Snake scales, 24 cm to the tile and made once: small rounded scales lying in slanting rows, which grow to a belt of large ones winding up
  // the tile, each scale the cell of its own point. The points are strewn at a spacing that varies over the tile and then evened out.
  // Gives for each pixel of a 512 × 512 tile how far it is inside its scale (in cm, its corners rounded), the scale's random number, and its size.
  let SKN = null;
  SF.snakeSkin = () => { if (SKN) return SKN; const L = 24, EY = 0.74 /* a scale is longer than it is wide */, wr = d => d - L * Math.round(d / L), rnd = (n, k) => hash2(n, k, 133), B = 48, cell = L / B;
    const size = (x, y) => { const c = 8.2 + 2 * Math.sin(TAU * y / L + 0.6) + 0.8 * Math.sin(TAU * 2 * y / L), c2 = 20 + 1.2 * Math.sin(TAU * y / L + 3.2), b = Math.max(1 - smooth(1.2, 6, Math.abs(wr(x - c))), 0.55 * (1 - smooth(0.6, 3.4, Math.abs(wr(x - c2))))); return lerp(0.46, 1.3, b); };
    let P = [], grid = Array.from({ length: B * B }, () => []); const at = v => ((Math.floor(v / cell) % B) + B) % B, near = (x, y, R, fn) => { const n = Math.ceil(R / cell), gx = at(x), gy = at(y); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of grid[((gy + b + B) % B) * B + (gx + a + B) % B]) fn(i); };
    const D = (p, x, y) => { const dx = wr(x - p[0]), dy = wr(y - p[1]) * EY; return Math.sqrt(dx * dx + dy * dy) / p[2]; };
    for (let n = 0; n < 15000; n++) { const x = L * rnd(n, 1), y = L * rnd(n, 2), z = size(x, y); let ok = true; near(x, y, 1.6, i => { if (ok && D(P[i], x, y) * P[i][2] < 0.8 * (z + P[i][2]) / 2) ok = false; }); if (ok) { grid[at(y) * B + at(x)].push(P.length); P.push([x, y, z]); } }
    const G = 144; for (let it = 0; it < 4; it++) { const A = P.map(() => [0, 0, 0]); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + 0.5) / G * L, y = (j + 0.5) / G * L; let b = 9, w = -1; near(x, y, 1.5, n => { const d = D(P[n], x, y); if (d < b) { b = d; w = n; } }); if (w >= 0) { const a = A[w]; a[0] += wr(x - P[w][0]); a[1] += wr(y - P[w][1]); a[2]++; } }
      P = P.map((p, n) => { const a = A[n]; return a[2] < 3 ? p : [(p[0] + a[0] / a[2] + L) % L, (p[1] + a[1] / a[2] + L) % L, p[2]]; }); grid = Array.from({ length: B * B }, () => []); P.forEach((p, n) => grid[at(p[1]) * B + at(p[0])].push(n)); }
    const S = 512, g = new Float32Array(S * S), id = new Float32Array(S * S), z = new Float32Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + 0.5) / S * L, y = (j + 0.5) / S * L; let a = 9, b = 9, c = 9, w = 0; near(x, y, Math.min(1.7, 0.45 + 0.95 * size(x, y)), n => { const d = D(P[n], x, y); if (d < a) { c = b; b = a; a = d; w = n; } else if (d < b) { c = b; b = d; } else if (d < c) c = d; });
      const u = b - a, v = c - a, k = 0.16, q = j * S + i; g[q] = Math.max(0, -k * Math.log(Math.exp(-u / k) + Math.exp(-v / k)) + k * 0.25) * P[w][2] / 2; id[q] = rnd(w, 7); z[q] = P[w][2]; }
    return SKN = { S, g, id, z }; };
  const skinPx = (x, y) => { const K = SF.snakeSkin(), w = v => Math.floor((v - Math.floor(v)) * K.S) % K.S; return w(y) * K.S + w(x); };
  // Weave or knit structure as a brightness factor at pixel (i, j) of an S × S tile; all periods divide S.
  function weaveAt(weave, i, j, S) {
    const h = (a, b, k = 0) => hash2(a, b, 3, k);
    switch (weave) {
      case 'twill': { const d = (i + j) & 7, t = (i - j) & 7; return (d < 2 ? 1.45 : d < 4 ? 0.98 : 0.86) * (0.95 + 0.1 * h(i >> 1, j >> 5)) * (t === 0 ? 0.95 : 1); }
      case 'finetwill': { const d = (2 * i + j) & 3; return d < 1 ? 1.1 : d < 2 ? 1 : 0.93; }
      case 'plain': return ((i ^ j) & 1 ? 1.035 : 0.965) * ((j & 3) === 0 ? 0.97 : 1);
      case 'basket': return (((i >> 1) ^ (j >> 1)) & 1) ? 1.22 : 0.9;
      case 'slub': return ((i ^ j) & 1 ? 1.05 : 0.95) * (0.93 + 0.12 * h(i >> 6, j, 1)) * (0.95 + 0.1 * h(i, j >> 6, 2));
      case 'suede': { const x = i / S, y = j / S; return 0.95 + 0.05 * Math.sin(TAU * (2 * x + y) + 2.2 * Math.sin(TAU * (x - 2 * y))) * Math.sin(TAU * (3 * y - x) + 1.5 * Math.sin(TAU * 2 * x)) + 0.1 * (h(i, j) - 0.5) + 0.07 * (h(i >> 1, j >> 2, 1) - 0.5); }   // cloudy where the nap has been stroked, on a fine grain
      case 'brushed': return 0.94 + 0.12 * h(i, j) * (0.6 + 0.4 * h(i >> 2, j >> 2, 1));
      case 'satin': return 0.97 + 0.06 * h(i >> 4, j, 1) + (((i * 3 + j) % 8) === 0 ? -0.04 : 0);
      case 'crepe': return 0.93 + 0.14 * h(i, j) * h(i >> 1, j >> 1, 2);
      case 'jersey': { const u = i & 7, v = j & 7, a = Math.abs(u - 3.5) / 3.5; return 0.9 + 0.2 * Math.abs(((v / 8 + a * 0.5) % 1) - 0.5); }
      case 'sequin': { const N = 40, r = j * N / S, row = Math.floor(r), c = i * N / S + (row & 1) * 0.5, cx = Math.floor(c), d = Math.hypot(c - cx - 0.5, r - row - 0.5) * 2; return d < 0.94 ? 0.7 + 0.75 * h(cx % N, row, 9) : 0.42; }
      case 'sequinrows': { const N = 40, u = i * N / S, cx = Math.floor(u), fx = u - cx - 0.5, v = j * 64 / S + (cx & 1) * 0.5, r = Math.floor(v) % 64, fy = v - Math.floor(v), on = smooth(1.04, 0.86, Math.hypot(fx / 0.47, (fy - 0.5) / 0.6)), p = h(cx, r, 9); return lerp(0.64, 0.84 + 0.42 * p * p, on); }   // upright rows of small overlapping discs, bare mesh between
      case 'rib': { const u = (i * 36 / S) % 1; return 0.78 + 0.3 * smooth(0, 0.3, u) * smooth(1, 0.55, u) + 0.04 * (((j * 96 / S + Math.abs(u - 0.4) * 2) % 1) - 0.5); }
      case 'finerib': { const u = (i * 96 / S) % 1; return 0.93 + 0.1 * Math.sin(Math.PI * u); }
      case 'stockinette': { const u = i * 30 / S, f = u - Math.floor(u), v = j * 40 / S + Math.abs(f - 0.5) * 1.5; return 0.84 + 0.14 * Math.pow(Math.abs(Math.sin(TAU * f)), 0.6) + 0.1 * Math.cos(TAU * v); }   /* columns of Vs */
      case 'cable': { const u = i * 20 / S, c = Math.floor(u), f = u - c, r = c & 1 ? Math.abs(Math.sin(Math.PI * 3 * f)) : smooth(0.2, 0.06, Math.abs(f - 0.5 - 0.2 * Math.sin(TAU * 16 * j / S + c * 1.7))); return 0.93 + 0.08 * r; }
      case 'crochet': return 0.98 + 0.04 * Math.sin(TAU * 64 * j / S) * Math.sin(TAU * 64 * i / S);
      case 'crinkle': return 0.97 + 0.07 * Math.sin(TAU * 32 * i / S) * Math.sin(TAU * 32 * j / S);
      case 'chain': { const fx = Math.abs((i * 48 / S) % 1 - 0.5) * 2, fy = Math.abs((j * 48 / S) % 1 - 0.5) * 2; return 1.12 - 0.5 * smooth(0.6, 1, Math.max(fx, fy)); }
      case 'rings': { const [d, n] = ringAt(i / S, j / S); return 0.62 + 0.5 * (1 - d) + 0.12 * n; }
      case 'quilt': { const v = j / S * 5, d = Math.abs(v - Math.floor(v) - 0.5) * 2; return 1.06 - 0.3 * smooth(0.88, 1, d) - 0.06 * d; }
      case 'leather': return 0.93 + 0.14 * h(i >> 1, j >> 1, 7) * h(i >> 3, j >> 2, 8);
      /* nappa: almost even, with only a faint cloudiness where the dye took differently */
      case 'nappa': { const x = i / S, y = j / S; return 0.96 + 0.035 * Math.sin(TAU * (x + 2 * y) + 2 * Math.sin(TAU * (2 * x - y))) + 0.025 * Math.sin(TAU * (3 * x + y) + 1.3) + 0.02 * (h(i >> 1, j >> 1, 7) - 0.5); }
      case 'scales': { const K = SF.snakeSkin(), q = skinPx(i / S, j / S); return lerp(0.3, 0.94 + 0.22 * K.id[q], smooth(0.012, 0.06, K.g[q])); }
      // crocodile: dark grooves round every scale; the tops are rubbed paler where the glaze has worn, each scale differently
      case 'croc': { const x = i / S, y = j / S, [d, k] = SF.crocAt(x, y), worn = smooth(0.25, 0.75, 0.5 + 0.28 * Math.sin(TAU * (5 * x + 2 * y) + 6 * k) + 0.22 * Math.sin(TAU * (3 * y - 4 * x) + 4 * k)) * (1 - smooth(0.55, 0.92, d)); const blotch = 0.5 + 0.3 * Math.sin(TAU * (x + 2 * y) + 2 * Math.sin(TAU * (2 * x - y))) + 0.2 * Math.sin(TAU * (3 * x + y) + 1.3); return (0.94 + 0.14 * (k - 0.5) + 0.3 * worn * (0.55 + 0.6 * blotch) + 0.1 * (blotch - 0.5) + 0.05 * (h(i, j, 33) - 0.5)) * (1 - 0.36 * smooth(0.86, 1, d)); }   /* the emboss is shallow: the scales read mostly by colour, dark in the grooves and rubbed pale in patches on the tops */
      case 'crackfoil': { const v = 0.5 * h(i >> 1, j >> 1, 21) + 0.3 * h(i, j, 22) + 0.3 * h(i >> 2, j >> 1, 23); return v < 0.5 ? 0.12 : 0.8 + 0.32 * h(i >> 1, j, 24); }   /* specks of foil on a dark ground */
      case 'dotfoil': return 0.84 + 0.3 * h(i >> 1, j >> 1, 9) * (0.6 + 0.4 * h(i, j, 10));   /* fine dots, each throwing back a little more or less light */
      case 'foil': return 0.985 + 0.03 * h(i >> 3, j >> 1, 5);
      case 'finescales': return 1;
      case 'softtulle': return 0.97 + 0.04 * h(i >> 1, j, 41) + 0.02 * ((i ^ j) & 1);
      case 'voile': return 0.95 + 0.05 * h(i >> 2, j, 31) + 0.05 * h(i, j >> 2, 32) + 0.12 * Math.pow(h(i, j, 33), 8);
      case 'tricot': return 0.97 + 0.05 * ((i & 3) === 0 ? -1 : 0.3) + 0.02 * ((j & 1) ? 1 : -1);
    }
    return 1;
  }
  // RGBA tile, row 0 at the top. Grain (warp) runs along y.
  // Ring mesh: rows of rings, every other row moved half a ring along, each ring reaching into its neighbours. Gives how far the point
  // is from the middle of the nearest wire (1 is its edge) and which ring it is of.
  const RINGS = 56, ringAt = SF.ringAt = (x, y) => { const v = y * RINGS, r0 = Math.round(v); let best = 9, id = 0; for (let r = r0 - 1; r <= r0 + 1; r++) { const u = x * RINGS + (((r % 2) + 2) % 2) * 0.5, c0 = Math.round(u); for (let c = c0 - 1; c <= c0 + 1; c++) { const d = Math.abs(Math.hypot((u - c) * 1.0, (v - r) * 0.86) - 0.47) / 0.16; if (d < best) { best = d; id = (c * 7 + r * 13) & 3; } } } return [best, id / 3]; };
  SF.fabricTile = function (clothId, printId, colour, S = 512) {
    const cloth = SF.CLOTHS[clothId] || SF.CLOTHS.poplin, g = SF.hexRgb(colour), out = new Uint8ClampedArray(S * S * 4);
    const ox = clothId === 'oxford', sym = !!(SF.PRINTS[printId] || {}).mirror, row = [];   // mirror: a picture that is the same on both sides of the middle is drawn once
    // soft: a print with no fine detail is drawn at half the size and spread out; the weave over it is still full size
    const half = (SF.PRINTS[printId] || {}).soft && S >= 512, M = S >> 1, H = half ? new Float32Array(M * M * 3) : null; if (half) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const c = printAt(printId, (i + 0.25) / M, (j + 0.25) / M, g), k = 3 * (j * M + i); H[k] = c[0]; H[k + 1] = c[1]; H[k + 2] = c[2]; }
    const halfAt = (i, j) => { const a = i >> 1, b = j >> 1, a1 = (a + 1) % M, b1 = (b + 1) % M, u = (i & 1) * 0.5, v = (j & 1) * 0.5, p = 3 * (b * M + a), q = 3 * (b * M + a1), r = 3 * (b1 * M + a), t = 3 * (b1 * M + a1), f = n => lerp(lerp(H[p + n], H[q + n], u), lerp(H[r + n], H[t + n], u), v); return [f(0), f(1), f(2)]; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let c = printId === 'solid' ? g : sym && i > S / 2 ? row[S - i] : half ? halfAt(i, j) : printAt(printId, i / S, j / S, g); if (sym) row[i] = c;
      let w = weaveAt(cloth.weave, i, j, S);
      if (ox && w > 1) c = mix(c, [250, 250, 250], 0.45);
      if (c.raised) w = lerp(w, 1, c.raised);
      const k = 4 * (j * S + i);
      let a = c.length > 3 ? clamp(c[3], 0, 1) : 1; if (cloth.weave === 'rings') a *= 1 - smooth(0.75, 1.25, ringAt(i / S, j / S)[0]);
      if (a < 1) c = a > 0.02 ? [(c[0] - (1 - a) * SKIN[0]) / a, (c[1] - (1 - a) * SKIN[1]) / a, (c[2] - (1 - a) * SKIN[2]) / a] : g;   // the cloth's own colour at a hole's edge, with the stand-in for skin taken out again
      out[k] = c[0] * w; out[k + 1] = c[1] * w; out[k + 2] = c[2] * w; out[k + 3] = Math.round(255 * a);
    }
    return out;
  };
  SF.printGround = (printId, colour) => SF.PRINTS[printId].ground || colour;
})();
