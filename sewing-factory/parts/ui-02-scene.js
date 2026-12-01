// -------- state
const MERGED = { coatgoth: 'coatvinyl' };   // garments that are now a setting of another one, so old links and saved settings still find it
const S = {
  stage: (n => n === 6 ? (Q.get('tab') === 'sew' ? 6 : Q.get('tab') === 'export' ? 8 : 7) : n === 5 ? (Q.get('tab') === 'customize' ? 5 : 4) : [2, 3, 4].includes(n) ? n - 1 : 9)(+Q.get('stage')), /* The link's &stage= counts the six pages: 1 Studio, 2 Model, 3 Pose, 4 Shoes, 5 Cloth, 6 Finished. Inside, the stages keep their own numbers: Studio 9, Model 1, Pose 2, Shoes 3; Cloth has Type (4) and Customize (5); Finished has the finished view (7), Sew (6) and Export (8). */ form: ({ w3: 'wl', m3: 'ml', ag: 'w', ab: 'm' })[Q.get('form')] || (SF.FORMS[Q.get('form')] ? Q.get('form') : 'w'), mode: Q.get('mode') === 'stand' ? 'stand' : 'figure', xray: Q.has('xray'), xrayKind: Q.get('xray') === 'robot' ? 'robot' : 'bones', shoe: Q.get('shoe') || 'none', headTurn: +(Q.get('headTurn') || 0), headNod: +(Q.get('headNod') || 0), M: null, garment: SF.GARMENTS[MERGED[Q.get('g')] || Q.get('g')] ? MERGED[Q.get('g')] || Q.get('g') : 'jeans', fit: {}, fabric: null, over: {}, thread: '#c98a2b',
  dress: Q.get('dress') !== '0', animPose: false, lab: { temp: 0.5, changes: 20, fabrics: 9, misfit: 1 }, sel: null, op: +(Q.get('op') || 0), opT: +(Q.get('t') || 0), playing: false, lineSpeed: 1, turn: false, wait: 0,
};
S.M = { ...SF.FORMS[S.form] };
S.hands = ['ellipsoid', 'jointed', 'natural'].includes(Q.get('hands')) ? Q.get('hands') : 'ellipsoid';
const hairOf = id => ({ style: id, cut: 'loose', len: 38, curl: 0, vol: 30, c1: '#4b2a17', c2: '#ead6a8', mix: 'one', ...SF.HAIR_STYLES[id] });
S.hair = hairOf(SF.HAIR_STYLES[Q.get('hair')] ? Q.get('hair') : 'none');
const STILL = Q.has('still');
// The Model and Pose sliders, the figure choice, the shoes and the garment are kept in local storage, so a reload
// comes back to the same figure in the same clothes. A link that names a figure, shoe or garment uses that instead
// for that item, and a review still ignores storage altogether. Storage can be missing
// or blocked (private windows, some file:// setups); then nothing is saved and nothing breaks.
const LAB_MAX = { changes: 20, fabrics: 9 };   // the far ends of two of the Lab's sliders, which mean no limit
const LS_KEY = 'sewing-factory:measure:v1', M_DEFS = () => [...SF.MEASURES, ...SF.BUST, ...SF.LEGS, ...SF.HEAD, ...SF.POSE, ...SF.POSE_R];
function saveSettings() {
  if (STILL) return;
  try { localStorage.setItem(LS_KEY, JSON.stringify({ form: S.form, shoe: S.shoe, garment: S.garment, animPose: S.animPose, lab: S.lab, headTurn: S.headTurn, headNod: S.headNod, hands: S.hands, backdrop: S.backdrop, skin: S.skin, hair: (({ name, ...h }) => h)(S.hair), M: Object.fromEntries(M_DEFS().filter(d => d.key in S.M).map(d => [d.key, S.M[d.key]])) })); } catch (e) { /* no storage */ }
}
if (!STILL) try {
  const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null'), ok = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
  // the shoe and the garment: each unless the link names its own (the shoe is checked against the shoe table further down)
  if (o && !Q.has('shoe') && typeof o.shoe === 'string') S.shoe = o.shoe;
  if (o && o.animPose === true) S.animPose = true;
  if (o && !Q.has('hands') && ['ellipsoid', 'jointed', 'natural'].includes(o.hands)) S.hands = o.hands;
  if (o && !Q.has('hair') && o.hair && SF.HAIR_STYLES[o.hair.style]) {
    const h = hairOf(o.hair.style), hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    for (const d of SF.HAIR) if (ok(o.hair[d.key], d.min, d.max)) h[d.key] = o.hair[d.key];
    if (hex(o.hair.c1)) h.c1 = o.hair.c1; if (hex(o.hair.c2)) h.c2 = o.hair.c2; if (SF.HAIR_MIX[o.hair.mix]) h.mix = o.hair.mix; if (SF.HAIR_CUTS[o.hair.cut]) h.cut = o.hair.cut;
    S.hair = h;
  }
  if (o && ok(o.temp, 0, 1)) S.lab.temp = o.temp;   // as it was kept before the Lab had more than one setting
  if (o && o.lab) for (const [k, lo, hi] of [['temp', 0, 1], ['misfit', 0, 1], ['changes', 0, LAB_MAX.changes], ['fabrics', 1, LAB_MAX.fabrics]]) if (ok(o.lab[k], lo, hi)) S.lab[k] = o.lab[k];
  if (o && !Q.has('g') && SF.GARMENTS[MERGED[o.garment] || o.garment]) S.garment = MERGED[o.garment] || o.garment;
  if (o && !Q.has('form') && SF.FORMS[o.form]) {
    S.form = o.form; S.M = { ...SF.FORMS[o.form] };
    for (const d of M_DEFS()) if (o.M && ok(o.M[d.key], d.min, d.max)) S.M[d.key] = o.M[d.key];
    if (!Q.has('headTurn') && ok(o.headTurn, -70, 70)) S.headTurn = o.headTurn;
    if (!Q.has('headNod') && ok(o.headNod, -25, 25)) S.headNod = o.headNod;
  }
} catch (e) { /* no storage, or an unreadable entry: start from the defaults */ }
addEventListener('pagehide', saveSettings);   // and once more on the way out, in case the last change was not drawn yet
if (Q.has('bare')) document.body.classList.add('bare');
let body, garment, marker, objs = [], trimObjs = [], opLines = [], mv = null;

// -------- renderer and scene
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: STILL });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const BG = new THREE.Color('#262a32'); scene.background = BG; scene.fog = new THREE.Fog(BG, 900, 2200);
const camera = new THREE.PerspectiveCamera(32, 1, 5, 4000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.minDistance = 40; controls.maxDistance = 1400;
// Customize shows the figure beside the table: the same scene through a camera of its own, steered from its own part of the canvas.
const pcam = new THREE.PerspectiveCamera(32, 1, 5, 4000), pcontrols = new OrbitControls(pcam, $('preview'));
pcontrols.enableDamping = true; pcontrols.dampingFactor = 0.09; pcontrols.minDistance = 40; pcontrols.maxDistance = 1400;
scene.add(new THREE.HemisphereLight('#f4f1ea', '#4a4640', 1.25));
const sun = new THREE.DirectionalLight('#fff4e2', 2.1); sun.position.set(180, 420, 320); scene.add(sun);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.7); fill.position.set(-260, 200, -220); scene.add(fill);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1500, 64), new THREE.MeshStandardMaterial({ color: '#3a3e47', roughness: 0.95 }));
floor.rotation.x = -PI / 2; scene.add(floor);
const blob = new THREE.Mesh(new THREE.CircleGeometry(34, 40), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28 }));
blob.rotation.x = -PI / 2; blob.position.y = 0.2; scene.add(blob);
// The studio backdrop, chosen on the Studio page: a painted muslin sweep, wall curving into floor, drawn by a shader so
// every slider acts at once. The cloth is a ring all round the figure and only its far side is drawn, so there is
// a backdrop behind the figure from every direction. The mottling is fixed in the room; the pool of light on the
// wall stays behind the figure as the camera goes round, and the darkened corners belong to the picture.
const BACKDROPS = {
  none: { name: 'Plain studio' },
  charcoal: { name: 'Mottled charcoal', a: '#2c2c2b', b: '#474745', g: '#55534f', mottle: 45, size: 150, glow: 20, gsize: 240, gy: 150, vig: 55, crease: 0, floor: 0 },
  greybrown: { name: 'Grey-brown', a: '#5f5753', b: '#776d67', g: '#857a73', mottle: 28, size: 170, glow: 30, gsize: 280, gy: 140, vig: 40, crease: 0, floor: 12 },
  cloud: { name: 'Grey cloud', a: '#6a6a6a', b: '#aeaeae', g: '#c4c4c4', mottle: 70, size: 150, glow: 25, gsize: 230, gy: 170, vig: 35, crease: 10, floor: 0 },
  slate: { name: 'Slate blue-grey', a: '#5f6d79', b: '#8b98a2', g: '#9aa7b0', mottle: 70, size: 130, glow: 30, gsize: 240, gy: 190, vig: 40, crease: 55, floor: 5 },
  teal: { name: 'Old-master teal', a: '#3d5a52', b: '#2f7f86', g: '#7f9cc8', mottle: 85, size: 100, glow: 60, gsize: 190, gy: 190, vig: 45, crease: 60, floor: -5 },
  midnight: { name: 'Midnight blue', a: '#101d33', b: '#27405f', g: '#5f9fdc', mottle: 70, size: 120, glow: 65, gsize: 120, gy: 130, vig: 60, crease: 0, floor: -10 },
  blush: { name: 'Blush on blue', a: '#3f69a8', b: '#7a7fc0', g: '#f4a9a6', mottle: 60, size: 140, glow: 95, gsize: 210, gy: 160, vig: 30, crease: 0, floor: 0 },
};
const BD_SLIDERS = [
  { key: 'mottle', label: 'Mottling', min: 0, max: 100, step: 1, unit: '%' }, { key: 'size', label: 'Blotch size', min: 40, max: 320, step: 5 },
  { key: 'glow', label: 'Light pool', min: 0, max: 100, step: 1, unit: '%' }, { key: 'gsize', label: 'Light pool size', min: 60, max: 450, step: 5 }, { key: 'gy', label: 'Light pool height', min: 0, max: 320, step: 5 },
  { key: 'vig', label: 'Dark corners', min: 0, max: 100, step: 1, unit: '%' }, { key: 'crease', label: 'Creases', min: 0, max: 100, step: 1, unit: '%' }, { key: 'floor', label: 'Floor, darker to lighter', min: -40, max: 40, step: 1, unit: '%' },
];
const backdropOf = id => ({ style: id, a: '#5c5c5c', b: '#c2c2c2', g: '#d0d0d0', mottle: 50, size: 130, glow: 30, gsize: 230, gy: 160, vig: 40, crease: 0, floor: 0, seed: 1, ...BACKDROPS[id], name: undefined });
S.backdrop = backdropOf(BACKDROPS[Q.get('backdrop')] ? Q.get('backdrop') : 'none');
if (!STILL) try { const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null'), bd = o && o.backdrop; if (bd && !Q.has('backdrop') && BACKDROPS[bd.style]) { const h = backdropOf(bd.style); for (const d of BD_SLIDERS) if (typeof bd[d.key] === 'number' && bd[d.key] >= d.min && bd[d.key] <= d.max) h[d.key] = bd[d.key]; for (const k of ['a', 'b', 'g']) if (/^#[0-9a-f]{6}$/i.test(bd[k] || '')) h[k] = bd[k]; if (typeof bd.seed === 'number') h.seed = bd.seed; S.backdrop = h; } } catch (e) { /* no storage */ }
// The mottling is the costly part (some two hundred noise samples a point), so it is painted once into a picture of the
// unrolled cloth whenever a setting changes, and the view only looks that picture up. The pool of light and the dark
// corners depend on where the camera is, and are cheap, so they are added on screen.
const BD_R = 460, BD_CR = 120, BD_H = 1000, BD_LEN = BD_R - BD_CR + BD_CR * PI / 2 + BD_H - BD_CR;   // the cloth's length from the middle of the floor to the top of the wall
const BD_POS = `
  vec3 clothAt(vec2 uv) {   // where on the cloth a point of the unrolled picture lies: floor, then the curve, then the wall
    float s = uv.y * ${BD_LEN.toFixed(3)}, a = uv.x * 6.283185307, f = ${(BD_R - BD_CR).toFixed(1)}, cr = ${BD_CR.toFixed(1)}, r, y;
    if (s < f) { r = s; y = 0.0; } else if (s < f + cr * 1.570796327) { float t = (s - f) / cr; r = f + cr * sin(t); y = cr - cr * cos(t); } else { r = f + cr; y = cr + s - f - cr * 1.570796327; }
    return vec3(r * sin(a), y, r * cos(a));
  }`;
const bdBake = (() => {
  const rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uMot: { value: 0.5 }, uScale: { value: 130 }, uCrease: { value: 0 }, uSeed: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uA, uB; uniform float uMot, uScale, uCrease, uSeed;
      ${BD_POS}
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s / 0.96875; }
      void main() {
        vec3 p = clothAt(vUv) / uScale + uSeed * 13.37;
        vec3 w = vec3(fbm(p + 3.1), fbm(p + 7.7), fbm(p + 1.3)) - 0.5;          // the blotches are pulled about, like paint sponged on
        float n = fbm(p + 2.2 * w), m = smoothstep(0.3, 0.7, n);
        vec3 col = mix(uA, uB, m * uMot);
        col *= 1.0 + 0.5 * uMot * (fbm(p * 2.7 + 9.0 + w) - 0.5);                // finer light and dark in the paint
        float ln = noise(p * 2.6 + 5.0 * w), ridge = pow(1.0 - abs(2.0 * ln - 1.0), 26.0);   // creases: thin wandering lines where the cloth was folded
        col *= 1.0 - 0.3 * uCrease * ridge * (0.4 + 0.6 * noise(p * 1.3 + 40.0));
        gl_FragColor = vec4(col, 0.55 + 0.45 * smoothstep(0.2, 0.8, fbm(p * 0.9 + 21.0 + w)));   // the fourth value: how unevenly the pool of light takes
      }`,
  });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { rt, mat, dirty: true, run() { const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(old); this.dirty = false; } };
})();
const backdrop = (() => {
  const f = BD_R - BD_CR, pts = [0, 3, 8, 16, 30, 50, 80, 120, 170, 230, 290, f].map(r => new THREE.Vector2(r, 0));   // rings close together near the middle: the picture is wound round that point, and wide triangles there show as facets
  for (let i = 1; i <= 16; i++) { const a = PI / 2 * i / 16; pts.push(new THREE.Vector2(f + BD_CR * Math.sin(a), BD_CR - BD_CR * Math.cos(a))); }
  for (const y of [300, 520, 760, BD_H]) pts.push(new THREE.Vector2(BD_R, y));
  const geo = new THREE.LatheGeometry(pts, 96), P = geo.attributes.position, U = geo.attributes.uv;
  for (let k = 0; k < P.count; k++) { const r = Math.hypot(P.getX(k), P.getZ(k)), y = P.getY(k), sLen = y <= 0 ? r : y < BD_CR - 1e-6 ? f + BD_CR * Math.atan2(r - f, BD_CR - y) : f + BD_CR * PI / 2 + y - BD_CR; U.setY(k, sLen / BD_LEN); }   // the picture runs along the cloth by length, as it was painted
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, toneMapped: false,
    uniforms: { uTex: { value: bdBake.rt.texture }, uG: { value: new THREE.Color() }, uGlow: { value: 0.3 }, uGsize: { value: 230 }, uGy: { value: 160 }, uVig: { value: 0.4 }, uFloor: { value: 0 }, uOrg: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec3 vP; varying vec2 vUv; void main() { vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vP; varying vec2 vUv; uniform sampler2D uTex; uniform vec3 uG, uC; uniform float uGlow, uGsize, uGy, uVig, uFloor; uniform vec2 uRes, uOrg;
      void main() {
        vec4 t = texture2D(uTex, vUv); vec3 col = t.rgb;
        float gd = length(vP - uC) / uGsize, g = exp(-gd * gd) * t.a;   // the pool of light, broken up by the mottling
        col = mix(col, uG, clamp(g * uGlow, 0.0, 1.0));
        col *= 1.0 + uFloor * (1.0 - smoothstep(0.0, 110.0, vP.y));
        vec2 sc = (gl_FragCoord.xy - uOrg) / uRes - 0.5; col *= 1.0 - uVig * 0.85 * smoothstep(0.22, 0.78, length(sc));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false;
  const vp = new THREE.Vector4();
  m.onBeforeRender = (r, sc, cam) => { const u = mat.uniforms; r.getCurrentViewport(vp); u.uOrg.value.set(vp.x, vp.y); u.uRes.value.set(vp.z, vp.w); const az = Math.atan2(cam.position.x, cam.position.z) + PI; u.uC.value.set(BD_R * Math.sin(az), u.uGy.value, BD_R * Math.cos(az)); };   // the light pool sits on the wall straight behind the figure
  scene.add(m); return m;
})();
function applyBackdrop() {
  const B = S.backdrop, u = backdrop.material.uniforms, k = bdBake.mat.uniforms;
  k.uA.value.set(B.a); k.uB.value.set(B.b); k.uMot.value = B.mottle / 100; k.uScale.value = B.size; k.uCrease.value = B.crease / 100; k.uSeed.value = B.seed; bdBake.dirty = true;
  u.uG.value.set(B.g); u.uGlow.value = B.glow / 100; u.uGsize.value = B.gsize; u.uGy.value = B.gy; u.uVig.value = B.vig / 100; u.uFloor.value = B.floor / 100;
}
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
const figure = new THREE.Group(), cloth = new THREE.Group(), tableG = new THREE.Group(), tapes = new THREE.Group(), turnG = new THREE.Group();
turnG.add(figure, cloth, tapes); scene.add(turnG, tableG);
const pendingDispose = [];
function retire(group) { group.traverse(o => { if (o.geometry) pendingDispose.push(o.geometry); if (o.material && !o.material.userData.shared) pendingDispose.push(o.material); }); group.clear(); }
function flushDispose() { for (const o of pendingDispose) o.dispose(); pendingDispose.length = 0; }

