// A metallic cloth has nothing to reflect in an empty scene and renders black, so foil gets a plain studio
// surround of its own: a bright ceiling, a dark floor and a few soft light panels.
let _metalEnv = null;
function metalEnv() {
  if (_metalEnv) return _metalEnv;
  const W = 128, H = 64, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = j / (H - 1), u = i / W, panel = Math.pow(Math.max(0, Math.cos(TAU * u * 3)), 6) * Math.exp(-Math.pow((v - 0.62) / 0.16, 2));
    const strip = Math.pow(Math.max(0, Math.cos(TAU * (u * 7 + 0.2))), 30) * Math.exp(-Math.pow((v - 0.5) / 0.3, 2));   // narrow strip lights: the hard glints
    const L = Math.min(255, 14 + 120 * Math.pow(v, 1.8) + 235 * panel + 255 * strip), k = 4 * (j * W + i);
    d[k] = L; d[k + 1] = L; d[k + 2] = Math.min(255, L * 1.04); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); _metalEnv = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  return _metalEnv;
}
// Foil-coated cloth is a mirror, and a smooth mirror reads as plastic. What makes it look like foil is its folds:
// a handful of soft tension creases running round the body, a few of them slanting, each catching its own
// highlight. They are a normal map (periodic, so it tiles with the cloth), not geometry.
let _foilN = null;
function foilNormal() {
  if (_foilN) return _foilN;
  const S = 512, h = new Float32Array(S * S), W = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // creases: mostly across the grain (many periods along v, few along u), each a sharp-topped ridge
  for (let i = 0; i < 5; i++) W.push([Math.round(lerp(-1, 1, rnd())), Math.round(lerp(2, 6, rnd())), rnd() * TAU, lerp(0.5, 1, rnd()), Math.round(lerp(1, 3, rnd())), rnd() * TAU]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S; let a = 0;
    for (const w of W) { const ph = TAU * (w[0] * u + w[1] * v) + w[2] + 1.3 * Math.sin(TAU * (w[4] * u + v) + w[5]); a += w[3] * (1 - Math.pow(Math.abs(Math.sin(ph / 2)), 1.1)) * (0.5 + 0.5 * Math.sin(TAU * (w[4] * u) + w[5] * 2)); }   // each crease fades in and out along its length
    // fine crinkle
    a += 0.012 * Math.sin(TAU * (23 * u + 5 * v) + 4 * Math.sin(TAU * 3 * v)) * Math.sin(TAU * (7 * u - 19 * v) + 2);
    h[j * S + i] = a;
  }
  const d = new Uint8Array(S * S * 4), K = 1.9;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = (h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S]) * K, dy = (h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]) * K, l = Math.hypot(dx, dy, 1), k = 4 * (j * S + i);
    d[k] = 127.5 - 127.5 * dx / l; d[k + 1] = 127.5 - 127.5 * dy / l; d[k + 2] = 127.5 + 127.5 / l; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return (_foilN = t);
}
const FOIL_N = new THREE.Vector2(1, 1);
// Relief of the two leathers, as normal maps from a height field: domed scales with grooves between them, or a fine pebbled grain.
const _relief = {};
function reliefMap(kind) {
  if (kind === 'foil') return foilNormal();
  if (_relief[kind]) return _relief[kind];
  const S = 512, h = new Float32Array(S * S), hs = (a, b, k) => { let x = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(k, 2246822519); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    if (kind === 'scales' || kind === 'flatscales') { const K = SF.snakeSkin(), q = j * S + i; h[q] = 0.75 * smooth(0, 0.11, K.g[q]) + 0.35 * Math.min(0.35, K.g[q]); }   /* flat plates with a soft shoulder and a shallow groove: the skin is nearly smooth */
    else if (kind === 'finescales') { const [d, k, big] = SF.snakeScaleAt(i / S, j / S); h[j * S + i] = big ? 0.55 * (1 - smooth(0.6, 1, d)) + 0.2 * (1 - d * d) : 0.3 * (1 - smooth(0.55, 1, d)) + 0.02 * k; }   /* flat-topped scales with a narrow groove round each, so a highlight runs on from scale to scale */
    else if (kind === 'croc') { const [d, k, big] = SF.crocAt(i / S, j / S); h[j * S + i] = (0.8 + 0.2 * big) * (1 - smooth(0.74, 1, d)) + 0.08 * (1 - d * d) + 0.08 * (k - 0.5) + 0.04 * hs(i >> 1, j >> 1, 21); }   /* flat-topped tiles with a rounded shoulder and a narrow groove, each a hair higher or lower, with a fine grain */
    else if (kind === 'sequin') { const N = 40, r = j * N / S, row = Math.floor(r), c = i * N / S + (row & 1) * 0.5, cx = Math.floor(c), fx = c - cx - 0.5, fy = r - row - 0.5; h[j * S + i] = Math.hypot(fx, fy) * 2 < 0.94 ? 0.5 + 2.6 * (hs(cx % N, row, 11) - 0.5) * fx + 2.6 * (hs(cx % N, row, 12) - 0.5) * fy : 0; }   /* flat discs, each tilted its own way */
    else if (kind === 'sequinrows') { const u = i * 40 / S, cx = Math.floor(u), fx = u - cx - 0.5, v = j * 64 / S + (cx & 1) * 0.5, r = Math.floor(v) % 64, fy = v - Math.floor(v) - 0.5; h[j * S + i] = Math.hypot(fx / 0.47, fy / 0.6) < 0.96 ? 0.25 + 2 * (hs(cx, r, 11) - 0.5) * fx + 1.5 * (hs(cx, r, 12) - 0.5) * fy : 0.1; }   /* upright rows of small discs, each tilted its own way, over a flat mesh */
    else if (kind === 'rib') { const u = (i * 36 / S) % 1; h[j * S + i] = 1.7 * Math.pow(Math.max(0, Math.sin(PI * Math.min(1, u / 0.72))), 0.7) + 0.16 * Math.abs(((j * 96 / S + Math.abs(u - 0.36) * 2) % 1) - 0.5) + 0.15 * hs(i, j, 3); }   /* rounded columns with a groove between them */
    else if (kind === 'finerib') h[j * S + i] = 0.8 * Math.sin(PI * ((i * 96 / S) % 1)) + 0.06 * hs(i, j, 4);
    else if (kind === 'stockinette') { const u = i * 30 / S, f = u - Math.floor(u), v = j * 40 / S + Math.abs(f - 0.5) * 1.5; h[j * S + i] = 2.3 * Math.pow(Math.abs(Math.sin(TAU * f)), 0.6) * (0.72 + 0.28 * Math.cos(TAU * v)) + 0.15 * hs(i, j, 7); }   /* the two legs of every V are plump strands that slant to the middle of the column */
    else if (kind === 'cable') { const u = i * 20 / S, c = Math.floor(u), f = u - c, v = j / S; h[j * S + i] = (c & 1 ? 0.5 * Math.abs(Math.sin(PI * 3 * f)) + 0.45 * smooth(0.2, 0.05, Math.abs(f - 0.5 - 0.1 * Math.sin(TAU * 48 * v))) : 1.9 * smooth(0.19, 0.04, Math.abs(f - 0.5 - 0.2 * Math.sin(TAU * 16 * v + c * 1.7)))) + 0.12 * hs(i >> 1, j >> 1, 5); }   /* wavy ridges, and between them fine ribs with a thin cable */
    else if (kind === 'crochet') { const [, d, t, u] = SF.shellAt(i / S, j / S); h[j * S + i] = 1.5 * Math.sqrt(Math.max(0, d)) + 0.22 * Math.cos(TAU * (3 * u + (u % 1 < 0.5 ? 1 : -1) * t * 1.2)) * d + 0.15 * hs(i, j, 5); }   /* plump little shells, row on row */
    else if (kind === 'crinkle') h[j * S + i] = 0.7 * Math.sin(TAU * 32 * i / S) * Math.sin(TAU * 32 * j / S) + 0.2 * hs(i >> 2, j >> 2, 14);   /* a grid of small puckers */
    else if (kind === 'chain') { const fx = Math.abs((i * 48 / S) % 1 - 0.5) * 2, fy = Math.abs((j * 48 / S) % 1 - 0.5) * 2, k = hs(Math.floor(i * 48 / S), Math.floor(j * 48 / S), 6); h[j * S + i] = 0.5 * (1 - smooth(0.55, 1, Math.max(fx, fy))) + 0.22 * (k - 0.5) * (fx - fy); }   // little plates, each tilted its own way, so they glint separately
    else if (kind === 'rings') h[j * S + i] = 1.5 * Math.sqrt(Math.max(0, 1 - Math.min(1, SF.ringAt(i / S, j / S)[0]) ** 2));
    else if (kind === 'quilt') { const v = j / S * 5, d = Math.abs(v - Math.floor(v) - 0.5) * 2; h[j * S + i] = 4.2 * Math.sqrt(Math.max(0, 1 - d * d)) + 0.5 * smooth(0.45, 1, d) * Math.sin(TAU * 34 * i / S + 3 * hs(Math.floor(v), 0, 9)) * (0.5 + 0.5 * hs(i >> 4, Math.floor(v), 2)); }   // puffed channels, puckered where the stitching pulls them in
    else if (kind === 'kid') {   /* glazed kidskin, worn: a net of fine creases, with coarser ones here and there, on a faint grain. A crease is the border between two cells of a scattered lattice. */
      const edge = (N, k) => { const x = i / S * N, y = j / S * N, cx = Math.floor(x), cy = Math.floor(y); let f1 = 9, f2 = 9; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const gx = cx + a, gy = cy + c, wx = ((gx % N) + N) % N, wy = ((gy % N) + N) % N, d = Math.hypot(gx + hs(wx, wy, k) - x, gy + hs(wx, wy, k + 1) - y); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; } return f2 - f1; };
      h[j * S + i] = 0.9 * smooth(0, 0.3, edge(6, 31)) * (0.4 + 0.6 * hs(i >> 6, j >> 6, 9)) + 0.3 * smooth(0, 0.25, edge(19, 41)) + 0.12 * hs(i >> 1, j >> 1, 3); }
    else if (kind === 'nappa') h[j * S + i] = 0.05 * hs(i >> 1, j >> 1, 3) + 0.5 * Math.sin(TAU * (2 * i + j) / S + 2 * Math.sin(TAU * (i - 2 * j) / S)) + 0.35 * Math.sin(TAU * (3 * j - i) / S + 1.7);   /* no pebble: a trace of grain on long, shallow undulations */
    else h[j * S + i] = 0.16 * hs(i >> 1, j >> 1, 3) + 0.2 * hs(i >> 3, j >> 3, 4) + 0.12 * Math.sin(TAU * (9 * i + 4 * j) / S + 5 * hs(i >> 5, j >> 5, 5));
  }
  const d = new Uint8Array(S * S * 4), K = kind === 'scales' ? 0.55 : kind === 'flatscales' ? 0.2 : kind === 'croc' ? 0.6 : kind === 'nappa' ? 0.28 : kind === 'cable' ? 0.55 : kind === 'finerib' ? 0.7 : kind === 'stockinette' ? 0.8 : kind === 'kid' ? 0.75 : kind === 'quilt' ? 2.2 : 1.4;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let dx, dy; if (kind === 'holofacets') { const [id, , , side, band] = SF.holoFacet(i / S, j / S); dx = (side ? 0.06 : -0.06) + 0.26 * (hs(id, 1, 31) - 0.5); dy = (band & 1 ? 0.15 : -0.1) + 0.2 * (hs(id, 2, 32) - 0.5); }   /* a stamp of small flat facets, each tilted its own way, the same in every repeat */
    else { dx = (h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S]) * K, dy = (h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]) * K; }
    const l = Math.hypot(dx, dy, 1), k = 4 * (j * S + i);
    d[k] = 127.5 - 127.5 * dx / l; d[k + 1] = 127.5 - 127.5 * dy / l; d[k + 2] = 127.5 + 127.5 / l; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return (_relief[kind] = t);
}
// Film thickness of the holographic vinyl varies smoothly across the cloth, so highlights split into several colours.
let _iridT = null;
function iridMap() {
  if (_iridT) return _iridT;
  const S = 64, d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S, a = 0.5 + 0.3 * Math.sin(TAU * (u + 0.35 * Math.sin(TAU * v))) + 0.2 * Math.sin(TAU * (v + 0.3 * Math.sin(TAU * u))), k = 4 * (j * S + i); d[k] = d[k + 1] = d[k + 2] = 255 * Math.min(1, Math.max(0, a)); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return (_iridT = t);
}
// glow: a thin cloth lets light through, so its folds are never quite dark
function clothGlow(m, cl) { m.clearcoat = cl.coat || 0; m.envMapIntensity = cl.env || 1.3; m.clearcoatRoughness = 0.13; m.clearcoatNormalMap = cl.coat ? clothRelief(cl) : null; m.clearcoatNormalScale.set(0.4, 0.4);   /* coat: a clear glossy film over the cloth */ m.emissive.set(cl.glow ? '#ffffff' : '#000000'); m.emissiveMap = cl.glow ? m.map : null; m.emissiveIntensity = cl.glow || 1; }
const clothEnv = cl => cl.metal || cl.gloss ? metalEnv() : null, clothRelief = cl => cl.relief ? reliefMap(cl.relief) : cl.metal && !cl.flat ? foilNormal() : null;   // flat: a metallic cloth stretched smooth, with no foil creases
const linen = new THREE.MeshStandardMaterial({ color: '#d6c4a2', roughness: 0.95 }); linen.userData.shared = true;
const seamMat = new THREE.MeshStandardMaterial({ color: '#a8946f', roughness: 1 }); seamMat.userData.shared = true;
const brass = new THREE.MeshStandardMaterial({ color: '#b8923f', roughness: 0.32, metalness: 0.9 }); brass.userData.shared = true;
const wood = new THREE.MeshStandardMaterial({ color: '#5a3a26', roughness: 0.55 }); wood.userData.shared = true;
const steel = new THREE.MeshStandardMaterial({ color: '#a9adb3', roughness: 0.3, metalness: 0.9 }); steel.userData.shared = true;
const lathe = (pts, mat, y) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 32), mat); m.position.y = y; return m; };
// A tailor's dress form: linen-covered torso with a neck cap and finial, arm plates, and a stand.
// Garments with a crotch need it free, so for those the form hangs from an overhead rail instead.
function buildStand(b, y0) {
  const y = b.y, R = b.neckR;
  figure.add(new THREE.Mesh(gridGeo(96, 110, (u, v) => b.torso(-PI + TAU * u, lerp(y0, y.neck, v)), true), linen));
  figure.add(lathe([[0.01, 2.45], [R * 1.12, 2.45], [R * 1.12, 3.5], [0.9, 3.7], [0.7, 4.6], [1.5, 5.4], [1.9, 7.2], [1.2, 9.2], [0.01, 10]], brass, y.neck));
  const neckStub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, R * 1.0, 3.8, 32), linen); neckStub.position.y = y.neck + 0.7; figure.add(neckStub);
  for (const sgn of [1, -1]) {   // arm plates
    // A short brass stub whose outer face clears the shoulder everywhere. (A flat disc centred on the surface
    // was half buried where the shoulder curves, so parts of it showed through and parts were cut away.)
    const A = b.arms[sgn], r = b.armR(0) * 0.86, yc = A.S[1] + 0.6, len = 5;
    let xm = 0; for (let i = 0; i <= 12; i++) xm = Math.max(xm, Math.abs(b.torso(sgn * PI / 2, yc - r + 2 * r * i / 12)[0]));
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), brass); d.position.set(sgn * (xm + 0.35 - len / 2), yc, A.S[2]); d.rotation.z = PI / 2; figure.add(d);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.5, 20), dark); k.position.set(sgn * (xm + 0.4), yc, A.S[2]); k.rotation.z = PI / 2; figure.add(k);
  }
  // seams of the linen cover: waist tape, centre front and back, side seams
  const tube = (pts, closed) => figure.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), pts.length * 2, 0.16, 5, closed), seamMat));
  const out = (th, yy, d = 0.06) => { const p = b.torso(th, yy), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + d / l), yy, p[2] * (1 + d / l)]; };
  const ring = []; for (let i = 0; i < 72; i++) ring.push(out(TAU * i / 72, y.waist)); tube(ring, true);
  for (const th of [0, PI / 2, PI, -PI / 2]) { const l = []; for (let i = 0; i <= 40; i++) l.push(out(th, lerp(y.crotch + 0.5, th === PI / 2 || th === -PI / 2 ? y.armpit - 3 : y.neck - 0.5, i / 40))); tube(l, false); }
  const hang = ['jeans', 'riderpants', 'shorts', 'suedeshorts', 'creamshorts', 'meshbrief', 'jeanshorts', 'hotshorts', 'metalshorts', 'goldshorts', 'rainbowshorts', 'bikeshorts', 'leggings', 'silverleggings', 'scrunchleggings', 'meshleggings', 'shinyleggings', 'snakeleggings', 'zebraleggings', 'flarepants', 'leatherpants', 'crocsuit', 'patrol', 'rashsuit', 'leathershorts', 'cutoutsuit', 'catsuitred', 'catsuitbeige', 'goldsuit', 'hazmat', 'chainsuit', 'redmonokini', 'bluebikini', 'whitebottom', 'holosuit', 'metalsuit', 'stripebikini', 'blueshorts', 'hololeggings', 'zipbody', 'halterbody', 'tailoredsuit', 'sequinsuit', 'racersuit', 'openback', 'meshzip', 'oilracer', 'pythongold', 'zipgold', 'zipsilver', 'crosslace', 'meshinset', 'swimsuit', 'bikini'].includes(S.garment);
  if (hang) {
    const top = b.M.height + 70, rod = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, top - (y.neck + 9), 12), steel); rod.position.y = (top + y.neck + 9) / 2; figure.add(rod);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 150, 16), steel); rail.rotation.z = PI / 2; rail.position.y = top; figure.add(rail);
  } else {
    const yb = y0 + 0.4, ym = yb * 0.6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, yb - ym + 4, 16), steel); pole.position.y = (yb + ym) / 2 + 2; figure.add(pole);
    figure.add(lathe([[0.01, 0], [15, 0], [15.5, 1.2], [13, 2.4], [6, 3.4], [3.2, 5], [2.6, 7], [4.4, 10], [4.8, 13], [3, 18], [2.2, 24], [2.6, 25], [2.6, 26], [2.1, 27], [2.3, ym * 0.7], [2.9, ym * 0.72], [2.2, ym * 0.75], [2.4, ym - 2], [3, ym - 1], [1.8, ym], [0.01, ym]], wood, 0));
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 16), steel); collar.position.y = ym + 1; figure.add(collar);
  }
}
// -------- skeleton for the x-ray view. Stylised but in the right places: it is built from the same measurements
// and pose as the figure, so it stays inside the body whatever the sliders say.
const lerp3 = SF.vec.lerp3;
const boneMat = new THREE.MeshStandardMaterial({ color: '#ece4cf', roughness: 0.55, side: THREE.DoubleSide }); boneMat.userData.shared = true;
const holeMat = new THREE.MeshBasicMaterial({ color: '#17181c' }); holeMat.userData.shared = true;
// The other thing an x-ray can show: an articulated shop mannequin, the kind posed by hand. Matt black shells
// for chest, pelvis and each limb segment, with a ball at every joint and a steel pin through elbows and knees.
// Built from the same measurements and pose as the figure, a little smaller, so it sits inside the body.
const robotMat = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }); robotMat.userData.shared = true;
const pinMat = new THREE.MeshStandardMaterial({ color: '#b9bdc4', roughness: 0.3, metalness: 0.9 }); pinMat.userData.shared = true;
function buildRobot(b, head, hr, hy, footAt = {}) {
  const G = new THREE.Group(), y = b.y, H = b.M.height, yc = y.crotch, K = 0.8, add = g => G.add(new THREE.Mesh(g, robotMat));
  const knob = (p, rx, ry, rz) => G.add(ball(robotMat, rx, ry ?? rx, rz ?? rx, p[0], p[1], p[2]));
  const pin = (p, len, r = 0.45) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), pinMat); m.rotation.z = PI / 2; m.position.set(p[0], p[1], p[2]); G.add(m); };
  // a closed shell from the torso's own sections, scaled in, rounded off at both ends
  const shell = (y0, y1, k) => add(gridGeo(40, 26, (u, v) => { const yy = lerp(y0, y1, v), e = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 6))), p = b.torso(-PI + TAU * u, yy, true, true); return [p[0] * k * e, yy, p[2] * k * e]; }, true));
  shell(y.waist + 1.5, y.shoulder + 1.5, K); shell(yc + 2, y.waist - 1.5, K);
  knob([0, y.waist, -1], 4.2);                                   // waist joint
  knob([0, y.neck - 0.5, -0.5], b.neckR * 0.8); add(new THREE.CylinderGeometry(b.neckR * 0.55, b.neckR * 0.62, y.chin - y.neck + 2, 16).translate(0, (y.chin + y.neck) / 2, 0));
  const egg = ball(robotMat, hr * 0.74, hr * 0.92, hr * 0.8, 0, hy, 0.4); egg.userData.bone = true; head.add(egg);   // the head, in the head's own group so it turns and nods
  for (const sgn of [1, -1]) {
    // arm: shoulder ball, upper arm, elbow ball with its pin, forearm, wrist ball, hand
    const A = b.armLen, tE = 0.5 * A, c = t => b.armFrame(sgn, t).c, seg = (t0, t1, k) => add(gridGeo(14, 14, (u, v) => { const t = lerp(t0, t1, v), e = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 8))); return b.armPoint(sgn, (sgn > 0 ? u : 1 - u) * TAU, t, b.armR(clamp(t, 0, A)) * k * e); }, true));
    knob(c(0.5), b.armR(0) * 0.86); seg(3, tE - 2.6, 0.74); knob(c(tE), b.armR(tE) * 0.8); pin(c(tE), b.armR(tE) * 1.75, 0.38);
    seg(tE + 2.6, A - 2.2, 0.72); knob(c(A), b.armR(A) * 0.66);
    G.add(handPlace(b, sgn).put(handBones(S.hands, robotMat, true)));
    // leg: hip ball, thigh, knee ball with its pin, shin, ankle ball, foot
    const P = p => b.poseLeg(sgn, p), cen = yy => { const S = b.legSect(yy); return P([sgn * S.cx, yy, S.cz]); };
    const leg = (y0, y1) => add(gridGeo(16, 20, (u, v) => { const yy = lerp(y0, y1, v), e = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 8))), p = b.leg(sgn, sgn > 0 ? u : 1 - u, yy), C = cen(yy); return [C[0] + (p[0] - C[0]) * K * e, p[1], C[2] + (p[2] - C[2]) * K * e]; }, true));
    const hip = P([sgn * b.pivX, yc + 3, b.legSect(yc).cz]); knob(hip, 5.2); pin(hip, 12.5, 0.5);
    leg(y.knee + 4.5, yc - 3.5); const kn = cen(y.knee + 0.5), kr = b.legSect(y.knee).rx; knob(kn, kr * 0.82); pin(kn, kr * 1.9);
    leg(y.ankle + 3.2, y.knee - 4); const an = cen(y.ankle + 0.6), ar = b.legSect(y.ankle).rx; knob(an, ar * 0.85); pin(an, ar * 1.9, 0.36);
    const ft = footAt[sgn], L = S.M.footLen || 0.152 * H;
    if (ft) { const k = L / 25.5; knob(ft(-0.12 * L, 0, 2.4 * k), 2.6 * k, 2.2 * k, 3 * k); for (let i = 0; i < 6; i++) { const d = lerp(0.02, 0.56, i / 5) * L, p = ft(d, 0.3 * k, lerp(3.6, 1.5, i / 5) * k); knob(p, lerp(3, 4.2, Math.sin(PI * i / 5)) * k, lerp(3.4, 1.3, i / 5) * k, 2.3 * k); } }
  }
  return G;
}
function buildSkeleton(b, head, hr, hy, footAt = {}) {
  const G = new THREE.Group(), y = b.y, H = b.M.height, yc = y.crotch, V = p => new THREE.Vector3(p[0], p[1], p[2]);
  const tube = (pts, r, n) => G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n || Math.max(8, pts.length * 6), r, 8, false), boneMat));
  const knob = (p, rx, ry, rz) => G.add(ball(boneMat, rx, ry ?? rx, rz ?? rx, p[0], p[1], p[2]));
  const F = yy => b.sect(Math.max(yy, yc), true);
  const onSect = (th, yy, k, yAt) => { const S = F(yy), sn = Math.sin(th), c = Math.cos(th); return [S.a * k * Math.sign(sn) * Math.pow(Math.abs(sn), 0.9), yAt ?? yy, (c >= 0 ? S.df : S.db) * k * Math.sign(c) * Math.pow(Math.abs(c), 0.9)]; };
  // spine: 24 vertebrae on an S-curve, lumbar forwards, thoracic back, cervical forwards
  const ySac = yc + 10, yAtlas = y.chin + 0.5, spineAt = t => {
    const yy = lerp(ySac + 1.5, yAtlas, t), base = -F(Math.min(yy, y.neck)).db * 0.5 * (1 - smooth(0.8, 1, t) * 0.75);
    const bend = t < 0.25 ? 1.7 * Math.sin(PI * t / 0.25) : t < 0.78 ? -1.5 * Math.sin(PI * (t - 0.25) / 0.53) : 1.1 * Math.sin(PI * (t - 0.78) / 0.22);
    return [0, yy, base + bend];
  };
  for (let i = 0; i < 24; i++) {
    const t = i / 23, p = spineAt(t), r = lerp(2.2, 1.05, t), h = (yAtlas - ySac) / 24 * 0.72;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), boneMat); v.position.set(p[0], p[1], p[2]); G.add(v);
    knob([0, p[1] - h * 0.2, p[2] - r - 0.7], 0.35, 0.5, 0.9);
  }
  // rib cage: twelve pairs, sloping down towards the front; the last two float
  const wid = [0.5, 0.66, 0.79, 0.88, 0.94, 0.98, 1, 1, 0.98, 0.95, 0.9, 0.84], yR0 = y.shoulder - 2.5, yR1 = y.under - 2, front = [];
  for (let i = 0; i < 12; i++) for (const sgn of [1, -1]) {
    const yb = lerp(yR0, yR1, i / 11), end = i < 7 ? 0.2 : i < 10 ? 0.38 + (i - 7) * 0.14 : i === 10 ? 1.15 : 1.6, drop = lerp(3.5, 7.5, i / 11), pts = [];
    for (let k = 0; k <= 14; k++) { const a = k / 14, th = sgn * lerp(PI - 0.16, end, a), p = onSect(th, yb - 1, 0.8 * wid[i], yb - drop * Math.pow(a, 1.25)); if (k === 0) { p[0] = sgn * 1.4; p[2] = spineAt((yb - ySac - 1.5) / (yAtlas - ySac - 1.5))[2] - 0.6; } pts.push(p); }
    tube(pts, 0.42, 40); if (i < 7 && sgn > 0) front.push(pts[14]);
    if (i >= 7 && i < 10) tube([pts[14], onSect(sgn * 0.24, yb - 3, 0.8, yb - drop - 3.5 + (i - 7) * 1.2)], 0.36, 6);   // costal arch
  }
  const st0 = front[0], st1 = front[6], sternum = new THREE.Mesh(new THREE.BoxGeometry(3.4, st0[1] - st1[1] + 3.5, 0.9), boneMat);
  sternum.position.set(0, (st0[1] + st1[1]) / 2 + 0.6, (st0[2] + st1[2]) / 2); sternum.rotation.x = -Math.atan2(st1[2] - st0[2], st0[1] - st1[1]);   // lower end further forward G.add(sternum);
  // pelvis: iliac crests and wings, sacrum, pubic and sitting bones
  const hipJ = sgn => { const S = b.legSect(yc); return [sgn * S.cx * 0.98, b.yPiv - 1, S.cz - 0.8]; };
  const sac = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1, 10, 12), boneMat); sac.position.set(0, ySac - 3.5, -F(ySac).db * 0.5); sac.scale.z = 0.5; sac.rotation.x = -0.35; G.add(sac);
  for (const sgn of [1, -1]) {
    const J = hipJ(sgn), yCr = Math.min(y.waist - 3, yc + 19), crest = u => onSect(sgn * lerp(0.45, PI - 0.3, u), y.hip + 1, 0.8, yCr - 3.2 * Math.pow(Math.abs(2 * u - 0.9), 1.6));
    const cp = []; for (let k = 0; k <= 12; k++) cp.push(crest(k / 12)); tube(cp, 0.7, 36);
    G.add(new THREE.Mesh(gridGeo(12, 5, (u, v) => { const c = crest(u), k = v * 0.86; return [lerp(c[0], J[0], k), lerp(c[1], J[1], k * (1 - 0.2 * Math.sin(PI * u))), lerp(c[2], J[2], k)]; }), boneMat));
    const sym = [sgn * 0.9, yc + 3.6, F(yc + 3).df * 0.55], isch = [sgn * b.legSect(yc).cx * 0.72, yc + 0.6, -F(yc).db * 0.32];
    tube([J, [lerp(J[0], sym[0], 0.5), lerp(J[1], sym[1], 0.4), lerp(J[2], sym[2], 0.6)], sym], 0.75);      // upper pubic ramus
    tube([J, [J[0] * 0.95, lerp(J[1], isch[1], 0.6), J[2] - 2], isch, [lerp(isch[0], sym[0], 0.6), yc + 1.4, lerp(isch[2], sym[2], 0.6)], sym], 0.7);   // sitting bone and lower ramus
    knob(isch, 1.3, 1.1, 1.3);
    // leg: thigh bone with head, neck and trochanter; kneecap; shin and calf bones — all in the leg's pose
    const P = p => b.poseLeg(sgn, p), Sk = b.legSect(y.knee), Sa = b.legSect(y.ankle), K = [sgn * Sk.cx, y.knee + 0.5, Sk.cz], A = [sgn * Sa.cx, y.ankle + 0.8, Sa.cz];
    const GT = [J[0] + sgn * 4.4, J[1] - 2.2, J[2] - 0.4];
    knob(P(J), 2.25); tube([J, [lerp(J[0], GT[0], 0.6), J[1] - 0.6, J[2]], GT].map(P), 1.25, 8); knob(P(GT), 1.7, 2.1, 1.7);
    tube([GT, lerp3(GT, K, 0.35), [lerp(GT[0], K[0], 0.7), lerp(GT[1], K[1], 0.7), K[2] + 1.2], [K[0], K[1] + 2.5, K[2]]].map(P), 1.35, 30);
    knob(P([K[0] + sgn * 1.7, K[1] + 0.8, K[2] - 0.3]), 1.9, 1.7, 2.3); knob(P([K[0] - sgn * 1.7, K[1] + 0.8, K[2] - 0.3]), 1.9, 1.7, 2.3);
    knob(P([K[0], K[1] + 0.6, K[2] + 3.1]), 1.6, 1.8, 0.8);
    knob(P([K[0], K[1] - 2.2, K[2]]), 3.1, 1.3, 2.3);
    tube([[K[0] - sgn * 0.3, K[1] - 2.6, K[2] + 0.3], [lerp(K[0], A[0], 0.5) - sgn * 0.2, lerp(K[1], A[1], 0.5), lerp(K[2], A[2], 0.5) + 0.7], A].map(P), 1.15, 24);
    tube([[K[0] + sgn * 2.6, K[1] - 3.6, K[2] - 1.1], [lerp(K[0], A[0], 0.5) + sgn * 2.2, lerp(K[1], A[1], 0.5), lerp(K[2], A[2], 0.5) - 1], [A[0] + sgn * 1.9, A[1] - 1.2, A[2] - 0.6]].map(P), 0.5, 24);
    knob(P([A[0] + sgn * 1.9, A[1] - 1.3, A[2] - 0.5]), 0.9, 1.2, 0.9); knob(P([A[0] - sgn * 1.6, A[1] - 0.6, A[2]]), 1, 1.1, 1);
    // foot: heel bone, five metatarsals and toes, on the floor under the posed ankle
    const Ap = P(A), fl = Ap[1] - A[1], L = S.M.footLen || 0.152 * H, fx = sgn * Math.sin(0.13), fz = Math.cos(0.13), ft = footAt[sgn] || ((d, w, h) => [Ap[0] + fx * d + sgn * fz * w, fl + h, Ap[2] + fz * d - sgn * fx * w]);   // the posed foot's own frame, so the bones tilt with a raised heel
    knob(ft(-0.13 * L, 0, 2.6), 2, 2.2, 3.4); knob(ft(0.02 * L, 0, 4.6), 2.2, 1.8, 2.6);
    for (let i = 0; i < 5; i++) { const w = lerp(-2.9, 3.3, i / 4) * (L / 25.5), len = [0.5, 0.49, 0.46, 0.42, 0.38][i] * L; tube([ft(0.12 * L, w * 0.6, 3.6), ft(len, w, 1.3)], i ? 0.42 : 0.6, 6); tube([ft(len + 0.6, w, 1.1), ft(len + [0.19, 0.2, 0.18, 0.16, 0.13][i] * L, w * 1.04, 0.8)], i ? 0.34 : 0.5, 6); }
    // shoulder girdle and arm
    const AS = b.arms[sgn].S, st = [sgn * 1.6, st0[1] + 1.6, st0[2] * 0.9];
    tube([st, [sgn * AS[0] * sgn * 0.5, st[1] + 1.4, st[2] + 0.8], [AS[0] * 0.9, AS[1] + 3.6, AS[2] - 0.4]], 0.6);          // collarbone
    const sc = [[AS[0] * 0.96, AS[1] + 3.4, AS[2] - 1.6], [sgn * F(y.shoulder).a * 0.3, y.shoulder - 1, -F(y.shoulder).db * 0.82], [sgn * F(y.armpit).a * 0.5, y.armpit - 7, -F(y.armpit - 7).db * 0.86]];
    const sg = new THREE.BufferGeometry().setFromPoints(sc.map(V)); sg.setIndex([0, 1, 2]); sg.computeVertexNormals(); G.add(new THREE.Mesh(sg, boneMat)); tube([sc[0], sc[1]], 0.5, 6);   // shoulder blade and its spine
    const ac = t => b.armFrame(sgn, t).c, off = (t, du, dw) => { const f = b.armFrame(sgn, t); return [0, 1, 2].map(i => f.c[i] + f.A.u[i] * du + f.w[i] * dw); }, la = b.armLen, tE = la * 0.5;
    knob(ac(0), 2.1); tube([0.5, 0.25 * la, tE - 1.5].map(ac), 1, 20); knob(ac(tE), 1.7, 1.5, 1.5);
    // radius and ulna: side by side across the elbow, and from front to back at the wrist, the radius on the thumb's side
    const kw = Math.min(1, b.armR(la) / 2.4); tube([off(tE + 1, 0.9, 0.4), off(lerp(tE, la, 0.5), 0.7 * kw, 0.8 * kw), off(la - 0.4, 0.05, 1.05 * kw)], 0.55, 20); tube([off(tE - 1, -0.8, -0.4), off(lerp(tE, la, 0.5), -0.6 * kw, -0.7 * kw), off(la - 0.6, 0, -1.05 * kw)], 0.48, 20);
    knob(off(la - 0.4, 0.05, 1.0 * kw), 0.75 * kw, 0.6 * kw, 0.8 * kw); knob(off(la - 0.6, 0, -1.05 * kw), 0.6 * kw, 0.5 * kw, 0.6 * kw);
    G.add(handPlace(b, sgn).put(handBones(S.hands, boneMat)));
  }
  knob([0, yc + 3.6, F(yc + 3).df * 0.55], 1, 1.3, 0.9);
  // skull, in the head's own group so it turns and nods with it
  const sk = (m, sx, sy, sz, x, yy, z) => { const o = ball(m, sx, sy, sz, x, yy, z); o.userData.bone = true; head.add(o); };
  sk(boneMat, hr * 0.68, hr * 0.78, hr * 0.82, 0, hy + hr * 0.2, 0.2); sk(boneMat, hr * 0.44, hr * 0.5, hr * 0.42, 0, hy - hr * 0.28, 0.5 + hr * 0.36); sk(boneMat, hr * 0.36, hr * 0.2, hr * 0.4, 0, hy - hr * 0.74, 0.5 + hr * 0.3);   // cranium, face, jaw
  for (const sx of [1, -1]) sk(holeMat, hr * 0.17, hr * 0.15, hr * 0.1, sx * hr * 0.24, hy + hr * 0.02, 0.3 + hr * 0.72);
  sk(holeMat, hr * 0.07, hr * 0.11, hr * 0.07, 0, hy - hr * 0.26, 0.5 + hr * 0.75); sk(holeMat, hr * 0.26, hr * 0.02, hr * 0.06, 0, hy - hr * 0.6, 0.5 + hr * 0.7);
  return G;
}
const bootTuck = {};   // per side: how trousers worn inside the boots are drawn in, or null
function buildFigure() {
  bootTuck[1] = bootTuck[-1] = null;
  figure.traverse(o => { if (o.geometry && !o.userData.keepGeo) pendingDispose.push(o.geometry); }); figure.clear();
  const b = body, y = b.y, H = b.M.height, y0 = y.crotch - b.CAP;
  let lift = 0, footX = 0; const footAt = {};
  if (S.mode !== 'stand') {
    // the angle runs so that the triangles face outwards (the reverse shows the far inside wall through the front)
    // Torso and neck are one surface. Near the neck the section is read slightly lower than its own height
    // (a soft minimum), which turns the corner at the base of the neck into a fillet; above it the neck tapers.
    const yTopN = y.chin - 1.5 + ((H - y.chin) / 2 * 0.98 + 1.5) * (b.M.head ?? 100) / 100, vt = (th, yy) => {
      const k = 0.4, ye = y.neck - k * Math.log(1 + Math.exp((y.neck - yy) / k)), p = b.torso(th, ye, false, true), f = lerp(1, 0.84, smooth(y.neck - 1, y.neck + 5, yy));
      return [p[0] * f, yy, p[2] * f];
    };
    // The torso starts where the two lower halves have opened out into the full hip section; they share that ring
    // of vertices and its normals, so there is no seam between them.
    const yJ = y.crotch + b.CAPH, NTH = 96, NLV = 84;
    const jn = th => { const h = 0.02, a = b.torso(th - h, yJ, true), c = b.torso(th + h, yJ, true), d = b.torso(th, yJ - 0.2, true), e = b.torso(th, yJ + 0.2, true), n = new THREE.Vector3(c[0] - a[0], 0, c[2] - a[2]).cross(new THREE.Vector3(e[0] - d[0], 0.4, e[2] - d[2])); if (n.x * d[0] + n.z * d[2] < 0) n.negate(); return n.normalize(); };
    const tg = gridGeo(NTH, 140, (u, v) => vt(-PI + TAU * u, lerp(yJ, yTopN, v)), true);
    for (let i = 0; i <= NTH; i++) { const n = jn(-PI + TAU * i / NTH); tg.attributes.normal.setXYZ(i, n.x, n.y, n.z); }
    // The upper neck is shaded by the same rule as the part of the head drawn down onto it (see headMesh), so the light
    // does not break where the two meet.
    { const P = tg.attributes.position, N = tg.attributes.normal; for (let k = 0; k < P.count; k++) { const t = smooth(y.neck - 4, y.neck + 1.3, P.getY(k)); if (!t) continue; const px = P.getX(k), pz = P.getZ(k), bb = pz > 0 ? 0.95 : 1.05, nz = pz / (bb * bb), nl = Math.hypot(px, nz) || 1, x = lerp(N.getX(k), px / nl, t), yy = lerp(N.getY(k), 0, t), z = lerp(N.getZ(k), nz / nl, t), l = Math.hypot(x, yy, z) || 1; N.setXYZ(k, x / l, yy / l, z / l); } }
    // A side with a sleeve keeps the plain shoulder under it: the sleeve covers the join, and is drafted on that shape.
    const sleeve = sgn => garment && S.dress !== false ? garment.byId['sleeve' + (sgn > 0 ? 'L' : 'R')] : null, joint = SF.shoulderField(b);
    const reach = Object.fromEntries([1, -1].map(g => [g, joint.K * lerp(1.1, 0.5, joint.hang[g])]));   // a hanging arm's join is narrow
    { const P = tg.attributes.position, N = tg.attributes.normal, seen = [];   // the torso's part of the rounded join
      for (let k = 0; k < P.count; k++) {
        const p = [P.getX(k), P.getY(k), P.getZ(k)], sgn = p[0] >= 0 ? 1 : -1; if (p[1] < joint.y0 + 1 || p[1] > y.neck - 0.5 || sleeve(sgn)) continue;
        const d = joint.arm(sgn, p).d; if (d > reach[sgn] || d < -1.6) continue;
        const q = joint.settle(sgn, p); P.setXYZ(k, ...q); seen.push([k, sgn, q, smooth(reach[sgn], reach[sgn] * 0.7, d)]);
      }
      for (const [k, sgn, q, e] of seen) { const h = joint.shade(sgn, q), w = h.w * e, g = h.n, x = lerp(N.getX(k), g[0], w), yy = lerp(N.getY(k), g[1], w), z = lerp(N.getZ(k), g[2], w), l = Math.hypot(x, yy, z) || 1; N.setXYZ(k, x / l, yy / l, z / l); } }
    figure.add(new THREE.Mesh(tg, skin));
    for (const sgn of [1, -1]) {
      const legLow = SHOES[S.shoe] && SHOES[S.shoe].hideToes ? -1.6 /* a boot that hides the whole foot: the leg stops inside its shaft, or with the leg swung out its bare end showed between shaft and foot */ : SHOES[S.shoe] && SHOES[S.shoe].heel > 0 ? 2.5 : 1.3;   // the foot is drawn up round the ankle and hides the leg's end there, so the leg stops just under the ankle (further down it showed through the heel). On a raised heel the foot tips away from the leg, and the leg runs on down into it as before
      const yv = v => v < 0.42 ? lerp(y.ankle - legLow, y.crotch - 9, v / 0.42) : lerp(y.crotch - 9, yJ, (v - 0.42) / 0.58);   // most of the rows go where the shape turns quickly, round the crotch
      const lg = gridGeo(NTH / 2, NLV, (u, v) => b.leg(sgn, sgn > 0 ? u : 1 - u, yv(v)), true), ln = lg.attributes.normal, W = NTH / 2 + 1;
      for (let i = 0; i < W; i++) { const n = jn(sgn * (sgn > 0 ? i : NTH / 2 - i) / (NTH / 2) * PI); ln.setXYZ(NLV * W + i, n.x, n.y, n.z); }
      // above the crotch line the ring is open along the centre line, where it meets the other side: the normals there lie in the centre plane
      for (let j = 0; j < NLV; j++) if (yv(j / NLV) > y.crotch) for (const i of [0, W - 1]) { const k = j * W + i, a = j * W + (i ? W - 2 : 1), ny = ln.getY(a), nz = ln.getZ(a), l = Math.hypot(ny, nz) || 1; ln.setXYZ(k, 0, ny / l, nz / l); }
      figure.add(new THREE.Mesh(lg, skin));
      const shoe = SHOES[S.shoe] && SHOES[S.shoe].kind ? SHOES[S.shoe] : null;
      const ft = footParts(b, sgn, shoe ? shoe.heel : 0, shoe, garment && garment.legs && garment.legs.loose ? garment.legs.hem + 0.6 : Infinity, garment && S.dress !== false ? garment.legs : null); lift = sgn > 0 ? ft.lift : Math.max(lift, ft.lift) /* with the legs posed differently, the figure stands on the lower foot */; footX = Math.max(footX, ft.footX); footAt[sgn] = ft.at; const sock = garment && garment.legs && garment.legs.sock && S.dress !== false ? (sockMat = sockMat || Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.8 }), { userData: { shared: true } }), sockMat.map = fabTex(fabOf('legL')), sockOpen(), sockMat) : null;   /* a stocking's foot: the figure's own foot in the stocking's cloth */ for (const g of ft.parts) { figure.add(new THREE.Mesh(g, sock && !sock.map.userData.open ? sock : skin)); if (sock && sock.map.userData.open) { const ov = new THREE.Mesh(g, sock); ov.userData.keepGeo = true; ov.renderOrder = 2; figure.add(ov); } }   // a net or lace foot: the skin's own foot, with the stocking drawn over it so the skin shows in the holes for (const m of ft.balls) figure.add(m);
      bootTuck[sgn] = ft.tuck;
      for (const w of ft.worn) figure.add(new THREE.Mesh(w.geo, w.mat));
      // Shoulder: the arm grows out of the torso like modelled clay. The first rows of this surface lie on the
      // torso itself (a loop round the shoulder that shrinks), so it starts flush and with the torso's own shading;
      // then it eases over to the arm's rings. No joint ball and no cut end of a tube.
      const slv = sleeve(sgn), tS = 13, tJ = slv ? tS : Math.min(Math.max(17, joint.exit[sgn] + 12), 0.5 * b.armLen - 4.5), NA = slv ? 56 : 44, yU = y.armpit - 2.5, yT = y.shoulder + 2.6, yc = (yU + yT) / 2, ry = (yT - yU) / 2, Wt = 0.62;
      const loop = (al, sc) => vt(sgn * (PI / 2 - Wt * sc * Math.sin(al)), yc + ry * sc * Math.cos(al));
      // the part of this surface that leaves the torso and becomes the arm, kept for the sleeves (see the sleeve liner)
      shoulderSurf[sgn] = (al, q) => { const w = q * q * (3 - 2 * q), t = lerp(-3.5, tS, q), T = loop(al, lerp(0.84, 0.3, q)), A = b.armPoint(sgn, al, t, b.armR(Math.max(0, t)) * (1 + 0.24 * Math.exp(-Math.pow((t - 2) / 6, 2)))); return [lerp(T[0], A[0], w), lerp(T[1], A[1], w), lerp(T[2], A[2], w)]; };
      const A1 = b.arms[sgn];
      let joinN = null;   // the normals of the join's last ring, shared with the arm that goes on from it
      if (!slv) {
        // the arm's part of the join: a round end at the joint, then rings along the arm, each point moved out to the skin
        const NJ = 27, vC = 0.26, rr = [], W = NA + 1, g = gridGeo(NA, NJ, (u, v) => {
          const al = sgn > 0 ? TAU * u : -TAU * u, t = v <= vC ? 0 : tJ * (v - vC) / (1 - vC), ps = v < vC ? PI / 2 * (v / vC) : PI / 2, c = b.armFrame(sgn, t).c, R = b.armPoint(sgn, al, t, 1), e = [0, 1, 2].map(i => (R[i] - c[i]) * Math.sin(ps) - A1.d[i] * Math.cos(ps)), P = [0, 1, 2].map(i => c[i] + e[i] * (v >= 1 ? b.armR(t) : joint.rArm(sgn, t, Math.sin(al) * Math.sin(ps))));
          const deep = joint.torso(P).d < -1.6, Q = v >= 1 || deep ? P : joint.settle(sgn, P); rr.push(deep ? null : [Q, t]); return Q;
        }, true), N = g.attributes.normal;
        rr.forEach((r, k) => { if (!r) return; const [Q, t] = r; if (t > tJ - 0.5) return; const h = joint.shade(sgn, Q), n = h.n, w = (1 - smooth(tJ - 4, tJ - 0.5, t)) * h.w; if (!w) return; const x = lerp(N.getX(k), n[0], w), yy = lerp(N.getY(k), n[1], w), z = lerp(N.getZ(k), n[2], w), l = Math.hypot(x, yy, z) || 1; N.setXYZ(k, x / l, yy / l, z / l); });
        joinN = []; for (let i = 0; i <= NA; i++) { const k = NJ * W + i; joinN.push([N.getX(k), N.getY(k), N.getZ(k)]); }
        figure.add(new THREE.Mesh(g, skin));
      } else figure.add(new THREE.Mesh(gridGeo(28, 30, (u, v) => {
        const al = sgn > 0 ? TAU * u : -TAU * u, v1 = 0.22;
        if (v <= v1) return loop(al, lerp(1, 0.84, v / v1));
        const q = (v - v1) / (1 - v1), w = q * q * (3 - 2 * q), t = lerp(-3.5, tJ, q);
        const T = loop(al, lerp(0.84, 0.3, q)), A = b.armPoint(sgn, al, t, b.armR(Math.max(0, t)) * (1 + 0.24 * Math.exp(-Math.pow((t - 2) / 6, 2))));
        return [lerp(T[0], A[0], w), lerp(T[1], A[1], w), lerp(T[2], A[2], w)];
      }, true), skin));
      // a sleeve's rows are too far apart to follow a sharply bent elbow, and the elbow came through them: under a sleeve it is drawn a little slimmer
      const tuck = slv && slv.spec.B && slv.spec.B(0)[1] > A1.tE + 6 ? Math.min(1.1, A1.be * 0.9) : 0;
      const armG = gridGeo(NA, 36, (u, v) => { const t = lerp(tJ, S.hands === 'natural' ? b.armLen - b.armCuff + 0.1 : b.armLen, v); return b.armPoint(sgn, sgn > 0 ? TAU * u : -TAU * u, t, b.armR(t) - tuck * smooth(A1.tE - 7, A1.tE - 2, t) * (1 - smooth(A1.tE + 2, A1.tE + 7, t))); }, true); if (joinN) joinN.forEach((n, i) => armG.attributes.normal.setXYZ(i, ...n)); figure.add(new THREE.Mesh(armG, skin)) /* a natural hand brings the end of the forearm with it */;
      const hp = b.armPoint(sgn, 0, b.armLen + 0.045 * H, 0), hf = b.armFrame(sgn, b.armLen), hx = new THREE.Vector3(...hf.A.u), hy2 = new THREE.Vector3(...hf.d).negate();
      if (S.hands === 'ellipsoid') { const hand = ball(skin, 2.2, 0.052 * H, 3.6, hp[0], hp[1], hp[2]); hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, hy2, new THREE.Vector3().crossVectors(hx, hy2))); figure.add(hand); }
      else {   // a hand with fingers: wrist at the end of the arm, fingers on along it, the palm towards the body and the thumb forward
        const { kh, put } = handPlace(b, sgn), hand = S.hands === 'natural' ? smoothHand(yy => { const t = b.armLen + yy * kh, r = b.armR(t) / kh, o = b.armOval(t); return [r * o[0], r * o[1]]; }, b.armCuff / (HAND_CUFF * kh)) : handGroup(b.armR(b.armLen) / kh, b.armOval(b.armLen)); figure.add(put(hand));
      }
    }
    const hr = (H - y.chin) / 2, hy = hr * 0.98 + 1.5, head = new THREE.Group(); head.position.set(0, y.chin - 1.5, 0.3);   // pivots at the top of the neck
    const hq = Object.fromEntries(SF.HEAD.map(d => [d.key, (b.M[d.key] ?? d.def) / (d.unit === '%' ? 100 : 1)]));
    { const hs = hq.head; head.add(headMesh(hr, hy, { r: b.neckR * 0.84 * 0.95 / (hr * hs), p: [0, -hy / hr, (-0.3 / hs - 0.5) / hr], nod: S.headNod }, hq)); }
    if (SF.GARMENTS[S.garment].props === 'mask') {   // a respirator worn with the garment: face piece, visor and two filters. Ready-made, like the shoes.
      const glass = new THREE.MeshStandardMaterial({ color: '#9fb4c2', roughness: 0.08, metalness: 0.3, envMap: metalEnv(), transparent: true, opacity: 0.75 }), zf = 0.5 + hr * (0.82 + 0.2 * Math.max(0, hq.hNoseP - 1));
      head.add(ball(dark, hr * 0.56, hr * 0.5, hr * 0.34, 0, hy - hr * 0.28, zf)); head.add(ball(glass, hr * 0.52, hr * 0.24, hr * 0.22, 0, hy + hr * 0.16, zf + hr * 0.08));
      for (const sx of [1, -1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.2, hr * 0.2, hr * 0.2, 18), dark); c.rotation.set(PI / 2, 0, -sx * 0.7); c.position.set(sx * hr * 0.46, hy - hr * 0.5, zf + hr * 0.12); head.add(c); }
      head.add(ball(dark, hr * 0.14, hr * 0.14, hr * 0.16, 0, hy - hr * 0.42, zf + hr * 0.3));
    }
    const skel = (S.xrayKind === 'robot' ? buildRobot : buildSkeleton)(b, head, hr, hy, footAt); skel.userData.bone = true; figure.add(skel);
    head.rotation.set(-S.headNod * PI / 180, S.headTurn * PI / 180, 0, 'YXZ'); head.scale.setScalar((b.M.head ?? 100) / 100); figure.add(head);
    if (S.hair.style !== 'none' && HEAD_BASE) {
      // how far the neck, shoulders and body reach at each height and bearing, for the hair to lie on
      const yLow = Math.max(y.crotch, yTopN - 95), NY = Math.ceil((yTopN - yLow) / 1.5) + 1, NB = 64, tab = new Float32Array(NY * NB);
      for (let j = 0; j < NY; j++) { const yy = Math.min(yTopN, yLow + j * 1.5); for (let i = 0; i < 160; i++) { const P = vt(-PI + TAU * i / 160, yy), r = Math.hypot(P[0], P[2]), k = j * NB + Math.min(NB - 1, Math.floor((Math.atan2(P[0], P[2]) + PI) / TAU * NB)); if (r > tab[k]) tab[k] = r; } for (let i = 0; i < NB; i++) if (!tab[j * NB + i]) tab[j * NB + i] = tab[j * NB + (i + 1) % NB] || tab[j * NB + (i + NB - 1) % NB]; }
      const bodyAt = (th, yy) => { const fj = clamp((yy - yLow) / 1.5, 0, NY - 1), j0 = Math.floor(fj), j1 = Math.min(NY - 1, j0 + 1), i = Math.min(NB - 1, Math.floor((th + PI) / TAU * NB)); return lerp(tab[j0 * NB + i], tab[j1 * NB + i], fj - j0); };
      const hooded = S.dress && garment && Object.keys(garment.byId || {}).some(id => /^hood/i.test(id));   // under a hood worn up the hair is tucked away: only the hairline shows
      const hh = buildHair(S.hair, { hr, hy, hs: hq.head, hq, pos: head.position.clone(), quat: head.quaternion.clone(), bodyAt, yTop: yTopN, yLow, hooded });
      head.add(hh.cap); if (hooded) hh.locks.geometry.dispose(); else figure.add(hh.locks);
    }
  } else buildStand(b, y0);
  if (S.mode !== 'stand') { const pr = Math.max(30, footX + 20), plate = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr + 0.3, 0.16, 64), dark); plate.position.y = 0.08 - lift; /* a thin plate: the figure stands at floor level, so a thick one swallowed the soles and the feet of the heels */ plate.userData.floor = true; figure.add(plate); }
  turnG.position.y = lift;   // heels raise the whole figure
  blob.scale.setScalar(S.mode === 'stand' ? 0.55 : 1);
  // tapes
  retire(tapes);
  for (const yy of [y.bust, y.waist, y.hip]) {
    const pts = []; for (let i = 0; i < 96; i++) { const p = b.torso(TAU * i / 96, yy), l = Math.hypot(p[0], p[2]); pts.push(new THREE.Vector3(p[0] * (1 + 0.55 / l), yy, p[2] * (1 + 0.55 / l))); }
    tapes.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.32, 6, true), new THREE.MeshBasicMaterial({ color: '#f0b44c' })));
  }
}

