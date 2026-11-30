// ---- p4_stitch.js : machines, stitch thread paths, seam cross-sections (pure logic) ----
(function () {
  const TEACH = {
    needle: '#ff6b35', needle2: '#ffc93c', bobbin: '#4aa8ff',
    looper: '#2ee6c8', looper2: '#7f8cff', upperLooper: '#c77dff', lowerLooper: '#62d84e',
  };
  SF.TEACH_COLOURS = TEACH;

  // Shared schematic timing (fractions of one machine cycle). The view uses the same numbers.
  SF.TIMING = { enter: 0.05, bdc: 0.25, loop: 0.22, catch: 0.33, exit: 0.45, tighten: 0.58, feed0: 0.74, feed1: 0.95 };

  const P_HOOK = [
    { at: 0.00, text: 'The needle pierces the plies and carries the needle thread down through the cloth.' },
    { at: 0.22, text: 'At the bottom the needle rises a little. The thread cannot follow, so it bulges into a loop beside the eye.' },
    { at: 0.33, text: 'The point of the rotary hook passes just behind the needle and catches the loop.' },
    { at: 0.40, text: 'The hook carries the loop right round the bobbin case, so it encloses the bobbin thread.' },
    { at: 0.58, text: 'The take-up lever rises, pulls the loop back up and tightens the knot into the middle of the plies.' },
    { at: 0.74, text: 'With the needle clear, the feed dogs rise, move the cloth on one stitch length, drop and return.' },
  ];
  const P_CHAIN2 = [
    { at: 0.00, text: 'The needles pierce the plies, passing through the triangle of looper thread left by the last stitch.' },
    { at: 0.22, text: 'The needles rise a little and each needle thread bulges into a loop under the plate.' },
    { at: 0.33, text: 'The looper, carrying its own thread, slides through the needle loops.' },
    { at: 0.45, text: 'The needles leave the cloth. Their loops stay hooked round the looper blade.' },
    { at: 0.58, text: 'The take-up tightens the last stitch: needle loops are locked by looper thread underneath.' },
    { at: 0.74, text: 'The feed dogs move the cloth on one stitch; the looper holds its thread open for the next descent.' },
  ];
  const P_OVER = [
    { at: 0.00, text: 'The needle pierces the plies, passing through the upper looper loop lying on top of the cloth. Both loopers then draw back.' },
    { at: 0.22, text: 'The needle rises a little and its thread bulges into a loop under the plate.' },
    { at: 0.33, text: 'The lower looper swings from the left through the needle loop, carrying its thread out towards the edge.' },
    { at: 0.45, text: 'The upper looper rises past the cloth edge, passing through the lower looper thread.' },
    { at: 0.58, text: 'The upper looper carries its thread over the top of the cloth to the needle line.' },
    { at: 0.74, text: 'The feed dogs advance the cloth while the moving knife trims the raw edge ahead of the needle. The two looper threads are left wrapped round the edge.' },
  ];

  SF.MACHINES = {
    lock: { name: 'Single-needle lockstitch', stitch: '301', family: 'hook', needles: 1, threads: 2,
      blurb: 'The factory workhorse. A needle thread from above and a bobbin thread from below lock together in the middle of the cloth. Neat and flat, but it does not stretch.',
      phases: P_HOOK },
    zigzag: { name: 'Zigzag lockstitch', stitch: '304', family: 'hook', needles: 1, threads: 2,
      blurb: 'A lockstitch machine whose needle bar swings from side to side between stitches. The zigzag can stretch with the cloth, so it is used to attach elastic.',
      phases: [
        { at: 0.00, text: 'The needle bar has swung to one side; the needle pierces the cloth there.' },
        P_HOOK[1], P_HOOK[2], P_HOOK[3], P_HOOK[4],
        { at: 0.74, text: 'The feed dogs move the cloth on and the needle bar swings across to the other side for the next stitch.' },
      ] },
    bartack: { name: 'Bartacker', stitch: '304', family: 'hook', needles: 1, threads: 2,
      blurb: 'Sews a short, dense bar of zigzag lockstitches to reinforce a stress point, then stops by itself. A clamp moves the work; there are no feed dogs.',
      phases: [
        { at: 0.00, text: 'The work is held in a clamp. The needle pierces the plies at the next point of the bar.' },
        P_HOOK[1], P_HOOK[2], P_HOOK[3], P_HOOK[4],
        { at: 0.74, text: 'The clamp shifts the work a short step across and along the bar. After about 28 stitches the machine stops and trims.' },
      ] },
    buttonhole: { name: 'Buttonhole machine', stitch: '304', family: 'hook', needles: 1, threads: 2,
      blurb: 'Sews two close zigzag beads either side of a slot with a bar at each end, then a knife drops and cuts the slot between the beads.',
      phases: [
        { at: 0.00, text: 'The clamp holds the placket. The needle pierces the cloth on one side of the bead.' },
        P_HOOK[1], P_HOOK[2], P_HOOK[3], P_HOOK[4],
        { at: 0.74, text: 'The clamp moves the work on round the slot: up one bead, a bar across, back down the other bead, a bar. Then the knife cuts the slot.' },
      ] },
    buttonsew: { name: 'Button sewer', stitch: '101', family: 'looper', needles: 1, threads: 1,
      blurb: 'One thread and no bobbin. Each loop is pulled through the one before, forming a chain under the cloth. A clamp shifts the button so the needle drops into each hole in turn.',
      phases: [
        { at: 0.00, text: 'The needle drops through a hole in the button and through the loop held open under the plate.' },
        { at: 0.22, text: 'The needle rises a little and the thread bulges into a new loop.' },
        { at: 0.33, text: 'The looper hook catches the new loop.' },
        { at: 0.45, text: 'The needle leaves the button. The looper spreads the loop and holds it open.' },
        { at: 0.58, text: 'The take-up tightens the previous loop round the new one: a single-thread chain.' },
        { at: 0.74, text: 'The clamp shifts the button so the next hole is under the needle.' },
      ] },
    felled: { name: 'Twin-needle feed-off-the-arm chainstitch', stitch: '2×401', family: 'looper', needles: 2, threads: 4,
      blurb: 'The jeans seam machine. A folder rolls the two edges into an interlocked lap-felled fold and two rows of chainstitch sew through all four layers on a narrow arm.',
      phases: [
        { at: 0.00, text: 'The folder has turned both edges into the interlocked fold. Two needles pierce all four layers.' },
        P_CHAIN2[1],
        { at: 0.33, text: 'Two loopers, each carrying its own thread, slide through the two needle loops.' },
        P_CHAIN2[3], P_CHAIN2[4],
        { at: 0.74, text: 'The feed moves the seam on along the arm; each looper holds its thread open for the next descent.' },
      ] },
    overlock3: { name: 'Three-thread overlock', stitch: '504', family: 'overlock', needles: 1, threads: 3,
      blurb: 'One needle and two loopers wrap thread round the cut edge while a knife trims it. It stretches, so it joins and neatens knits and swimwear in one pass.',
      phases: P_OVER },
    overlock4: { name: 'Four-thread overlock', stitch: '514', family: 'overlock', needles: 2, threads: 4,
      blurb: 'An overlock with a second needle. The extra row makes the seam stronger while keeping the stretch.',
      phases: [
        { at: 0.00, text: 'Both needles pierce the plies; the left one passes through the upper looper loop on top of the cloth.' },
        { at: 0.22, text: 'The needles rise a little and each thread bulges into a loop under the plate.' },
        { at: 0.33, text: 'The lower looper swings from the left through both needle loops, carrying its thread out towards the edge.' },
        P_OVER[3], P_OVER[4], P_OVER[5],
      ] },
    safety5: { name: 'Five-thread safety stitch', stitch: '516', family: 'overlock', needles: 2, threads: 5,
      blurb: 'Two stitches in one pass: a two-thread chainstitch row that holds the seam, and a three-thread overedge that neatens the raw edge beside it.',
      phases: [
        { at: 0.00, text: 'Two needles pierce the plies: the left sews the chainstitch row, the right sews the overedge.' },
        { at: 0.22, text: 'The needles rise a little and each thread bulges into a loop under the plate.' },
        { at: 0.33, text: 'The chain looper passes through the left needle loop; the lower looper swings through the right one.' },
        P_OVER[3], P_OVER[4], P_OVER[5],
      ] },
    cover: { name: 'Coverstitch', stitch: '406', family: 'looper', needles: 2, threads: 3,
      blurb: 'Two needles sew parallel rows on top while one looper thread swings between them underneath, covering the raw edge of a hem. It stretches with knit cloth.',
      phases: [
        P_CHAIN2[0], P_CHAIN2[1],
        { at: 0.33, text: 'The looper travels from right to left through both needle loops, carrying its thread across.' },
        P_CHAIN2[3],
        { at: 0.58, text: 'The take-up tightens: the looper thread now zigzags between the two rows on the underside.' },
        P_CHAIN2[5],
      ] },
  };

  // Needle positions across the seam (mm), cloth edge for overedge classes, zigzag width.
  SF.machineGeom = function (id) {
    switch (id) {
      case 'zigzag': return { needles: [0], edge: null, swing: 3.0 };
      case 'bartack': return { needles: [0], edge: null, pattern: true };
      case 'buttonhole': return { needles: [0], edge: null, pattern: true };
      case 'buttonsew': return { needles: [0], edge: null, pattern: true };
      case 'felled': return { needles: [0, 5], edge: null };
      case 'overlock3': return { needles: [0], edge: 4 };
      case 'overlock4': return { needles: [0, 2], edge: 5 };
      case 'safety5': return { needles: [0, 3], edge: 7 };
      case 'cover': return { needles: [0, 4], edge: null };
      default: return { needles: [0], edge: null };
    }
  };

  function O(opts) {
    const o = Object.assign({ stitchLen: 2.5, t: 0.6, r: 0.3 }, opts || {});
    o.top = o.t + o.r; o.b = -(o.t + o.r);
    o.zin = -(o.t + 2.0 * o.r); o.zb = -(o.t + 3.8 * o.r); o.zlow = -(o.t + 5.4 * o.r);
    return o;
  }
  const dir2 = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, l]; };

  // Needle thread from the bottom of its loop at hole a to the bottom of its loop at hole b.
  // split 'x': loop legs are separated along the sewing direction; 'y': across it.
  function needleSeg(a, b, o, zBottom, split, lift) {
    const [ux, uy] = dir2(a, b), e = split === 'y' ? 0.1 : 0.22;
    const sx = split === 'y' ? -uy * e : ux * e, sy = split === 'y' ? ux * e : uy * e;
    const za = (a[2] === undefined ? o.top : a[2]) + (lift || 0), zb = (b[2] === undefined ? o.top : b[2]) + (lift || 0);
    const run = 0.5;
    return [
      [a[0], a[1], zBottom],
      [a[0] + sx * 0.9, a[1] + sy * 0.9, zBottom * 0.4],
      [a[0] + sx, a[1] + sy, za - 0.25],
      [a[0] + sx + ux * run, a[1] + sy + uy * run, za],
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (za + zb) / 2],
      [b[0] - sx - ux * run, b[1] - sy - uy * run, zb],
      [b[0] - sx, b[1] - sy, zb - 0.25],
      [b[0] - sx * 0.9, b[1] - sy * 0.9, zBottom * 0.4],
      [b[0], b[1], zBottom],
    ];
  }
  // Bobbin thread: mirror image underneath, loop legs separated across the sewing direction.
  function bobbinSeg(a, b, o, zTop) {
    const [ux, uy] = dir2(a, b), e = 0.22, px = -uy * e, py = ux * e, run = 0.5;
    return [
      [a[0], a[1], zTop],
      [a[0] + px * 0.9, a[1] + py * 0.9, zTop * 0.4],
      [a[0] + px, a[1] + py, o.b + 0.25],
      [a[0] + px + ux * run, a[1] + py + uy * run, o.b],
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o.b],
      [b[0] - px - ux * run, b[1] - py - uy * run, o.b],
      [b[0] - px, b[1] - py, o.b + 0.25],
      [b[0] - px * 0.9, b[1] - py * 0.9, zTop * 0.4],
      [b[0], b[1], zTop],
    ];
  }
  // Lockstitch through a list of holes [[x,y],…]: one {needle,bobbin} pair of point lists per stitch.
  SF.lockSegments = function (holes, opts) {
    const o = O(opts), d = Math.min(0.2, o.t * 0.4), out = [];
    for (let k = 0; k + 1 < holes.length; k++)
      out.push({ needle: needleSeg(holes[k], holes[k + 1], o, -d, 'x'), bobbin: bobbinSeg(holes[k], holes[k + 1], o, d) });
    return out;
  };
  // Single-thread chainstitch (101) through holes [[x,y,zTop?],…]: one point list per stitch.
  // Segment k = top stitch k→k+1, down at k+1, loop along the underside to hole k+2 and back.
  SF.chain101Segments = function (holes, opts) {
    const o = O(opts), e = 0.2, s = 0.5, a = 0.45, out = [];
    for (let k = 0; k + 2 < holes.length; k++) {
      const h0 = holes[k], h1 = holes[k + 1], h2 = holes[k + 2];
      const [ux, uy] = dir2(h0, h1), px = -uy, py = ux;
      const [vx, vy, len] = dir2(h1, h2), qx = -vy, qy = vx;
      const z0 = h0[2] === undefined ? o.top : h0[2], z1 = h1[2] === undefined ? o.top : h1[2];
      const zd = o.b - 2 * o.r, zm = o.b - o.r;
      const U = (f, side, z) => [h1[0] + vx * len * f + qx * side, h1[1] + vy * len * f + qy * side, z];
      out.push([
        [h0[0] - px * e, h0[1] - py * e, z0],
        [h0[0] - px * e + ux * 0.4, h0[1] - py * e + uy * 0.4, z0 + 0.05],
        [h1[0] + px * e - ux * 0.4, h1[1] + py * e - uy * 0.4, z1 + 0.05],
        [h1[0] + px * e, h1[1] + py * e, z1 - 0.2],
        [h1[0] + px * e, h1[1] + py * e, o.b + 0.2],
        U(0.22, e + 0.05, zd), U(0.6, s, zm), U(1, s, o.b),
        [h2[0] + vx * a + qx * s * 0.75, h2[1] + vy * a + qy * s * 0.75, o.b],
        [h2[0] + vx * a * 1.5, h2[1] + vy * a * 1.5, o.b],
        [h2[0] + vx * a - qx * s * 0.75, h2[1] + vy * a - qy * s * 0.75, o.b],
        U(1, -s, o.b), U(0.6, -s, zm), U(0.22, -e - 0.05, zd),
        [h1[0] - qx * e, h1[1] - qy * e, o.b + 0.2],
        [h1[0] - qx * e, h1[1] - qy * e, z1 - 0.2],
        [h1[0] - qx * e, h1[1] - qy * e, z1],
      ]);
    }
    return out;
  };

  // 401 looper thread for a row at y0 (starts inside the needle loop at x=0, ends inside the one at x=L).
  function looper401(y0, o) {
    const L = o.stitchLen, s = 0.55, a = 0.5, mid = (o.zin + o.zlow) / 2;
    return [
      [0, y0, o.zin], [0.3 * L, y0 + s, (o.zin + o.b) / 2], [L - 0.3, y0 + s, o.b],
      [L + a, y0 + s * 0.7, o.b], [L + a * 1.4, y0, o.b], [L + a, y0 - s * 0.7, o.b],
      [L - 0.3, y0 - s, o.b], [0.4 * L, y0 - s, o.b], [0.35, y0 - 0.3, o.zin],
      [-0.3, y0 - 0.08, o.zin], [-0.45, y0, mid], [-0.15, y0 + 0.05, o.zlow],
      [0.5 * L, y0, o.zlow], [L - 0.5, y0, (o.zin + o.zlow) / 2], [L, y0, o.zin],
    ];
  }
  // 504-type overedge looper threads: needle line y0 (plus optional second needle y2), edge at yE.
  function lowerLooper504(y0, yE, o, y2) {
    const L = o.stitchLen, d = 0.5, g = 0.35, m = 0.5 * L, hi = o.top + 1.8 * o.r;
    const p = [[0, y0, o.zin], [0, y0 + 0.5, o.zin]];
    if (y2 !== undefined) p.push([0, y2, o.zin], [0.02, y2 + 0.5, o.zin]);
    p.push([m - d, yE - 0.5, o.b], [m - d, yE + g, o.b * 0.3], [m - d, yE + g * 0.6, o.top * 0.9],
      [m - d, yE - 0.45, hi], [m, yE - 0.6, hi], [m + d, yE - 0.45, hi],
      [m + d, yE + g * 0.6, o.top * 0.9], [m + d, yE + g, o.b * 0.3], [m + d, yE - 0.5, o.b]);
    if (y2 !== undefined) p.push([0.3, y2 + 0.6, o.zin], [0.1, y2, o.zin]);
    p.push([0.12, y0 + 0.6, o.zin], [0.04, y0, o.zin], [0.02, y0 - 0.45, (o.zin + o.zlow) / 2],
      [0.3, y0 - 0.5, o.zlow], [0.6 * L, y0 - 0.55, o.zlow], [L - 0.05, y0 - 0.5, o.zin], [L, y0, o.zin]);
    return p;
  }
  function upperLooper504(y0, yE, o) {
    const L = o.stitchLen, m = 0.5 * L, zt = o.top * 0.5, ey = yE + 0.25;
    return [
      [0, ey, zt], [m - 0.3, ey, zt], [m - 0.12, yE - 0.5, o.top],
      [L - 0.55, y0 + 0.5, o.top], [L - 0.55, y0 - 0.3, o.top], [L, y0 - 0.6, o.top], [L + 0.5, y0 - 0.3, o.top],
      [L + 0.45, y0 + 0.45, o.top], [m + 0.2, yE - 0.5, o.top], [m + 0.3, ey, zt], [L, ey, zt],
    ];
  }
  function looper406(yL, yR, o) {
    const L = o.stitchLen, G = yR - yL;
    return [
      [0, yR + 0.5, o.zin], [0, yR, o.zin], [0, yL + G / 2, o.zin], [0, yL, o.zin], [0.03, yL - 0.5, o.zin],
      [0.4 * L, yL - 0.6, o.b], [L - 0.2, yL - 0.6, o.b], [L + 0.5, yL - 0.35, o.b], [L + 0.5, yL + 0.4, o.b],
      [0.55 * L, yL + G * 0.55, o.b], [0.3 * L, yR + 0.45, o.b], [0.5 * L, yR + 0.85, o.b],
      [0.8 * L, yR + 0.8, (o.b + o.zin) / 2], [L, yR + 0.5, o.zin],
    ];
  }

  const T = (role, points) => ({ role, teach: TEACH[role], points });

  // One repeat split into machine cycles: array (one entry per cycle) of thread lists.
  SF.stitchSegments = function (id, opts) {
    const o = O(opts), L = o.stitchLen, g = SF.machineGeom(id);
    const nd = (y, lift) => needleSeg([0, y], [L, y], o, o.zb, 'x', lift);
    const ndy = (y) => needleSeg([0, y], [L, y], o, o.zb, 'y');
    const edge = o.edge !== undefined && o.edge !== null ? o.edge : g.edge;
    switch (id) {
      case 'lock': { const s = SF.lockSegments([[0, 0], [L, 0]], o)[0]; return [[T('needle', s.needle), T('bobbin', s.bobbin)]]; }
      case 'zigzag': case 'bartack': case 'buttonhole': {
        const w = (id === 'zigzag' ? g.swing : 1.4) / 2, h = L / 2;
        const s = SF.lockSegments([[0, -w], [h, w], [L, -w]], o);
        return s.map(x => [T('needle', x.needle), T('bobbin', x.bobbin)]);
      }
      case 'buttonsew': return [[T('needle', SF.chain101Segments([[0, 0], [L, 0], [2 * L, 0]], o)[0])]];
      case 'felled': return [[T('needle', ndy(g.needles[0])), T('needle2', ndy(g.needles[1])),
        T('looper', looper401(g.needles[0], o)), T('looper2', looper401(g.needles[1], o))]];
      case 'overlock3': return [[T('needle', nd(0, 1.5 * o.r)), T('upperLooper', upperLooper504(0, edge, o)), T('lowerLooper', lowerLooper504(0, edge, o))]];
      case 'overlock4': return [[T('needle', nd(0, 1.5 * o.r)), T('needle2', nd(g.needles[1], 1.5 * o.r)),
        T('upperLooper', upperLooper504(0, edge, o)), T('lowerLooper', lowerLooper504(0, edge, o, g.needles[1]))]];
      case 'safety5': { const y2 = g.needles[1];
        return [[T('needle', ndy(0)), T('looper', looper401(0, o)), T('needle2', nd(y2, 1.5 * o.r)),
          T('upperLooper', upperLooper504(y2, edge, o)), T('lowerLooper', lowerLooper504(y2, edge, o))]]; }
      case 'cover': return [[T('needle', nd(g.needles[0])), T('needle2', nd(g.needles[1])), T('looper', looper406(g.needles[0], g.needles[1], o))]];
    }
    throw new Error('unknown machine ' + id);
  };

  // One repeat of the formed stitch (x from 0 to L). For 304 one repeat is a full zig and zag (two needle drops).
  SF.stitchThreads = function (id, opts) {
    const segs = SF.stitchSegments(id, opts), out = segs[0].map(t => T(t.role, t.points.slice()));
    for (let i = 1; i < segs.length; i++) segs[i].forEach((t, j) => { out[j].points = out[j].points.concat(t.points.slice(1)); });
    return out;
  };

  // Clamp-machine patterns: hole lists in cloth coordinates (mm).
  SF.patternHoles = function (id, opts) {
    const h = [];
    if (id === 'bartack') { // bar runs across the seam (y), zigzag ±0.7 in x, 28 stitches
      const n = 28, len = 8;
      for (let k = 0; k <= n; k++) h.push([(k % 2 ? 0.7 : -0.7), -len / 2 + len * k / n]);
    } else if (id === 'buttonhole') { // slot along x; left bead up, bar, right bead back, bar
      const len = 12, n = 16, w0 = 0.55, w1 = 2.0;
      for (let k = 0; k < n; k++) h.push([-len / 2 + len * k / n, -(k % 2 ? w1 : w0)]);
      for (let k = 0; k < 6; k++) h.push([len / 2 + 0.25 * k, k % 2 ? w1 : -w1]);
      for (let k = 0; k < n; k++) h.push([len / 2 - len * k / n, (k % 2 ? w1 : w0)]);
      for (let k = 0; k < 7; k++) h.push([-len / 2 - 0.25 * k, k % 2 ? -w1 : w1]);
    } else if (id === 'buttonsew') { // 4-hole button: 8 stitches across one pair of holes, then the other pair
      const d = 1.5, zt = (opts && opts.buttonTop) || 2.6;
      for (let k = 0; k < 8; k++) h.push([-d, k % 2 ? d : -d, zt]);
      for (let k = 0; k < 9; k++) h.push([d, k % 2 ? d : -d, zt]);
    }
    return h;
  };

  // Seam types: name, description, ply cross-section. Plies are centre-lines in (y,z), th = thickness (mm).
  const W = 90;
  SF.SEAMS = {
    superimposed: { name: 'Superimposed seam', desc: 'Two plies laid face to face and sewn a seam allowance in from the edge.' },
    felled: { name: 'Lap-felled seam', desc: 'Both edges folded and hooked into each other, sewn through four layers with two rows.' },
    hem: { name: 'Hem', desc: 'The edge of one ply folded under and sewn down.' },
    elastic: { name: 'Elastic application', desc: 'A strip of elastic sewn to the edge of a ply with a stitch that stretches.' },
    edge: { name: 'Edge finish', desc: 'The raw edge of a single ply wrapped in thread so it cannot fray.' },
    topstitch: { name: 'Topstitch', desc: 'A turned-under edge (pocket, yoke, fly) stitched down flat on to the ply below.' },
    binding: { name: 'Binding', desc: 'A strip wrapped round a raw edge, so that it shows on both sides and shuts the edge in.' },
    zip: { name: 'Zip setting', desc: 'The folded edge of the opening stitched to the zip tape, close beside the teeth.' },
    bartack: { name: 'Bar tack', desc: 'A dense bar of stitches across a belt loop or pocket corner.' },
    buttonhole: { name: 'Buttonhole', desc: 'A slot bound by two zigzag beads and two end bars, cut open afterwards.' },
    button: { name: 'Button', desc: 'A four-hole button chain-stitched to the placket.' },
  };
  SF.seamProfile = function (seamId, machineId) {
    const g = SF.machineGeom(machineId), E = g.edge, th = 0.6;
    const R = E !== null ? E : 7; // right-hand raw edge
    const ply = (pts, mat, thk) => ({ pts, mat, th: thk || th });
    let plies, t, extra = {};
    switch (seamId) {
      case 'felled': {
        const n0 = g.needles[0], n1 = g.needles.length > 1 ? g.needles[1] : n0 + 5, a = n0 - 1.6, b = n1 + 1.6;
        plies = [
          ply([[-W, 0.9], [b, 0.9], [b + 0.35, 0.3], [b, -0.3], [a + 0.8, -0.3]], 'top'),
          ply([[W, -0.9], [a, -0.9], [a - 0.35, -0.3], [a, 0.3], [b - 0.8, 0.3]], 'bottom'),
        ]; t = 1.2; break;
      }
      case 'hem': {
        const fold = E !== null ? E : (g.needles.length > 1 ? g.needles[1] + 5 : 7);
        const raw = g.needles.length > 1 && E === null ? (g.needles[0] + g.needles[1]) / 2 : -2.2;
        plies = [ply([[-W, 0.3], [fold, 0.3], [fold + 0.3, 0], [fold, -0.3], [raw, -0.3]], 'top')]; t = 0.6; break;
      }
      case 'elastic': {
        const e1 = E !== null ? E : 4.5;
        plies = [ply([[-W, -0.45], [e1, -0.45]], 'top'), ply([[e1 - 8, 0.3], [e1 - 0.3, 0.3]], 'elastic', 0.9)]; t = 0.75; break;
      }
      case 'edge': plies = [ply([[-W, 0], [R, 0]], 'top')]; t = 0.3; break;
      case 'topstitch':
        plies = [ply([[W, 0.6], [-2, 0.6], [-2.3, 0.3], [-2, 0], [4, 0]], 'top'), ply([[-W, -0.6], [W, -0.6]], 'bottom')]; t = 0.9; break;
      case 'zip':
        plies = [ply([[-W, 0.6], [1.6, 0.6], [1.9, 0.3], [1.6, 0], [-5, 0]], 'top'), ply([[-7, -0.6], [5.5, -0.6]], 'tape')];
        t = 0.9; extra.teethY = 4.2; break;
      case 'bartack':
        plies = [ply([[-W, -0.6], [W, -0.6]], 'top'), ply([[-5, 0.3], [5, 0.3]], 'bottom', 1.2)]; t = 0.9; break;
      case 'buttonhole': case 'button':
        plies = [ply([[-W, 0.3], [W, 0.3]], 'top'), ply([[-W, -0.3], [W, -0.3]], 'top')]; t = 0.6;
        if (seamId === 'button') extra.button = { radius: 5.5, th: 2.0, holes: 1.5 };
        break;
      default: // superimposed
        plies = [ply([[-W, 0.3], [R, 0.3]], 'top'), ply([[-W, -0.3], [R, -0.3]], 'bottom')]; t = 0.6;
    }
    return Object.assign({ t, plies, edge: E }, extra);
  };
  Object.keys(SF.SEAMS).forEach(k => { SF.SEAMS[k].profile = (machineId) => SF.seamProfile(k, machineId || 'lock'); });
})();
