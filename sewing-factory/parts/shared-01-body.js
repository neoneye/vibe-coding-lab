// ============================================================ test harness
const SewTests = {
  cases: [],
  // test.mjs runs the suite in several processes at once. Each is one share, { k, n }: the k-th of n. A test that walks many
  // garments is added with split = true; every share runs it on its own garments, chosen by mine(). The other tests are dealt
  // out, one share each. only: a list of garments, to try just those.
  share: { k: 0, n: 1 }, only: null,
  mine(i) { return i % this.share.n === this.share.k; },
  garments() { return Object.keys(SF.GARMENTS).filter(id => !this.only || this.only.includes(id)); },
  add(name, fn, split = false) { this.cases.push([name, fn, split]); },
  // runs this share's tests; returns [name, split, error or null, milliseconds] for each
  results() {
    return this.cases.map(([name, fn, split], i) => { if (!split && !this.mine(i)) return null; const t = Date.now(); let err = null; try { fn(); } catch (e) { err = e.message || String(e); } return [name, split, err, Date.now() - t]; }).filter(Boolean);
  },
  run() {
    let pass = 0, fail = 0;
    for (const [name, , err] of this.results()) {
      if (err === null) { pass++; console.log('ok   ' + name); }
      else { fail++; console.log('FAIL ' + name + ': ' + err); }
    }
    console.log(`${pass} passed, ${fail} failed`);
    return fail === 0;
  },
};
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function assertNear(a, b, eps, m) { if (!(Math.abs(a - b) <= eps)) throw new Error(`${m || 'not near'}: ${a} vs ${b} (eps ${eps})`); }
const SF = {};
// ============================================================ part 1: maths and the measured body
// Units are centimetres. y is up, z is the figure's front, +x is the wearer's left.
(() => {
  const PI = Math.PI, TAU = 2 * PI;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  Object.assign(SF, { lerp, clamp, smooth, PI, TAU });

  // Monotone cubic (Fritsch–Carlson) through (xs, ys); xs ascending. No overshoot between keys.
  SF.pchip = function (xs, ys) {
    const n = xs.length, h = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    return x => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
  };

  // -------- measurements
  SF.MEASURES = [
    { key: 'height', label: 'Height', min: 150, max: 275, step: 1 },
    { key: 'chest', label: 'Chest / bust', min: 74, max: 160, step: 1 },
    { key: 'waist', label: 'Waist', min: 52, max: 150, step: 1 },
    { key: 'hip', label: 'Hip', min: 80, max: 165, step: 1 },
    { key: 'shoulder', label: 'Shoulder width', min: 32, max: 70, step: 0.5 },
    { key: 'inseam', label: 'Inside leg', min: 64, max: 150, step: 1 },
    { key: 'arm', label: 'Arm length', min: 50, max: 95, step: 0.5 },
  ];
  // Shape of the bust; the bust girth itself is the "Chest / bust" measurement above.
  SF.BUST = [
    { key: 'bust', label: 'Projection', min: 0, max: 9, step: 0.1, def: 3.6 },
    { key: 'bustDist', label: 'Bust point to bust point', min: 13, max: 26, step: 0.5, def: 17 },
    { key: 'bustHeight', label: 'Bust height (raise or lower)', min: -4, max: 4, step: 0.5, def: 0 },
    { key: 'bustSpread', label: 'Width of each breast', min: 60, max: 150, step: 1, def: 100, unit: '%' },
    { key: 'bustLow', label: 'Fullness below the bust point', min: 3, max: 10, step: 0.5, def: 5 },
    { key: 'bustHigh', label: 'Fullness above the bust point', min: 3, max: 11, step: 0.5, def: 6.5 },
    { key: 'underRatio', label: 'Rib cage just under the bust, as a share of the bust girth', min: 72, max: 95, step: 1, def: 85, unit: '%' },
  ];
  // Seat and legs. The leg girths are shares of the figure's standard proportion, so they scale with the hips.
  SF.LEGS = [
    { key: 'seat', label: 'Buttocks: projection', min: 0, max: 7, step: 0.1, def: 2.6 },
    { key: 'seatLow', label: 'Buttocks: fullness below', min: 3, max: 10, step: 0.5, def: 6 },
    { key: 'gap', label: 'Gap between the thighs, as a share of the hip width', min: 0, max: 24, step: 1, def: 8, unit: '%' },
    { key: 'thigh', label: 'Thigh', min: 70, max: 150, step: 1, def: 100, unit: '%' },
    { key: 'knee', label: 'Knee', min: 70, max: 150, step: 1, def: 100, unit: '%' },
    { key: 'calf', label: 'Calf', min: 70, max: 150, step: 1, def: 100, unit: '%' },
    { key: 'ankle', label: 'Ankle', min: 70, max: 150, step: 1, def: 100, unit: '%' },
  ];
  // The head. All but the ear angle are shares of the mannequin's own sculpt: 100 % is the head as drawn.
  const hd = (key, label, min, max) => ({ key, label, min, max, step: 1, def: 100, unit: '%' });
  SF.HEAD = [
    hd('head', 'Head size', 85, 150),
    hd('hW', 'Skull width', 85, 120), hd('hD', 'Skull depth', 85, 120), hd('hCrown', 'Crown fullness', 0, 200), hd('hNape', 'Skull base height', 0, 150),
    hd('hJaw', 'Jaw narrowing', 0, 200), hd('hChinF', 'Chin forward', 0, 200), hd('hChin', 'Chin size', 0, 250),
    hd('hBrow', 'Brow ridge', 0, 300), hd('hSock', 'Eye socket depth', 0, 160), hd('hEyeD', 'Eye spacing', 75, 130), hd('hCheek', 'Cheekbones', 0, 400),
    hd('hNoseL', 'Nose length', 60, 130), hd('hNoseP', 'Nose projection', 30, 170), hd('hNoseW', 'Nose width', 60, 180),
    hd('hMouthY', 'Mouth, lower on the face', 85, 115), hd('hMouthW', 'Mouth width', 60, 160), hd('hLips', 'Lip fullness', 0, 250),
    hd('hEar', 'Ear size', 50, 160), { key: 'hEarA', label: 'Ear angle from the head', min: 0, max: 60, step: 1, def: 29, unit: '°' },
    hd('hNeck', 'Blend into the neck', 0, 150),
  ];
  // Hair, worn like the shoes: it is not cut or sewn here. A style is a starting point; its sliders and colours can be changed.
  SF.HAIR_STYLES = {
    none: { name: 'Hairless' },
    twotone: { name: 'Two-tone long', len: 38, curl: 3, vol: 25, c1: '#8a6746', c2: '#ead6a8', mix: 'split' },
    curls: { name: 'Black curls', len: 24, curl: 82, vol: 75, c1: '#1a1512', c2: '#40342c', mix: 'one' },
    waves: { name: 'Brown waves', len: 46, curl: 36, vol: 40, c1: '#4b2a17', c2: '#6f4124', mix: 'streaks' },
    slick: { name: 'Blonde slicked-back bun', cut: 'slick', len: 42, curl: 0, vol: 12, c1: '#d0a856', c2: '#f0dc9c', mix: 'streaks' },
  };
  // How the hair is worn. Loose: it hangs from the scalp. Slick: combed flat back from the hairline, with a parting in front, and
  // twisted into a knot low on the back of the head; then Length sets the size of the knot and Volume how far the hair stands off the scalp.
  SF.HAIR_CUTS = { loose: 'Loose', slick: 'Slicked back into a bun' };
  SF.HAIR = [
    { key: 'len', label: 'Length', min: 3, max: 75, step: 1, def: 38 },
    { key: 'curl', label: 'Curl', min: 0, max: 100, step: 1, def: 0, unit: '%' },
    { key: 'vol', label: 'Volume', min: 0, max: 100, step: 1, def: 30, unit: '%' },
  ];
  SF.HAIR_MIX = { one: 'One colour', split: 'Split at the parting', tips: 'Tips', streaks: 'Streaks' };
  // Pose of the full figure. It moves the worn garment but never the cut pieces.
  SF.POSE = [
    { key: 'armOut', label: 'Arms out from the body', min: 3, max: 88, step: 1, def: 17, unit: '°' },
    { key: 'armFwd', label: 'Arms forwards', min: -25, max: 70, step: 1, def: 3, unit: '°' },
    { key: 'elbow', label: 'Elbow bend', min: 0, max: 110, step: 1, def: 0, unit: '°' },
    { key: 'stance', label: 'Feet apart, as a share of the inside leg', min: 0, max: 120, step: 1, def: 0, unit: '%' },
  ];
  // The right side can be posed on its own: the same four settings with an R on the key. A right-side value that is
  // not set follows the left one, which is how a symmetric pose is stored.
  SF.POSE_SIDE = { armOut: ['Left arm out from the body', 'Right arm out from the body'], armFwd: ['Left arm forwards', 'Right arm forwards'], elbow: ['Left elbow bend', 'Right elbow bend'], stance: ['Left foot out, as a share of the inside leg', 'Right foot out, as a share of the inside leg'] };
  SF.POSE_R = SF.POSE.map(d => ({ ...d, key: d.key + 'R', label: SF.POSE_SIDE[d.key][1] }));
  SF.POSES = { Relaxed: { armOut: 17, armFwd: 3, elbow: 0, stance: 0 }, 'Arms down': { armOut: 5, armFwd: 3, elbow: 0, stance: 0 }, 'T-pose': { armOut: 86, armFwd: 0, elbow: 0, stance: 25 }, 'Arms forward': { armOut: 12, armFwd: 55, elbow: 25, stance: 12 }, 'Elbows bent': { armOut: 22, armFwd: 0, elbow: 85, stance: 20 } };
  // Presets. Bust/chest, waist and hip girths of the four figures are rows of the EN 13402-3
  // body-dimension tables (women: drop −16 cm; men: drop −12 cm, which has no hip column, so the men's hip is ours),
  // heights are EN 13402 design heights, and arm lengths are straight, shoulder point to wrist (the standard's, for men 65 and 67, are taped over a bent elbow). Shoulder width, inside
  // leg and the shape sliders are this page's own proportions.
  const shape = (o = {}) => ({ bust: 0, bustDist: 18, bustHeight: 0, bustSpread: 100, bustLow: 5, bustHigh: 6.5, underRatio: 92, seat: 2, seatLow: 6, gap: 8, thigh: 100, knee: 100, calf: 100, ankle: 100, head: 100, ...o });
  SF.FORMS = {
    w: { name: 'Woman M', sex: 'Woman', size: 'Medium', std: 'EN 13402: bust 92', height: 168, chest: 92, waist: 76, hip: 100, shoulder: 38.5, inseam: 78, arm: 58, ...shape({ bust: 3.6, bustDist: 17.5, underRatio: 85, seat: 2.6 }) },
    m: { name: 'Man M', sex: 'Man', size: 'Medium', std: 'EN 13402: chest 100', height: 176, chest: 100, waist: 88, hip: 102, shoulder: 45, inseam: 81, arm: 62, ...shape({ bustDist: 20, underRatio: 95, seat: 1.8 }) },
    wl: { name: 'Woman 3XL', sex: 'Woman', size: 'Large', std: 'EN 13402: bust 140', height: 168, chest: 140, waist: 124, hip: 142, shoulder: 43, inseam: 76, arm: 59, ...shape({ bust: 5.5, bustDist: 22, bustSpread: 125, bustLow: 7.5, underRatio: 90, seat: 3.6, seatLow: 7.5 }) },
    // Figures after well-known people, from published measurements (in cm). `std` says where each set comes from and how much of it is
    // published; what is not published is filled in from the standard figure of that height and marked as such there and in the README.
    arnold: { name: 'Arnold Schwarzenegger', sex: 'Man', size: 'Arnold Schwarzenegger', person: true, std: 'competition-era measurements: height 188, chest 145, waist 86, upper arm 56, thigh 72, calf 51; the rest as supplied', height: 188, chest: 145, waist: 86, hip: 102, shoulder: 60, inseam: 87, arm: 66,
      ...shape({ bustDist: 26, underRatio: 80, seat: 2.2, head: 102 }), backLen: 47, waistKnee: 58, kneeAnkle: 46, neckG: 50, upperArmG: 56, forearmG: 45, wristG: 19, thighG: 72, kneeG: 43, calfG: 51, ankleG: 25, kChest: 0.6, kWaist: 0.8, kHip: 0.75 },
    dabe: { name: 'Jeff Dabe', sex: 'Man', size: 'Jeff Dabe', person: true, std: 'published: height 175, forearm 49 round; hands and the rest of the figure are estimates', height: 175, chest: 106, waist: 94, hip: 103, shoulder: 46.5, inseam: 80, arm: 61.5,
      ...shape({ bustDist: 20, underRatio: 95, seat: 1.8 }), upperArmG: 40, forearmG: 49, wristG: 27, handK: 1.62 },
    wadlow: { name: 'Robert Wadlow', sex: 'Man', size: 'Robert Wadlow', person: true, std: 'the tallest man ever measured: height 272, feet 47 long, arm span 288 (arm length worked out from it), hands 32 long; girths, inside leg and shoulders are estimates scaled from a standard figure', height: 272, chest: 150, waist: 132, hip: 153, shoulder: 67, inseam: 145, arm: 94.5,
      ...shape({ bustDist: 26, underRatio: 95, seat: 1.8, head: 85 }), footLen: 47, handK: 1.1 },
    monroe: { name: 'Marilyn Monroe', sex: 'Woman', size: 'Marilyn Monroe', person: true, std: 'dressmaker\u2019s figures as commonly quoted (unverified): height 166, bust 89, waist 56, hips 89; the rest are estimates', height: 166, chest: 89, waist: 56, hip: 89, shoulder: 37, inseam: 76, arm: 57,
      ...shape({ bust: 4.6, bustDist: 17.5, underRatio: 85, seat: 3 }) },
    currin: { name: 'Maci Currin', sex: 'Woman', size: 'Maci Currin', person: true, std: 'as supplied: height 208, legs 135 and 134 long, measured to the hip; the inside leg here is 116, the longest this figure allows for the height, and girths, shoulders and arm are estimates', height: 208, chest: 94, waist: 74, hip: 102, shoulder: 43, inseam: 116, arm: 70,
      ...shape({ bust: 3, bustDist: 18, underRatio: 86, seat: 2.4, head: 88 }) },
    campbell: { name: 'Naomi Campbell', sex: 'Woman', size: 'Naomi Campbell', person: true, std: 'agency card: height 178, bust 86, waist 64, hips 91; the rest are estimates', height: 178, chest: 86, waist: 64, hip: 91, shoulder: 39, inseam: 86, arm: 61,
      ...shape({ bust: 2.8, bustDist: 17, underRatio: 86, seat: 2.4, thigh: 94, calf: 94 }) },
    ml: { name: 'Man 3XL', sex: 'Man', size: 'Large', std: 'EN 13402: chest 138', height: 184, chest: 138, waist: 126, hip: 134, shoulder: 52, inseam: 82, arm: 64.5, ...shape({ bustDist: 24, underRatio: 96, seat: 2.4 }) },
  };
  // Stylised long-legged figures kept for the tests only (not offered in the page).
  SF.EXTREMES = {
    ag: { name: 'Anime girl', std: 'stylised', height: 160, chest: 84, waist: 56, hip: 86, shoulder: 34, inseam: 86, arm: 56, ...shape({ bust: 4.6, bustDist: 16, bustHeight: 1.5, bustSpread: 90, underRatio: 80, seat: 3, thigh: 92, knee: 88, calf: 86, ankle: 82, head: 128 }) },
    ab: { name: 'Anime boy', std: 'stylised', height: 178, chest: 92, waist: 70, hip: 90, shoulder: 47, inseam: 96, arm: 64, ...shape({ underRatio: 90, seat: 1.6, thigh: 92, knee: 88, calf: 88, ankle: 84, head: 118 }) },
  };

  const E = 0.9;            // superellipse exponent of the torso sections (1 = ellipse, lower = boxier)
  const CAP = 0;            // the torso ends at the crotch line
  const CAPH = 6;           // height over which the underside of the pelvis rounds in to the crotch point

  // Perimeter of a closed contour fn(θ) → [x, z].
  function perimeter(fn, n = 96) {
    let L = 0, p = fn(-PI);
    for (let i = 1; i <= n; i++) { const q = fn(-PI + TAU * i / n); L += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    return L;
  }
  SF.perimeter = perimeter;

  SF.makeBody = function (M0) {
    const M = { ...M0 };
    const H = M.height;
    /* On a very tall figure the pelvis rounds in over a greater height, as everything else on it is larger. Up to 190 cm it is the standard 6 cm. */
    const big = Math.max(1, H / 190), CAPH = 6 * big;
    M.inseam = clamp(M.inseam, 0.41 * H, 0.56 * H);
    const y = {};
    y.crotch = M.inseam; y.neck = 0.86 * H;
    const span = y.neck - y.crotch;
    y.hip = y.crotch + 0.11 * span; y.waist = y.crotch + 0.39 * span; y.bust = y.crotch + 0.6 * span + clamp(M.bustHeight || 0, -4, 4);
    y.under = y.crotch + 0.6 * span - 0.105 * span + Math.min(0, M.bustHeight || 0); y.armpit = y.crotch + 0.7 * span;
    y.shoulder = y.neck - 4.6 * (M.shoulder / 40);
    y.knee = 0.285 * H; y.calf = 0.2 * H; y.ankle = 0.05 * H;
    // A figure taken from a person's own tape measurements may give these directly, where the standard figures derive
    // them from the height: backLen (nape to waist), waistKnee, kneeAnkle, and below the girths and depths of the same kind.
    if (M.backLen) y.waist = clamp(y.neck - M.backLen, y.hip + 6, y.under - 3);
    if (M.waistKnee) y.knee = clamp(y.waist - M.waistKnee, 0.2 * H, y.crotch - 12);
    if (M.kneeAnkle) y.ankle = clamp(y.knee - M.kneeAnkle, 0.03 * H, 0.09 * H);
    if (M.waistKnee || M.kneeAnkle) y.calf = lerp(y.ankle, y.knee, 0.64);
    y.chin = 0.875 * H; y.top = H;
    const neckR = M.neckG ? M.neckG / TAU : (34 + 0.22 * (M.chest - 88)) / TAU * 1.08;
    const bust = M.bust || 0;
    // angle of the bust point round the torso, from the distance between the two points
    const bustTh = Math.asin(clamp((M.bustDist ?? 17) / 2 / (M.chest * 0.159), 0.2, 0.95));
    const bw = 0.36 * (M.bustSpread ?? 100) / 100, bHi = M.bustHigh ?? 6.5, bLo = M.bustLow ?? 5;
    const wrapTh = th => th - TAU * Math.round(th / TAU);   // any angle to (−π, π], so both breasts exist whichever way round the angle is counted
    const bump = (th, yy) => bust <= 0 ? 0 : bust * Math.exp(-Math.pow((Math.abs(wrapTh(th)) - bustTh) / bw, 2)) * Math.exp(-Math.pow((yy - y.bust) / (yy > y.bust ? bHi : bLo), 2));
    // Buttocks: two cheeks on the back at hip level, with the cleft between them. Like the bust, they redistribute
    // the hip girth rather than add to it.
    // Each cheek is fullest a little above the crotch line and runs down on to the back of the thigh, where the
    // legs carry it (legBack); the cleft is the gap between the two legs continued up the back.
    const seatP = M.seat ?? 0, seatY = y.crotch + 3, seatLow = M.seatLow ?? 6;
    const seatV = yy => Math.exp(-Math.pow((yy - seatY) / (yy > seatY ? 9 : seatLow), 2));
    const seat = (th, yy) => seatP <= 0 ? 0 : seatP * Math.exp(-Math.pow((PI - Math.abs(wrapTh(th)) - 0.46) / 0.36, 2)) * seatV(yy);
    const legBack = (psi, yy) => { const sn = -Math.sin(TAU * psi); return seatP <= 0 || sn <= 0 ? 0 : seatP * 0.95 * Math.pow(sn, 1.3) * seatV(yy); };
    // Round the shoulders the section is an ellipse, not the torso's boxy one, so the top of the torso is a dome:
    // round from the side as well as from the front.
    const lensE = yy => E + 0.2 * smooth(y.shoulder - 11, y.shoulder + 1.5, yy);   // a plain ellipse: more than this thins the shoulder to a blade   // back to a round section at the neck, gradually
    const contour = (a, df, db, yy, capK = 1, lens = false) => th => {
      const s = Math.sin(th), c = Math.cos(th);
      return [a * spow(s, E), (c >= 0 ? df + bump(th, yy) : db + seat(th, yy) * capK) * spow(c, lens && yy > y.shoulder - 11 ? lensE(yy) : E)];   // the figure only: garments keep the fuller envelope, so they clear the top of the arm
    };
    // Solve the half-width a so that the tape girth equals G for depth ratio k and front share f.
    const solve = (G, k, f, yy) => {
      let lo = 4, hi = 45;
      for (let i = 0; i < 26; i++) {
        const a = (lo + hi) / 2;
        if (perimeter(contour(a, 2 * a * k * f, 2 * a * k * (1 - f), yy)) < G) lo = a; else hi = a;
      }
      const a = (lo + hi) / 2;
      return [a, 2 * a * k * f, 2 * a * k * (1 - f)];
    };
    const kc = M.chest / 92;
    const keys = [
      [y.crotch, ...solve(M.hip * 0.955, 0.66, 0.46, y.crotch)],
      [y.hip, ...solve(M.hip, M.kHip || 0.67, 0.45, y.hip)],
      [y.waist, ...solve(M.waist, M.kWaist || 0.76, 0.53, y.waist)],
      [y.under, ...solve(M.chest * clamp(M.underRatio ?? 85, 60, 100) / 100, 0.74, 0.52, y.under)],   // a share of the bust girth, so it can never bulge out past the bust
      [y.bust, ...solve(M.chest, M.kChest || 0.72, 0.52, y.bust)],
      [y.armpit, ...solve(M.chest * (bust > 0 ? 0.93 : 0.97), 0.68, 0.5, y.armpit)],
      [y.shoulder, M.shoulder / 2 - 1, 6.1 * kc, 7.3 * kc],   // enough depth at the collarbones and shoulder blades for the top to be round, not a ridge
      [y.neck, neckR, neckR * 0.95, neckR * 1.05],
    ];
    const ys = keys.map(k => k[0]);
    const fa = SF.pchip(ys, keys.map(k => k[1])), fdf = SF.pchip(ys, keys.map(k => k[2])), fdb = SF.pchip(ys, keys.map(k => k[3]));
    // Section at height yy. Over the last few centimetres the depth closes to a keel at the crotch line:
    // the underside of the pelvis, which the crotch seam and the swimsuit gusset pass over.
    // The same height is asked for again and again, so the last few are kept; nobody may change what it returns.
    const SECT = [0, 1, 2, 3].map(() => ({ q: NaN, S: null })), sect = (yy, full, soft) => { const c = SECT[(full ? 1 : 0) + (soft ? 2 : 0)]; if (c.q !== yy) { c.S = Object.freeze(sectAt(yy, full, soft)); c.q = yy; } return c.S; };
    const sectAt = (yy, full, soft) => {
      const yc = Math.max(yy, y.crotch), S = { a: fa(yc), df: fdf(yc), db: fdb(yc) };
      // the shoulder tip is rounded over, not a corner: the width leaves the shoulder point gently before sloping to the neck
      if (yc > y.shoulder) { const u = clamp((yc - y.shoulder) / (y.neck - y.shoulder), 0, 1), sh = keys[6][1]; S.a = neckR + (sh - neckR) * Math.pow(1 - u, 0.8); }   // a straight slope from the shoulder tip up to the neck, which rises steeply out of it (a slow start here made a flat table round the neck)
      // soft = the figure as modelled: the corner at the shoulder point is taken off, because the top of the arm fills it.
      // Garments keep the unsoftened envelope, so they still clear the shoulder.
      if (soft && yy > y.shoulder - 9) {   // a soft minimum of the body's width below the shoulder and the slope above it: the corner between them is rounded over, with no ledge at the shoulder line
        const sh = keys[6][1], line = neckR + (sh - neckR) * Math.pow(Math.max(0, 1 - (yc - y.shoulder) / (y.neck - y.shoulder)), 0.8), below = yc > y.shoulder ? sh : S.a, k = 1.3;
        S.a = Math.min(S.a, -k * Math.log(Math.exp(-below / k) + Math.exp(-line / k)));
        S.a -= 1.7 * Math.exp(-Math.pow((yc - y.shoulder) / 3.2, 2));   // and the shoulder point itself is taken in a little, evenly above and below, because the top of the arm fills it
      }
      if (full || yy >= y.crotch + CAPH) return S;
      const s = clamp((y.crotch + CAPH - yy) / CAPH, 0, 1), k = Math.sqrt(Math.max(0, 1 - s * s));
      return { a: S.a * (1 - 0.12 * s), df: S.df * k, db: S.db * k, k };   // k also closes the cheeks in to the keel
    };
    // full = without the rounded underside (the envelope that trousers hang from)
    const torso = (th, yy, full, soft) => {
      const S = sect(yy, full, soft), p = contour(S.a, S.df, S.db, yy, S.k ?? 1, soft)(th);
      return [p[0], yy, p[1]];
    };
    const girth = yy => { const S = sect(yy); return perimeter(contour(S.a, S.df, S.db, yy, S.k ?? 1)); };

    // -------- legs: centre cx, radii rx (across) and rz (front-back), centre cz
    // The two thighs do not fill the hips from side to side: between them is the crotch, a bridge `2 gapH` wide,
    // and below it the inner thighs stay apart (or just touch, at gap 0). The inner edge of each leg is drawn
    // directly, so a thicker leg grows outwards and the two can never run into each other.
    const c0 = keys[0], gapH = clamp(M.gap ?? 8, 0, 24) / 100 * c0[1], pivX = c0[1] / 2;
    const legTop = { rx: (c0[1] - gapH) / 2, rz: (c0[2] + c0[3]) / 2 * 0.86, cz: (c0[2] - c0[3]) / 2 };
    const circ = (f, pct) => f * M.hip / TAU * (pct ?? 100) / 100;
    const ymid = lerp(y.knee, y.crotch, 0.55);
    const lys = [0, y.ankle, y.calf, y.knee, ymid, y.crotch];
    /* a leg girth given in cm (thighG, kneeG, calfG, ankleG) sets that section's size outright; its shape stays the figure's own */
    const legK = (fx, fz, pct, G) => { const rx = circ(fx, pct), rz = circ(fz, pct), k = G ? G / (TAU * Math.sqrt((rx * rx + rz * rz) / 2)) : 1; return [rx * k, rz * k]; };
    const lA = legK(0.23, 0.23, M.ankle, M.ankleG), lA2 = legK(0.225, 0.225, M.ankle, M.ankleG), lC = legK(0.37, 0.37, M.calf, M.calfG), lK = legK(0.385, 0.385, M.knee, M.kneeG), lT = legK(0.48, 0.6, M.thigh, M.thighG);
    const frx = SF.pchip(lys, [lA[0], lA2[0], lC[0], lK[0], lT[0], legTop.rx]);
    const frz = SF.pchip(lys, [lA[1], lA2[1], lC[1], lK[1], lT[1], legTop.rz]);
    const fxi = SF.pchip(lys, [0.19 * c0[1], 0.19 * c0[1], 0.08 * c0[1], 0.085 * c0[1], Math.max(0.3, 0.8 * gapH), gapH]);
    const legGirth = yy => PI * (frx(yy) + frz(yy));
    let legQ = NaN, legS = null;
    const legSect = yy => { if (yy !== legQ) { legS = Object.freeze(legSectAt(yy)); legQ = yy; } return legS; };   // kept, like sect
    const legSectAt = yy => {
      const yc = Math.min(yy, y.crotch), t = clamp(yc / y.crotch, 0, 1);
      const rx = frx(yc);
      return { cx: fxi(yc) + rx, rx, rz: frz(yc), cz: lerp(-1, legTop.cz, t) };
    };
    // Stance: each leg swings out from the hip as a rigid limb, so it keeps its length and the hips come down.
    // `stance` is the extra distance between the feet as a share of the inside-leg length.
    const yPiv = y.crotch + 8, legLen = yPiv - y.ankle;
    const stOf = v => Math.asin(clamp((v ?? 0) / 100 * M.inseam / 2 / legLen, 0, 0.8)), stL = stOf(M.stance), stR = stOf(M.stanceR ?? M.stance);   // each leg has its own swing
    const poseLeg = (sgn, P) => {
      const stA = sgn < 0 ? stR : stL; if (!stA) return P;
      // Near the crotch point the swing fades out, so the two legs stay joined there and the inner thigh (and the
      // cloth over it) spans from the crotch out to the leg, instead of the legs tearing apart at the top.
      // The fade is short and starts steeply: a long, gentle one left the inner thighs hanging as a pouch between the legs.
      const nd = clamp((Math.hypot(P[0], Math.min(0, P[1] - y.crotch)) - gapH * 0.6) / 9, 0, 1), near = 1 - (1 - nd) * (1 - nd);   // distance from the centre line above the crotch, and from the crotch bridge below it
      const a = stA * (1 - smooth(y.crotch, y.crotch + CAPH, P[1])) * near, c = Math.cos(a), sn = sgn * Math.sin(a), dx = P[0] - sgn * pivX, dy = P[1] - yPiv;
      // Outside the hip joint a rigid turn would lift the top of the thigh into the hip and pile it up there as a
      // ledge. The lift fades in down the thigh instead, so the fold is spread over the upper thigh.
      const lift = sgn * dx > 0 ? smooth(y.crotch - 14, y.crotch + 2, P[1]) : 0;
      return [sgn * pivX + dx * c - dy * sn, yPiv + dy * c + dx * sn * (1 - lift), P[2]];
    };
    const hipDrop = legLen * (1 - Math.cos(Math.min(stL, stR)));   // how far the whole figure comes down: it stands on the leg that is swung out least
    // psi: 0 = inside of the leg, 0.25 = front, 0.5 = outside, 0.75 = back
    // At the back, towards the crotch line, the thigh fills out to the hip's own outline (with its cheeks), so
    // buttock and thigh are one surface instead of the torso ending in a ledge above the legs. Back only: the
    // front keeps the plain thigh, which the crotch seam and gusset are fitted to. `e` is a garment's ease.
    // depth of the hip's back outline (cheeks included) at sideways position x
    // half: for cloth that stands further out at the side than the body, how far. The outline is then spread over that width, and
    // its ease (e) dies out towards the side, where the cloth turns the corner; or it ended in a flat step beside the side seam.
    const outline = (x, yy, half, e) => { const F = sect(Math.max(yy, y.crotch), true), ax = clamp(Math.abs(x) / Math.max(F.a, half), 0, 1), kx = Math.pow(Math.max(0, 1 - Math.pow(ax, 2 / E)), E / 2); return [F, kx, ax, half ? e * Math.min(1, 2.5 * kx) : e]; };
    const backOutline = (x, yy, half = 0, e = 0) => { const [F, kx, ax, ee] = outline(x, yy, half, e); return -(F.db * kx + seat(PI - Math.asin(Math.pow(ax, 1 / E)), yy)) - ee; };
    const frontOutline = (x, yy, half = 0, e = 0) => { const [F, kx, , ee] = outline(x, yy, half, e); return F.df * kx + ee; };
    // `sharp` is how quickly the filling-out starts beside the centre line: the body starts gently, cloth starts at
    // once, so the cloth's valley along the centre seam is always narrower than the body's and never lets it through.
    const hipBack = (x, z, sn, yy, e = 0, sharp = 1.5, half = 0) => {
      if (sn >= 0) {   // the front, the same way: the thigh fills out to the belly's outline, so there is no ledge above the legs
        const w = smooth(y.crotch - 9, y.crotch + 1, yy) * Math.min(1, sn * sharp);
        return w <= 0 ? z : lerp(z, Math.max(z, frontOutline(x, yy, half, e)), w);
      }
      const w = smooth(y.crotch - 9, y.crotch + 1, yy) * Math.min(1, -sn * sharp); if (w <= 0) return z;
      // Take the hip outline itself, not whichever sticks out further: the thigh's own cheek is a little fuller than
      // the hip's, and where the leg ended under the torso that difference showed as a flat top on the buttock.
      return lerp(z, backOutline(x, yy, half, e), w);
    };
    // The lower body is one surface on each side, not a leg pushed into a torso. Up to the crotch line it is the
    // thigh (p: 0 = inside, 0.25 = front, 0.5 = outside, 0.75 = back); over the next CAPH centimetres the same ring
    // opens out into half of the hip section (p: 0 = centre front, 0.5 = side, 1 = centre back). Trousers are
    // drafted on the same construction, with ease.
    // Towards the crotch the inside of each thigh swells in to the centre line and flattens against it. So the gap
    // between the legs ends in an arch, and above it the two sides share a strip along the centre plane: the
    // crotch, which has length from front to back. Without that strip the legs met in a single point, with a pit
    // in front of it and behind it.
    const archH = 5 * big, inF = 0.35, pStar = Math.acos(1 - inF) / TAU;
    const shiftIn = q => { const t = clamp((q - (y.crotch - archH)) / archH, 0, 1); return (gapH + inF * legTop.rx) * t * t * (3 - 2 * t); };
    // the ring meets the centre plane tangentially (a rounded lip), not at an angle, which showed as a pinched crease
    const ringX = (S, cs, q, lo = 0) => { const d = S.cx - S.rx * cs - shiftIn(q) * smooth(0, 0.45, cs) + 0.5 - lo; return lo + (d <= 0 ? 0 : d * d / (d + 0.5)); };
    // angle round the hip section for ring position p: at the crotch line the part of the ring lying on the centre
    // plane belongs to centre front and centre back; by the top of the transition the ring is spread evenly again
    const thOf = (p, q) => { const even = p * PI; return q >= y.crotch + CAPH ? even : lerp(PI * clamp((p - pStar) / (1 - 2 * pStar), 0, 1), even, smooth(y.crotch, y.crotch + CAPH, q)); };
    // How far the ring has opened into the hip section at fraction s of the transition. On the inside of the thigh
    // it turns the corner at once (the underside of the crotch is level); round the front, outside and back it
    // leaves the thigh smoothly, or the crotch line shows as a crease right round the leg.
    const blendB = (p, s) => lerp(s * s * (3 - 2 * s), 1 - Math.pow(1 - s, 2.4), smooth(-0.3, 0.7, Math.cos(TAU * p)));
    // Above the crotch line the part of the ring that lay on the centre plane has no depth of its own any more: it
    // starts from the front (or back) end of the crotch. Left where it was, it pulled a hollow into the lower belly
    // and into the cleft as the ring spread out again.
    const pEff = (p, q) => q <= y.crotch ? p : lerp(p, clamp(p, pStar, 1 - pStar), smooth(0, 0.6, q - y.crotch));
    const lower = (sgn, p, q) => {
      const qc = Math.min(q, y.crotch), S = legSect(qc), pe = pEff(p, q), cs = Math.cos(TAU * pe), sn = Math.sin(TAU * pe);
      let lx = ringX(S, cs, qc);
      if (q > y.crotch) lx *= lerp(1, smooth(pStar, pStar + 0.07, Math.min(pe, 1 - pe)), smooth(0, 0.6, q - y.crotch));   // the two sides close on the centre plane, with no slit between them
      const L = [sgn * lx, q, hipBack(lx, S.cz + S.rz * sn - legBack(p, q), sn, q)];
      if (q <= y.crotch) return L;
      const T = torso(sgn * thOf(p, q), q, true), s = (q - y.crotch) / CAPH;
      if (s >= 1) return T;
      const b = blendB(p, s);
      return [lerp(L[0], T[0], b), q, lerp(L[2], T[2], b)];
    };
    // Only the sideways position of lower(1, p, q), for many p at one height: the search in legSurf needs nothing else.
    // Everything that does not change with p is worked out once. Must give exactly what lower gives.
    const lowerX = q => {
      const qc = Math.min(q, y.crotch), S = legSect(qc), up = q > y.crotch, s = (q - y.crotch) / CAPH, F = up ? sect(q, true) : null, u6 = smooth(0, 0.6, q - y.crotch);
      const even = q >= y.crotch + CAPH, wTh = smooth(y.crotch, y.crotch + CAPH, q), sh = shiftIn(qc), s0 = s * s * (3 - 2 * s), s1 = 1 - Math.pow(1 - s, 2.4);
      return p => {
        const pe = up ? lerp(p, clamp(p, pStar, 1 - pStar), u6) : p, cs = Math.cos(TAU * pe);
        if (even && up) return F.a * spow(Math.sin(p * PI), E);
        const d = S.cx - S.rx * cs - sh * smooth(0, 0.45, cs) + 0.5 - 0; let lx = 0 + (d <= 0 ? 0 : d * d / (d + 0.5)); if (!up) return lx;
        lx *= lerp(1, smooth(pStar, pStar + 0.07, Math.min(pe, 1 - pe)), u6);
        const th = lerp(PI * clamp((p - pStar) / (1 - 2 * pStar), 0, 1), p * PI, wTh), Tx = F.a * spow(Math.sin(th), E), b = lerp(s0, s1, smooth(-0.3, 0.7, Math.cos(TAU * p)));
        return lerp(lx, Tx, b);
      };
    };
    // Depth of that surface (front or back) at sideways position x, at rest: what swimwear has to lie on.
    // null where there is no body at that x (between the thighs, or beyond the hip).
    const legSurf = (x, yy, back) => {
      const ax = Math.max(0.35, Math.abs(x)), X = lowerX(yy); let lo = back ? 1 : 0, hi = 0.5;   // on the centre line itself: just outside the strip where the two sides lie together, so the front (or back) end of the crotch
      if (ax >= X(0.5) || ax < X(lo)) return null;
      if (yy >= y.crotch + CAPH) {   // the ring is the whole hip section here: X is a sine raised to a power, so the search can go by the angle
        const pa = Math.asin(Math.pow(ax / sect(yy, true).a, 1 / E)) / PI;
        for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (back ? m > 1 - pa : m < pa) lo = m; else hi = m; }
      } else for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (X(m) < ax) lo = m; else hi = m; }
      return lower(1, (lo + hi) / 2, yy)[2];
    };
    const leg = (sgn, psi, yy) => poseLeg(sgn, lower(sgn, psi, yy));

    // -------- arms: th = 0 is the outside of the arm, ±π the underarm, positive th is the front.
    // Pose: armOut swings the arm away from the body, armFwd swings it forwards, elbow bends the forearm forwards.
    // The tape for `arm` starts at the shoulder point, on top of the shoulder; the joint the arm turns about is armDrop below it,
    // so from the joint to the wrist it is armLen. t runs along armLen. (Running it over the whole of `arm` made every arm 5 cm too long.)
    const armDrop = M.chest * 0.052 + 0.5, armLen = M.arm - armDrop, handLen = 0.108 * M.height * (M.handK || 1);   // handLen: wrist to fingertip, hand flat
    /* arm girths in cm (upperArmG at the biceps, forearmG at its fullest, wristG), where given */
    const armR0 = M.upperArmG || M.forearmG || M.wristG
      ? (() => { const uR = (M.upperArmG || M.chest * 0.052 * TAU) / TAU, fR = (M.forearmG || M.chest * 0.043 * TAU) / TAU, wR = (M.wristG || M.chest * 0.031 * TAU) / TAU; return SF.pchip([0, 0.27 * armLen, 0.5 * armLen, 0.63 * armLen, armLen], [Math.min(uR, M.chest * 0.055), uR, 0.5 * (uR + fR) * 0.84, fR, wR]); })()
      : SF.pchip([0, 0.5 * armLen, armLen], [M.chest * 0.052, M.chest * 0.043, M.chest * 0.031]);
    // Over the lower forearm (armCuff: 16 cm on a hand 19 long, but never up to the elbow's bend) the arm narrows to the wrist and flattens
    // from a circle to an oval. The wrist goes with the hand's size and only partly with the chest, unless its girth is given. armR is the
    // radius of the circle as long round as the arm, armOval that circle's two stretches: thinner palm to back, wider thumb to little finger.
    const handU = handLen / 19.15, armCuff = Math.min(16 * handU, 0.5 * armLen - 4.5), WR = 2.42, wristR = M.wristG ? M.wristG / TAU : handU * WR * lerp(1, M.chest * 0.031 / (handU * 3), 0.4);
    const narrow = t => smooth(armLen - armCuff, armLen + 0.3, t), armR = t => lerp(armR0(t), wristR, narrow(t)), armOval = t => { const k = narrow(t); return [lerp(1, 2.1 / WR, k), lerp(1, 2.7 / WR, k)]; };
    const P0 = Object.fromEntries(SF.POSE.map(d => [d.key, d.def]));
    const makeArms = pose => {
      const tE = 0.5 * armLen;
      const arm = sgn => {
        const pv = k => (sgn < 0 && pose[k + 'R'] !== undefined ? pose[k + 'R'] : pose[k]) * PI / 180, a = pv('armOut'), f = pv('armFwd'), be = pv('elbow');   // the right arm may have its own values
        const r0 = M.chest * 0.052, S = [sgn * (M.shoulder / 2 - r0 - 0.1), y.shoulder - armDrop, -0.2];   // the joint stays inside the shoulder whatever the arm's girth
        const d = [sgn * Math.sin(a), -Math.cos(a) * Math.cos(f), Math.cos(a) * Math.sin(f)];
        const u = [sgn * Math.cos(a), Math.sin(a) * Math.cos(f), -Math.sin(a) * Math.sin(f)];
        const w = [-sgn * (u[1] * d[2] - u[2] * d[1]), -sgn * (u[2] * d[0] - u[0] * d[2]), -sgn * (u[0] * d[1] - u[1] * d[0])];
        const d2 = d.map((v, i) => v * Math.cos(be) + w[i] * Math.sin(be));
        return { S, d, u, w, d2, tE, be };
      };
      const arms = { 1: arm(1), '-1': arm(-1) };
      // frame of the arm at distance t from the shoulder: centre, direction, and the forward axis
      const frame = (sgn, t) => {
        const A = arms[sgn], b = A.be * smooth(tE - 4, tE + 4, t), cb = Math.cos(b), sb = Math.sin(b), t1 = Math.min(t, tE), t2 = Math.max(0, t - tE);
        return { A, c: [0, 1, 2].map(i => A.S[i] + A.d[i] * t1 + A.d2[i] * t2), d: A.d.map((v, i) => v * cb + A.w[i] * sb), w: A.w.map((v, i) => v * cb - A.d[i] * sb) };
      };
      const point = (sgn, th, t, r) => {
        const F = frame(sgn, t), rr = r === undefined ? armR(clamp(t, 0, armLen)) : r, o = armOval(t), c = Math.cos(th) * rr * o[0], s = Math.sin(th) * rr * o[1];
        return [F.c[0] + F.A.u[0] * c + F.w[0] * s, F.c[1] + F.A.u[1] * c + F.w[1] * s, F.c[2] + F.A.u[2] * c + F.w[2] * s];
      };
      return { arms, frame, point };
    };
    const posed = makeArms({ ...P0, ...Object.fromEntries(SF.POSE.map(d => [d.key, M[d.key] ?? d.def])), ...Object.fromEntries(SF.POSE_R.filter(d => M[d.key] !== undefined).map(d => [d.key, M[d.key]])) });
    const arms = posed.arms, armPoint = posed.point, armFrame = posed.frame;
    const rest = makeArms(P0);   // patterns are drafted from the resting pose, so a pose never changes a cut piece
    return { M, y, neckR, bustTh, CAP, CAPH, gapH, pivX, shiftIn, ringX, thOf, blendB, pEff, lower, sect, torso, girth, bump, legSect, leg, legSurf, hipBack, backOutline, frontOutline, legGirth, seat, legBack, seatY, yPiv, yMidThigh: ymid, poseLeg, legSwing: sgn => (sgn < 0 ? stR : stL), hipDrop, arms, armLen, handLen, armCuff, armR, armOval, armPoint, armFrame, rest };
  };
})();
// ============================================================ part 2: garment surfaces, pattern pieces, operations
(() => {
  const { lerp, clamp, smooth, PI, TAU } = SF;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0));
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  SF.vec = { sub, dot, cross, len, norm, dist, lerp3 };

