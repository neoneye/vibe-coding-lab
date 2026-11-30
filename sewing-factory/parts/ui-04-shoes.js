// A mannequin foot: heel, arch, instep and five toes, swept from sections along its length.
// Local axes: X towards the toes, Y up, Z to the outside of the foot. `heel` lifts the heel (cm) by bending
// at the ball, as on mannequins made to wear heeled shoes; the toes stay flat on the floor.
// Shoes are worn, not made here: they are ready-made and there is nothing to assemble. Each has the heel height it
// poses the foot at, a platform under the forefoot, and a sole thickness; the figure stands that much taller.
const SHOES = {
  none: { name: 'Barefoot' },
  flipflops: { name: 'Flip-flops', kind: 'flip', heel: 0, platform: 0, sole: 1.5, toe: 1.04, welt: 0.4, soleMat: 'pink', upMat: 'pinkClear' },
  heels: { name: 'Platform heels', kind: 'sandal', heel: 11, platform: 4, sole: 0.9, toe: 1.0, welt: 0.15, heelTop: 1.5, heelTip: 0.42, heelSq: 1, soleMat: 'cream', upMat: 'clear' },
  boots: { name: 'Knee boots', kind: 'boot', heel: 5.5, platform: 0.3, sole: 0.7, toe: 1.1, welt: 0.25, heelTop: 2.5, heelTip: 2.1, heelSq: 0.35, shaft: 7, soleMat: 'rubber', upMat: 'leather' },
  otk: { name: 'Over-the-knee boots', kind: 'boot', heel: 9, platform: 3.4, sole: 0.8, toe: 1.05, welt: 0.3, heelTop: 2.0, heelTip: 2.7, heelSq: 0.45, shaft: -17, soleMat: 'leopard', upMat: 'leopard' },
  hazmat: { name: 'Hazmat boots', kind: 'boot', heel: 1.4, platform: 1.3, sole: 1.5, toe: 1.07, welt: 0.75, heelTop: 3.3, heelTip: 3.3, heelSq: 0.3, shaft: 11, room: 1.5, soleMat: 'yellow', upMat: 'green' },
  yellowboots: { name: 'Yellow platform knee boots', kind: 'boot', heel: 10, platform: 3.4, sole: 0.8, toe: 1.04, toeN: 5, welt: 0.3, heelTop: 2.7, heelTip: 2.8, heelSq: 0.3, shaft: 4, soleMat: 'yellowGloss', upMat: 'yellowGloss', zip: 'white' },
  rainboots: { name: 'Black Chelsea rain boots', kind: 'boot', heel: 3, platform: 1.6, sole: 1.6, toe: 1.06, welt: 0.7, heelTop: 3.3, heelTip: 3.3, heelSq: 0.3, ankle: 9, room: 1, soleMat: 'rubber', upMat: 'matte', gore: 'gore', tab: 'gore' },
  tabi: { name: 'White split-toe boots', kind: 'boot', heel: 7.5, platform: 0.2, sole: 0.6, toe: 1.06, welt: 0.2, heelTop: 2.5, heelTip: 2.5, heelSq: 1, ankle: 13, room: 0.95, soleMat: 'cream', upMat: 'whiteLeather', split: true },
  // Two black leather shoes after the owner's reference photos: tall motor-patrol boots laced over the instep, and laced cap-toe shoes.
  patrolboots: { name: 'Tall black patrol boots', kind: 'boot', heel: 2.6, platform: 0.2, sole: 0.9, toe: 1.08, welt: 0.35, heelTop: 3.2, heelTip: 3.2, heelSq: 0.3, shaft: 4, soleMat: 'rubber', upMat: 'leather', laces: 6 },
  derby: { name: 'Black cap-toe shoes', kind: 'boot', heel: 2.4, platform: 0, sole: 0.8, toe: 1.1, welt: 0.4, heelTop: 3.2, heelTip: 3.2, heelSq: 0.3, ankle: -1.6, soleMat: 'rubber', upMat: 'leather', laces: 4, cap: true },
  // Pull-on engineer boots after the owner's reference photos: a straight mid-calf shaft, a round toe, a wide stitched welt on a lug
  // sole, a buckled strap over the instep and a small one at the top, and a curb chain from the instep strap round the back of the heel.
  engineer: { name: 'Black engineer boots with heel chains', kind: 'boot', heel: 3.2, platform: 0.6, sole: 1.25, toe: 1.1, welt: 1.15, heelTop: 3.5, heelTip: 3.4, heelSq: 0.3, ankle: 21, room: 0.75, soleMat: 'rubber', upMat: 'oiled', pipe: 1, lug: 1.9, engineer: true },
  // Pointed ankle boots after the owner's reference photos: chocolate brown leather, a short close shaft with a zip up the inside,
  // a long pointed toe on a thin sole, and a slim tapered heel covered in silver.
  pointed: { name: 'Brown pointed ankle boots, silver heel', kind: 'boot', heel: 9.5, platform: 0, sole: 0.3, toe: 1.17, toeN: 1.25, welt: -0.04, wallDown: true, heelTop: 1.55, heelTip: 0.5, heelSq: 0.8, ankle: 9, room: 0.5, soleMat: 'rubber', heelMat: 'silver', upMat: 'chocolate', zip: 'gore', hideToes: true, smoothVamp: true, zipFoot: true, fillet: 0.9, heelIn: 0.45, frontSeam: true, straightTop: true, heelCap: 0.1 },
  // Tall chestnut wedge boots after the owner's reference photos: a straight pull-on shaft to the knee, and leather that goes on down
  // to the floor over a closed wedge, with a wooden window on each side that makes it look like a high heel, and small nails round it.
  wedge: { name: 'Brown wedge boots, wooden window', kind: 'boot', heel: 8.2, platform: 2.2, sole: 0.5, toe: 1.07, shaft: 3.5, room: 0.8, soleMat: 'seamDark', upMat: 'cognac', pipe: 1, straightTop: true, slouch: 0.28, hideToes: true, wedge: true },
  chunky: { name: 'Chunky boots', kind: 'boot', heel: 3.5, platform: 3.2, sole: 1.3, toe: 1.05, welt: 0.6, heelTop: 3.3, heelTip: 3.2, heelSq: 0.25, shaft: 5, soleMat: 'rubber', upMat: 'leather' },
};
if (!SHOES[S.shoe]) S.shoe = 'none';   // a saved or linked shoe that no longer exists
let _shoeMats = null;
function shoeMats() {
  if (_shoeMats) return _shoeMats;
  const M = (o) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.shared = true; return m; };
  // printed stretch suede, from the page's own leopard print
  const lt = new THREE.DataTexture(SF.fabricTile('crepe', 'leopard', '#dcc097', 256), 256, 256); lt.colorSpace = THREE.SRGBColorSpace; lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.repeat.set(3, 4); lt.magFilter = THREE.LinearFilter; lt.minFilter = THREE.LinearMipmapLinearFilter; lt.generateMipmaps = true; lt.needsUpdate = true;
  return (_shoeMats = {
    leopard: M({ map: lt, roughness: 0.9 }),
    pink: M({ color: '#e7a6dc', roughness: 0.75 }), pinkClear: M({ color: '#f6d3f1', roughness: 0.3 }),
    cream: M({ color: '#e9e2d6', roughness: 0.35, envMap: metalEnv(), envMapIntensity: 0.5 }), clear: M({ color: '#f4f6f8', roughness: 0.08, transparent: true, opacity: 0.32, envMap: metalEnv(), envMapIntensity: 1.2, depthWrite: false }),
    rubber: M({ color: '#16171a', roughness: 0.85 }), yellowGloss: M({ color: '#e9d319', roughness: 0.24, envMap: metalEnv(), envMapIntensity: 0.55 }), white: M({ color: '#f2f2f0', roughness: 0.5 }), whiteLeather: M({ color: '#f1efe9', roughness: 0.38, envMap: metalEnv(), envMapIntensity: 0.35 }), matte: M({ color: '#232427', roughness: 0.52 }), gore: M({ color: '#050506', roughness: 1 }), yellow: M({ color: '#e8d21c', roughness: 0.7 }), green: M({ color: '#1f9d6b', roughness: 0.38, envMap: metalEnv(), envMapIntensity: 0.5 }), leather: M({ color: '#17171a', roughness: 0.33, envMap: metalEnv(), envMapIntensity: 0.9 }),
    /* oiled: a waxy black work leather with a soft sheen; strapL: the smoother strap leather; pewter and silver: dull and bright metal; weltTan: the thread of a stitched welt */
    oiled: M({ color: '#1b1b1d', roughness: 0.47, envMap: metalEnv(), envMapIntensity: 0.6 }), strapL: M({ color: '#101012', roughness: 0.36, envMap: metalEnv(), envMapIntensity: 0.8 }),
    pewter: M({ color: '#6e7076', roughness: 0.42, metalness: 0.92, envMap: metalEnv(), envMapIntensity: 1.1 }), silver: M({ color: '#b9bcc2', roughness: 0.3, metalness: 0.95, envMap: metalEnv(), envMapIntensity: 1.2 }),
    seamDark: M({ color: '#150a07', roughness: 0.7 }),
    chocolate: (() => { const n = reliefMap('kid'); n.repeat.set(2, 2); return M({ color: '#38241e', roughness: 0.32, envMap: metalEnv(), envMapIntensity: 0.9, normalMap: n, normalScale: new THREE.Vector2(0.3, 0.3) }); })(),   /* glazed kidskin with its creases */
    seamBrown: M({ color: '#3a1408', roughness: 0.75 }),
    cognac: (() => { const n = reliefMap('kid'); n.repeat.set(2, 2); return M({ color: '#6b361c', roughness: 0.4, envMap: metalEnv(), envMapIntensity: 0.6, normalMap: n, normalScale: new THREE.Vector2(0.2, 0.2) }); })(),   /* polished chestnut leather */
    wood: (() => { const W = 128, px = new Uint8Array(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i / W, yv = j / W, g = 0.5 + 0.5 * Math.sin(TAU * (yv * 9 + 0.22 * Math.sin(TAU * x) + 0.2 * Math.sin(TAU * (x + 2 * yv)))), fine = 0.5 + 0.5 * Math.sin(TAU * (yv * 31 + 0.2 * Math.sin(TAU * x) + Math.sin(TAU * 3 * yv))), d = 1 - 0.07 * g * g - 0.04 * fine, o = 4 * (j * W + i); px[o] = 232 * d; px[o + 1] = 209 * d * (1 - 0.02 * g); px[o + 2] = 164 * d * (1 - 0.06 * g); px[o + 3] = 255; } const t = new THREE.DataTexture(px, W, W); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return M({ map: t, roughness: 0.6 }); })(),   /* pale varnished wood, its grain along the shoe */
    weltTan: M({ color: '#7d7059', roughness: 0.9 }),
  });
}
function footParts(b, sgn, heel, shoe, cover = Infinity, legs = null) {   // cover: loose trouser legs come down to this height, over the boot; legs: the trousers themselves (hem, and sect: the leg at a height)
  const L = b.M.footLen || 0.152 * b.M.height /* footLen: a foot length given in cm */, k = L / 25.5, hA = b.y.ankle, S = b.legSect(hA), xa = 0.25 * L, xb = 0.72 * L;
  const al = Math.asin(clamp(heel / (0.67 * L), 0, 0.85));
  const bend = p => {
    const a = al * (1 - smooth(xb - 0.07 * L, xb + 0.03 * L, p[0])), dx = p[0] - xb, c = Math.cos(a), sn = Math.sin(a);
    return [xb + dx * c + p[1] * sn, p[1] * c - dx * sn, p[2]];
  };
  const A = bend([xa, hA, 0]), lift = A[1] - hA, ang = 0.13;
  const f = [sgn * Math.sin(ang), 0, Math.cos(ang)], l = [sgn * Math.cos(ang), 0, -Math.sin(ang)];
  const K = b.poseLeg(sgn, [sgn * S.cx, hA, S.cz]), up = K[1] - hA, rise = up;   // the ankle after the stance; the foot stays flat under it (rise: the same, under a name the foot's own code does not reuse)
  const place = p => { const q = bend(p), dx = q[0] - A[0]; return [K[0] + f[0] * dx + l[0] * q[2], q[1] - lift + up, S.cz + f[2] * dx + l[2] * q[2]]; };
  const half = SF.pchip([0, 0.04, 0.12, 0.4, 0.7, 0.8, 0.84], [0.02, 2.3, 3.2, 3.5, 4.75, 4.6, 3.2].map(v => v * k));
  const ankleW = S.rx + 0.25;
  const top = SF.pchip([0, 0.03, 0.1, 0.2, 0.33, 0.46, 0.6, 0.72, 0.8, 0.84], [2 * k, 4.2 * k, 6.4 * k, hA + 0.6, hA + 0.6, 6.4 * k, 4.4 * k, 3.1 * k, 2.4 * k, 2.0 * k]);
  const zBig = -3.25 * k, rootX = z => 0.8 * L - 0.33 * (z - zBig);   // the toe roots slant back towards the little toe
  const mid = SF.pchip([0, 0.4, 0.84], [0, 0.25 * k, 0.5 * k]);                 // the foot's centre line drifts outwards towards the toes
  const inBoot = !!(shoe && shoe.kind === 'boot' && !(shoe.ankle < 0));   // a boot covers the ankle; a low shoe (ankle below 0) leaves it bare
  const body = (u, v) => {
    const s = v * 0.84, ph = (sgn > 0 ? u : 1 - u) * TAU, c = Math.cos(ph), sn = Math.sin(ph), a = half(s), t = top(s), g = s < 0.05 ? Math.sqrt(s / 0.05) : 1;
    // narrower above than at the sole, and flat underneath
    const up = (1 + sn) / 2, z = a * Math.sign(c) * Math.pow(Math.abs(c), 0.8) * lerp(1, lerp(Math.min(1.05, ankleW / a) * smooth(0.02, 0.14, s) + 0.7 * (1 - smooth(0.02, 0.14, s)), 0.9, smooth(0.3, 0.6, s)), up) + mid(s);
    let y = t * (sn > 0 ? 0.5 + 0.5 * sn : 0.5 - 0.5 * Math.pow(-sn, 0.35));
    const arch = 1.5 * k * Math.pow(Math.max(0, Math.sin(PI * (s - 0.2) / 0.5)), 1.2) * clamp(0.35 - z / a * 0.9, 0, 1);   // the instep side lifts off the floor
    if (sn < 0.3) y += arch * (1 - Math.max(0, sn) / 0.3);
    if (s < 0.1 && sn < 0) y += 1.6 * k * Math.pow(1 - s / 0.1, 2) * -sn;      // rounded underside of the heel
    y = 2.2 * k + (y - 2.2 * k) * g;                                             // the back of the heel closes to a rounded end
    // Inside a boot the foot is left as it was: the boot is fitted round that shape, and hides the ankle anyway.
    // Round the ankle the foot is drawn up along the leg and in onto it, the more the nearer it lies to the leg, so
    // the foot runs into the lower leg through a hollow curve; it used to stop in a rim a little wider than the leg.
    const q = bend([s * L - 0.33 * (z - zBig) * smooth(0.45, 0.84, s), y, z]), ex = (q[0] - A[0]) / S.rz, ez = q[2] / S.rx, rn = Math.hypot(ex, ez) || 1e-6;
    const w = (inBoot ? 0 : 1) * smooth(A[1] - (ex < 0 ? lerp(3.6, 5.4, Math.min(1, -ex)) : 3.6) * k, A[1] - 0.3 * k, q[1]) * Math.pow(1 - clamp((rn - 1) / (ex < 0 ? 1.15 : 0.6), 0, 1), 2);   // reaching further back than forward: the heel rises into the tendon behind the ankle
    q[1] += 4.5 * k * w;
    const dx = q[0] - A[0], P = [K[0] + f[0] * dx + l[0] * q[2], q[1] - lift + rise, S.cz + f[2] * dx + l[2] * q[2]];
    if (w > 0) {   // onto the leg as it stands at that height: the leg leans and widens on its way up, so each height has its own centre and width
      const S2 = b.legSect(P[1] - rise), C = b.poseLeg(sgn, [sgn * S2.cx, P[1] - rise, S2.cz]), ax = (P[0] - C[0]) / S2.rx, az = (P[2] - C[2]) / S2.rz, r2 = Math.hypot(ax, az) || 1e-6;
      if (r2 > 0.88) { const fc = lerp(1, 0.88 / r2, w); P[0] = C[0] + (P[0] - C[0]) * fc; P[2] = C[2] + (P[2] - C[2]) * fc; }
      const nx = ax / S2.rx, nz = az / S2.rz, nl = Math.hypot(nx, nz) || 1; drawn.push([w, nx / nl, nz / nl]);
    } else drawn.push(null);
    return P;
  };
  const drawn = [], parts = [inBoot ? gridGeo(28, 44, body, true) : gridGeo(48, 96, body, true)];   // fine enough for the curve round the ankle; inside a boot the foot keeps the coarser mesh the boot was fitted to
  // where it was drawn up, the foot is shaded as the leg is (facing straight out from the leg), so the light does not break at the join
  { const N = parts[0].attributes.normal; for (let i = 0; i < drawn.length && i < N.count; i++) { const d = drawn[i]; if (!d) continue; const t = smooth(0.05, 0.4, d[0]), x = lerp(N.getX(i), d[1], t), yy = lerp(N.getY(i), -0.05, t), z = lerp(N.getZ(i), d[2], t), ln = Math.hypot(x, yy, z) || 1; N.setXYZ(i, x / ln, yy / ln, z / ln); } }
  const toes = [[-3.1, 5.6, 1.3], [-1.05, 5.5, 1.05], [0.65, 5.0, 1.0], [2.2, 4.4, 0.95], [3.6, 3.7, 0.9]];   // z, length, radius: big toe on the inside
  /* in a pointed shoe the toes are pressed together inside the toe box; drawn at their natural spread they would stand out through it */
  if (!(shoe && shoe.hideToes)) for (const [tz, tl, tr] of toes) {
    const x0 = rootX(tz * k + mid(0.84)) - 2.2 * k;   // rooted well inside the foot, so no edge shows where a toe begins
    parts.push(gridGeo(14, 18, (u, v) => {
      // a rounded tip one radius long (a longer taper reads as a cone), slightly flattened like a real toe
      const ph = (sgn > 0 ? u : 1 - u) * TAU, x = v * tl * k, t0 = 1 - tr / tl, e = Math.max(0, (v - t0) / (1 - t0)), r = tr * k * Math.sqrt(Math.max(0, 1 - e * e));
      return place([x0 + x, tr * k * 0.8 + r * Math.sin(ph) * 0.8 + 0.2 * k * Math.sin(PI * v), tz * k + mid(0.84) + r * Math.cos(ph)]);
    }, true));
  }
  /* such a boot hides the whole foot, ankle included, so the foot itself is not drawn: its blunt front end showed in the crease of the pointed toe box */
  if (shoe && shoe.hideToes) { for (const g of parts) g.dispose(); parts.length = 0; }
  const worn = []; let tuckLegs = null;   // tuckLegs: how the cloth of trousers worn inside the boot is drawn in
  if (shoe && shoe.kind) {
    const MT = shoeMats(), P = shoe.platform, th = shoe.sole, sT = shoe.toe, add = (g, m) => worn.push({ geo: g, mat: MT[m] });
    const sl = (s, z) => s * L - 0.33 * (z - zBig) * smooth(0.45, 0.84, s);                                  // the same slant of the toe line as the foot
    const tn = shoe.toeN || 2, shut = s => Math.pow(Math.max(0, 1 - Math.pow((s - 0.8) / (sT - 0.8), tn)), 1 / tn);   // how the outline closes round the toes: a half ellipse, or squarer the higher toeN is
    // A pointed boot's outline is one smooth curve from the ball of the foot, where it is widest, to the tip. (The usual
    // outline follows the foot to the toes and closes from there, which leaves a corner in it where the toe box begins;
    // on a long pointed toe that corner showed as a ridge across the top.)
    const wB = half(0.7), hP = sT - 0.7, point = s => { const t = clamp((s - 0.7) / hP, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * wB + (-2 * t3 + 3 * t2) * 0.2 * k + (t3 - t2) * -2.1 * wB; };
    const Wd = shoe.smoothVamp ? (s => s < 0.7 ? half(s) : point(s)) : (s => s < 0.8 ? half(s) : half(0.8) * shut(s));   // the foot's outline, closed round the toes
    const shutAt = shoe.smoothVamp ? (s => s < 0.7 ? 1 : point(s) / wB) : (s => s < 0.8 ? 1 : shut(s));   // how far the room and the welt round it have closed
    const sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    /* shoe.heelIn: the part of the shoe behind the ankle is shortened to this share of its length, so the back of the shoe drops nearly straight from the back of the leg and the heel stands further forward, under it */
    const hc = x => { if (!shoe.heelIn || x >= xa) return x; const d = xa - x, c = shoe.heelIn, w = 1.2; return xa - (c * d + (1 - c) * w * (1 - Math.exp(-d / w))); };
    // sole: a slab under the whole foot, thicker under the forefoot by the platform
    if (!shoe.wedge) add(gridGeo(24, shoe.lug ? 176 : 44, (u, v) => {
      const s = v * sT, ph = (sgn > 0 ? u : 1 - u) * TAU, w = (Wd(s) + shoe.welt * shutAt(s)) * (s < 0.05 ? Math.sqrt(s / 0.05) : 1), z = mid(Math.min(s, 0.84)) + w * sq(Math.cos(ph), 0.4);   // closed to a point at both ends
      /* shoe.lug: a lug sole, with grooves this far apart cut across the tread of the forefoot */
      const x = hc(sl(s, z)), groove = shoe.lug && s > 0.36 && s < sT - 0.03 && Math.sin(ph) < -0.02 && Math.sin(TAU * s * L / shoe.lug) > 0.1 ? 0.5 * th : 0, bot = -(th + P * smooth(xb - 0.3 * L, xb - 0.08 * L, x)) + groove;
      const back = shoe.split ? 1.0 * k * Math.exp(-Math.pow((z - (mid(0.84) - 2.05 * k)) / (0.36 * k), 2)) * smooth(0.94, 1, s / sT) : 0;   // the sole is notched at the tip with the toe box
      return place([x - back, lerp(bot, -0.04, (1 + sq(Math.sin(ph), 0.4)) / 2), z]);
    }, true), shoe.soleMat);
    // a split toe shows underneath as well: a dark groove along the sole from the ball of the foot to the notch, and up the edge of the sole
    if (shoe.split) { const zc = mid(0.84) - 2.05 * k, botAt = x => -(th + P * smooth(xb - 0.3 * L, xb - 0.08 * L, x)); let sEnd = 0.8;
      for (let q = 0.8; q < sT; q += 0.002) { if (Math.abs(zc - mid(Math.min(q, 0.84))) < (Wd(q) + shoe.welt * (q < 0.8 ? 1 : shut(q))) * 0.985) sEnd = q; else break; }
      add(gridGeo(2, 20, (uu, t) => { const under = t < 0.85, q = lerp(0.66, sEnd, Math.min(1, t / 0.85)), x = sl(q, zc), w = 0.24 * k * Math.min(1, 0.1 + t / 0.25);
        return place([x + (under ? 0 : 0.06), under ? botAt(x) - 0.05 : lerp(botAt(x) - 0.05, -0.04, (t - 0.85) / 0.15), zc + (uu - 0.5) * 2 * w]); }), 'gore'); }
    // heel: a post from under the heel bone straight down to the floor
    const hx = Math.max(0.09 * L, Math.max(shoe.heelTop || 0, shoe.heelTip || 0) * k + 0.35);   // far enough forward that the whole post is under the heel, whatever its width
    const G = place([xb + 0.05 * L, -(th + P), 0])[1], Ht = place([hc(hx) + (shoe.heelIn ? 1.3 * k : 0), -th * 0.6, mid(hx / L)]);
    if (shoe.heelTop && Ht[1] - G > 0.6) add(gridGeo(20, 12, (u, w) => {   // the last rows close the post underneath: the tread of the heel, not a hollow tube
      const v = Math.min(1, w / 0.84), shut = w > 0.84 ? Math.max(0, 1 - (w - 0.84) / 0.16) : 1;
      const ph = (sgn > 0 ? u : 1 - u) * TAU, r = lerp(shoe.heelTop, shoe.heelTip, Math.pow(v, 0.55)) * k * shut, a = r * sq(Math.cos(ph), shoe.heelSq), c = r * sq(Math.sin(ph), shoe.heelSq), fw = 0.6 * k * v;
      return [Ht[0] + f[0] * (a + fw) + l[0] * c, lerp(Ht[1] + 0.3, G, v), Ht[2] + f[2] * (a + fw) + l[2] * c];
    }, true), shoe.heelMat || shoe.soleMat);   /* heelMat: a heel covered in something other than the sole's own material */
    // shoe.heelCap: the last stretch of the heel, this share of its height, is a black plastic top piece: what the heel stands on, and what is replaced when it wears
    if (shoe.heelCap && shoe.heelTop && Ht[1] - G > 0.6) add(gridGeo(20, 8, (u, w) => {
      const v = lerp(1 - shoe.heelCap, 1, Math.min(1, w / 0.7)), shut = w > 0.7 ? Math.max(0, 1 - (w - 0.7) / 0.3) : 1;
      const ph = (sgn > 0 ? u : 1 - u) * TAU, r = (lerp(shoe.heelTop, shoe.heelTip, Math.pow(v, 0.55)) * k + 0.1) * shut, a = r * sq(Math.cos(ph), shoe.heelSq), c = r * sq(Math.sin(ph), shoe.heelSq), fw = 0.6 * k * v;
      return [Ht[0] + f[0] * (a + fw) + l[0] * c, lerp(Ht[1] + 0.3, G, v) - (w > 0.7 ? 0.01 : 0), Ht[2] + f[2] * (a + fw) + l[2] * c];
    }, true), 'rubber');
    // a tube along a path given in the foot's own frame
    const tube = (pt, r, m, n = 18) => add(gridGeo(8, n, (u, v) => {
      const C = place(pt(v)), D = place(pt(Math.min(1, v + 0.02))), E = place(pt(Math.max(0, v - 0.02))), T = new THREE.Vector3(D[0] - E[0], D[1] - E[1], D[2] - E[2]).normalize();
      const n1 = new THREE.Vector3(0, 1, 0).cross(T); if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0); n1.normalize(); const n2 = T.clone().cross(n1), a = u * TAU;
      return [C[0] + r * (Math.cos(a) * n1.x + Math.sin(a) * n2.x), C[1] + r * (Math.cos(a) * n1.y + Math.sin(a) * n2.y), C[2] + r * (Math.cos(a) * n1.z + Math.sin(a) * n2.z)];
    }, true), m);
    const bez = (p0, p1, p2) => t => [0, 1, 2].map(i => (1 - t) * (1 - t) * p0[i] + 2 * t * (1 - t) * p1[i] + t * t * p2[i]);
    const footTop = (s, zz) => top(s) * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - zz * zz)));   // height of the foot's upper surface, zz from −1 (inside) to 1 (outside)
    if (shoe.kind === 'flip') {
      const post = [0.8 * L, 0.6 * k, -2.05 * k + mid(0.84)];   // the toe post, between the big toe and the next
      for (const sd of [-1, 1]) tube(bez(post, [0.62 * L, footTop(0.62, 0.55) + 2.4 * k, mid(0.6) + sd * 0.72 * half(0.6)], [0.4 * L, 0.2 * k, mid(0.4) + sd * (half(0.4) + 0.25)]), 0.62 * k, shoe.upMat);
    }
    if (shoe.kind === 'sandal') {
      // a clear band over the toes, and a clear strap round the ankle with a tab down to the back of the heel
      add(gridGeo(16, 4, (u, v) => { const s = lerp(0.64, 0.8, v), a = lerp(-0.45, PI + 0.45, u), zz = Math.cos(a) * 1.06, z = mid(s) + zz * half(s); return place([sl(s, z), Math.max(0, top(s) * (0.5 + 0.5 * Math.sin(a))) + 0.3, z]); }), shoe.upMat);
      const ra = ankleW + 0.5, ya = hA + 2.6;
      tube(t => [xa + ra * Math.cos(TAU * t), ya, ra * Math.sin(TAU * t)], 0.34 * k, shoe.upMat, 28);
      tube(bez([xa - ra, ya, 0], [0.015 * L, hA * 0.6, 0], [0.03 * L, 0.3 * k, 0]), 0.3 * k, shoe.upMat);
    }
    if (shoe.kind === 'boot') {
      // Under a loose trouser leg the shaft stops just above the hem: the leg is worn over the boot and hides the rest.
      // (Drawn full length it poked through the cloth, which lies close to the skin on the inside of the leg.)
      const e = shoe.room || 0.5, yS = Math.min(shoe.ankle != null ? hA + shoe.ankle : b.y.knee - shoe.shaft, b.y.crotch - 9, shoe.hideToes ? Infinity : cover);   /* a boot that hides the foot keeps its whole shaft under a trouser leg: it is close to the leg, and the leg itself ends inside it, so cut short it left the leg's end bare */   /* ankle: an ankle boot, this far above the ankle bone */   // a negative shaft value reaches above the knee
      // the foot of the boot: the foot's own shape with room round it, carried on over the toes to a closed toe box
      let vamp = null; const V0 = 0.2 /* from the front of the ankle: further forward, the part of the boot round the ankle leaned out of the shaft in a fold */, V1 = sT * 0.995, vampC = new Map(), zCleft = mid(0.84) - 2.05 * k, bootFoot = (u, v, plain) => {   // in the foot's own frame
        const s = v * sT, ph = (sgn > 0 ? u : 1 - u) * TAU, c = Math.cos(ph), sn = Math.sin(ph), a = Wd(s) + e * shutAt(s), sm = Math.min(s, 0.84), g = s < 0.05 ? Math.sqrt(s / 0.05) : 1;
        const t = (s < 0.84 ? top(s) : lerp(top(0.84) + 0.5 * k, 2.4 * k, (s - 0.84) / (sT - 0.84)) * Math.pow(Math.max(0.02, 1 - Math.pow((s - 0.84) / (sT - 0.84 + 0.01), 2)), 0.45)) + e;
        /* shoe.wallDown: below its widest line the upper drops straight to the sole, so it meets the sole's edge all round; the usual upper rounds in underneath like the foot, which leaves a wedge of air above a thin flat sole */
        const upw = (1 + sn) / 2, z = a * sq(c, shoe.wallDown && sn < 0 ? 0.1 : 0.8) * lerp(1, lerp(Math.min(1.05, (ankleW + e) / a) * smooth(0.02, 0.14, s) + 0.7 * (1 - smooth(0.02, 0.14, s)), 0.92, smooth(0.3, 0.6, s)), upw) + mid(sm);
        let yy = t * (sn > 0 ? 0.5 + 0.5 * sn : 0.5 - 0.5 * Math.pow(-sn, 0.35)); yy = 2.2 * k + (yy - 2.2 * k) * g;
        if (shoe.ankle < 0) { const cap = hA + shoe.ankle; if (yy > cap) yy = cap + 0.25 * (1 - Math.exp(-(yy - cap) / 0.8)); }   // a low shoe: its top line lies level below the ankle bone, a little rounded
        // a split toe: the tip of the toe box is notched between the big toe and the rest. (The toes fill the box, so the
        // cleft cannot be cut down into it; further back it is a dark groove drawn on top, below.)
        const back = shoe.split ? 1.0 * k * Math.exp(-Math.pow((z - zCleft) / (0.36 * k), 2)) * smooth(0.94, 1, s / sT) : 0;
        // shoe.smoothVamp: the top of the boot runs in one smooth curve from the instep to the tip of the toe. On a high heel
        // the foot bends sharply at the ball, and a boot bent with it folds there: what stands behind the ball leans forward
        // over what lies in front, which showed as a deep crease across the toe. So from the instep forward this boot is not
        // bent with the foot. Each section stands on the bent sole and leans just so far that its middle lies on that curve,
        // which leaves the instep in the direction the boot already has there and comes down to the tip.
        if (vamp && !plain && s > V0) { const key = Math.round(v * 2000);
          if (!vampC.has(key)) { const c = bootFoot(sgn > 0 ? 0.25 : 0.75, v, true), so = bend([c[0], 0, c[2]]);
            // how far forward the top of this section stands: as if the foot's bend were spread evenly from the instep to the tip
            // (so no section can lean over the next); how high: on the curve, at that place
            const aw = al * (1 - smooth(V0 * L, sT * L, c[0])), X = xb + (c[0] - xb) * Math.cos(aw) + c[1] * Math.sin(aw), bx = t => (1 - t) * (1 - t) * vamp[0][0] + 2 * t * (1 - t) * vamp[1][0] + t * t * vamp[2][0];
            let lo = 0, hi = 1; for (let n = 0; n < 30; n++) { const m = (lo + hi) / 2; if (bx(m) < X) lo = m; else hi = m; } const ta = (lo + hi) / 2;
            /* over the first stretch the section turns from the lean the bent foot gives it to the one the curve asks for */
            const wv = smooth(V0, V0 + 0.09, s), yc0 = Math.max(0.3, c[1]);
            vampC.set(key, [lerp(yc0 * Math.sin(al), clamp(X, vamp[0][0], vamp[2][0]) - so[0], wv), lerp(yc0 * Math.cos(al), (1 - ta) * (1 - ta) * vamp[0][1] + 2 * ta * (1 - ta) * vamp[1][1] + ta * ta * vamp[2][1] - so[1], wv), yc0]); }
          const [Dx, Dy, yc] = vampC.get(key), x0 = hc(sl(s, z) - back), S0 = bend([x0, 0, z]), r = clamp((yy - 0.05) / yc, 0, 1);
          // Up by the ankle the foot of the boot closes in round the shaft: nothing stands further forward there than the
          // shaft's own front at that place across the foot, so the top of the foot lies on the shaft and does not stand off it as a flap.
          const bx = S0[0] + r * Dx, by = S0[1] + r * Dy;
          const Q = [x0, yy - 0.05, z, sn]; Q.bent = [bx, by, z]; return Q; }
        return [hc(sl(s, z) - back), yy - 0.05, z, sn];
      };
      if (shoe.smoothVamp) { const uT = sgn > 0 ? 0.25 : 0.75, tp = q => { const c = bootFoot(uT, q / sT, true); return bend([c[0], c[1], c[2]]); }, P0 = tp(V0), Pa = tp(V0 - 0.02), P2 = tp(V1);
        /* the curve leaves the top of the ankle inside the shaft, comes out down the front of the shaft and sweeps forward to the tip: hollow, as the front of a boot is */
        { const xF = A[0] + S.rz + e + 0.42; vamp = [[xF - 0.9, A[1] + 3.0 * k], [xF + 0.7 * k, A[1] - 4.0 * k], P2];   /* a full instep: from well up the front of the shaft the line comes forward and down in a shallow sweep to the toe. (A deeper hollow here left a dent between shaft and foot.) */ } }   /* it starts on the front of the shaft, a little above the ankle, and runs straight down it before it turns: so the top of the foot rises into the shaft in a curve, with no corner where they meet */
      /* a point the boot has already placed in the standing foot (see smoothVamp) is not bent again */
      const placeBent = q => { const dx = q[0] - A[0]; return [K[0] + f[0] * dx + l[0] * q[2], q[1] - lift + up, S.cz + f[2] * dx + l[2] * q[2]]; };
      const bootGeo = gridGeo(28, shoe.smoothVamp ? 96 : 48, (u, v) => { const Q = bootFoot(u, v); return Q.bent ? placeBent(Q.bent) : place(Q); }, true); if (shoe.wedge) bootGeo.dispose(); else add(bootGeo, shoe.upMat);
      // lacing over the instep: a dark strip where the two sides of the upper meet, and the laces across it; and a
      // toe cap, shown by its seam across the toe box. All of it lies on the boot foot's own surface, lifted a hair.
      { const uTop = sgn > 0 ? 0.25 : 0.75, onTop = (u, v, lift) => { const Q = bootFoot(u, v); return place([Q[0], Q[1] + lift, Q[2]]); }, v0 = 0.37 / sT, v1 = (shoe.ankle < 0 ? 0.56 : 0.6) / sT;
        if (shoe.laces) { add(gridGeo(4, 14, (uu, t) => onTop(uTop + (uu - 0.5) * 0.05, lerp(v0 - 0.01, v1 + 0.015, t), 0.05)), 'gore');
          for (let i = 0; i < shoe.laces; i++) { const vv = lerp(v0, v1, (i + 0.5) / shoe.laces); add(gridGeo(8, 2, (uu, t) => onTop(uTop + (uu - 0.5) * 0.15, vv + (t - 0.5) * 0.007, 0.12 + 0.1 * Math.sin(PI * uu))), 'matte'); } }
        if (shoe.cap) add(gridGeo(24, 2, (uu, t) => onTop(uTop + (uu - 0.5) * 0.46, 0.8 / sT + (t - 0.5) * 0.008 - 0.012 * Math.pow(2 * uu - 1, 2), 0.05)), 'gore'); }
      // The groove runs along the top of the toe box, over the tip and down the front to the sole. Every point of it is a
      // point of the toe box's own surface (found by bisection, not read off the mesh), moved out a hair, so it cannot sink
      // into the facets.
      // it ends where the toe box has narrowed to the groove's own line: there it turns over the edge and runs down the front
      let vEnd = 0.9; if (shoe.split) for (let v = 0.9; v < 0.999; v += 0.002) { const l0 = sgn > 0 ? 0.002 : 0.502; if ((bootFoot(l0, v)[2] - zCleft) * (bootFoot(l0 + 0.496, v)[2] - zCleft) < 0) vEnd = v; else break; }
      if (shoe.split) add(gridGeo(2, 36, (uu, t) => { const up = t < 0.7, vv = up ? lerp(0.72, vEnd, t / 0.7) : lerp(vEnd, vEnd - 0.07, (t - 0.7) / 0.3);
        let lo = (sgn > 0) === up ? 0.002 : 0.502, hi = lo + 0.496; const side = u => bootFoot(u, vv)[2] - zCleft, s0 = side(lo);
        for (let n = 0; n < 26; n++) { const m = (lo + hi) / 2; if ((side(m) > 0) === (s0 > 0)) lo = m; else hi = m; }
        const u0 = (lo + hi) / 2, A = bootFoot(u0 - 0.004, vv), B = bootFoot(u0 + 0.004, vv), per = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / 0.008 || 1;
        const du = Math.min(0.08, 0.24 * k * Math.min(1, 0.1 + t / 0.25) / per), Q = bootFoot(u0 + (uu - 0.5) * 2 * du * (up ? 1 : -1), vv), C = bootFoot(u0 + 0.5, vv);
        const dx = Q[0] - (Q[0] + C[0]) / 2 + 0.5 * k * smooth(vEnd - 0.04, vEnd, vv), dy = Q[1] - (Q[1] + C[1]) / 2, dl = Math.hypot(dx, dy) || 1;
        return place([Q[0] + dx / dl * 0.06, Q[1] + dy / dl * 0.06, Q[2]]); }), 'gore');
      // the shaft: the leg's own surface with room round it, from the ankle to below the knee
      /* with shoe.fillet the foot of the boot is drawn up onto the shaft as a sleeve (below), and the shaft itself starts inside that sleeve */
      const topFlare = shoe.straightTop ? 0 : 0.5;   /* how far the top of the shaft opens out; straightTop: not at all, it ends as a plain tube */
      const tk = shoe.fillet ? 0 : 0.75;   /* how much the shaft narrows at its foot; a sleeved boot's shaft runs straight down into the sleeve */
      const yB = shoe.fillet ? hA + 0.7 * k : hA - 4.6, tuck = Math.min(0.5, 7 / Math.max(1, yS - yB));   // the shaft starts inside the foot of the boot; its lowest 7 cm narrow into it
      // shoe.pipe: a straight shaft. It does not follow the leg in at the ankle: it keeps the width the leg has at its
      // fullest inside the boot, and from a hand's breadth above the ankle it tapers evenly down into the foot of the boot.
      const rAt = (uu, yy) => { const Pp = b.leg(sgn, uu, yy), S2 = b.legSect(yy), C = b.poseLeg(sgn, [sgn * S2.cx, yy, S2.cz]); return Math.hypot(Pp[0] - C[0], Pp[2] - C[2]); }, rMaxC = new Map();
      const rMax = uu => { const key = Math.round((((uu % 1) + 1) % 1) * 720); if (!rMaxC.has(key)) { let m = 0; for (let i = 0; i <= 5; i++) m = Math.max(m, rAt(key / 720, lerp(Math.min(yS, hA + 6), yS, i / 5))); rMaxC.set(key, m); } return rMaxC.get(key); };
      const pipeAt = (uu, yy, dl) => (shoe.fillet ? shoe.fillet * k * Math.pow(smooth(hA + 5, hA - 2.5, yy), 1.7) : 0) + (shoe.pipe ? Math.max(0, rMax(uu) - dl) * Math.pow(clamp((yy - (hA - 2.5)) / 13, 0, 1), 0.8) : 0);   /* shoe.fillet: towards its foot the shaft widens this much, so it runs out into the foot of the boot in a curve, with no edge where they meet */
      if (!shoe.wedge && yS > hA - 1.2) add(gridGeo(28, 44, (u, v) => {
        const yy = lerp(yB, yS, v), Pp = b.leg(sgn, sgn > 0 ? u : 1 - u, yy), S2 = b.legSect(yy), C = b.poseLeg(sgn, [sgn * S2.cx, yy, S2.cz]), dx = Pp[0] - C[0], dz = Pp[2] - C[2], dl = Math.hypot(dx, dz) || 1, off = e + 0.25 + topFlare * smooth(0.75, 1, v) - tk * (1 - smooth(0, tuck, v)) + pipeAt(sgn > 0 ? u : 1 - u, yy, dl) + (shoe.throat ? shoe.throat * k * Math.pow(Math.max(0, (dx * f[0] + dz * f[2]) / dl), 2) * Math.pow(smooth(hA + 7, hA - 3, yy), 1.6) : 0);   /* shoe.throat: low down, the front of the shaft comes forward this far, so it runs into the top of the foot in a curve, not at a corner */   /* the bottom of the shaft narrows into the foot of the boot, so the two meet in a soft crease, not a rim */
        return [Pp[0] + dx / dl * off, Pp[1], Pp[2] + dz / dl * off];
      }, true), shoe.upMat);
      // Close-fitting legs go inside the boot, all of them: within the shaft every part of the cloth, its stitching too, is held
      // closer to the leg than the leather is; just above the rim it is let out again. (Loose legs hang over the boot, which then
      // stops inside the hem. The wedge boots have a tuck of their own, below.)
      if (!shoe.wedge && legs && !legs.loose && !legs.sock && legs.hem < yS) {
        const V3 = SF.vec, NA = 72, rows = []; for (let y = Math.min(legs.hem, hA) - 3; y <= yS + 10; y += 0.5) { const S2 = b.legSect(y), C = b.poseLeg(sgn, [sgn * S2.cx, y, S2.cz]), r = new Float32Array(NA), q = []; for (let i = 0; i < NA; i++) { const Q = b.leg(sgn, i / NA, y); q.push([(Math.atan2(Q[0] - C[0], Q[2] - C[2]) / TAU + 1) % 1 * NA, V3.dist(Q, C)]); } q.sort((m, n) => m[0] - n[0]);
          for (let i = 0; i < NA; i++) { let n = q.findIndex(v => v[0] >= i); if (n < 0) n = 0; const B = q[n], A = q[(n + NA - 1) % NA], sp = (B[0] - A[0] + NA) % NA || 1; r[i] = lerp(A[1], B[1], clamp(((i - A[0] + NA) % NA) / sp, 0, 1)); } rows.push({ y, C, r }); }
        const reach = 3.5, rim = Math.min(0.3, 0.55 * e);
        tuckLegs = Q => { let n = 0, bd = 1e9; for (let i = 0; i < rows.length; i++) { const d = V3.dist(rows[i].C, Q); if (d < bd) { bd = d; n = i; } } if (n === rows.length - 1) return Q;
          const A = rows[n], T = V3.norm(V3.sub(rows[Math.min(rows.length - 1, n + 1)].C, rows[Math.max(0, n - 1)].C)), h = V3.dot(V3.sub(Q, A.C), T), yy = A.y + h, w = 1 - smooth(yS - 0.2, yS + reach, yy); if (w <= 0) return Q;
          const O = [0, 1, 2].map(i => A.C[i] + T[i] * h), dv = V3.sub(Q, O), r = V3.len(dv) || 1e-6, an = (Math.atan2(dv[0], dv[2]) / TAU + 1) % 1 * NA, i0 = Math.floor(an) % NA, rho = lerp(A.r[i0], A.r[(i0 + 1) % NA], an - Math.floor(an)) + lerp(-0.3, rim, smooth(yS - 5, yS - 0.6, yy)); if (r <= rho) return Q;
          return [0, 1, 2].map(i => O[i] + dv[i] / r * lerp(r, rho, w)); };
        tuckLegs.top = yS + reach;
      }
      // what lies on the shaft: a zip up the inside of the leg, elastic gores at both sides, a pull tab at the back
      const y0 = yB, on = (uu, yy, lift) => { const v = (yy - y0) / (yS - y0), Pp = b.leg(sgn, uu, yy), S2 = b.legSect(yy), C = b.poseLeg(sgn, [sgn * S2.cx, yy, S2.cz]), dx = Pp[0] - C[0], dz = Pp[2] - C[2], dl = Math.hypot(dx, dz) || 1, off = e + 0.25 + topFlare * smooth(0.75, 1, clamp(v, 0, 1)) - tk * (1 - smooth(0, tuck, clamp(v, 0, 1))) + pipeAt(uu, yy, dl) + lift; return [Pp[0] + dx / dl * off, Pp[1], Pp[2] + dz / dl * off]; };
      const uOf = fn => { let bu = 0, bv = -Infinity; for (let i = 0; i < 72; i++) { const v = fn(b.leg(sgn, i / 72, (hA + yS) / 2)); if (v > bv) { bv = v; bu = i / 72; } } return bu; };
      // shoe.fillet also closes the foot of the boot onto the shaft. Round the ankle, whatever of it stands outside the
      // shaft is drawn in onto the shaft's own surface: fully from just above the ankle bone, less and less over the few
      // centimetres below. So the foot ends on the shaft with no lip, and the hollow between them is a curve, not an edge.
      let sleeveAt = null;   /* where a point lying on the boot's foot has gone, once the foot is drawn onto the shaft */
      if (shoe.fillet && yS > hA + 3) { const P = bootGeo.attributes.position, NS = 48, rows = new Map(), y1 = K[1] + 0.8 * k, y0 = K[1] - 3.6 * k, yCap = y1 + 0.9 * k;
        const ring = yq => { const yy = Math.min(yq, yCap) - up /* the leg is asked by its height at rest; the foot's points are where the stance has put them */, key = Math.round(yy * 4); if (!rows.has(key)) { const S2 = b.legSect(yy), C = b.poseLeg(sgn, [sgn * S2.cx, yy, S2.cz]), a = []; for (let i = 0; i < NS; i++) { const Q = on(i / NS, yy, 0.14); a.push([Math.atan2(Q[0] - C[0], Q[2] - C[2]), Math.hypot(Q[0] - C[0], Q[2] - C[2])]); } rows.set(key, { C, a }); } return rows.get(key); };
        // one point of the boot's foot, brought onto the shaft; `top`: how far the point belongs to the top of the foot (0 to 1).
        // Where the top of the foot passed under the leg, well inside the shaft's line, it is kept a little inside the sleeve:
        // brought right out, it lay in the sleeve as a second layer and flickered through it. `extra`: this far off the sleeve
        const pull = (x, yy, z, top, extra) => { const w0 = smooth(y0, y1, yy); if (w0 <= 0) return null;
          const R = ring(yy), dx = x - R.C[0], dz = z - R.C[2], dl = Math.hypot(dx, dz), an = Math.atan2(dx, dz); if (dl < 1e-3) return null;
          /* the instep stands free in front of the shaft: only the sides and the back of the foot are drawn onto it */
          const front = smooth(0.25, 0.8, (dx * f[0] + dz * f[2]) / dl), w = w0 * (1 - front); if (w <= 0) return null; let best = 0, bd = 9; for (let n = 0; n < NS; n++) { let d = Math.abs(R.a[n][0] - an); if (d > PI) d = TAU - d; if (d < bd) { bd = d; best = n; } }
          /* between the two nearest places round the shaft, so the foot lies evenly on it and not in facets */
          const nb = [R.a[(best + 1) % NS], R.a[(best + NS - 1) % NS]].map(q => { let d = Math.abs(q[0] - an); if (d > PI) d = TAU - d; return [d, q[1]]; }).sort((p1, p2) => p1[0] - p2[0])[0], rs = (R.a[best][1] * nb[0] + nb[1] * bd) / Math.max(1e-6, nb[0] + bd) + extra;
          const f2 = lerp(dl, rs - 0.3 * top, w) / dl; return [R.C[0] + dx * f2, lerp(yy, Math.min(yy, yCap), 1 - front), R.C[2] + dz * f2, dx / dl, dz / dl, w]; };
        sleeveAt = (Q, extra) => { const r = pull(Q[0], Q[1], Q[2], 0, extra); return r ? [r[0], r[1], r[2]] : Q; };
        const rad = new Map();
        for (let i = 0; i < P.count; i++) { const col = i % 29, r = pull(P.getX(i), P.getY(i), P.getZ(i), smooth(0.3, 0.75, Math.sin((sgn > 0 ? col / 28 : 1 - col / 28) * TAU)), 0.11 * smooth(0.16, 0.24, Math.floor(i / 29) / (P.count / 29 - 1) * sT)); if (!r) continue;   /* the sections in front of the ankle lean forward and come to lie over those behind it; they are kept a hair further out, or the two flicker through each other */ P.setXYZ(i, r[0], r[1], r[2]); rad.set(i, [r[3], r[4], r[5]]); }
        P.needsUpdate = true; bootGeo.computeVertexNormals();
        /* where the foot lies on the shaft it is lit as the shaft is, straight out from the leg, so no line shows where the sleeve ends */
        { const n = bootGeo.attributes.normal; for (const [i, [nx, nz, w]] of rad) { const t = w * w, x = lerp(n.getX(i), nx, t), yv = lerp(n.getY(i), 0, t), z = lerp(n.getZ(i), nz, t), l2 = Math.hypot(x, yv, z) || 1; n.setXYZ(i, x / l2, yv / l2, z / l2); } }
        { const n = bootGeo.attributes.normal, W = 29, nv = P.count / W - 1; for (let j = 0; j <= nv; j++) { const a = j * W, c = a + 28, x = n.getX(a) + n.getX(c), yv = n.getY(a) + n.getY(c), z = n.getZ(a) + n.getZ(c), l2 = Math.hypot(x, yv, z) || 1; n.setXYZ(a, x / l2, yv / l2, z / l2); n.setXYZ(c, x / l2, yv / l2, z / l2); } } }
      // shoe.frontSeam: a seam down the middle of the front, from the top of the shaft over the instep to the tip of the toe,
      // where the two halves of the upper are joined. It is a narrow dark line lying on the leather.
      if (shoe.frontSeam) { const uT = sgn > 0 ? 0.25 : 0.75, hw = 0.075 * k, uF0 = uOf(P => P[2]), foot = [], pts = [], side = P => (P[0] - K[0]) * l[0] + (P[2] - S.cz) * l[2];
        for (let i = 0; i <= 70; i++) { const Q = bootFoot(uT, lerp(0.24, sT * 0.992, i / 70) / sT), B = Q.bent || bend(Q); foot.push(placeBent([B[0] + 0.05, B[1] + 0.08, B[2]])); }
        if (yS > hA + 3) { /* on the shaft it runs down the place that lies straight above the seam on the foot, so the two are one line */
          const yEnd = yB + 0.1, s0 = side(foot.reduce((a, c) => Math.abs(c[1] - (yEnd + up)) < Math.abs(a[1] - (yEnd + up)) ? c : a)); let uF = uF0, bd = 1e9;
          for (let n = -24; n <= 24; n++) { const u2 = (((uF0 + n * 0.004) % 1) + 1) % 1, d = Math.abs(side(on(u2, yEnd + 2, 0.09)) - s0); if (d < bd) { bd = d; uF = u2; } }
          for (let i = 0; i <= 28; i++) pts.push(on(uF, lerp(yS - 0.1, yEnd, i / 28), 0.09)); }
        for (const Z of foot) if (!pts.length || Z[1] < pts[pts.length - 1][1] - 0.02) pts.push(Z);
        add(gridGeo(2, pts.length - 1, (uu, t) => { const B = pts[Math.round(t * (pts.length - 1))], d = (uu - 0.5) * 2 * hw; return [B[0] + l[0] * d, B[1], B[2] + l[2] * d]; }), 'seamDark'); }
      if (yS > hA + 3 && (shoe.zip || shoe.gore || shoe.tab)) {
        const strip = (u0, du, q0, q1, mat, lift = 0.1, wide = v => 1) => add(gridGeo(6, 26, (uu, v) => on(u0 + (uu - 0.5) * du * wide(v), lerp(q0, q1, v), lift)), mat);
        const uIn = uOf(P => -sgn * P[0]), uOut = uOf(P => sgn * P[0]), uBack = uOf(P => -P[2]);
        if (shoe.zip && !shoe.zipFoot) strip(uIn, 0.016, hA - 1.5, yS - 0.2, shoe.zip);
        // shoe.zipFoot: the zip is one straight line down the inside of the boot, from the top of the shaft to the sole, leaning
        // a little forward on its way down. It is found on the two surfaces it crosses: on the shaft, at each height, the place
        // round the leg that lies that far forward; on the foot of the boot, on each section, the height where the line passes.
        if (shoe.zip && shoe.zipFoot) {
          const fwd = P => (P[0] - K[0]) * f[0] + (P[2] - S.cz) * f[2], uFront = uOf(P => P[2]), mixU = (a, c, t) => { const d = ((c - a + 1.5) % 1) - 0.5; return (((a + d * t) % 1) + 1) % 1; };
          const d0 = fwd(on(uIn, yS, 0)) + 0.5 * k, yZ = on(uIn, yS, 0)[1] - up, lineD = yy => d0 + 0.17 * (yZ - yy), hw = 0.2 * k;
          add(gridGeo(2, 30, (uu, t) => { const yy = lerp(yS - 0.15, yB, t), want = lineD(on(uIn, yy, 0.1)[1] - up) + (uu - 0.5) * 2 * hw;   /* by the height the point really has, as on the foot, so the two parts are one line in any stance */ let lo = -0.45, hi = 0.75; for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (fwd(on(mixU(uIn, uFront, m), yy, 0.1)) < want) lo = m; else hi = m; } return on(mixU(uIn, uFront, (lo + hi) / 2), yy, 0.1); }), shoe.zip);
          // On the foot the line is looked for on the surface as it finally lies (drawn onto the shaft round the ankle), not as
          // it lay before: found on the old surface and then moved with it, the zip came out beside the shaft's own, as a second one.
          const pts = [], secU = t => sgn > 0 ? 0.25 + 0.5 * t : 0.75 - 0.5 * t, at = (sv, t) => { const Q = bootFoot(secU(t), sv / sT), B = Q.bent || bend(Q), Z = placeBent([B[0], B[1], B[2] - 0.1]); return sleeveAt ? sleeveAt(Z, 0.1) : Z; }, miss = Pw => fwd(Pw) - lineD(Pw[1] - up);
          for (let i = 0; i <= 80; i++) { const sv = lerp(0.14, 0.66, i / 80); let lo = 0.04, hi = 0.97; if (!(miss(at(sv, lo)) > 0 && miss(at(sv, hi)) < 0)) continue; for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (miss(at(sv, m)) > 0) lo = m; else hi = m; } pts.push(at(sv, (lo + hi) / 2)); }
          pts.sort((p1, p2) => p2[1] - p1[1]);
          if (pts.length > 1) add(gridGeo(2, pts.length - 1, (uu, t) => { const B = pts[Math.round(t * (pts.length - 1))], d = (uu - 0.5) * 2 * hw; return [B[0] + f[0] * d, B[1], B[2] + f[2] * d]; }), shoe.zip);
        }
        if (shoe.gore) for (const u0 of [uIn, uOut]) strip(u0, 0.17, hA + 2.2, yS - 0.5, shoe.gore, 0.08, v => Math.sqrt(Math.min(1, v / 0.3)) * (0.8 + 0.2 * v));   // rounded at the bottom, a little wider at the top
        if (shoe.tab) strip(uBack, 0.035, yS - 1.6, yS + 2.8, shoe.tab, 0.22);
      }
      if (shoe.wedge) {
        // One skin from the floor to the knee: level slices, each a closed outline between a back line and a front line. Low down it is
        // the outline of the sole, higher up that of the straight shaft; in between the front line comes back over the toe and the
        // instep. So the leather goes on down past the foot to the floor, and the shoe stands on one closed wedge with no heel of its own.
        // Own axes: x forward from the ankle, y up from the floor, z to the outside. It is all worked out on the leg at rest; the foot
        // then stays flat under the ankle while the shaft swings out with the leg.
        const V3 = SF.vec, g0 = G - up, K0 = [sgn * S.cx, hA, S.cz], yK = hA - g0, yTop = yS - g0; let yCut = yTop, hemC = null;
        const W = (x, y, z) => { const P = [K0[0] + f[0] * x + l[0] * z, y + g0, K0[2] + f[2] * x + l[2] * z], w = smooth(-3, 5, y - yK), F2 = [P[0] + K[0] - K0[0], P[1] + up, P[2]]; return w > 0 ? V3.lerp3(F2, b.poseLeg(sgn, P), w) : F2; };
        // how far the bare leg reaches each way at a height, from its own middle, and where that middle is
        const bare = y => { const yy = y + g0, S2 = b.legSect(yy), cx = (sgn * S2.cx - K0[0]) * f[0] + (S2.cz - K0[2]) * f[2], cz = (sgn * S2.cx - K0[0]) * l[0] + (S2.cz - K0[2]) * l[2], a = [0, 0, 0, 0]; for (let i = 0; i < 72; i++) { const Q = b.lower(sgn, i / 72, yy), x = (Q[0] - K0[0]) * f[0] + (Q[2] - K0[2]) * f[2] - cx, z = (Q[0] - K0[0]) * l[0] + (Q[2] - K0[2]) * l[2] - cz; a[0] = Math.min(a[0], x); a[1] = Math.max(a[1], x); a[2] = Math.min(a[2], z); a[3] = Math.max(a[3], z); } return { cx, cz, a }; };
        const bareC = new Map(), bareAt = y => { const key = Math.round(y * 8); if (!bareC.has(key)) bareC.set(key, bare(key / 8)); return bareC.get(key); };
        const full = [0, 0, 0, 0]; for (let i = 0; i <= 24; i++) { const A = bareAt(lerp(yK + 6, yTop, i / 24)).a; for (let n = 0; n < 4; n++) full[n] = n % 2 ? Math.max(full[n], A[n]) : Math.min(full[n], A[n]); }   // a straight shaft: the width the leg has at its fullest, nearly all the way
        // Trousers: worn over the boot if the hem is wide enough to go round it, with the boot stopping inside the hem. Narrower ones are
        // tucked into it: `tuckLegs` draws a point of the cloth in to the leg inside the shaft, and above it lets it out again.
        if (legs && legs.sect && legs.hem < yS) { const c = legs.sect(legs.hem + 0.5), X = sgn * c.cx - K0[0], Z = c.cz - K0[2], x = X * f[0] + Z * f[2];
          if (x + c.rz > 7.0 * k && x - c.rz < -6.6 * k) { yCut = Math.min(yTop, Math.max(hA + 7, legs.hem + 0.6) - g0); hemC = y => { const c2 = legs.sect(Math.max(legs.hem, y + g0)), X2 = sgn * c2.cx - K0[0], Z2 = c2.cz - K0[2]; return [X2 * f[0] + Z2 * f[2], X2 * l[0] + Z2 * l[2], c2.rz - 1.1, c2.rx - 1.1]; }; }   // hemC: the boot's top is drawn in where the hem would be too small for it
          else {
            const axis = []; for (let y = Math.min(legs.hem, hA) - 3; y <= yS + 16; y += 0.5) { const S2 = b.legSect(y), C = b.poseLeg(sgn, [sgn * S2.cx, y, S2.cz]); axis.push({ y, C, rx: S2.rx, rz: S2.rz }); }
            let most = 0; for (let i = 0; i <= 10; i++) { const y = lerp(Math.max(legs.hem, hA + 4), yS, i / 10), c2 = legs.sect(y), S2 = b.legSect(y); most = Math.max(most, c2.rx - S2.rx, c2.rz - S2.rz); }
            const reach = clamp(3.2 * most, 5, 14);   // the fuller the cloth, the higher above the boot it begins to draw in
            tuckLegs = Q => { let n = 0, bd = 1e9; for (let i = 0; i < axis.length; i++) { const d = V3.dist(axis[i].C, Q); if (d < bd) { bd = d; n = i; } } if (n === axis.length - 1) return Q;
              const A = axis[n], T = V3.norm(V3.sub(axis[Math.min(axis.length - 1, n + 1)].C, axis[Math.max(0, n - 1)].C)), h = V3.dot(V3.sub(Q, A.C), T), yy = A.y + h, w = 1 - smooth(yS - 1.5, yS + reach, yy); if (w <= 0) return Q;
              const O = [0, 1, 2].map(i => A.C[i] + T[i] * h), dv = V3.sub(Q, O), r = V3.len(dv) || 1e-6, rho = 1 / Math.sqrt((dv[0] * dv[0] + dv[1] * dv[1]) / (r * r * A.rx * A.rx) + dv[2] * dv[2] / (r * r * A.rz * A.rz)) + lerp(-0.6, 0.55, smooth(yS - 14, yS - 3, yy)); if (r <= rho) return Q;
              return [0, 1, 2].map(i => O[i] + dv[i] / r * lerp(r, rho, w)); };
          } }
        const extAt = y => { const A = bareAt(y); return A.a.map((v, n) => (n < 2 ? A.cx : A.cz) + lerp(v, full[n], 0.88) + (n % 2 ? 1 : -1) * (e + 0.2)); };
        const yJ = Math.min(yK + 17 * k, yTop - 3), J = extAt(yJ), xh = -6.9 * k, xT = xh + 0.99 * L, hB = yK - 3.2 * k;   // yJ: from here up it is a plain shaft; xh: the back of the heel, xT: the tip of the toe
        const back = SF.pchip([0, 0.45 * hB, hB, yK + 3.2 * k, yJ], [xh + 1.1 * k, xh + 0.35 * k, xh, Math.max(xh + 1.1 * k, J[0] + 0.9 * k), J[0]]);
        const front = SF.pchip([0, 2.4 * k, 3.9 * k, 4.9 * k, 5.6 * k, 6.7 * k, 8.6 * k, 11.4 * k, 15 * k, 20 * k, yJ], [xT - 0.2 * k, xT, xT - 0.55 * k, xT - 1.75 * k, xT - 3.6 * k, xT - 6.2 * k, xT - 8.3 * k, xT - 9.9 * k, Math.max(J[1], xT - 11.3 * k) + 0.4 * k, J[1] + 0.2 * k, J[1]]);
        const base = SF.pchip([0, 0.14, 0.35, 0.5, 0.68, 0.84, 1], [3.5, 3.75, 3.85, 4.15, 4.75, 4.75, 4.4].map(v => v * k)), cen = SF.pchip([0, 0.4, 1], [0, 0.25 * k, 0.45 * k]);
        const sec = y => { if (y >= yJ) { const A = extAt(y); return { a: A[0], c: A[1], w: (A[3] - A[2]) / 2, m: (A[2] + A[3]) / 2, t: 1 }; } const B = y > yK ? bareAt(y) : null, q = B ? 0.55 * smooth(yK, yK + 2, y) : 0, over = B ? { x: B.cx + (B.a[0] + B.a[1]) / 2, hx: (B.a[1] - B.a[0]) / 2 + q, z0: B.cz + B.a[2] - q, z1: B.cz + B.a[3] + q } : null, t = smooth(yK - 6 * k, yJ + 1, y); return { a: B ? Math.min(back(y), over.x - over.hx - 0.1) : back(y), c: B ? Math.max(front(y), over.x + over.hx + 0.1) : front(y), w: (J[3] - J[2]) / 2, m: (J[2] + J[3]) / 2, t, r: lerp(5.6, 8.5, smooth(4 * k, 9 * k, y)) * k, over }; };   // over: the leg itself, which the boot must clear where it narrows at the ankle
        // half the width and the middle of slice s at x
        const wide = (s, x) => { const X = clamp((x - s.a) / (s.c - s.a), 0, 1), we = s.w * Math.sqrt(Math.max(0, 1 - Math.pow(2 * X - 1, 2))); if (s.t >= 1) return we; const F = clamp((x - s.a) / (xT - s.a), 0, 1), h = clamp(F / 0.15, 0, 1), u = clamp((s.c - x) / s.r, 0, 1); return lerp(base(F) * Math.sqrt(1 - (1 - h) * (1 - h)) * Math.pow(Math.max(0, 1 - Math.pow(1 - u, 2.3)), 1 / 2.3), we, s.t); };
        const pt = (s, y, x, sd, out = 0) => { const F = clamp((x - s.a) / (xT - s.a), 0, 1), zL = s.over && Math.abs(x - s.over.x) < s.over.hx ? Math.sqrt(1 - Math.pow((x - s.over.x) / s.over.hx, 2)) : 0, mz = lerp(cen(F), s.m, s.t), z0 = mz + sd * wide(s, x), zo = zL ? lerp(mz, sd > 0 ? s.over.z1 : s.over.z0, zL) : z0, z = (sd > 0 ? Math.max(z0, zo) : Math.min(z0, zo)) + sd * out, toe = smooth(0.62, 1, F) * (1 - s.t);
          const fold = shoe.slouch * 0.16 * Math.exp(-Math.pow((y - yK - 3.0 * k) / (5.5 * k), 2)) * Math.sin(1.2 * y / k + 1.7 * Math.sin(0.35 * x / k + 0.2 * z / k) + 0.16 * z / k) * (0.6 + 0.4 * Math.cos(0.5 * x / k - 0.25 * z / k)), xm = (s.a + s.c) / 2, g = 1 + fold;   // soft folds round the ankle
          let px = xm + (x - xm) * g - 0.16 * (z + 2.5 * k) * toe, pz = s.m * s.t + (z - s.m * s.t) * g;
          if (hemC && y > legs.hem - g0 - 5) { const H = hemC(y), q = Math.hypot((px - H[0]) / H[2], (pz - H[1]) / H[3]); if (q > 1) { const w = lerp(1, 1 / q, smooth(legs.hem - g0 - 5, legs.hem - g0 - 0.6, y)); px = H[0] + (px - H[0]) * w; pz = H[1] + (pz - H[1]) * w; } }
          return W(px, y, pz); };
        const side = (sd, x, y, out = 0) => pt(sec(y), y, x, sd, out);
        // rows evenly along the front line, then up the shaft
        const ys = [0]; { const N = 600, q = [[0, front(0)]], cum = [0]; for (let i = 1; i <= N; i++) { const y = yJ * i / N; q.push([y, front(y)]); cum.push(cum[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); } for (let n = 1, j = 0; n <= 90; n++) { const c = cum[N] * n / 90; while (j < N - 1 && cum[j + 1] < c) j++; ys.push(q[j + 1][0]); } for (let n = 1; n <= 26; n++) ys.push(lerp(yJ, yTop, n / 26)); if (yCut < yTop) { while (ys.length > 2 && ys[ys.length - 1] >= yCut) ys.pop(); ys.push(yCut); } }
        const secs = ys.map(sec);
        add(gridGeo(80, ys.length - 1, (u, v) => { const n = Math.round(v * (ys.length - 1)), s = secs[n], th = u * TAU; return pt(s, ys[n], lerp(s.a, s.c, (1 + Math.cos(th)) / 2), Math.sin(th) >= 0 ? 1 : -1); }, true), shoe.upMat);
        // the turned-in edge at the top, so the shaft has a thickness and a dark inside
        if (yCut >= yTop) add(gridGeo(80, 3, (u, v) => { const th = u * TAU, c = Math.cos(th), sd = Math.sin(th) >= 0 ? 1 : -1, n = Math.round(v * 3), y = yTop - [0, 0, 1.2, 2.6][n], s = sec(y), X = 1 - [0, 0.035, 0.045, 0.05][n], x = (s.a + s.c) / 2 + (s.c - s.a) / 2 * c, P = pt(s, y, x, sd), C = W((s.a + s.c) / 2, y, s.m); return V3.lerp3(C, P, X); }, true), 'seamBrown');
        // the sole: a thin dark edge on the floor, and the tread
        add(gridGeo(80, 4, (u, v) => { const s = secs[0], th = u * TAU, x = lerp(s.a, s.c, (1 + Math.cos(th)) / 2), sd = Math.sin(th) >= 0 ? 1 : -1, Q = pt(s, 0, x, sd, 0.05), C = W(lerp(s.a, s.c, 0.5), 0, 0); return v < 0.5 ? [Q[0], Q[1] + 0.32 * (1 - 2 * v), Q[2]] : V3.lerp3(Q, C, 2 * v - 1); }, true), 'seamDark');
        // the windows: on each side, under the arch, a piece of wood shows, its back edge upright and its front edge curving down to the floor
        const D = xT - xh, dB = xh + 0.16 * D, dF = xh + 0.46 * D, hT = 0.27 * D, x0 = 0.12, hc = d => { const x = clamp((d - dB) / (dF - dB), 0, 1); return hT * (1 - Math.pow(clamp((x - x0) / (1 - x0), 0, 1), 1.7)); };
        const studs = [], lip = [], stud = (sd, d, h) => studs.push([side(sd, d, h), V3.norm(V3.cross(V3.sub(side(sd, d + 0.2, h), side(sd, d - 0.2, h)), V3.sub(side(sd, d, h + 0.2), side(sd, d, h - 0.2)))), sd]);
        for (const sd of [1, -1]) {
          add(gridGeo(40, 18, (u, t) => { const d = lerp(dB, dF, u); return side(sd, d, t * hc(d), 0.03); }), 'wood');
          const rim = [...Array(19)].map((_, i) => [dB, hT * i / 18]).concat([...Array(60)].map((_, i) => { const d = lerp(dB, dF, (i + 1) / 60); return [d, hc(d)]; }));   // the cut edge of the leather round the wood
          lip.push(gridGeo(rim.length - 1, 6, (u, t) => { const i = Math.round(u * (rim.length - 1)), a = rim[Math.max(0, i - 1)], z = rim[Math.min(rim.length - 1, i + 1)], ln = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, q = (t - 0.5) * 2; return side(sd, rim[i][0] - (z[1] - a[1]) / ln * 0.13 * q, Math.max(0, rim[i][1] + (z[0] - a[0]) / ln * 0.13 * q), 0.02 + 0.07 * (1 - q * q)); }));
          // nails round the window, a little way into the leather
          const off = 0.6 * k, path = [...Array(30)].map((_, i) => [dB - off, lerp(0.6 * k, hT, i / 29)]); for (let i = 0; i <= 12; i++) { const a = PI - (PI / 2) * i / 12; path.push([dB + off * Math.cos(a), hT + off * Math.sin(a)]); }
          for (let i = 0; i <= 80; i++) { const d = lerp(dB, dF, i / 80), g = Math.atan2(hc(d + 0.03) - hc(d - 0.03), 0.06) * smooth(0, 4, i); path.push([d - off * Math.sin(g), hc(d) + off * Math.cos(g)]); }
          const P2 = path.filter(q => q[1] >= 0.58 * k), cum = [0]; for (let i = 1; i < P2.length; i++) cum.push(cum[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1])); const tot = cum[cum.length - 1], N = Math.round(tot / (1.25 * k));
          for (let n = 0; n <= N; n++) { const c = tot * n / N; let j = 0; while (j < cum.length - 2 && cum[j + 1] < c) j++; const w = (c - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); stud(sd, lerp(P2[j][0], P2[j + 1][0], w), lerp(P2[j][1], P2[j + 1][1], w)); }
          stud(sd, xh + 2.0 * k, 0.6 * k);   // and one at the back corner
        }
        add(mergeGrid(lip), shoe.upMat);
        // nails along the bottom edge, from one window round the toe to the other
        { const h = 0.6 * k, s = sec(h), xs = dF + 1.9 * k, ring = []; for (let i = -150; i <= 150; i++) { const q = i / 150; ring.push([s.c - (s.c - xs) * q * q, q < 0 ? 1 : -1]); }
          const R = ring.map(([x, sd]) => pt(s, h, Math.min(x, s.c - 0.002), sd)), cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + V3.dist(R[i], R[i - 1])); const tot = cum[R.length - 1], N = Math.round(tot / (1.25 * k));
          for (let n = 0; n <= N; n++) { const c = tot * n / N; let j = 0; while (j < R.length - 2 && cum[j + 1] < c) j++; const n0 = V3.norm(V3.cross(V3.sub(R[Math.min(R.length - 1, j + 3)], R[Math.max(0, j - 3)]), [0, 1, 0])); studs.push([V3.lerp3(R[j], R[j + 1], (c - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])), n0, 0]); } }
        { const c = W(2 * k, 0, 0), r = 0.19 * k; add(mergeGrid(studs.map(([Q, n0]) => { const ss = (Q[0] - c[0]) * n0[0] + (Q[2] - c[2]) * n0[2] < 0 ? -1 : 1, n = n0.map(x => x * ss), t = V3.norm(V3.cross([0, 1, 0], n)), w = V3.cross(n, t); return gridGeo(8, 4, (u, v) => { const a = u * TAU, rr = r * Math.sin(v * PI / 2), hh = 0.6 * r * Math.cos(v * PI / 2) + 0.03; return [0, 1, 2].map(i => Q[i] + t[i] * rr * Math.cos(a) + w[i] * rr * Math.sin(a) + n[i] * hh); }, true); })), 'silver'); }
        // seams: one down each side from the top of the shaft to the window, and a narrow strip down the back to the floor, caught at the top by a white stitch
        { const xs = y => { const s = sec(Math.max(y, yJ)); return lerp(dB + 0.22 * (dF - dB), (s.a + s.c) / 2 + 0.2 * k, smooth(hT, yJ + 2, y)); }, y0 = hc(xs(hT));
          for (const sd of [1, -1]) add(gridGeo(2, 110, (u, v) => { const y = lerp(y0, yCut - 0.05, v); return side(sd, xs(y) + (u - 0.5) * 0.15 * k, y, 0.05); }), 'seamBrown');
          const bk = (y, z, out) => { const s = sec(y), hw = 0.42 * k; let x = s.a; for (let n = 0, lo = s.a, hi = (s.a + s.c) / 2; n < 20; n++) { x = (lo + hi) / 2; if (wide(s, x) < Math.abs(z)) lo = x; else hi = x; } const Q = pt(s, y, x, z < 0 ? -1 : 1); return [Q[0] - f[0] * out, Q[1], Q[2] - f[2] * out]; };
          add(gridGeo(8, 110, (u, v) => bk(lerp(0.3, yCut - 0.05, v), (u - 0.5) * 0.9 * k, 0.05 + 0.06 * Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 4))))), shoe.upMat);
          for (const q of [-1, 1]) add(gridGeo(2, 110, (u, v) => bk(lerp(0.3, yCut - 0.05, v), q * 0.47 * k + (u - 0.5) * 0.1 * k, 0.07)), 'seamBrown');
          if (yCut >= yTop) add(gridGeo(6, 2, (u, v) => bk(yTop - 0.9 + (v - 0.5) * 0.22, (u - 0.5) * 1.15 * k, 0.15)), 'white'); }
      }
      if (shoe.engineer) {
        const V3 = SF.vec, kk = clamp(k, 0.85, 1.35), mixU = (a, c, t) => { const d = ((c - a + 1.5) % 1) - 0.5; return (((a + d * t) % 1) + 1) % 1; };
        // a tube along a path given in the figure's own space; nrm keeps its section from twisting where the path turns upright
        const tubeW = (pt, r, m, n = 18, closed = false, nrm = [0, 1, 0]) => add(gridGeo(8, n, (u, v) => {
          const C = pt(v), D = pt(closed ? (v + 0.01) % 1 : Math.min(1, v + 0.01)), E = pt(closed ? (v + 0.99) % 1 : Math.max(0, v - 0.01)), T = V3.norm(V3.sub(D, E));
          let n1 = V3.cross(nrm, T); if (V3.len(n1) < 1e-5) n1 = [1, 0, 0]; n1 = V3.norm(n1); const n2 = V3.cross(T, n1), a = u * TAU;
          return [0, 1, 2].map(i => C[i] + r * (Math.cos(a) * n1[i] + Math.sin(a) * n2[i]));
        }, true), m);
        // the welt: a row of pale stitching on the ledge of the sole, round the forefoot and back along both sides
        { const wo = 0.62 * shoe.welt, sA = 0.14;
          tube(t => { if (t < 0.36) { const q = lerp(sA, 0.8, t / 0.36), z = mid(Math.min(q, 0.84)) - (Wd(q) + wo); return [sl(q, z), 0.03, z]; }
            if (t > 0.64) { const q = lerp(0.8, sA, (t - 0.64) / 0.36), z = mid(Math.min(q, 0.84)) + (Wd(q) + wo); return [sl(q, z), 0.03, z]; }
            const a = lerp(-PI / 2, PI / 2, (t - 0.36) / 0.28), q = 0.8 + (sT - 0.8) * Math.pow(Math.cos(a), 2 / tn) * (1 + wo / (L * (sT - 0.8)) * 0.6), z = mid(0.84) + (half(0.8) + wo) * sq(Math.sin(a), 2 / tn); return [sl(Math.min(q, sT + 0.03), z), 0.03, z]; }, 0.075, 'weltTan', 90); }
        if (yS > hA + 6) {
          const uIn = uOf(P => -sgn * P[0]), uOut = uOf(P => sgn * P[0]), uBack = uOf(P => -P[2]), uFront = uOf(P => P[2]);
          // a frame on the shaft at a point: P, the way out of the leg, along the strap, and up
          const frame = (uu, yy, lift) => { const P = on(uu, yy, lift), n = V3.norm(V3.sub(on(uu, yy, lift + 1), P)), t = V3.norm(V3.cross([0, 1, 0], n)); return { P, n, t, up: V3.cross(n, t) }; };
          const at = (F, a, c, d) => [0, 1, 2].map(i => F.P[i] + F.t[i] * a + F.up[i] * c + F.n[i] * d);
          // the instep strap: round the ankle, a little higher over the instep than at the back
          const sw = 2.4 * kk, ycs = uu => hA + 3.0 + 1.0 * Math.cos(TAU * (uu - uFront));
          add(gridGeo(72, 3, (uu, v) => on(uu, ycs(uu) + (v - 0.5) * sw, 0.14 + 0.05 * Math.sin(PI * v)), true), 'strapL');
          // its buckle on the outside of the foot, towards the front: a heavy rounded frame, with its prong
          { const uB = mixU(uOut, uFront, 0.22), F = frame(uB, ycs(uB), 0.2), ha = 2.3 * kk, hb = 2.0 * kk;
            tubeW(t => at(F, ha * sq(Math.cos(TAU * t), 0.55), hb * sq(Math.sin(TAU * t), 0.55), 0.14), 0.31 * kk, 'pewter', 40, true, F.n);
            tubeW(t => at(F, lerp(-0.3 * ha, ha, t), 0, 0.3), 0.1 * kk, 'silver', 4, false, F.n);
            // the keeper, a metal band round the strap behind the buckle, and the strap's metal tip beyond it
            const uK = mixU(uOut, uBack, 0.12), K2 = frame(uK, ycs(uK), 0.22); tubeW(t => at(K2, 0.42 * kk * sq(Math.cos(TAU * t), 0.5), (sw / 2 + 0.12) * sq(Math.sin(TAU * t), 0.5), 0), 0.13 * kk, 'pewter', 24, true, K2.n);
            const uT = mixU(uOut, uBack, 0.3), T2 = frame(uT, ycs(uT), 0.24); add(gridGeo(10, 6, (uu, v) => at(T2, lerp(-1.5, 1.5, v) * kk, (uu - 0.5) * sw * 0.86 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 2 * v - 1), 2.4))), 0.1 * Math.sin(PI * uu))), 'pewter'); }
          // a round concho on the strap at each side of the heel, and the curb chain hung between them round the back of the heel
          const uC = [mixU(uOut, uBack, 0.36), mixU(uIn, uBack, 0.36)], cP = [];
          for (const uc of uC) { const F = frame(uc, ycs(uc), 0.2), R = 1.0 * kk; cP.push(at(F, 0, -0.7 * kk, 0.2));
            add(gridGeo(20, 5, (uu, v) => { const r = R * Math.min(1, v / 0.8), h = v < 0.8 ? 0.1 + 0.09 * (1 - Math.pow(v / 0.8, 2)) : 0.1 * (1 - (v - 0.8) / 0.2); return at(F, r * Math.cos(TAU * uu), r * Math.sin(TAU * uu), h); }, true), 'silver'); }
          { const low = (q, yk, sd) => { const z = mid(q) + sd * ((half(q) + e) * 0.94 * Math.min(1, Math.sqrt(q / 0.05)) + 0.2); return place([q * L - (q < 0.03 ? 0.2 : 0), yk * k, z]); };
            const side = sd => [low(0.17, 6.4, sd), low(0.1, 3.8, sd), low(0.045, 2.6, sd), low(0.012, 2.2, sd)];
            const pts = [cP[0], ...side(1), place([-0.22, 2.15 * k, mid(0)]), ...side(-1).reverse(), cP[1]];
            const cr = t => { const n = pts.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
              return [0, 1, 2].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * f * f * f)); };
            const SM = 160, smp = [cr(0)], cum = [0]; for (let i = 1; i <= SM; i++) { smp.push(cr(i / SM)); cum.push(cum[i - 1] + V3.dist(smp[i - 1], smp[i])); }
            const total = cum[SM], atLen = d => { d = clamp(d, 0, total); let j = 0; while (j < SM - 1 && cum[j + 1] < d) j++; return V3.lerp3(smp[j], smp[j + 1], (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])); };
            // each link is a flattened ring, every other one tilted the other way: a curb chain lies as a flat, twisted band
            const ha = 0.82 * kk, hb = 0.5 * kk, wr = 0.17 * kk, N = Math.max(4, Math.round(total / (1.06 * kk))), links = [];
            for (let i = 0; i < N; i++) { const d = (i + 0.5) / N * total, C = atLen(d), T = V3.norm(V3.sub(atLen(d + 0.3), atLen(d - 0.3)));
              let n1 = V3.cross(T, [0, 1, 0]); if (V3.len(n1) < 1e-5) n1 = [1, 0, 0]; n1 = V3.norm(n1); const n2 = V3.cross(T, n1), al = 0.9 + (i % 2 ? 0.55 : -0.55), B = [0, 1, 2].map(c => n1[c] * Math.cos(al) + n2[c] * Math.sin(al)), W = V3.cross(T, B);
              links.push(gridGeo(6, 12, (u, v) => { const cx = Math.cos(TAU * v), sx = Math.sin(TAU * v), rl = Math.hypot(cx * hb, sx * ha) || 1, ox = cx * hb / rl, ob = sx * ha / rl, cs = Math.cos(TAU * u), ss = Math.sin(TAU * u);
                return [0, 1, 2].map(c => C[c] + T[c] * (ha * cx + wr * cs * ox) + B[c] * (hb * sx + wr * cs * ob) + W[c] * wr * ss); }, true)); }
            add(mergeGrid(links), 'pewter'); }
          // the back stay, a strip up the back seam
          add(gridGeo(4, 26, (uu, v) => on(uBack + (uu - 0.5) * 0.07, lerp(hA + 4.2, yS - 0.2, v), 0.07 + 0.05 * Math.sin(PI * uu))), 'strapL');
          if (yS >= hA + shoe.ankle - 0.01 && yS > hA + 14) {
            // the top of the shaft has a rolled edge, and a small strap and buckle at the outside to draw it in
            tubeW(t => on(t, yS, 0), 0.17, shoe.upMat, 56, true);
            const yT = yS - 2.5, du = 0.26; add(gridGeo(14, 2, (uu, v) => on(uOut + (uu - 0.5) * du, yT + (v - 0.5) * 1.5 * kk, 0.12 + 0.04 * Math.sin(PI * v))), 'strapL');
            const F = frame(mixU(uOut, uBack, 0.2), yT, 0.16); tubeW(t => at(F, 0.7 * kk * sq(Math.cos(TAU * t), 0.5), 0.98 * kk * sq(Math.sin(TAU * t), 0.5), 0.08), 0.1 * kk, 'silver', 28, true, F.n);
            tubeW(t => at(F, lerp(-0.6, 0.7, t) * kk, 0, 0.16), 0.06 * kk, 'silver', 3, false, F.n);
          }
        }
      }
    }
  }
  const extra = shoe && shoe.kind ? shoe.sole + shoe.platform : 0;
  return { parts, worn, tuck: tuckLegs, lift: lift - up + extra, footX: Math.abs(K[0]), balls: [], at: (d, w, h) => place([xa + d, h, w]) };   // at: a point in the posed foot, from the ankle along the foot, sideways and up from the sole (for the bones)
}
