// Shaders of the painted battlefield (paint.js). Positions are in game px, y
// down; normals and light directions have y up and z towards the viewer.
// Colours are linear and may be brighter than 1 until the last pass.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var LIGHTS = 14, VOLUMES = 8;

    var VS = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

    var HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
const vec2 FRAME = vec2(960.0, 600.0);
`;
    var FRAG = HEAD + 'in vec2 vUv;\nout vec4 o;\n';

    var CAMERA = `
uniform vec4 uCam; // centre x, y, zoom, device px per game px
vec2 toWorld(vec2 uv) { return uCam.xy + (vec2(uv.x, 1.0 - uv.y) - 0.5) * FRAME / uCam.z; }
vec2 toScreen(vec2 p) { vec2 q = (p - uCam.xy) * uCam.z / FRAME; return vec2(q.x + 0.5, 0.5 - q.y); }
`;

    // The columns: row 0 height, slope, scorch, grass; row 1 middle layer, magma,
    // frost, height at the start; row 2 heat, flood surface, flood depth, flow.
    var COLUMNS = `
uniform sampler2D uCols;
vec4 colRow(float x, int row) {
  float f = clamp(x, 0.0, 959.0); int i = int(f);
  return mix(texelFetch(uCols, ivec2(i, row), 0), texelFetch(uCols, ivec2(min(i + 1, 959), row), 0), fract(f));
}
`;

    var LIGHTING = `
uniform vec4 uLightPos[${LIGHTS}]; // x, y, z, reach
uniform vec3 uLightCol[${LIGHTS}];
uniform int uLights;
vec3 pointLights(vec2 p, float z, vec3 n, float wrap) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${LIGHTS}; i++) {
    if (i >= uLights) break;
    vec4 l = uLightPos[i];
    vec3 d = vec3(l.x - p.x, p.y - l.y, l.z - z);
    float r2 = dot(d, d), q = r2 / (l.w * l.w);
    if (q >= 1.0) continue;
    float k = (1.0 - q) * (1.0 - q) / (1.0 + 9.0 * q);
    s += uLightCol[i] * k * max(0.0, (dot(n, d) / sqrt(r2 + 1.0) + wrap) / (1.0 + wrap));
  }
  return s;
}
`;

    var HUE = SE.fireHueGlsl; // from firegl.js

    // ------------------------------------------------------------- noise textures, made once

    // Tiling: r fbm, g distance to the nearest cell point, b distance to the cell border, a another fbm.
    var noise2 = FRAG + `
float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 j = mod(i + 1.0, per); i = mod(i, per);
  return mix(mix(h1(i + 7.0), h1(vec2(j.x, i.y) + 7.0), f.x), mix(h1(vec2(i.x, j.y) + 7.0), h1(j + 7.0), f.x), f.y);
}
float fbm(vec2 p, float per) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p, per); p *= 2.0; per *= 2.0; a *= 0.52; } return s; }
void main() {
  vec2 p = vUv * 8.0, i = floor(p), f = fract(p);
  float d1 = 9.0; vec2 near = vec2(0.0), at = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 r = g + h2(mod(i + g, 8.0) + 3.0) * 0.9 + 0.05 - f; float d = dot(r, r);
    if (d < d1) { d1 = d; near = r; at = g; }
  }
  float e = 9.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = at + vec2(float(x), float(y)); vec2 r = g + h2(mod(i + g, 8.0) + 3.0) * 0.9 + 0.05 - f;
    if (dot(near - r, near - r) > 1e-4) e = min(e, dot(0.5 * (near + r), normalize(r - near)));
  }
  o = vec4(clamp((fbm(p, 8.0) - 0.5) * 1.25 + 0.5, 0.0, 1.0), min(sqrt(d1), 1.0), clamp(e * 1.6, 0.0, 1.0), clamp((fbm(p + 31.0, 8.0) - 0.5) * 1.25 + 0.5, 0.0, 1.0));
}`;

    // One slice of a tiling block: r billows, g and b finer cells, a smooth noise.
    var noise3 = FRAG + `
uniform float uZ;
vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 p, float per) {
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float r = 0.0;
  for (int k = 0; k < 8; k++) { vec3 c = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)); vec3 w = mix(1.0 - f, f, c); r += w.x * w.y * w.z * h3(mod(i + c, per) + 5.0).x; }
  return r;
}
float cells(vec3 p, float per) {
  vec3 i = floor(p), f = fract(p); float d = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 r = g + h3(mod(i + g, per) + 1.0) - f; d = min(d, dot(r, r)); }
  return 1.0 - sqrt(d);
}
void main() {
  vec3 p = vec3(vUv, uZ);
  float pn = 0.0, a = 0.5, q = 4.0;
  for (int i = 0; i < 4; i++) { pn += a * vn(p * q, q); q *= 2.0; a *= 0.5; }
  pn /= 0.9375;
  float w = cells(p * 4.0, 4.0) * 0.6 + cells(p * 8.0, 8.0) * 0.28 + cells(p * 16.0, 16.0) * 0.12;
  o = vec4(clamp(mix(pn, 1.0, 0.0) * 0.45 + w * 0.7 - 0.05, 0.0, 1.0), cells(p * 8.0, 8.0), cells(p * 16.0, 16.0), pn);
}`;

    var NOISE = `
uniform sampler2D uN2;
vec4 n2(vec2 p) { return texture(uN2, p); }
vec4 n2f(vec2 p) { return texture(uN2, p); }
float hash(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

    // ------------------------------------------------------------- the inside of the ground

    // First pass: relief (r), kind (g), used for the normals of the second.
    var GROUND = NOISE + COLUMNS + `
uniform int uKind;            // 0 earth, 1 sandstone, 2 ice, 3 basalt, 4 fungus, 5 flesh, 6 cake, 7 geode, 8 circuit board
uniform vec3 uSoilA, uSoilB, uRockA, uRockB, uVein, uStone;
uniform vec2 uSeed;
uniform sampler2D uRelic, uRelicH;
struct Mat { float h; vec3 c; float gloss; float glow; };
float band(float s, out float id) { id = floor(s); return fract(s); }

// Copper tracks on a grid: x how much track, y a hole with a ring, z which one it is.
vec3 tracks(vec2 q, float cell, float seed, float width) {
  vec2 i = floor(q / cell), f = fract(q / cell) - 0.5; float n = 0.0, d = 9.0;
  vec4 on = vec4(hash2(i + seed), hash2(i + vec2(-1.0, 0.0) + seed), hash2(i + seed + 41.0), hash2(i + vec2(0.0, -1.0) + seed + 41.0));
  if (on.x > 0.44) { d = min(d, length(vec2(f.x - clamp(f.x, 0.0, 0.5), f.y))); n++; }
  if (on.y > 0.44) { d = min(d, length(vec2(f.x - clamp(f.x, -0.5, 0.0), f.y))); n++; }
  if (on.z > 0.52) { d = min(d, length(vec2(f.x, f.y - clamp(f.y, 0.0, 0.5)))); n++; }
  if (on.w > 0.52) { d = min(d, length(vec2(f.x, f.y - clamp(f.y, -0.5, 0.0)))); n++; }
  float e = 0.5 / cell, via = n == 1.0 || n > 3.0 ? length(f) : 9.0;
  return vec3(smoothstep(width + e, width - e, d), smoothstep(0.30 + e, 0.30 - e, via) - 2.0 * smoothstep(0.13 + e, 0.13 - e, via), hash2(floor(i / 5.0) + seed));
}

Mat soil(vec2 p, float d, float t) {
  Mat m; vec2 q = p + uSeed;
  float big = n2(q / 420.0).r, mid = n2(q / 130.0).a, fine = n2(q / 34.0).r;
  m.gloss = 0.12; m.glow = 0.0;
  if (uKind == 1) {                                 // sand laid down by the wind: cross bedding
    float set, s = band((d + big * 46.0) / 24.0, set);
    float lean = (hash(set) - 0.5) * 1.1;
    float lay = sin((p.y + p.x * lean + mid * 13.0) * 1.15 + set * 5.0);
    m.h = 0.5 + 0.1 * lay + 0.32 * mid + 0.2 * fine + 0.25 * smoothstep(0.0, 0.12, s);
    m.c = mix(uSoilA, uSoilB, clamp(0.5 + 0.28 * lay + (hash(set + 3.0) - 0.5) * 0.9 + (mid - 0.5), 0.0, 1.0));
    return m;
  }
  if (uKind == 2) {                                 // firn: snow with ice lenses
    float s = sin((d + big * 38.0) * 0.32 + mid * 3.0);
    float ice = smoothstep(0.72, 0.95, s) ;
    m.h = 0.6 + 0.3 * mid + 0.12 * fine - 0.22 * ice;
    m.c = mix(uSoilA, uSoilB, clamp(t * 0.8 + (mid - 0.5) * 0.7, 0.0, 1.0));
    m.c = mix(m.c, uVein, ice * 0.75);
    m.gloss = 0.3 + 0.6 * ice;
    return m;
  }
  if (uKind == 7) {                                 // agate: thin bands that follow one another
    float w = d + big * 74.0 + (mid - 0.5) * 34.0 + (fine - 0.5) * 3.0, id, s = band(w / 6.5, id), id2, s2 = band(w / 2.1, id2);
    float tone_ = hash(id) * 0.7 + 0.3 * hash(id2 + 40.0);
    m.h = 0.5 + 0.10 * tone_ + 0.06 * fine + 0.08 * smoothstep(0.0, 0.2, s);
    m.c = mix(uSoilA, uSoilB, tone_);
    if (hash(id + 7.0) > 0.80) m.c = mix(m.c, vec3(0.62, 0.52, 0.66), 0.8);
    if (hash(id + 3.0) > 0.88) m.c = mix(m.c, vec3(0.42, 0.14, 0.10), 0.7);
    m.c *= 0.75 + 0.4 * mid; m.gloss = 0.75;
    return m;
  }
  if (uKind == 8) {                                 // solder mask, copper under it, parts on it
    vec3 tr = tracks(q, 11.0, 0.0, 0.13), wide = tracks(q + 5.0, 46.0, 9.0, 0.055); wide.y = 0.0;
    float copper = max(tr.x, wide.x), hole = max(tr.y, wide.y);
    m.h = 0.45 + 0.05 * fine + 0.16 * copper + 0.22 * hole;
    m.c = mix(uSoilA, uSoilB, 0.35 + 0.35 * mid + 0.55 * copper); m.gloss = 0.7;
    m.c = mix(m.c, uVein * 0.85, clamp(hole, 0.0, 1.0)); if (hole < -0.3) { m.c = vec3(0.004); m.h = 0.1; }
    vec2 ci = floor(q / vec2(118.0, 74.0)), cf = q - (ci + 0.5) * vec2(118.0, 74.0); float ch = hash2(ci + 3.0);
    vec2 half_ = vec2(15.0 + 22.0 * hash2(ci + 5.0), 8.0 + 9.0 * hash2(ci + 8.0)); cf += (vec2(hash2(ci + 11.0), hash2(ci + 12.0)) - 0.5) * 24.0;
    if (ch > 0.45) {
      vec2 a = abs(cf) - half_; float pin_ = step(abs(fract(cf.x / 4.0) - 0.5), 0.24) * step(abs(cf.x), half_.x - 2.0) * step(a.y, 3.6) * step(0.0, a.y);
      if (pin_ > 0.0) { m.c = vec3(0.55, 0.56, 0.58); m.h = 0.8; m.gloss = 0.9; }
      if (max(a.x, a.y) < 0.0) {
        m.h = 1.25 - 0.4 * smoothstep(-1.6, 0.0, max(a.x, a.y)); m.c = vec3(0.016, 0.016, 0.019) * (0.8 + 0.5 * fine); m.gloss = 0.35;
        float row = floor(cf.y / 3.2), ink = step(0.42, hash2(vec2(floor(cf.x / 1.7), row) + ci)) * step(abs(fract(cf.y / 3.2) - 0.5), 0.27) * step(abs(row), 1.0) * step(abs(cf.x), half_.x * 0.62);
        m.c = mix(m.c, vec3(0.32), ink * 0.8);
        if (length(cf + half_ - vec2(3.6)) < 1.5) m.h -= 0.3;
      }
    }
    return m;
  }
  if (uKind == 5) {                                 // skin, then fat in lobes
    float skin = smoothstep(11.0, 8.0, d + mid * 3.0);
    vec4 lob = n2(q / 118.0 + (mid - 0.5) * 0.1), sm = n2(q / 60.0);
    float dome = smoothstep(0.0, 0.45, lob.b);
    m.h = mix(0.25 + 0.75 * dome + 0.12 * sm.b, 0.75 + 0.1 * fine, skin);
    m.c = mix(mix(uVein, uSoilB, smoothstep(0.02, 0.2, lob.b)), uSoilA, skin);
    m.c *= 0.82 + 0.35 * mid;
    float vein = smoothstep(0.035, 0.0, abs(n2(q / 300.0).r - 0.5)) * (1.0 - skin);
    m.c = mix(m.c, vec3(0.25, 0.02, 0.05), vein * 0.8); m.h += vein * 0.25;
    m.gloss = 0.75;
    return m;
  }
  if (uKind == 6) {                                 // icing, then sponge with cream between
    float ice = smoothstep(10.0, 8.0, d + 3.0 * sin(p.x * 0.2 + big * 9.0));
    float id, s = band((d - 10.0) / 30.0, id);
    float cream = smoothstep(0.80, 0.84, s + (mid - 0.5) * 0.06) * smoothstep(1.0, 0.97, s);
    float hole = smoothstep(0.32, 0.18, n2(q / 26.0).g) + smoothstep(0.3, 0.15, n2(q / 60.0 + 0.3).g);
    m.h = 0.55 + 0.2 * fine - 0.5 * clamp(hole, 0.0, 1.0);
    m.c = mix(uSoilB, uSoilB * 0.7, clamp(hole, 0.0, 1.0)) * (0.85 + 0.3 * mid);
    m.c = mix(m.c, uVein, cream); m.h = mix(m.h, 0.85, cream);
    m.c = mix(m.c, uSoilA, ice); m.h = mix(m.h, 1.0, ice);
    float choc = smoothstep(0.17, 0.12, n2(q / 74.0 + 0.6).g) * (1.0 - ice);
    m.c = mix(m.c, vec3(0.06, 0.02, 0.012), choc); m.h += choc * 0.4;
    m.gloss = 0.15 + 0.7 * ice + 0.4 * choc + 0.3 * cream;
    return m;
  }
  // earth: dark on top, stones in it, paler below
  float dark = smoothstep(20.0 + 16.0 * mid, 3.0, d);
  float lay = sin((d + big * 40.0) * 0.21 + mid * 4.0) * 0.5 + 0.5;
  vec4 st = n2(q / 88.0), st2 = n2(q / 41.0 + 0.37);
  float where = smoothstep(0.5, 0.72, n2(q / 260.0 + 0.2).r);
  float s1 = smoothstep(0.42, 0.34, st.g + (fine - 0.5) * 0.1) * where, s2 = smoothstep(0.32, 0.25, st2.g) * smoothstep(0.52, 0.4, n2(q / 190.0).a) * step(0.35, hash2(floor(q / 41.0 * 8.0)));
  m.h = 0.35 + 0.35 * mid + 0.25 * fine;
  m.c = mix(uSoilA, uSoilB, clamp(t * 0.55 + lay * 0.4 + (mid - 0.5) * 0.8, 0.0, 1.0));
  m.c = mix(m.c, uSoilA * 0.42, dark * 0.75);
  m.h = max(m.h, max(s1 * (0.55 + sqrt(max(0.0, 0.45 - st.g))), s2 * (0.5 + 0.7 * sqrt(max(0.0, 0.36 - st2.g)))));
  vec3 stone = uStone * (0.65 + 0.7 * hash2(floor(q / 11.0))) * (0.8 + 0.4 * fine);
  m.c = mix(m.c, stone, max(s1, s2 * 0.9));
  m.gloss = 0.1 + 0.2 * max(s1, s2);
  if (uKind == 4) {                                 // threads of fungus that shine
    float web = smoothstep(0.045, 0.0, abs(n2(q / 190.0).a - 0.5)) + 0.7 * smoothstep(0.03, 0.0, abs(n2(q / 100.0 + 0.4).r - 0.5));
    m.glow = web * smoothstep(90.0, 0.0, d) * 0.7; m.c = mix(m.c, uVein, min(web, 1.0) * 0.6);
  }
  if (uKind == 3) { m.c *= 0.6 + 0.6 * smoothstep(0.3, 0.7, mid); }
  return m;
}

Mat rock(vec2 p, float d) {
  Mat m; vec2 q = p + uSeed * 1.7;
  float big = n2(q / 520.0).a, mid = n2(q / 160.0).r, fine = n2(q / 44.0).a, grit = n2(q / 17.0).r;
  m.glow = 0.0; m.gloss = 0.3;
  if (uKind == 5) {                                 // muscle in bundles
    float a = 0.35 * sin(p.x * 0.008 + big * 6.0);
    vec2 f = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
    float b = n2(vec2(f.x / 900.0, f.y / 170.0)).b, fib = n2(vec2(f.x / 260.0, f.y / 20.0)).r;
    m.h = 0.2 + 0.7 * smoothstep(0.0, 0.4, b) + 0.35 * fib;
    m.c = mix(uRockA, uRockB, fib) * (0.55 + 0.6 * smoothstep(0.0, 0.3, b));
    m.c = mix(m.c, vec3(0.75, 0.55, 0.42), smoothstep(0.05, 0.0, b) * 0.7);
    m.gloss = 0.85;
    return m;
  }
  if (uKind == 7) {                                 // amethyst: points packed side by side
    vec2 g = q + (vec2(mid, big) - 0.5) * 60.0; vec4 c1 = n2(g / 250.0), c2 = n2(g / 112.0 + 0.4);
    float a1 = c1.b, a2 = c2.b, big_ = smoothstep(0.35, 0.62, n2(q / 610.0 + 0.1).a);
    float roof = mix(a2 * 0.9, a1 * 1.7, big_);
    m.h = 0.05 + 1.15 * roof + 0.05 * grit;
    m.c = mix(uRockA * 0.45, uRockB, clamp(roof * 1.5 - 0.05 + (fine - 0.5) * 0.3, 0.0, 1.0));
    m.c = mix(m.c, vec3(0.82, 0.62, 1.0), smoothstep(0.55, 1.1, roof) * 0.75);
    m.gloss = 1.0; m.glow = 0.16 * smoothstep(0.4, 1.0, roof) * smoothstep(0.35, 0.7, mid);
    return m;
  }
  if (uKind == 8) {                                 // the layers of the board, with light running in them
    float id, s = band((p.y + 3.0 * sin(p.x * 0.01)) / 21.0, id);
    vec3 tr = tracks(q, 17.0, id * 0.0 + 21.0, 0.07);
    float plane = smoothstep(0.86, 0.90, s), weave = 0.5 + 0.25 * sin(p.x * 1.4) * sin(p.y * 1.4);
    m.h = 0.35 + 0.2 * weave + 0.3 * plane + 0.3 * tr.x; m.c = mix(uRockA, uRockB, 0.3 * weave + 0.4 * mid);
    m.c = mix(m.c, uVein * 0.8, plane * 0.85); m.gloss = 0.4 + 0.5 * plane;
    float live = step(0.52, tr.z); m.c = mix(m.c, uVein * 0.6, tr.x * 0.8); m.glow = tr.x * live * 0.75 + max(tr.y, 0.0) * live * 0.6;
    return m;
  }
  if (uKind == 6) {                                 // chocolate, with nuts
    float nut = smoothstep(0.3, 0.24, n2(q / 120.0).g);
    float id, s = band((p.y + 5.0 * sin(p.x * 0.02 + big * 7.0)) / 26.0, id);
    m.h = 0.5 + 0.12 * fine + 0.3 * smoothstep(0.0, 0.08, s) + nut * 0.5;
    m.c = mix(mix(uRockA, uRockB, step(0.5, hash(id)) * 0.7 + 0.2 * mid), vec3(0.62, 0.33, 0.11), nut);
    m.gloss = 0.6;
    return m;
  }
  // beds of rock, warped and faulted; hard ones stick out
  float fault = step(0.5, n2(vec2(q.x / 700.0, 0.3)).b * 2.0) * 9.0;
  float s0 = p.y + fault + (big - 0.5) * 90.0 + (mid - 0.5) * 16.0;
  float id, s = band(s0 / 15.0, id), id2, s2 = band(s0 / 5.0 + fine * 0.5, id2);
  float hard = hash(id + 9.0);
  vec2 wq = q + (vec2(mid, big) - 0.5) * 90.0 + (vec2(fine, grit) - 0.5) * 12.0;
  vec4 cr = n2(wq / vec2(330.0, 210.0) + vec2(hash(id) * 0.3, 0.0)), cr2 = n2(wq / vec2(70.0, 130.0));
  float some = smoothstep(0.42, 0.62, n2(q / 330.0 + 0.6).r);
  float crack = smoothstep(0.05, 0.0, cr.b) * (0.25 + 0.75 * some) + 0.6 * smoothstep(0.05, 0.0, cr2.b) * step(0.55, hard);
  float ledge = smoothstep(0.0, 0.16, s) * smoothstep(1.0, 0.86, s);
  m.h = 0.25 + 0.55 * hard * ledge + 0.2 * mid + 0.2 * fine + 0.1 * grit + 0.08 * smoothstep(0.0, 0.3, s2) - 0.4 * min(crack, 1.0);
  m.c = mix(uRockA, uRockB, clamp(hash(id + 2.0) * 0.8 + (hash(id2 + 5.0) - 0.5) * 0.25 + (fine - 0.5) * 0.7, 0.0, 1.0));
  m.c *= (0.62 + 0.5 * ledge) * (1.0 - 0.7 * min(crack, 1.0));
  if (uKind == 2) { m.gloss = 0.9; m.c *= 0.75 + 0.5 * cr.g; m.glow = 0.1 * (1.0 - min(crack, 1.0)) * mid; }
  // ore, or crystals
  float ore = smoothstep(0.03, 0.0, abs(n2(q / 480.0 + 0.7).r - 0.52)) * smoothstep(0.35, 0.6, n2(q / 210.0).a);
  float grain = step(0.52, n2(q / 23.0).r);
  m.c = mix(m.c, uVein, ore * grain * 0.9); m.gloss = mix(m.gloss, 1.0, ore * grain); m.h += ore * grain * 0.25;
  if (uKind == 4 || uKind == 3) m.glow += ore * (uKind == 4 ? 0.8 : 0.25);
  return m;
}

Mat ground(vec2 p) {
  vec4 a = colRow(p.x, 1);
  float d = p.y - a.w;
  float wob = (n2((p + uSeed) / 90.0).r - 0.5) * 13.0 + (n2(p / 21.0).a - 0.5) * 5.0;
  float mb = a.x + wob;
  Mat m;
  if (p.y < mb) m = soil(p, d, clamp(d / max(20.0, mb - a.w), 0.0, 1.0)); else m = rock(p, d);
  float seam = 1.0 - smoothstep(0.0, 5.0, abs(p.y - mb));
  m.h -= seam * 0.25; m.c *= 1.0 - 0.45 * seam;
  // burnt over the magma, and cracked
  float up = a.y - p.y;
  float hot = smoothstep(46.0, 0.0, up);
  vec2 vw = (vec2(n2(p / 120.0).r, n2(p / 120.0 + 0.5).a) - 0.5) * 60.0;
  float vein = smoothstep(0.08, 0.0, n2((p + uSeed + vw) / 210.0 + 0.2).b) * smoothstep(0.35, 0.65, n2(p / 170.0 + 0.3).r);
  m.c = mix(m.c, vec3(0.022, 0.014, 0.012), hot * 0.8);
  m.glow += vein * hot * hot * (uKind == 6 ? 0.5 : 1.3);
  m.h -= vein * hot * 0.3;
  // what is buried
  vec4 r = texture(uRelic, p / FRAME);
  if (r.a > 0.01) {
    vec3 rc = pow(r.rgb / max(r.a, 0.01), vec3(2.2));
    m.c = mix(m.c, rc * (0.8 + 0.4 * n2(p / 50.0).r), r.a);
    m.h = mix(m.h, 0.45 + 1.4 * texture(uRelicH, p / FRAME).r + 0.1 * n2(p / 15.0).r, r.a);
    m.gloss = mix(m.gloss, 0.35, r.a);
    m.glow *= 1.0 - r.a;
  } else {
    // a dark joint round it
    float near = texture(uRelic, (p + vec2(-1.6, -1.6)) / FRAME).a + texture(uRelic, (p + vec2(1.6, 0.0)) / FRAME).a;
    m.c *= 1.0 - 0.3 * min(near, 1.0);
  }
  return m;
}
`;
    var bakeHeight = FRAG + GROUND + `
void main() { Mat m = ground(vec2(vUv.x, 1.0 - vUv.y) * FRAME); o = vec4(m.h, m.gloss, m.glow, 1.0); }`;

    var bakeColour = HEAD + 'in vec2 vUv;\nlayout(location = 0) out vec4 o0;\nlayout(location = 1) out vec4 o1;\n' + GROUND + `
uniform sampler2D uHeight; uniform float uPx; // baked px per game px
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * FRAME;
  Mat m = ground(p);
  vec2 t = 1.0 / vec2(textureSize(uHeight, 0));
  #define HT(x, y) texture(uHeight, vUv + vec2(x, y) * t).r
  vec2 g = vec2(HT(1.0, 0.0) - HT(-1.0, 0.0), HT(0.0, 1.0) - HT(0.0, -1.0)) * uPx * 1.4
         + vec2(HT(3.0, 0.0) - HT(-3.0, 0.0), HT(0.0, 3.0) - HT(0.0, -3.0)) * uPx * 0.9;
  vec3 n = normalize(vec3(-g, 1.0));
  // how deep it lies among what is round it
  float around = (HT(8.0, 0.0) + HT(-8.0, 0.0) + HT(0.0, 8.0) + HT(0.0, -8.0) + HT(4.0, 4.0) + HT(-4.0, 4.0) + HT(4.0, -4.0) + HT(-4.0, -4.0)) / 8.0;
  float ao = clamp(1.0 + (m.h - around) * 1.5, 0.35, 1.0);
  o0 = vec4(sqrt(clamp(m.c, 0.0, 1.0)), m.gloss);
  o1 = vec4(n.xy * 0.5 + 0.5, ao, clamp(m.glow * 0.5, 0.0, 1.0));
}`;

    // ------------------------------------------------------------- mountains behind, made once per round

    var mountains = FRAG + NOISE.replace('return texture(uN2, p); }', 'return textureLod(uN2, p, 0.0); }') + `
uniform vec3 uSunDir, uSunCol, uAmb, uHaze, uRockA, uRockB, uCap;
uniform float uHazeK, uSeedM, uCapLine, uTall;
uniform sampler2D uCity;
uniform float uCityOn;
const mat2 R = mat2(0.80, 0.60, -0.60, 0.80);
// smooth between the texels, or steep walls show the grid
float soft(vec2 p) { float n = float(textureSize(uN2, 4).x); vec2 q = p * n + 0.5, i = floor(q), f = q - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return textureLod(uN2, (i + f - 0.5) / n, 4.0).r; }
float hills(vec2 p, int oct) {
  float a = 1.0, s = 0.0, w = 1.0; vec2 q = p * 0.02 + uSeedM;
  for (int i = 0; i < oct; i++) {
    float n = 1.0 - abs(soft(q) * 2.0 - 1.0); n = n * n * w; s += n * a; w = clamp(n * 1.6, 0.0, 1.0); a *= 0.47; q = R * q * 2.07 + 0.13;
  }
  return s;
}
float land(vec2 p, int oct) {
  float far = smoothstep(5.0, 24.0, p.y);
  return (hills(p, oct) * 6.2 - 2.6) * far * uTall * (0.65 + 0.55 * n2(vec2(p.x * 0.006 + uSeedM, 0.4)).a) - 0.6 + 0.35 * hills(p * 1.6, min(oct, 4));
}
void main() {
  vec2 s = (vUv - vec2(0.5, 0.33)) * vec2(1.6, 1.0) * 1.0;
  vec3 ro = vec3(0.0, 1.5, 0.0), rd = normalize(vec3(s.x, s.y, 1.25));
  float t = 3.5, hit = -1.0, was = t;
  for (int i = 0; i < 620; i++) {
    vec3 p = ro + rd * t;
    float h = p.y - land(p.xz, 5);
    if (h < 0.0015 * t) { hit = t; for (int j = 0; j < 9; j++) { float m = 0.5 * (was + hit); vec3 r = ro + rd * m; if (r.y - land(r.xz, 5) < 0.0015 * m) hit = m; else was = m; } break; }
    was = t;
    if (t > 58.0) break;
    t += max(h * 0.18, 0.0018 * t);
  }
  o = vec4(0.0);
  if (hit > 0.0) {
    vec3 p = ro + rd * hit;
    float e = 0.0035 * hit + 0.01;
    float h0 = land(p.xz, 8);
    vec3 n = normalize(vec3(h0 - land(p.xz + vec2(e, 0.0), 8), e, h0 - land(p.xz + vec2(0.0, e), 8)));
    vec3 L = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.2), -0.42));
    float sh = 1.0;
    float jit = hash2(gl_FragCoord.xy);
    for (int i = 0; i < 90; i++) { float k = 0.05 + (float(i) + jit) * 0.042; vec3 q = p + L * k; sh = min(sh, 0.75 + 5.0 * (q.y - land(q.xz, 5)) / k); }
    sh = clamp(sh, 0.0, 1.0);
    float dif = max(dot(n, L), 0.0) * sh;
    float strat = n2(vec2(p.x * 0.02, p.y * 0.35 + n2(p.xz * 0.05).r * 0.4)).r;
    vec3 c = mix(uRockA, uRockB, clamp(strat * 1.4 - 0.2, 0.0, 1.0));
    float cap = smoothstep(uCapLine, uCapLine + 0.8, p.y + (n2(p.xz * 0.11).r - 0.5) * 1.6) * smoothstep(0.42, 0.7, n.y);
    c = mix(c, uCap, cap);
    vec3 col = c * (uSunCol * dif * 1.5 + uAmb * (0.55 + 0.45 * n.y) + uSunCol * 0.1 * max(0.0, -n.x * L.x));
    float fog = 1.0 - exp(-hit * uHazeK * (0.5 + exp(-max(p.y, 0.0) * 0.55)));
    float toSun = pow(max(dot(rd, normalize(vec3(uSunDir.xy, 1.0))), 0.0), 12.0);
    col = mix(col, uHaze + uSunCol * toSun * 0.35, clamp(fog, 0.0, 1.0));
    o = vec4(col, 1.0);
  }
  // a town that has seen better days, in the haze before the mountains
  if (uCityOn > 0.0) {
    vec2 q = vec2(vUv.x, (vUv.y - 0.20) / 0.34);
    if (q.y > 0.0 && q.y < 1.0) {
      vec4 c = texture(uCity, vec2(q.x, 1.0 - q.y));
      if (c.a > 0.0) {
        vec3 col = mix(uRockA * 0.35, uRockB * 0.6, c.r / max(c.a, 0.01)) * (uAmb * 1.1 + uSunCol * 0.5 * c.r);
        col = mix(col, uHaze, clamp(0.20 + 0.40 * (1.0 - q.y), 0.0, 0.9));
        col += vec3(1.0, 0.45, 0.12) * c.g * 1.1;
        o = vec4(mix(o.rgb, col, c.a * uCityOn * smoothstep(0.0, 0.28, q.y)), max(o.a, c.a * uCityOn * smoothstep(0.0, 0.28, q.y)));
      }
    }
  }
}`;

    // ------------------------------------------------------------- sky

    var SKY = `
uniform vec3 uZen, uMid, uHor, uSunCol; uniform vec4 uSun; // x, y in game px, size, elevation
uniform float uStars, uTime; uniform int uSkyKind; uniform vec4 uSun2; uniform vec3 uSun2Col;
vec3 skyBase(vec2 p) {
  float h = clamp(1.0 - p.y / 470.0, 0.0, 1.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.42, h)); c = mix(c, uZen, smoothstep(0.25, 1.0, h));
  float d = length((p - uSun.xy) * vec2(0.8, 1.25));
  c += uSunCol * (0.32 * exp(-d / 95.0) + 0.16 * exp(-d / 300.0)) * (uSkyKind == 7 ? 0.05 : uSkyKind == 8 ? 0.006 : uSkyKind == 9 ? 0.3 : 1.0);
  if (uSun2.z > 0.0) { float d2 = length(p - uSun2.xy); c += uSun2Col * (0.25 * exp(-d2 / 60.0) + 0.1 * exp(-d2 / 220.0)); }
  return c;
}
`;
    // Clouds: a layer of them marched through at low resolution, kept from frame to frame.
    var clouds = FRAG + SKY + `
uniform sampler3D uN3; uniform sampler2D uPrev;
uniform float uCover, uDark, uFrame, uKeep; uniform vec2 uDrift; uniform vec3 uCloudAmb; uniform vec4 uFlash; // x, y, brightness
float dens(vec3 p, float fine) {
  float h = (p.y - 1.0) / 1.1; if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = vec3(p.x + uDrift.x, p.y * 1.2, p.z + uDrift.y) * 0.17;
  vec4 a = textureLod(uN3, q, 0.0);
  float big = textureLod(uN3, q * 0.31 + 0.37, 0.0).a;
  float d = a.r * 0.75 + big * 0.55 - (1.05 - uCover * 0.62);
  d *= smoothstep(0.0, 0.16, h) * smoothstep(1.0, 0.45, h);
  if (fine > 0.0 && d > 0.0) { vec4 b = textureLod(uN3, q * 4.3 + vec3(0.0, uTime * 0.004, 0.0), 0.0); d -= (1.0 - b.r) * 0.16 + (1.0 - b.g) * 0.06; }
  return max(d, 0.0) * 5.5;
}
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * FRAME;
  vec3 rd = normalize(vec3((p.x - 480.0) / 560.0, (455.0 - p.y) / 560.0 + 0.03, 1.0));
  vec3 L = normalize(vec3((uSun.x - 480.0) / 560.0, (455.0 - uSun.y) / 560.0 + 0.12, 0.8));
  vec3 col = vec3(0.0); float T = 1.0;
  if (rd.y > 0.012 && uCover > 0.0) {
    float t0 = 1.0 / rd.y, t1 = min(2.1 / rd.y, t0 + 9.0); const int N = 26;
    float dt = (t1 - t0) / float(N), j = fract(dot(gl_FragCoord.xy, vec2(0.7548777, 0.5698403)) + uFrame * 0.61803);
    float far = exp(-t0 * 0.045);
    float cs = dot(rd, L), ph = 0.35 + 1.5 * pow(max(cs, 0.0), 9.0) + 0.5 * max(cs, 0.0);
    for (int i = 0; i < N; i++) {
      vec3 q = rd * (t0 + (float(i) + j) * dt);
      float d = dens(q, 1.0);
      if (d <= 0.001) continue;
      float s = dens(q + L * 0.12, 0.0) * 0.12 + dens(q + L * 0.32, 0.0) * 0.22 + dens(q + L * 0.75, 0.0) * 0.42;
      float h = (q.y - 1.0) / 1.1;
      float lit = exp(-s * 3.2) + 0.25 * exp(-s * 0.7);
      vec3 c = uSunCol * lit * ph * (1.0 - exp(-d * 3.0) * 0.6) + uCloudAmb * (0.35 + 0.9 * h) + uHor * (uSkyKind == 7 ? 0.03 : 0.16) * (1.0 - h);
      c *= 1.0 - uDark * 0.78;
      vec2 f = q.xz / q.z * 560.0 + vec2(480.0, 0.0);
      c += vec3(0.6, 0.7, 1.2) * uFlash.z * exp(-abs(f.x - uFlash.x) / 130.0) * (0.4 + d);
      float a = 1.0 - exp(-d * dt * 1.6);
      col += T * a * c; T *= 1.0 - a;
      if (T < 0.02) break;
    }
    vec3 hz = skyBase(vec2(p.x, max(p.y, 330.0)));
    col = mix(hz * (1.0 - T), col, far); T = mix(1.0, T, clamp(far * 1.6, 0.0, 1.0));
  }
  vec4 now = vec4(col, 1.0 - T);
  o = mix(now, texture(uPrev, vUv), uKeep);
}`;

    // ------------------------------------------------------------- everything that does not move: sky, mountains, ground

    var scene = FRAG + CAMERA + COLUMNS + NOISE + SKY + LIGHTING + `
uniform sampler2D uClouds, uFar, uFarWas, uG0, uG1;
uniform vec3 uSunDir, uAmb, uHaze, uTopA, uTopB, uMagmaA, uMagmaB; uniform float uFarMix, uFog, uWind, uHazeK, uAurora, uSand, uWet, uSnowy, uGlowK, uFlashSky;
uniform int uKind;

vec3 stars(vec2 p) {
  vec3 s = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p / (k == 0 ? 9.0 : 21.0), i = floor(q), f = fract(q) - 0.5;
    float h = hash2(i + float(k) * 77.0);
    if (h > 0.86) { vec2 at = vec2(hash2(i + 3.0), hash2(i + 9.0)) * 0.7 - 0.35; float d = length(f - at) * (k == 0 ? 9.0 : 21.0);
      float tw = 0.7 + 0.3 * sin(uTime * (1.0 + 3.0 * h) + h * 90.0);
      s += mix(vec3(0.7, 0.8, 1.2), vec3(1.2, 0.9, 0.7), hash2(i + 5.0)) * tw * exp(-d * d * (k == 0 ? 5.0 : 1.6)) * (k == 0 ? 0.7 : 1.7); }
  }
  float milky = n2(vec2((p.x + p.y * 0.9) / 1500.0, (p.x * 0.55 - p.y) / 520.0)).r;
  s += vec3(0.05, 0.06, 0.1) * smoothstep(0.45, 0.85, milky) * smoothstep(210.0, 0.0, abs(p.x * 0.55 - p.y + 40.0));
  return s;
}
vec3 aurora(vec2 p) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i), x = p.x / 960.0;
    float base = 165.0 + 48.0 * k + 55.0 * sin(x * (4.0 + k) + uTime * (0.05 + 0.02 * k) + k * 2.0) + 26.0 * sin(x * 13.0 - uTime * 0.11 + k);
    float up = base - p.y;
    float ray = 0.35 + 0.9 * n2(vec2(x * 1.7 + k * 0.3 + uTime * 0.004, uTime * 0.006 + k * 0.2)).r * n2(vec2(x * 7.0 - uTime * 0.01, 0.1 * k)).a * 2.0;
    float v = smoothstep(-7.0, 9.0, up) * exp(-max(up, 0.0) / (60.0 + 40.0 * ray));
    s += mix(vec3(0.08, 1.1, 0.45), vec3(0.75, 0.15, 1.0), smoothstep(10.0, 130.0, up)) * v * ray * ray;
  }
  return s;
}
vec3 disc(vec2 p, vec2 c, float r, vec3 col) {
  float d = length(p - c), e = smoothstep(r + 0.8, r - 0.8, d);
  float limb = 0.55 + 0.45 * sqrt(max(0.0, 1.0 - d * d / (r * r)));
  return col * e * limb;
}
vec3 sky(vec2 p) {
  vec3 c = skyBase(p);
  c += stars(p) * uStars * smoothstep(420.0, 160.0, p.y);
  if (uSkyKind == 6) {                                   // a ringed planet, lit from the first sun
    vec2 q = p - vec2(480.0 + (480.0 - uSun.x) * 0.62, 128.0); float r = 74.0, d = length(q);
    vec2 rq = vec2(q.x * 0.94 + q.y * 0.34, (q.y * 0.94 - q.x * 0.34) / 0.2); float rd = length(rq);
    float ring = smoothstep(96.0, 100.0, rd) * smoothstep(158.0, 152.0, rd) * (0.35 + 0.65 * n2(vec2(rd / 260.0, 0.5)).r) * (1.0 - 0.7 * smoothstep(2.0, 0.0, abs(rd - 128.0)));
    bool front = q.y * 0.94 - q.x * 0.34 > 0.0;
    vec3 body = vec3(0.0); float in_ = smoothstep(r + 0.7, r - 0.7, d);
    if (d < r + 1.0) {
      vec3 n = vec3(q / r, sqrt(max(0.0, 1.0 - d * d / (r * r)))); vec3 l = normalize(vec3(uSun.xy - vec2(480.0, 200.0), 260.0));
      float bands = n2(vec2(0.2 + n.x * 0.05, (n.y * 0.94 - n.x * 0.34) * 0.8 + n2(n.xy * 0.6).r * 0.12)).r;
      body = mix(vec3(0.75, 0.28, 0.5), vec3(0.95, 0.75, 0.55), bands) * (max(dot(n, l), 0.0) * 1.1 + 0.03);
    }
    c = mix(c, body + c * 0.25, in_);
    if (front || d > r) c = mix(c, vec3(0.85, 0.75, 0.95) * 0.7, ring * 0.75);
  }
  if (uAurora > 0.0) c += aurora(p) * uAurora * smoothstep(400.0, 300.0, p.y);
  if (uSkyKind == 7) {                                   // the moon before the sun: threads of corona, and one bead of sun left
    vec2 q = p - uSun.xy; float d = length(q), a = atan(q.y, q.x), r = uSun.z, out_ = max(d - r, 0.0);
    float th = 0.55 + 0.9 * n2(vec2(a * 0.159 * 3.0, out_ / 900.0 + 0.1)).r * n2(vec2(a * 0.159 * 7.0, 0.3 + out_ / 1500.0)).a * 2.0;
    float poles = 0.75 + 0.55 * pow(abs(cos(a + 0.35)), 2.0);
    c += vec3(0.86, 0.93, 1.15) * (2.6 * exp(-out_ / 7.0) + 0.95 * th * exp(-out_ / (34.0 * poles * th)) + 0.07 * exp(-out_ / 130.0)) * smoothstep(r - 1.0, r + 0.6, d);
    c += vec3(2.6, 0.5, 0.4) * smoothstep(3.5, 0.0, abs(out_ - 1.0)) * smoothstep(0.72, 0.8, n2(vec2(a * 0.6, 0.77)).r) * step(r, d);
    c = mix(vec3(0.004, 0.004, 0.008), c, smoothstep(r - 0.9, r + 0.9, d));
    vec2 b = q - vec2(0.62, -0.785) * (r - 0.6); float bd = length(b);
    c += vec3(9.0, 8.4, 7.6) * exp(-bd * bd / 7.0) + vec3(0.9, 0.85, 0.9) * exp(-bd / 11.0) + vec3(0.5, 0.5, 0.6) * exp(-abs(b.y + b.x * 0.4) * 1.2) * exp(-abs(b.x) / 26.0);
    vec4 e7 = texture(uClouds, vec2(p.x, FRAME.y - p.y) / FRAME);
    return c * (1.0 - e7.a * 0.6) + e7.rgb * 0.6;
  }
  if (uSkyKind == 8) {                                   // home, seen from where there is no air
    vec2 q = p - vec2(480.0 + (480.0 - uSun.x) * 0.66, 176.0); float r = 78.0, d = length(q);
    if (d < r + 22.0) {
      vec3 n = vec3(q.x / r, -q.y / r, sqrt(max(0.0, 1.0 - d * d / (r * r)))), l = normalize(vec3((uSun.x - 480.0) / 480.0, 0.42, 0.62));
      float day = clamp(dot(n, l) * 1.15, 0.0, 1.0); vec2 m = vec2(n.x + 0.25 * n.x * n.x * n.x, n.y) * 0.30 + vec2(uTime * 0.0006 + 0.17, 0.31); m += (n2(m * 2.7).ra - 0.5) * 0.10 + (n2(m * 7.0 + 0.3).ar - 0.5) * 0.035;
      float dry = smoothstep(0.50, 0.55, n2(m).r + 0.12 * (n2(m * 4.0).a - 0.5)), wool = smoothstep(0.50, 0.76, n2(m * vec2(1.1, 2.1) + vec2(uTime * 0.0004, 0.6)).a * 0.75 + 0.35 * n2(m * 5.0 + 0.2).r);
      vec3 g = mix(vec3(0.010, 0.055, 0.21), mix(vec3(0.07, 0.15, 0.035), vec3(0.42, 0.29, 0.13), smoothstep(0.35, 0.65, n2(m * 2.2 + 0.5).a)), dry);
      g = mix(g, vec3(0.92), smoothstep(0.80, 0.90, abs(n.y) + 0.06 * n2(m * 6.0).r)); g = mix(g, vec3(0.92, 0.95, 1.0), wool);
      float rim = pow(1.0 - n.z, 3.0); vec3 body = g * day * 2.0 + vec3(0.10, 0.32, 1.0) * rim * (0.05 + 1.3 * day) + vec3(1.0, 0.62, 0.2) * step(0.80, n2(m * 9.0).r) * dry * (1.0 - smoothstep(0.0, 0.12, day)) * 0.5;
      body += vec3(1.0, 0.95, 0.85) * (1.0 - dry) * (1.0 - wool) * pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 0.9;
      c = mix(c, body, smoothstep(r + 0.7, r - 0.7, d));
      c += vec3(0.10, 0.34, 1.0) * exp(-max(d - r, 0.0) / 3.2) * step(r - 0.7, d) * (0.12 + 0.9 * clamp(dot(normalize(vec3(q.x, -q.y, 0.2)), l) + 0.25, 0.0, 1.0));
    }
    c += disc(p, uSun.xy, uSun.z, uSunCol * 3.0);
    vec4 e8 = texture(uClouds, vec2(p.x, FRAME.y - p.y) / FRAME);
    return c * (1.0 - e8.a) + e8.rgb;
  }
  if (uSkyKind == 9 || uSkyKind == 3) {                  // the moon has seas
    float d = length(p - uSun.xy);
    if (d < uSun.z + 1.0) { float m = n2((p - uSun.xy) / 95.0 + 0.4).r; c = mix(c, (uSkyKind == 9 ? mix(vec3(1.5, 0.22, 0.07), vec3(1.7, 0.75, 0.42), clamp(0.5 - (p.y - uSun.y + (p.x - uSun.x) * 0.5) / uSun.z * 0.6, 0.0, 1.0)) : vec3(0.9, 0.95, 1.05)) * (0.45 + 1.1 * m), smoothstep(uSun.z + 0.6, uSun.z - 0.6, d)); }
  } else c += disc(p, uSun.xy, uSun.z, uSunCol * 7.0);
  if (uSun2.z > 0.0) c += disc(p, uSun2.xy, uSun2.z, uSun2Col * 6.0);
  vec4 cl = texture(uClouds, vec2(p.x, FRAME.y - p.y) / FRAME);
  return c * (1.0 - cl.a) + cl.rgb;
}

void main() {
  vec2 p = toWorld(vUv);
  float px = 1.0 / (uCam.w * uCam.z);
  vec4 a = colRow(p.x, 0), b = colRow(p.x, 1), r2 = colRow(p.x, 2);
  float d = p.y - a.x;
  // the ground goes back a little behind its edge
  float back = 5.5 + 5.0 * n2(vec2(p.x / 190.0, 0.7)).r + 1.6 * n2(vec2(p.x / 31.0, 0.2)).a;
  float cover = smoothstep(-0.7 * px, 0.7 * px, d + back);
  vec3 col = vec3(0.0);
  if (cover < 1.0) {
    vec2 q = 480.0 + (p - 480.0) * mix(1.0, 1.0 / uCam.z, 0.25); q.y = 300.0 + (p.y - 300.0);
    col = sky(p);
    vec2 fq = vec2(0.5 + (p.x - 480.0 + (480.0 - uCam.x) * 0.12) / 1000.0, 1.0 - (p.y - 8.0) / 600.0);
    vec4 f = texture(uFar, clamp(fq, 0.0, 1.0)); if (uFarMix < 1.0) f = mix(texture(uFarWas, clamp(fq, 0.0, 1.0)), f, uFarMix);
    vec3 far = f.rgb / max(f.a, 0.001);
    // flashes light the haze in front of them
    far += pointLights(p, -90.0, vec3(0.0, 0.0, 1.0), 0.6) * 0.055 * (0.4 + far);
    col = mix(col, far, f.a);
    col += pointLights(p, -40.0, vec3(0.0, 0.0, 1.0), 1.0) * uHazeK * 0.05;
    // haze that hangs low
    float low = smoothstep(190.0, 560.0, p.y) * uHazeK;
    float puff = n2(vec2(p.x / 900.0 - uTime * 0.004, p.y / 300.0)).r;
    col = mix(col, uHaze, clamp(low * (0.35 + 0.9 * puff) * 0.55, 0.0, 0.8));
    col += vec3(0.5, 0.6, 1.0) * uFlashSky * 0.25;
  }
  if (cover > 0.0) {
    vec3 ns = normalize(vec3(a.y, 1.0, 0.45));      // out of the surface (slope > 0: down to the right)
    vec3 L = normalize(uSunDir + vec3((uSun.x - p.x) / 1400.0, 0.0, 0.0));
    vec3 alb, n; float gloss, ao, glow = 0.0;
    float heat = r2.x, frost = b.z, scorch = a.z;
    if (d < 0.0) {
      // the top, seen from low: squeezed
      vec2 q = vec2(p.x + d * 0.6, d * 5.5 + a.x * 0.7);
      vec4 t = n2(q / 120.0), t2 = n2(q / 37.0);
      alb = mix(uTopA, uTopB, clamp(t.r * 1.5 - 0.25 + (t2.a - 0.5) * 0.6, 0.0, 1.0));
      float deepSoil = smoothstep(6.0, 22.0, a.x - b.w);
      vec4 inner = texture(uG0, vec2(p.x, FRAME.y - a.x - 2.0) / FRAME);
      alb = mix(alb, inner.rgb * inner.rgb * 1.15, max(deepSoil, (1.0 - a.w) * 0.65));
      if (a.x > b.y - 1.0) { alb = vec3(0.02); glow = 0.0; }
      n = normalize(ns + vec3((t2.r - 0.5) * 0.7, 0.0, 0.25 + (t2.g - 0.4) * 0.3));
      gloss = 0.15; ao = 0.6 + 0.4 * smoothstep(-back, -back * 0.4, d);
    } else {
      vec2 uv = vec2(p.x, FRAME.y - p.y) / FRAME;
      vec4 g0 = texture(uG0, uv), g1 = texture(uG1, uv);
      alb = g0.rgb * g0.rgb; gloss = g0.a; ao = g1.b; glow = g1.a * 2.0;
      vec2 nn = g1.rg * 2.0 - 1.0;
      n = vec3(nn, sqrt(max(0.05, 1.0 - dot(nn, nn))));
      vec4 det = n2(p / 13.0);                      // grain that holds when the camera comes close
      n = normalize(n + vec3(det.r - 0.5, det.a - 0.5, 0.0) * 0.35);
      float lip = exp(-d / 4.5);
      n = normalize(mix(n, ns, lip * 0.75));
      // turf hangs over the edge
      float turf = a.w * smoothstep(5.5 + 5.0 * n2(vec2(p.x / 23.0, 0.3)).r, 1.0, d);
      alb = mix(alb, mix(uTopA, uTopB, det.g), turf * 0.9);
      ao *= mix(1.0, 0.55, smoothstep(3.0, 9.0, d) * smoothstep(20.0, 9.0, d) * a.w);
    }
    float near = exp(-max(d, 0.0) / 5.0);
    alb = mix(alb, vec3(0.012, 0.010, 0.010), clamp(scorch * near * 1.2, 0.0, 0.93));
    alb = mix(alb, vec3(0.78, 0.88, 0.98), clamp(frost * exp(-max(d, 0.0) / 6.0) * (0.6 + 0.6 * n2(p / 40.0).b), 0.0, 1.0)); gloss = mix(gloss, 1.0, frost * near);
    float white = uSnowy * smoothstep(7.0 + 4.0 * n2(vec2(p.x / 60.0, 0.1)).r, 2.0, d) * (1.0 - scorch) * step(a.x - b.w, 14.0) * smoothstep(1.6, 0.5, abs(a.y));
    alb = mix(alb, vec3(0.80, 0.86, 0.95), white * 0.92);
    alb *= 1.0 - 0.35 * uWet * near; gloss = mix(gloss, 0.9, uWet * near * 0.8);
    float depth = max(d, 0.0);
    float fade = 0.16 + 0.84 * exp(-depth / 105.0);
    float ndl = max(dot(n, L), 0.0);
    vec3 light = uSunCol * ndl * 1.25 * fade + uAmb * ao * (0.55 + 0.45 * n.y) * (0.30 + 0.80 * exp(-depth / 110.0));
    light += uSunCol * 0.55 * near * step(0.0, d) * max(dot(ns, L), 0.0);
    light *= mix(0.45, 1.0, ao);
    light += pointLights(p, 0.0, n, 0.15) * (0.4 + 0.6 * ao);
    light += vec3(0.55, 0.65, 1.0) * uFlashSky * (0.3 + 0.7 * max(n.y, 0.0)) * fade;
    // the magma lights what is above it
    float up = b.y - p.y, pulse = 0.85 + 0.15 * sin(uTime * 0.9 + p.x * 0.02) ;
    light += uMagmaA * (1.5 * exp(-max(up, 0.0) / 26.0) + 0.35 * exp(-max(up, 0.0) / 80.0)) * pulse * (0.35 + 0.65 * max(0.0, 0.4 - n.y)) * uGlowK;
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    vec3 c = alb * light;
    c += (uSunCol * fade) * pow(max(dot(n, H), 0.0), 8.0 + 60.0 * gloss) * gloss * 0.55;
    vec3 gcol = uKind == 4 ? vec3(0.1, 0.95, 0.75) : uKind == 7 ? vec3(0.50, 0.16, 1.1) : uKind == 8 ? mix(vec3(0.05, 0.75, 1.2), vec3(1.3, 0.55, 0.08), step(0.6, hash(floor(p.y / 85.0)))) * (0.35 + 1.5 * pow(0.5 + 0.5 * sin((p.x + p.y * 0.7) * 0.035 - uTime * 3.0), 6.0)) : uKind == 2 ? vec3(0.15, 0.45, 0.9) : uMagmaA * 1.6;
    if (up < 48.0 && (uKind == 4 || uKind == 7 || uKind == 8)) gcol = mix(uMagmaA * 1.6, gcol, smoothstep(20.0, 48.0, up));
    c += gcol * glow * (0.75 + 0.25 * sin(uTime * 1.3 + p.x * 0.05 + p.y * 0.03)) * uGlowK;
    // still hot from the last explosion
    float hc = n2(p / 46.0).b, hot = heat * exp(-max(d, 0.0) / (3.0 + 9.0 * heat));
    c += vec3(2.6, 0.62, 0.08) * (hot * hot * (0.25 + 1.6 * smoothstep(0.3, 0.0, hc)) + 0.75 * heat * smoothstep(0.16, 0.0, hc) * exp(-max(d, 0.0) / 26.0)) * uGlowK;
    if (up < 3.0) {
      // magma: plates of crust drifting apart
      vec2 q = p + vec2(uTime * 1.6 + 7.0 * sin(p.y * 0.05 + uTime * 0.2), sin(p.x * 0.03 + uTime * 0.3) * 3.0);
      vec4 m2 = n2(q / 85.0 + uTime * 0.004); q += (vec2(n2(q / 190.0).r, n2(q / 190.0 + 0.5).a) - 0.5) * vec2(110.0, 60.0);
      vec4 m = n2(q / vec2(520.0, 230.0)); float plate = n2(q / vec2(420.0, 200.0) + 0.3).r;
      float deep = clamp(-up / 50.0, 0.0, 1.0);
      float seam = smoothstep(0.22, 0.0, m.b + (m2.r - 0.5) * 0.30);
      float hotm = clamp(seam * (0.45 + 0.75 * plate) + smoothstep(0.45, 0.85, plate) * 0.75 + deep * 0.35 * m2.a - 0.12 + 0.55 * exp(up / 3.0), 0.0, 1.4);
      vec3 mc = mix(uMagmaB * 0.05 + 0.006, uMagmaA * 1.4, smoothstep(0.12, 0.85, hotm));
      mc = mix(mc, vec3(4.2, 2.6, 0.9) * (uKind == 6 ? vec3(1.0, 0.25, 0.5) : uKind == 5 ? vec3(0.8, 0.12, 0.12) : uKind == 7 ? vec3(0.55, 0.62, 4.2) : uKind == 8 ? vec3(0.35, 1.2, 4.6) : vec3(1.0)), smoothstep(0.85, 1.5, hotm));
      if (d < 0.0) mc *= 0.6;
      c = mix(c, mc * mix(0.6, 1.0, uGlowK), smoothstep(3.0, -1.0, up + (m2.r - 0.5) * 7.0));
    }
    col = mix(col, c, cover);
  }
  // fog lies in the hollows, and lights up when something burns in it
  if (uFog > 0.0) {
    vec2 q = p + vec2(uTime * (5.0 + uWind), 0.0);
    float n = n2(vec2(q.x / 830.0, p.y / 330.0 + uTime * 0.003)).r * 0.6 + n2(vec2(q.x / 310.0 + uTime * 0.004, p.y / 170.0)).a * 0.4;
    float low = d < 0.0 ? exp(d / 44.0) : 0.45 * exp(-d / 5.0), deep = smoothstep(300.0, 520.0, p.y) * (d < 0.0 ? 1.0 : exp(-d / 5.0));
    float k = uFog * clamp(low * 0.75 + deep * 0.65, 0.0, 1.0) * smoothstep(0.20, 0.62, n + 0.16 * low);
    vec3 fc = uHaze * 0.55 + uAmb * 0.95 + uSunCol * 0.10 + pointLights(p, -30.0, vec3(0.0, 0.0, 1.0), 1.0) * 0.30 + vec3(0.5, 0.6, 1.0) * uFlashSky * 0.3;
    col = mix(col, fc, clamp(k * 0.92, 0.0, 0.9));
  }
  // driven sand
  if (uSand > 0.0) {
    float s = n2(vec2(p.x / 700.0 - uTime * 0.21, p.y / 210.0 + 0.1 * sin(p.x * 0.01 + uTime))).r * 0.65 + n2(vec2(p.x / 260.0 - uTime * 0.6, p.y / 90.0)).a * 0.35;
    float k = uSand * smoothstep(0.32, 0.75, s) * (d > 0.0 ? exp(-d / 14.0) * 0.5 : 0.35 + 0.65 * smoothstep(80.0, 480.0, p.y));
    col = mix(col, (uHaze * 0.7 + uSunCol * 0.12 + uAmb * 0.3) * vec3(1.1, 0.85, 0.55), k * 0.78);
  }
  o = vec4(min(col, vec3(40.0)), 1.0);
}`;

    // ------------------------------------------------------------- sprites: scenery and models, with a normal map or already lit

    var spriteVS = HEAD + CAMERA + COLUMNS + `
layout(location = 0) in vec4 aBox;   // x, y (foot), width, height
layout(location = 1) in vec4 aUv;
layout(location = 2) in vec4 aMore;  // turn, flip, burnt, sway
uniform float uTime, uWind;
out vec2 vT; out vec2 vP; out vec4 vM; out vec2 vR;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 q = vec2((c.x - 0.5) * aBox.z, -c.y * aBox.w);
  q.x += aMore.w * q.y * q.y / aBox.w * (-0.006 * uWind + 0.02 * sin(uTime * 1.7 + aBox.x * 0.1));
  float s = sin(aMore.x), k = cos(aMore.x);
  q = vec2(q.x * k - q.y * s, q.x * s + q.y * k);
  vP = aBox.xy + q; vR = vec2(s, k); vM = aMore;
  vT = vec2(mix(aUv.x, aUv.z, aMore.y > 0.5 ? 1.0 - c.x : c.x), mix(aUv.w, aUv.y, c.y));
  gl_Position = vec4(toScreen(vP) * 2.0 - 1.0, 0.0, 1.0);
}`;
    var sprite = HEAD + CAMERA + COLUMNS + LIGHTING + `
in vec2 vT; in vec2 vP; in vec4 vM; in vec2 vR; out vec4 o;
uniform sampler2D uTex, uTexH; uniform vec3 uSunDir, uSunCol, uAmb; uniform float uFlashSky, uGlowK;
void main() {
  vec4 t = texture(uTex, vT);
  if (t.a < 0.01) discard;
  float under = vP.y - colRow(vP.x, 0).x;
  float a = t.a * smoothstep(1.5, -0.5, under);
  if (a < 0.01) discard;
  vec2 e = 1.0 / vec2(textureSize(uTexH, 0));
  float hx = texture(uTexH, vT + vec2(e.x, 0.0)).r - texture(uTexH, vT - vec2(e.x, 0.0)).r;
  float hy = texture(uTexH, vT + vec2(0.0, e.y)).r - texture(uTexH, vT - vec2(0.0, e.y)).r;
  vec4 hh = texture(uTexH, vT);
  vec2 g = vec2(-hx, hy) * 5.0; if (vM.y > 0.5) g.x = -g.x;
  g = vec2(g.x * vR.y + g.y * vR.x, g.y * vR.y - g.x * vR.x);
  vec3 n = normalize(vec3(g, 1.0));
  vec3 alb = pow(t.rgb / t.a, vec3(2.2)) * (1.0 - 0.85 * vM.z);
  vec3 L = normalize(uSunDir);
  vec3 c = alb * (uSunCol * max(dot(n, L), 0.0) * 1.25 + uAmb * (0.7 + 0.3 * n.y) + pointLights(vP, -8.0, n, 0.35) + vec3(0.5, 0.6, 1.0) * uFlashSky * 0.6);
  c += vec3(2.4, 1.3, 0.45) * hh.g * uGlowK;      // lamps and windows
  o = vec4(c * a, a);
}`;
    // models come lit out of their own pass
    var stamp = HEAD + `in vec2 vT; in vec2 vP; in vec4 vM; in vec2 vR; out vec4 o; uniform sampler2D uTex; void main() { o = texture(uTex, vT); if (o.a < 0.004) discard; }`;

    // ------------------------------------------------------------- blades of grass

    var grassVS = HEAD + CAMERA + COLUMNS + LIGHTING + `
layout(location = 0) in vec4 aBlade; // x, height, seed, depth 0 back .. 1 front
uniform float uTime, uWind, uTall, uWide, uTipGlow; uniform vec3 uTopA, uTopB, uTip, uSunDir, uSunCol, uAmb; uniform vec4 uBlast[4]; // x, y, radius, push
out vec3 vC; out float vS;
void main() {
  float v = float(gl_VertexID >> 1) * 0.5, side = float(gl_VertexID & 1) * 2.0 - 1.0; // three pairs up the blade
  vec4 a = colRow(aBlade.x, 0), b = colRow(aBlade.x, 1);
  float len = aBlade.y * uTall * smoothstep(0.25, 0.8, a.w) * smoothstep(5.0, 1.6, abs(a.y));
  float bend = uWind * 0.045 + 0.22 * sin(uTime * (1.6 + aBlade.z) + aBlade.x * 0.045) + (aBlade.z - 0.5) * 0.9;
  for (int i = 0; i < 4; i++) { float d = aBlade.x - uBlast[i].x; float r = max(abs(d), 1.0);
    bend += sign(d) * uBlast[i].w * smoothstep(uBlast[i].z, uBlast[i].z * 0.7, r) * smoothstep(uBlast[i].z * 0.25, uBlast[i].z * 0.8, r); }
  bend = clamp(bend, -2.2, 2.2);
  vec2 p = vec2(aBlade.x + sin(bend * v) * len * v, a.x - mix(4.6, -0.5, aBlade.w) - cos(bend * v) * len * v);
  p.x += side * uWide * (1.0 - v * 0.85) * 0.5;
  gl_Position = vec4(toScreen(p) * 2.0 - 1.0, 0.0, 1.0);
  if (len < 0.4) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  vec3 alb = mix(uTopA, uTopB, aBlade.z) * mix(0.35, 1.15, v); alb = mix(alb, uTip, v * v * 0.6); alb = mix(alb, vec3(0.75, 0.88, 1.0), b.z * 0.9);
  vec3 L = normalize(uSunDir), n = normalize(vec3(side * 0.6 + bend * 0.2, 0.7, 0.5));
  vec3 l = uSunCol * (max(dot(n, L), 0.0) + 0.45 * v) + uAmb * 0.9 + pointLights(p, 0.0, vec3(0.0, 0.6, 0.8), 0.7);
  vC = alb * l * mix(0.7, 1.0, aBlade.w) + uTip * uTipGlow * smoothstep(0.6, 1.0, v); vS = v;
}`;
    var grass = HEAD + 'in vec3 vC; in float vS; out vec4 o; void main() { o = vec4(vC, 1.0); }';

    // ------------------------------------------------------------- one kind of quad for smoke, dirt, sparks, lines, balls

    var bitVS = HEAD + CAMERA + LIGHTING + `
layout(location = 0) in vec4 aPos;   // x, y, half axis x, y
layout(location = 1) in vec4 aShape; // half width, kind, seed, brightness
layout(location = 2) in vec4 aCol;
uniform vec3 uSunCol, uAmb; uniform float uFlashSky;
out vec2 vQ; out vec4 vC; out vec3 vL; flat out vec4 vS; out vec2 vA; out vec2 vP;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float l = max(length(aPos.zw), 1e-4); vec2 ax = aPos.zw / l, up = vec2(-ax.y, ax.x);
  float kind = aShape.y;
  float len = kind == 3.0 || kind == 7.0 ? l + aShape.x : l;
  vP = aPos.xy + ax * c.x * len + up * c.y * aShape.x;
  vQ = c; vA = ax; vS = vec4(aShape.x / max(len, 0.01), kind, aShape.z, aShape.w);
  vC = aCol;
  vL = uAmb * 0.95 + vec3(0.5, 0.6, 1.0) * uFlashSky + (kind == 1.0 || kind == 5.0 ? pointLights(aPos.xy, 0.0, vec3(0.0, 0.0, 1.0), 1.5) : vec3(0.0));
  gl_Position = vec4(toScreen(vP) * 2.0 - 1.0, 0.0, 1.0);
}`;
    // kinds: 0 soft disc, 1 smoke, 2 clod or rock, 3 streak, 4 flame, 5 flake, 6 smooth ball, 7 shell with a nose, 8 ring,
    // 9 soap bubble, 10 sheet of music. The seed of a shell is its make: 0 slim, 1 fat and striped, 2 olive with a white band, 3 a cone of warheads
    var bit = HEAD + NOISE + HUE + LIGHTING + `
in vec2 vQ; in vec4 vC; in vec3 vL; flat in vec4 vS; in vec2 vA; in vec2 vP; out vec4 o;
uniform vec3 uSunDir, uSunCol; uniform float uTime, uHue;
vec3 turnBack(vec3 n) { return vec3(vA.x * n.x + vA.y * n.y, -(vA.y * n.x - vA.x * n.y), n.z); }
void main() {
  float r = length(vQ), kind = vS.y;
  if (kind == 0.0) { float a = max(0.0, 1.0 - r); a = a * a * vC.a; o = vec4(vC.rgb * a * vS.w, 0.0); return; }
  if (kind == 1.0) {
    vec4 t = n2(vQ * 0.21 + vec2(vS.z * 7.3, vS.z * 3.1));
    float e = 1.0 - r + (t.r - 0.5) * 1.25 + (0.5 - t.g) * 0.4;
    float a = smoothstep(0.12, 0.75, e) * smoothstep(1.0, 0.8, r) * vC.a;
    if (a < 0.004) discard;
    vec2 g = vec2(n2(vQ * 0.21 + vec2(vS.z * 7.3 + 0.03, vS.z * 3.1)).r - t.r, n2(vQ * 0.21 + vec2(vS.z * 7.3, vS.z * 3.1 + 0.03)).r - t.r) * 7.0;
    vec3 n = normalize(turnBack(vec3(vQ * 0.9 - g, 0.6)));
    float d = max(0.0, dot(n, normalize(uSunDir)) * 0.6 + 0.4);
    vec3 c = vC.rgb * (uSunCol * d * 0.75 + vL * (0.7 + 0.3 * n.y)) + fireHue(vec3(2.6, 0.75, 0.14), uHue) * vS.w * smoothstep(0.35, 0.9, e) * (0.4 + t.a);
    o = vec4(c * a, a); return;
  }
  if (kind == 2.0 || kind == 6.0) {
    float rough = kind == 2.0 ? 1.0 : 0.0;
    vec4 t = n2(vQ * 0.13 + vS.z * 11.0);
    float edge = 1.0 - rough * (0.32 * (t.r + t.g - 0.6));
    float px = fwidth(r) * 1.2;
    float a = smoothstep(edge, edge - px, r) * vC.a;
    if (a < 0.01) discard;
    vec3 n = vec3(vQ, sqrt(max(0.02, 1.0 - min(r * r, 0.98))));
    if (rough > 0.0) { vec4 u = n2(vQ * 0.13 + vS.z * 11.0 + vec2(0.012, 0.0)), v = n2(vQ * 0.13 + vS.z * 11.0 + vec2(0.0, 0.012)); n = normalize(n - vec3(u.r + u.g - t.r - t.g, v.r + v.g - t.r - t.g, 0.0) * 5.0); }
    n = normalize(turnBack(n));
    vec3 L = normalize(uSunDir);
    vec3 c = vC.rgb * (0.7 + 0.6 * t.a * rough) * (uSunCol * max(dot(n, L), 0.0) * 1.2 + vL * (0.75 + 0.25 * n.y) + pointLights(vP, 0.0, n, 0.2));
    if (kind == 6.0) c += uSunCol * pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 1.2;
    c += vec3(2.8, 0.8, 0.12) * vS.w * (rough > 0.0 ? smoothstep(0.35, 0.05, t.b) + 0.35 : 0.6);
    o = vec4(c * a, a); return;
  }
  if (kind == 3.0) {
    // a stroke with round ends; brighter than 1 glows, alpha 0..1 covers when brightness is 0
    float w = max(vS.x, 1e-3), x = max(0.0, abs(vQ.x) - (1.0 - w)) / w, d = length(vec2(x, vQ.y));
    float a = smoothstep(1.0, 0.35, d) * vC.a;
    o = vS.w > 0.0 ? vec4(vC.rgb * vS.w * a, 0.0) : vec4(vC.rgb * (vL + uSunCol * 0.6) * a, a); return;
  }
  if (kind == 4.0) {
    // a tongue of flame standing on its foot; the axis points up along it
    float y = vQ.x * 0.5 + 0.5, x = vQ.y;
    float t = uTime * 1.6 + vS.z * 9.0;
    float nx = n2(vec2(x * 0.09 + vS.z, y * 0.12 - t * 0.21)).r - 0.5, nf = n2(vec2(x * 0.2 + vS.z * 3.0, y * 0.16 - t * 0.35)).a;
    x += nx * 1.6 * y;
    float shape = (1.0 - y) * smoothstep(0.0, 0.12, y) * 1.15;
    float f = shape - abs(x) * 0.9 + (nf - 0.5) * 0.7 * (0.3 + y);
    float a = smoothstep(0.0, 0.3, f) * vC.a;
    vec3 c = mix(vec3(1.6, 0.18, 0.02), vec3(3.0, 1.25, 0.18), smoothstep(0.05, 0.45, f)); c = mix(c, vec3(3.6, 2.8, 1.2), smoothstep(0.4, 0.85, f));
    o = vec4(fireHue(c, uHue) * vC.rgb * a * vS.w, a * 0.35); return;
  }
  if (kind == 5.0) { float a = smoothstep(1.0, 0.2, r) * vC.a; o = vec4(vC.rgb * (vL + uSunCol * 0.5) * a + vC.rgb * vS.w * a, a); return; }
  if (kind == 7.0) {
    float x = vQ.x, w = vS.x;
    float make = vS.z, half_ = x > 0.2 ? sqrt(max(0.0, 1.0 - pow((x - 0.2) / 0.8, 2.0))) * 0.8 : x < -0.72 ? 1.0 : 0.8;
    if (make == 1.0 || make == 2.0) half_ = x > -0.55 ? sqrt(max(0.0, 1.0 - pow((x - 0.18) / 0.82, 2.0))) : x < -0.80 ? 0.98 : 0.40;
    if (make == 3.0) half_ = x > 0.1 ? 0.92 * (1.0 - (x - 0.1) / 0.95) + 0.06 : 0.92;
    float y = vQ.y / max(half_, 0.01);
    float a = smoothstep(1.0, 0.8, abs(y)) * step(abs(x), 0.99);
    if (a < 0.01) discard;
    vec3 n = normalize(turnBack(vec3(x > 0.2 ? (x - 0.2) * 0.9 : 0.0, y * 0.95, sqrt(max(0.05, 1.0 - y * y)))));
    vec3 alb = x > 0.35 ? vec3(0.55, 0.07, 0.04) : x < -0.7 ? vec3(0.10) : vC.rgb; if (abs(x + 0.35) < 0.07) alb = vec3(0.75, 0.6, 0.12);
    if (make == 1.0) { alb = x < -0.55 ? vec3(0.09) : vC.rgb; if (x > 0.02 && x < 0.30) alb = fract(x * 7.0 + y * 0.8) > 0.5 ? vec3(0.02) : vec3(0.95, 0.62, 0.03); }
    if (make == 2.0) { alb = x < -0.55 ? vec3(0.10) : vC.rgb; if (abs(x - 0.05) < 0.10) alb = vec3(0.75); if (x > 0.72) alb = vec3(0.60, 0.05, 0.03); }
    if (make == 3.0) { alb = x > 0.1 ? vec3(0.62, 0.63, 0.66) : vC.rgb; if (x > 0.1 && abs(fract(y * 1.5 + 0.5) - 0.5) < 0.07) alb = vec3(0.03); }
    vec3 L = normalize(uSunDir);
    vec3 c = alb * (uSunCol * max(dot(n, L), 0.0) * 1.3 + vL + pointLights(vP, 0.0, n, 0.2)) + uSunCol * pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
    o = vec4(c * a, a); return;
  }
  if (kind == 9.0) {                                       // thin film: the colours follow its thickness
    if (r > 1.0) discard;
    float film = 2.2 + vS.z * 3.0 + vQ.y * 1.6 + n2(vQ * 0.2 + vS.z + uTime * 0.05).r * 2.5, rim = pow(r, 5.0);
    vec3 c = (0.5 + 0.5 * cos(6.283 * (film / vec3(1.0, 0.82, 0.68)))) * (vL + uSunCol * 0.35 + pointLights(vP, 0.0, vec3(vQ, 0.5), 0.5) * 0.5);
    float gl = exp(-dot(vQ - vec2(-0.4, 0.45), vQ - vec2(-0.4, 0.45)) * 40.0) + 0.5 * exp(-dot(vQ - vec2(0.38, -0.46), vQ - vec2(0.38, -0.46)) * 60.0);
    o = vec4((c * (0.22 + 1.9 * rim) + (uSunCol + vL) * gl * 1.8) * vC.a * smoothstep(1.0, 0.93, r), 0.10 * vC.a); return;
  }
  if (kind == 10.0) {                                      // a page, with five lines twice and some notes
    vec2 q = vQ * vec2(1.0, 1.0); float st = abs(fract(q.y * 1.05 + 0.02) - 0.5), ln = smoothstep(0.30, 0.18, abs(fract((q.y * 1.05 + 0.02) * 9.0) - 0.5)) * step(st, 0.29) * step(abs(q.x), 0.85);
    vec2 g = vec2(q.x * 6.0, q.y * 9.0); float nt = step(0.55, hash2(floor(g) + vS.z * 90.0)) * smoothstep(0.42, 0.25, length((fract(g) - 0.5) * vec2(1.0, 1.0))) * step(st, 0.33) * step(abs(q.x), 0.8);
    vec3 alb = mix(vec3(0.86, 0.82, 0.70), vec3(0.02), clamp(ln * 0.45 + nt, 0.0, 1.0));
    o = vec4(alb * (vL * 1.1 + uSunCol * (0.35 + 0.35 * vC.r) + pointLights(vP, 0.0, vec3(0.0, 0.0, 1.0), 0.8)) * vC.a, vC.a); return;
  }
  float w = vS.w > 0.0 ? 0.08 : 0.2; float a = exp(-pow((r - 0.85) / w, 2.0)) * vC.a; o = vec4(vC.rgb * a * max(vS.w, 1.0), 0.0);
}`;

    // ------------------------------------------------------------- explosions as volumes

    var volumeVS = HEAD + CAMERA + `
layout(location = 0) in vec4 aBox;   // x, y (ground), radius, age
layout(location = 1) in vec4 aKind;  // kind, seed, wind, heat (0..1) + 2 x the colour of the fire
out vec2 vQ; flat out vec4 vB; flat out vec4 vK;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float big = aKind.x > 0.5 && aKind.x < 1.5 ? 1.0 : 0.0;
  vec2 half_ = big > 0.5 ? vec2(3.1, 2.8) : vec2(2.3, 2.1), mid = big > 0.5 ? vec2(0.0, 1.8) : vec2(0.0, 1.0);
  vQ = mid + c * half_; vB = aBox; vK = aKind;
  gl_Position = vec4(toScreen(aBox.xy + vec2(vQ.x, -vQ.y) * aBox.z) * 2.0 - 1.0, 0.0, 1.0);
}`;
    var volume = HEAD + NOISE + HUE + COLUMNS + `
in vec2 vQ; flat in vec4 vB; flat in vec4 vK; out vec4 o;
uniform sampler3D uN3; uniform vec3 uSunDir, uSunCol, uAmb, uDirt; uniform float uFrame, uFlashSky, uGlowK;
vec3 black(float t) { // the colour of heat, 0..1.6
  vec3 c = mix(vec3(0.0), vec3(1.1, 0.07, 0.004), smoothstep(0.05, 0.35, t)); c = mix(c, vec3(3.4, 0.62, 0.03), smoothstep(0.3, 0.65, t));
  c = mix(c, vec3(5.6, 2.35, 0.30), smoothstep(0.6, 1.0, t)); return mix(c, vec3(8.0, 6.0, 3.0), smoothstep(1.0, 1.5, t));
}
vec4 N(vec3 p) { return textureLod(uN3, p, 0.0); }
float gFall = 0.0; // how far the ground here lies below the middle, in radii
// density (x), heat (y), dust (z) at p, in radii, y up from the ground
vec3 field(vec3 p, float t, float kind, float seed, float wind, float fine) {
  vec3 s = vec3(seed * 3.1, seed * 7.7, seed * 1.3);
  if (kind > 0.5 && kind < 1.5) {
    float rise = 1.0 - exp(-t * 0.42), grow = 1.0 - exp(-t * 0.55);
    float hc = 0.45 + 2.75 * rise, Rm = 0.30 + 0.72 * grow, rm = 0.38 + 0.26 * grow;
    p.x -= wind * 0.018 * t * smoothstep(0.0, 3.0, p.y);
    // the cap: a ring that rolls over itself, with a dome on it
    vec2 q = vec2(length(p.xz) - Rm, p.y - hc);
    float ring = length(q * vec2(1.0, 1.12)) - rm, dome = length((p - vec3(0.0, hc + 0.20, 0.0)) * vec3(1.0, 1.30, 1.0)) - (Rm + rm * 0.62);
    float cap = min(ring, dome), cool = exp(-t * 0.42);
    float roll = t * 0.55 / (1.0 + t * 0.2), cr = cos(roll), sr = sin(roll);
    vec2 u = mat2(cr, sr, -sr, cr) * q;   // the lumps ride round the ring
    vec3 rp = vec3(p.xz / max(length(p.xz), 0.05) * (0.8 + u.x * 0.6), u.y * 0.9);
    vec4 a = N(rp * 0.24 + s), b = N(rp * 0.62 + s * 1.7);
    float lump = (a.g - 0.45) * 0.62 + (b.g - 0.45) * 0.26 + (fine > 0.0 ? (b.b - 0.45) * 0.16 : 0.0);
    float sd = cap - lump + 0.05 + 0.10 * smoothstep(3.0, 9.0, t);
    float dcap = smoothstep(0.03, -0.10, sd);
    // the stem draws dust up
    float r = length(p.xz), w = 0.15 + 0.32 * exp(-max(p.y, 0.0) * 1.7) + 0.15 * smoothstep(hc - 1.1, hc, p.y);
    vec4 ns = N(vec3(p.x, p.y * 0.45 - t * 0.35, p.z) * 0.62 + s);
    float stem = smoothstep(0.03, -0.09, r - w * (0.75 + 0.55 * grow) - (ns.g - 0.45) * 0.30 - (ns.b - 0.45) * 0.08) * smoothstep(hc + 0.1, hc - 0.3, p.y);
    // a skirt of dust runs out over the ground
    float far = 0.5 + 1.75 * (1.0 - exp(-t * 0.8)); vec4 k = N(p * 0.42 + vec3(0.0, -t * 0.03, t * 0.05) + s);
    float skirt = smoothstep(0.05, -0.12, length(vec2((r - far) * 0.55, (p.y + gFall - 0.06) * 1.7)) - 0.10 - (k.g - 0.30) * 0.42) * exp(-t * 0.38) * smoothstep(0.0, 0.3, t);
    float life = smoothstep(9.0, 4.5, t);
    // fire shows where the lumps part, and under the ring
    float gap = smoothstep(0.10, -0.16, lump), under = smoothstep(0.35, -0.5, q.y) * smoothstep(0.35, -0.2, abs(q.x + 0.1) - rm * 0.7);
    float heat = dcap * (smoothstep(0.02, -0.35, cap) * 0.4 + 0.75 * gap + 0.55 * under) * cool * 1.75 + stem * (0.35 + 0.9 * smoothstep(0.55, 0.25, ns.g)) * smoothstep(-0.2, 1.4, p.y) * cool * 1.25;
    if (t < 1.1) {
      float ball = length(p - vec3(0.0, 0.42, 0.0)) - (0.30 + 0.92 * (1.0 - exp(-t * 7.0))); vec4 n = N(p * 0.36 + s); float l = (n.g - 0.45) * 0.55 + (n.b - 0.4) * 0.2;
      float db = smoothstep(0.03, -0.10, ball - l) * smoothstep(1.1, 0.45, t); dcap = max(dcap, db); heat = max(heat, db * mix(1.5, 0.35 + 1.25 * smoothstep(0.12, -0.15, l), smoothstep(0.05, 0.5, t)));
    }
    return vec3((dcap * 7.5 + stem * 6.0 + skirt * 3.4) * life, heat, clamp(skirt * 2.0 + stem * 0.55 - dcap, 0.0, 1.0));
  }
  float dirt = kind > 1.5 ? 1.0 : 0.0, out_ = 1.0 - exp(-t * 5.0), old = smoothstep(0.55, 2.5, t);
  // earth thrown up in jets, falling back as they thin
  vec3 v = p + vec3(-wind * 0.03 * t * max(p.y, 0.0), 0.35, 0.0); float l = length(v); vec3 dir = v / max(l, 1e-3);
  float jet = N(dir * 0.62 + s).a, jet2 = N(dir * 1.7 + s).g, up = smoothstep(0.35, 1.0, dir.y);
  float reach = 0.3 + (0.85 + 0.45 * dirt) * out_ * (0.25 + 1.5 * smoothstep(0.32, 0.72, jet)) * up * (0.65 + 0.7 * jet2) - 0.9 * max(t - 0.35, 0.0);
  float grain = N(dir * 1.3 + s + vec3(0.0, l * 0.16 - t * 0.12, 0.0)).b;
  float thrown = smoothstep(0.04, -0.14, l - 0.35 - reach + (0.5 - grain) * 0.38 + old * 0.4) * (1.0 - old) * smoothstep(0.12, 0.5, dir.y);
  if (dirt > 0.5) {
    vec4 n = N(p * 0.36 + s - vec3(0.0, t * 0.05, 0.0));
    float puff = smoothstep(0.04, -0.12, length((p - vec3(0.0, 0.12 + 0.3 * out_, 0.0)) * vec3(0.8, 1.15, 1.0)) - 0.72 * out_ - (n.g - 0.45) * 0.65 - (n.b - 0.45) * 0.22 + old * 0.8);
    return vec3(max(thrown * 9.0, puff * 6.0), 0.0, 1.0);
  }
  // a common blast: a ball of lumps that opens, rises and goes to soot
  vec3 q = p - vec3(wind * 0.02 * t, 0.20 + 0.75 * (1.0 - exp(-t * 0.9)), 0.0);
  float R = 0.22 + 0.55 * (1.0 - exp(-t * 8.0)) + 0.26 * (1.0 - exp(-t * 0.9));
  vec4 n = N(q * 0.34 / (0.6 + 0.5 * out_) + s - vec3(0.0, t * 0.05, 0.0));
  float lump = (n.g - 0.45) * 0.78 + (n.b - 0.45) * 0.28 + (fine > 0.0 ? (N(q * 1.1 + s).b - 0.45) * 0.16 : 0.0);
  float sd = length(q) - R - lump + smoothstep(0.7, 2.6, t) * 0.85;
  float d = smoothstep(0.03, -0.10, sd);
  float heat = d * mix(1.45, 1.5 * smoothstep(0.16, -0.22, lump) + 0.5 * smoothstep(-0.1, -0.5, sd), smoothstep(0.04, 0.35, t)) * exp(-t * 1.05);
  return vec3(max(d * 7.0, thrown * 5.0), heat, thrown > d ? 1.0 : 0.0);
}
void main() {
  float t = vB.w, kind = vK.x, seed = vK.y, wind = vK.z, hue = floor(vK.w / 2.0), hotter = vK.w - 2.0 * hue;
  float big = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0;
  // it stands in front of the hole it made, and does not show through the ground
  vec2 w = vB.xy + vec2(vQ.x, -vQ.y) * vB.z;
  float hide = smoothstep(3.5, -2.5, w.y - colRow(w.x, 0).x);
  if (hide < 0.01) discard;
  gFall = clamp((colRow(w.x, 0).x - vB.y) / vB.z, -1.5, 3.0);
  float depth = big > 0.5 ? 1.75 : 1.25; const int N_ = 42;
  float dt = 2.0 * depth / float(N_), j = fract(hash2(gl_FragCoord.xy) + uFrame * 0.61803);
  vec3 L = normalize(vec3(uSunDir.x, uSunDir.y + 0.15, 0.5));
  vec3 col = vec3(0.0); float T = 1.0;
  for (int i = 0; i < N_; i++) {
    vec3 p = vec3(vQ, depth - (float(i) + j) * dt);
    vec3 f = field(p, t, kind, seed, wind, 1.0);
    if (f.x < 0.01) continue;
    float sh = field(p + L * 0.10, t, kind, seed, wind, 1.0).x * 0.12 + field(p + L * 0.34, t, kind, seed, wind, 0.0).x * 0.16;
    vec3 soot = mix(vec3(0.055, 0.045, 0.042), vec3(0.24, 0.215, 0.205), big > 0.5 ? 1.0 - exp(-t * 0.35) : 1.0 - exp(-t * 0.9));
    vec3 smoke = mix(soot, uDirt * 0.85, f.z);
    vec3 c = smoke * (uSunCol * 1.7 * exp(-sh * 1.7) + uAmb * (0.65 + 0.6 * clamp(p.y * 0.6, 0.0, 1.0)) * (0.35 + 0.65 * exp(-sh * 0.8)) + vec3(0.5, 0.6, 1.0) * uFlashSky);
    c += smoke * fireHue(vec3(3.2, 0.9, 0.16), hue) * (big > 0.5 ? 1.2 * exp(-t * 0.45) * exp(-max(p.y, 0.0) * 0.8) : 1.8 * exp(-t * 2.6));
    c += fireHue(black(f.y * hotter), hue) * (0.35 + 0.65 * uGlowK);
    float a = 1.0 - exp(-f.x * dt * 3.2);
    col += T * a * c; T *= 1.0 - a;
    if (T < 0.02) break;
  }
  o = vec4(min(col, vec3(30.0)), 1.0 - T) * hide;
}`;

    var copy = FRAG + 'uniform sampler2D uSrc; uniform float uMul; void main() { o = texture(uSrc, vUv) * uMul; }';

    // ------------------------------------------------------------- the sea

    var SEA = `
uniform vec4 uSea;  // y, kind (1 water, 2 acid, 3 lava), swell, on
uniform vec4 uSeaRing[4]; // x, age, strength
vec3 seaOver(vec2 p, vec3 col) {
  float hx = colRow(p.x, 0).x;
  float swell = uSea.z * (1.7 * sin(p.x * 0.045 + uTime * 1.5) + 1.1 * sin(p.x * 0.11 - uTime * 2.1) + 0.8 * sin(p.x * 0.021 + uTime * 0.7));
  for (int i = 0; i < 4; i++) { float d = abs(p.x - uSeaRing[i].x), f = uSeaRing[i].y * 95.0; swell += uSeaRing[i].z * sin((d - f) * 0.16) * exp(-pow((d - f) / 26.0, 2.0)) * exp(-uSeaRing[i].y * 0.8); }
  float y0 = uSea.x + swell, band = 9.0;
  if (p.y < y0 - band || p.y > hx + 0.8 || hx < y0 - band * 0.5) return col;
  float kind = uSea.y, t = p.y - y0;
  vec4 a = n2f(vec2(p.x / 130.0 + uTime * 0.02, p.y / 60.0)), b = n2f(vec2(p.x / 74.0 - uTime * 0.03, t / 22.0 + uTime * 0.02));
  if (t < 0.0) {
    // the surface, going back: it mirrors what stands behind it
    float k = -t / band; float over = smoothstep(1.0, 0.7, k);
    if (kind > 2.5) {
      vec4 m = n2f(vec2(p.x / 210.0 + uTime * 0.012, t / 34.0)); vec3 c = mix(vec3(0.05, 0.01, 0.005), vec3(3.4, 0.85, 0.09), smoothstep(0.32, 0.03, m.b + (b.r - 0.5) * 0.25));
      return mix(col, c + vec3(0.6, 0.1, 0.0), over);
    }
    vec2 q = vec2(p.x + (a.r - 0.5) * 24.0 * (0.3 + k), y0 - band - (0.4 + 7.0 * (1.0 - k)) * band * 1.5 + (b.r - 0.5) * 20.0);
    vec3 refl = scene(clamp(q, vec2(0.5), FRAME - 0.5));
    vec3 tint = kind < 1.5 ? vec3(0.70, 0.88, 0.95) : vec3(0.55, 1.0, 0.25);
    float glint = smoothstep(0.66, 0.8, b.r + 0.25 * a.a);
    vec3 c = refl * tint * 0.85 + (kind < 1.5 ? vec3(0.01, 0.04, 0.06) : vec3(0.05, 0.22, 0.01)) + uSunCol * glint * 0.55;
    return mix(col, c, over * 0.94);
  }
  float soft = smoothstep(hx + 0.8, hx - 0.8, p.y);
  if (kind > 2.5) {
    vec2 lw = (vec2(a.r, b.a) - 0.5) * vec2(0.34, 0.5); vec4 m = n2f(vec2(p.x / 330.0 + uTime * 0.01, p.y / 150.0 + 0.05 * sin(uTime * 0.3 + p.x * 0.01)) + lw);
    float hot = smoothstep(0.34, 0.02, m.b + (a.r - 0.5) * 0.25) + 0.55 * exp(-t / 4.0) + 0.25 * a.a;
    vec3 c = mix(vec3(0.10, 0.012, 0.004), vec3(3.3, 0.72, 0.06), clamp(hot, 0.0, 1.0)); c = mix(c, vec3(5.0, 2.9, 0.8), smoothstep(0.95, 1.5, hot));
    return mix(col, c, soft);
  }
  // looking into it: bent, tinted, darker with depth, light dancing near the top
  vec2 bend = vec2(a.r - 0.5, b.r - 0.5) * 9.0;
  vec3 w = scene(clamp(p + bend, vec2(0.5), FRAME - 0.5));
  float murk = 1.0 - exp(-t / (kind < 1.5 ? 62.0 : 34.0));
  vec3 deep = kind < 1.5 ? vec3(0.008, 0.115, 0.20) : vec3(0.07, 0.26, 0.012);
  vec3 body = deep * (0.55 + 2.2 * dot(uAmbSea, vec3(0.33)));
  w = w * mix(kind < 1.5 ? vec3(0.32, 0.74, 0.92) : vec3(0.55, 0.95, 0.25), vec3(0.08, 0.16, 0.2), murk) + body * (0.35 + murk);
  float c1 = n2f(vec2(p.x / 150.0 + uTime * 0.02, p.y / 220.0 + uTime * 0.015)).b, c2 = n2f(vec2(p.x / 105.0 - uTime * 0.025, p.y / 160.0)).b;
  w += uSunCol * vec3(0.5, 0.9, 0.9) * pow(max(0.0, 1.0 - min(c1, c2) * 2.2), 5.0) * exp(-t / 13.0) * 0.5;
  if (kind > 1.5) { float bub = smoothstep(0.16, 0.10, n2f(vec2(p.x / 70.0, p.y / 70.0 + uTime * 0.22)).g); w += vec3(0.25, 0.7, 0.05) * bub * 0.7; }
  float foam = smoothstep(2.2, 0.3, abs(t - 0.4)) * (0.35 + 0.9 * a.a) + smoothstep(7.0, 1.0, hx - p.y) * smoothstep(9.0, 0.0, t) * b.a;
  w += (uAmbSea * 1.1 + uSunCol * 0.45) * (kind < 1.5 ? vec3(0.85, 0.95, 1.0) : vec3(0.75, 1.0, 0.35)) * clamp(foam, 0.0, 1.0) * 0.75;
  return mix(col, w, soft);
}
`;

    // ------------------------------------------------------------- bloom, rays, and the last pass

    var bright = FRAG + `uniform sampler2D uSrc; uniform vec2 uTexel;
void main() {
  vec3 s = vec3(0.0); float w = 0.0;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec3 c = min(texture(uSrc, vUv + (vec2(float(x), float(y)) - 0.5) * uTexel * 2.0).rgb, vec3(16.0)); float k = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); s += c * k; w += k; }
  s /= w; float b = max(s.r, max(s.g, s.b)); s *= smoothstep(0.75, 2.2, b);
  o = vec4(s, 1.0);
}`;
    var down = FRAG + `uniform sampler2D uSrc; uniform vec2 uTexel;
void main() {
  vec4 s = texture(uSrc, vUv) * 4.0;
  s += texture(uSrc, vUv + uTexel * vec2(-1, -1)) + texture(uSrc, vUv + uTexel * vec2(1, -1)) + texture(uSrc, vUv + uTexel * vec2(-1, 1)) + texture(uSrc, vUv + uTexel * vec2(1, 1));
  o = s / 8.0;
}`;
    var upsample = FRAG + `uniform sampler2D uSrc, uLow; uniform vec2 uTexel; uniform float uMix;
void main() {
  vec4 s = texture(uLow, vUv + uTexel * vec2(-1, 0)) + texture(uLow, vUv + uTexel * vec2(1, 0)) + texture(uLow, vUv + uTexel * vec2(0, -1)) + texture(uLow, vUv + uTexel * vec2(0, 1));
  s += (texture(uLow, vUv + uTexel * vec2(-0.5, -0.5)) + texture(uLow, vUv + uTexel * vec2(0.5, -0.5)) + texture(uLow, vUv + uTexel * vec2(-0.5, 0.5)) + texture(uLow, vUv + uTexel * vec2(0.5, 0.5))) * 2.0;
  o = texture(uSrc, vUv) + s / 12.0 * uMix;
}`;
    // light from the sun smeared outwards; the ground, being dark, leaves shafts
    var rays = FRAG + `uniform sampler2D uSrc; uniform vec2 uFrom; uniform float uFrame;
void main() {
  vec2 d = (uFrom - vUv) * 0.85 / 28.0; vec2 p = vUv + d * fract(dot(gl_FragCoord.xy, vec2(0.7548777, 0.5698403)) + uFrame * 0.61803);
  vec3 s = vec3(0.0); float k = 1.0;
  for (int i = 0; i < 28; i++) { p += d; vec3 c = texture(uSrc, clamp(p, 0.0, 1.0)).rgb; s += min(c, vec3(3.0)) * k; k *= 0.955; }
  o = vec4(s / 28.0, 1.0);
}`;
    var last = FRAG + CAMERA + NOISE + `
uniform sampler2D uSrc, uBloom, uRays; uniform vec4 uHeat[4]; // x, y, radius, strength
uniform int uFilm;
uniform float uTime, uBloomK, uRaysK, uFrame, uFlash, uSlow, uGrade; uniform vec3 uTint; uniform vec4 uShockC; // x, y, radius, strength of the last ring
vec3 tone(vec3 c) {
  float l = max(c.r, max(c.g, c.b));
  vec3 r = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  // the very brightest goes to white, the rest keeps its colour
  vec3 k = c / max(l, 1e-4); float m = l * (2.51 * l + 0.03) / (l * (2.43 * l + 0.59) + 0.14);
  return clamp(mix(r, k * m, 0.55 * smoothstep(6.0, 1.0, l)), 0.0, 1.0);
}
float light_(vec2 uv) { vec3 c = tone(texture(uSrc, uv).rgb); return pow(dot(c, vec3(0.3, 0.6, 0.1)), 0.4545); }
// how much ink the edges take
float edge(vec2 uv, float w) {
  vec2 e = w / FRAME; float a = light_(uv + vec2(-e.x, -e.y)), b = light_(uv + vec2(e.x, -e.y)), c = light_(uv + vec2(-e.x, e.y)), d = light_(uv + vec2(e.x, e.y));
  return length(vec2(b + d - a - c, c + d - a - b));
}
vec3 film(vec3 c, vec2 uv) { // c as it would be shown
  vec2 q = uv * FRAME; float l = dot(c, vec3(0.3, 0.6, 0.1));
  if (uFilm == 1) {                                        // a print that has been through many projectors
    float f = floor(uTime * 16.0), g = hash2(gl_FragCoord.xy * 0.5 + f * 7.0) - 0.5;
    l = smoothstep(0.02, 0.92, l * (0.94 + 0.12 * hash(f)) + g * 0.13);
    for (int i = 0; i < 4; i++) { float x = hash(floor(uTime * (0.7 + 0.5 * float(i))) + float(i) * 9.0) * 960.0; l += (hash(f + float(i)) > 0.45 ? 0.30 : -0.22) * smoothstep(0.9, 0.2, abs(q.x - x - 2.0 * sin(q.y * 0.01 + float(i)))); }
    vec2 s = floor(q / 60.0); float h = hash2(s + f * 3.1); if (h > 0.975) { vec2 z = fract(q / 60.0) - 0.3 - 0.4 * vec2(hash2(s + f), hash2(s - f)); l += (h > 0.988 ? 0.8 : -0.6) * smoothstep(0.07, 0.03, length(z) + 0.06 * n2(q / 90.0 + h).r); }
    vec2 v = abs(uv - 0.5) * 2.0; float frame = smoothstep(1.02, 0.86, length(pow(v, vec2(5.0))));
    return vec3(1.0, 0.955, 0.86) * clamp(l, 0.0, 1.0) * frame;
  }
  if (uFilm == 2) {                                        // few colours, dots and ink
    float m = max(c.r, max(c.g, c.b)), s = floor(m * 5.0 + 0.55) / 5.0; vec3 k = c * (s / max(m, 0.02));
    k = clamp(mix(vec3(dot(k, vec3(0.33))), k, 1.45), 0.0, 1.0);
    vec2 r = mat2(0.866, 0.5, -0.5, 0.866) * q / 4.2; float d = length(fract(r) - 0.5), dark = 1.0 - l;
    k *= mix(1.0, 0.62, smoothstep(0.06, -0.06, d - 0.62 * smoothstep(0.25, 0.95, dark)));
    return mix(k, vec3(0.03, 0.02, 0.05), smoothstep(0.22, 0.42, edge(uv, 0.95)) * 0.95);
  }
  if (uFilm == 3) {                                        // cut in wood; whatever burns is printed in red
    float wob = n2(q / 1100.0).r * 70.0 + n2(q / 330.0 + 0.3).r * 9.0, y = fract((q.y + q.x * 0.16 + wob) / 3.6);
    float line = smoothstep(-0.10, 0.10, abs(y - 0.5) * 2.0 - (1.0 - smoothstep(0.10, 0.72, l)) * 1.15 + 0.08);
    line = min(line, 1.0 - smoothstep(0.24, 0.40, edge(uv, 1.1)) * 0.9);
    vec3 raw = texture(uSrc, uv).rgb; float hot = smoothstep(1.1, 2.0, max(raw.r, raw.b)) * smoothstep(0.15, 0.45, 1.0 - min(raw.b, raw.r) / max(raw.r, raw.b)); vec3 paper = vec3(0.93, 0.87, 0.73) * (0.93 + 0.12 * n2(q / 45.0).r);
    paper = mix(paper, vec3(0.88, 0.30, 0.13), hot * 0.9);
    return mix(vec3(0.09, 0.07, 0.07), paper, line);
  }
  if (uFilm == 4) {                                        // an amplifier with a green screen
    float s = 1.0 - exp(-pow(max(l, 0.0), 1.15) * 2.9), g = hash2(gl_FragCoord.xy * 0.7 + fract(uTime * 13.0) * 311.0);
    s = s * 0.92 + (g - 0.5) * 0.16 + 0.03; s *= 0.90 + 0.10 * sin(q.y * 3.1416);
    float r = length((uv - 0.5) * vec2(1.6, 1.0)); return clamp(vec3(0.16, 1.0, 0.30) * s + vec3(0.6, 0.5, 0.6) * smoothstep(0.80, 1.02, s), 0.0, 1.0) * smoothstep(1.02, 0.62, r);
  }
  if (uFilm == 5) {                                        // brightness as if it were heat
    float t = clamp(pow(l, 1.7) * 0.92 + 0.35 * max(c.r - c.b - 0.25, 0.0), 0.0, 1.0);
    vec3 k = mix(vec3(0.01, 0.0, 0.10), vec3(0.36, 0.0, 0.52), smoothstep(0.0, 0.28, t)); k = mix(k, vec3(0.88, 0.14, 0.28), smoothstep(0.24, 0.50, t));
    k = mix(k, vec3(1.0, 0.60, 0.05), smoothstep(0.46, 0.74, t)); return mix(k, vec3(1.0, 0.98, 0.78), smoothstep(0.72, 1.0, t));
  }
  if (uFilm == 6) {                                        // a tape recorded over too often
    float roll = fract(uTime * 0.11), bandy = smoothstep(0.045, 0.0, abs(uv.y - roll)); vec2 e = vec2(2.6, 0.0) / FRAME;
    vec3 a = pow(tone(texture(uSrc, uv + e).rgb), vec3(0.4545)), b = pow(tone(texture(uSrc, uv - e * 1.6).rgb), vec3(0.4545));
    float la = dot(a, vec3(0.3, 0.6, 0.1)), lb = dot(b, vec3(0.3, 0.6, 0.1)); vec3 k = vec3(l) + vec3(a.r - la, (c.g - l) * 0.8, b.b - lb) * 1.05;
    k *= 0.90 + 0.10 * sin(q.y * 5.2); k += (hash2(vec2(floor(q.x / 2.0), floor(q.y)) + fract(uTime) * 77.0) - 0.5) * (0.07 + 0.55 * bandy);
    if (uv.y < 0.018) k = vec3(hash2(vec2(floor(q.x / 5.0 + uTime * 90.0), floor(q.y))));
    return clamp(k * vec3(1.04, 0.99, 1.05) + 0.025, 0.0, 1.0);
  }
  return c;
}
void main() {
  vec2 p = toWorld(vUv), uv = vUv;
  if (uFilm == 1) uv += (vec2(hash(floor(uTime * 16.0)), hash(floor(uTime * 16.0) + 50.0)) - 0.5) * vec2(0.0012, 0.0024);
  if (uFilm == 6) uv.x += (0.0011 * sin(uv.y * 210.0 + uTime * 9.0) * hash(floor(uTime * 30.0)) + 0.012 * smoothstep(0.045, 0.0, abs(uv.y - fract(uTime * 0.11))) * (hash(floor(uv.y * 300.0) + floor(uTime * 30.0)) - 0.5));
  vec2 off = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    if (uHeat[i].w <= 0.0) continue;
    vec2 q = (p - uHeat[i].xy) / uHeat[i].z; q.y = q.y < 0.0 ? q.y * 0.55 : q.y * 1.6;
    float k = uHeat[i].w * exp(-dot(q, q) * 1.6);
    off += (vec2(n2(vec2(p.x / 95.0, p.y / 70.0 + uTime * 0.7)).r, n2(vec2(p.x / 80.0 + 0.4, p.y / 60.0 + uTime * 0.8)).a) - 0.5) * k * 7.0;
  }
  uv += off * uCam.z / FRAME * vec2(1.0, -1.0);
  vec3 c = texture(uSrc, uv).rgb;
  float ca = 0.0;
  if (uShockC.w > 0.0) { vec2 dv = p - uShockC.xy; float q = (length(dv) - uShockC.z) / 30.0; ca = uShockC.w * exp(-q * q); vec2 s = normalize(dv + 1e-3) * ca * 2.0 / FRAME * vec2(1.0, -1.0) * uCam.z; c.r = texture(uSrc, uv + s).r; c.b = texture(uSrc, uv - s).b; }
  vec2 e = (vUv - 0.5); float vig = dot(e, e);
  if (uSlow > 0.0) { vec2 s = e * vig * 0.02 * uSlow; c.r = mix(c.r, texture(uSrc, uv + s).r, uSlow); c.b = mix(c.b, texture(uSrc, uv - s).b, uSlow); }
  c = max(c, 0.0);
  c += texture(uBloom, uv).rgb * uBloomK + texture(uRays, uv).rgb * uRaysK;
  c += vec3(1.0, 0.93, 0.8) * uFlash;
  c *= 1.0 - vig * (0.75 + 0.5 * uSlow);
  c = tone(c * uTint * 0.92);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.10 - 0.3 * uSlow);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  if (uFilm > 0) c = film(c, uv);
  c += (hash2(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.018;
  o = vec4(c, 1.0);
}`;

    // ------------------------------------------------------------- models

    var modelVS = HEAD + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN;
uniform mat4 uM; uniform vec4 uTile; uniform float uView; // half width of the tile in game px
out vec3 vO, vN, vW;
void main() {
  vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vO = aP; vN = mat3(uM) * (aN / vec3(dot(uM[0].xyz, uM[0].xyz), dot(uM[1].xyz, uM[1].xyz), dot(uM[2].xyz, uM[2].xyz)));
  vec2 c = vec2(w.x, w.y - uView * 0.45) / uView;
  gl_Position = vec4(uTile.xy + c * uTile.zw, -w.z / 200.0, 1.0);
}`;
    var model = HEAD + NOISE + LIGHTING + `
in vec3 vO, vN, vW; out vec4 o;
uniform vec3 uColor, uSunDir, uSunCol, uAmb, uHor, uZen; uniform vec4 uMat; // pattern, metal, roughness, glow
uniform vec4 uWear; // burnt, mud, frost, offset
uniform vec3 uBand[7]; uniform int uBands; uniform vec4 uCanton; uniform vec2 uAt; uniform vec3 uSize; uniform float uFlashSky, uTime;
void main() {
  vec3 n = normalize(vN); if (n.z < 0.0) n = normalize(vec3(n.xy, -n.z * 0.2)); // uSize: width, height and middle of what is painted
  vec3 alb = uColor; float metal = uMat.y, rough = uMat.z; int pat = int(uMat.x + 0.5);
  vec4 t = n2(vO.xy / 26.0 + vO.zy * 0.031 + 0.2), t2 = n2(vO.xz / 9.0 + vO.y * 0.07);
  if (pat == 1) {                        // painted in the colours of a country
    float y = clamp(0.5 - (vO.y - uSize.z) / uSize.y, 0.0, 0.999); int k = int(y * float(uBands));
    alb = uBand[min(k, 6)];
    if (uCanton.w > 0.0 && vO.x < -uSize.x * 0.06 && y < 0.55) { alb = uCanton.rgb; vec2 q = fract(vec2(vO.x / 2.6, vO.y / 2.2)) - 0.5; if (length(q) < 0.24) alb = vec3(0.85); }
    float chip = smoothstep(0.60, 0.70, t.r * 0.6 + t2.a * 0.5);
    alb = mix(alb, vec3(0.13, 0.12, 0.11), chip * 0.8); metal = mix(metal, 0.8, chip); rough = mix(rough, 0.55, chip);
  } else if (pat == 2) {                 // links of a track
    float s = fract((abs(n.y) > 0.6 ? vO.x : vO.y + vO.x * 0.4) / 2.6 + uWear.w);
    alb *= 0.45 + 0.8 * smoothstep(0.1, 0.3, s) * smoothstep(1.0, 0.8, s);
  } else if (pat == 3) {                 // wood
    float g = n2(vec2(vO.x / 90.0, (vO.y + vO.z * 0.7) / 9.0)).r; alb *= 0.55 + 0.9 * g; rough = 0.8;
  } else if (pat == 4) {                 // stone
    n = normalize(n + (vec3(t.r, t2.r, t.a) - 0.5) * 1.1); alb *= 0.65 + 0.7 * t.r;
  } else if (pat == 5) {                 // piano keys along x
    float k = fract(vO.x * 22.0); alb = mix(vec3(0.85), vec3(0.02), step(0.55, k) * step(vO.z, 0.1)); alb *= 0.4 + 0.6 * smoothstep(0.0, 0.08, k);
  }
  float mud = uWear.y * smoothstep(0.45, 0.7, t.a + 0.25 * (0.5 - vW.y / 12.0) ) ; alb = mix(alb, vec3(0.10, 0.065, 0.035), mud * 0.8); metal *= 1.0 - mud; rough = mix(rough, 0.95, mud);
  float burn = uWear.x * smoothstep(0.75 - uWear.x * 0.75, 1.0 - uWear.x * 0.4, t.r * 0.7 + t2.r * 0.5); alb = mix(alb, vec3(0.018, 0.015, 0.014), burn); metal *= 1.0 - 0.6 * burn; rough = mix(rough, 0.85, burn);
  float ice = uWear.z * smoothstep(-0.2, 0.5, n.y + t.r - 0.5); alb = mix(alb, vec3(0.75, 0.87, 1.0), ice); rough = mix(rough, 0.15, ice); metal *= 1.0 - ice;
  vec3 L = normalize(uSunDir), V = vec3(0.0, 0.12, 0.99), H = normalize(L + V);
  vec2 at = uAt + vec2(vW.x, -vW.y);
  float ndl = max(dot(n, L), 0.0), a = rough * rough, ndh = max(dot(n, H), 0.0), den = ndh * ndh * (a * a - 1.0) + 1.0;
  float spec = min(a * a / (3.14 * den * den + 1e-3), 30.0) * 0.25;
  vec3 F0 = mix(vec3(0.045), alb, metal); float fr = pow(1.0 - max(dot(n, V), 0.0), 4.0);
  vec3 R = reflect(-V, n);
  vec3 env = mix(uHor * 0.9, uZen + uAmb * 0.6, smoothstep(-0.05, 0.6, R.y)); env = mix(uAmb * 0.25, env, smoothstep(-0.25, 0.05, R.y));
  vec3 lit = pointLights(at, vW.z, n, 0.1);
  float under = smoothstep(-7.0, 1.0, vW.y);
  vec3 c = alb * (1.0 - metal * 0.75) * (uSunCol * ndl * 1.25 + uAmb * (0.55 + 0.5 * n.y) * (0.35 + 0.65 * under) + lit);
  c += (F0 + (1.0 - F0) * fr * (1.0 - rough)) * (uSunCol * spec * ndl * 1.3 + env * (1.0 - rough * 0.75) * (0.4 + 0.6 * under) + lit * 0.5);
  c += alb * uMat.w * 3.0 + vec3(0.5, 0.6, 1.0) * uFlashSky * (alb + 0.1) * max(0.2, n.y);
  if (uWear.x > 0.95) c += vec3(1.7, 0.35, 0.04) * smoothstep(0.66, 0.8, t2.r) * (0.5 + 0.5 * sin(uTime * 2.0 + vO.x));
  o = vec4(min(c, vec3(24.0)), 1.0);
}`;

    SE.paintGlsl = {
        LIGHTS: LIGHTS, VOLUMES: VOLUMES, VS: VS, NOISE: NOISE, CAMERA: CAMERA, COLUMNS: COLUMNS, SEA: SEA,
        full: { noise2: noise2, noise3: noise3, bakeHeight: bakeHeight, bakeColour: bakeColour, mountains: mountains, clouds: clouds, scene: scene,
            copy: copy, bright: bright, down: down, upsample: upsample, rays: rays, last: last },
        pair: { sprite: [spriteVS, sprite], stamp: [spriteVS, stamp], grass: [grassVS, grass], bit: [bitVS, bit], volume: [volumeVS, volume], model: [modelVS, model] }
    };
})(window.SE);
