// The look of fire: the GPU combustion simulation of ../t2-fire, adapted to the
// game. Fuel burns into heat, hot gas rises and swirls, and the result is drawn
// over the scene with bloom, smoke, heat haze and firelight. What differs from
// t2-fire: the terrain is solid to the gas, the burning fuel of fire.js is the
// source, the game scene is the picture, and the overlay is see-through where
// no fire is near. Looks only; damage is decided in fire.js.
//
// Without WebGL2 (or after a lost context) SE.fireGl.ok is false and game.js
// draws plain flames instead.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var GRID = 160;        // air cells over the height of the frame
    var DETAIL = 4;        // flame cells per air cell, each way
    var PRESSURE = 22;     // pressure iterations
    var STEP = 1 / 60;
    var MAX_H = 1200;      // px, tallest the overlay is drawn
    var TAIL = 3.2;        // s the air is kept alive after the last fuel is gone
    var FADE = 0.9;        // s of that over which the overlay fades out

    // Parameters as in t2-fire.
    var P = {
        fuelRate: 1.8, flicker: 0.6, pilot: 0.8, ignition: 0.3, burnRate: 3.5, heat: 1.25,
        expansion: 1, cooling: 2.1, smokeYield: 0.5, smokeFade: 1.1, buoyancy: 3.2,
        smokeWeight: 0.2, swirl: 0.3, turbulence: 1.4, turbScale: 7, gusts: 0.5, drag: 0.6,
        exposure: 0.95, tempScale: 1, core: 0.8, opacity: 0.75, smokeDark: 0.5, detail: 0.5,
        shimmer: 1, shimmerScale: 12, glow: 0.9, bloom: 0.45, bloomRadius: 0.5,
        wall: 0.24, rel: 0.75, vmax: 2.5, ignW: 0.6, fuelDecay: 2.5, pmul: 0.8, pilotRate: 20, react: 1
    };

    // "Poster yellow": stops of [T, r, g, b, alpha], linear HDR, T in 0..2.
    var PALETTE = [[0, 0, 0, 0, 0], [0.1, 0.1, 0.012, 0, 0.1], [0.25, 0.85, 0.13, 0.01, 0.45],
        [0.45, 2.0, 0.66, 0.06, 0.75], [0.7, 3.0, 1.6, 0.25, 0.9], [1.0, 3.4, 2.6, 0.75, 1],
        [1.5, 4.2, 3.7, 2.0, 1], [2.0, 5.0, 4.8, 3.6, 1]];

    var VS = '#version 300 es\n' +
        'out vec2 vUv;\n' +
        'void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
    var HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
`;
    var NOISE = `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s / 0.9375; }
float fbm2(vec3 p) { return (vnoise(p) * 0.6 + vnoise(p * 2.03 + vec3(1.7, 9.2, 3.1)) * 0.4); }
`;
    // r: height of the ground, g: depth of the burning fuel in px, per column
    var GROUND = `
uniform sampler2D uGround;
vec2 groundAt(float x) { return texture(uGround, vec2(x, 0.5)).rg; }
bool solid(vec2 uv) { return uv.y < groundAt(uv.x).r; }
`;
    // The colours of fire, by the metal in it: 0 as it is, 1 copper, 2 copper chloride, 3 potassium, 4 magnesium.
    var HUE = `
vec3 fireHue(vec3 c, float k) {
  if (k < 0.5) return c;
  if (k < 1.5) return vec3(c.b * 1.3 + c.g * 0.16, c.r, c.g * 0.42 + c.b * 0.3);
  if (k < 2.5) return vec3(c.g * 0.20 + c.b * 0.5, c.g * 0.85 + c.r * 0.06, c.r * 1.25);
  if (k < 3.5) return vec3(c.r * 0.72, c.g * 0.22 + c.b * 0.5, c.r * 1.05);
  return vec3(c.r * 0.86, c.r * 0.92, c.r) * 0.95;
}
`;
    SE.fireHueGlsl = HUE;
    var FIRE = HUE + `
uniform sampler2D uLut;
uniform float uTempScale, uExposure, uCore, uHue;
vec4 lut(float T) { return texture(uLut, vec2(clamp(T * 0.5, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)); }
vec3 fireEmit(float Tr, out float alpha) {
  float T = Tr * uTempScale;
  vec4 l = lut(T);
  alpha = l.a;
  vec3 e = l.rgb * uExposure;
  e += vec3(1.0, 0.86, 0.62) * pow(max(T - 1.0, 0.0), 2.0) * uCore * uExposure * 1.5;
  return fireHue(e, uHue);
}
`;

    var SRC = {
        copy: `uniform sampler2D uSrc; uniform float uMul; void main() { o = texture(uSrc, vUv) * uMul; }`,
        clear: `uniform vec4 uVal; void main() { o = uVal; }`,
        advect: `uniform sampler2D uVel, uSrc; uniform float uDt, uDiss, uAspect, uOpen;
    void main() {
      vec2 v = texture(uVel, vUv).xy;
      vec2 p = vUv - uDt * v * vec2(1.0 / uAspect, 1.0);
      vec4 s = texture(uSrc, p) * uDiss;
      if (uOpen > 0.5 && (p.x < 0.0 || p.x > 1.0 || p.y > 1.0 || p.y < 0.0)) s = vec4(0.0);
      o = s;
    }`,
        maccormack: `uniform sampler2D uVel, uSrc, uHat, uBar; uniform float uDt, uAspect;
    void main() {
      vec2 v = texture(uVel, vUv).xy;
      vec2 p = vUv - uDt * v * vec2(1.0 / uAspect, 1.0);
      vec4 r = texture(uHat, vUv) + 0.5 * (texture(uSrc, vUv) - texture(uBar, vUv));
      ivec2 sz = textureSize(uSrc, 0);
      vec2 g = p * vec2(sz) - 0.5;
      ivec2 i0 = clamp(ivec2(floor(g)), ivec2(0), sz - 1), i1 = clamp(ivec2(floor(g)) + 1, ivec2(0), sz - 1);
      vec4 a = texelFetch(uSrc, i0, 0), b = texelFetch(uSrc, ivec2(i1.x, i0.y), 0);
      vec4 c = texelFetch(uSrc, ivec2(i0.x, i1.y), 0), d = texelFetch(uSrc, i1, 0);
      r = clamp(r, min(min(a, b), min(c, d)), max(max(a, b), max(c, d)));
      if (p.x < 0.0 || p.x > 1.0 || p.y > 1.0 || p.y < 0.0) r = vec4(0.0);
      o = r;
    }`,
        combust: NOISE + GROUND + `uniform sampler2D uDye, uVel;
    uniform float uDt, uTime, uAspect, uFuel, uFlicker, uPilot,
      uIgn, uBurn, uHeat, uCool, uSmoke, uSmokeFade, uIgnW, uFuelDecay, uPilotRate, uWall;
    // strength of the burning ground at uv (0..~1.5), flicker included
    float sourceAt(vec2 uv) {
      vec2 g = groundAt(uv.x);
      float up = uv.y - g.r;
      float depth = min(g.g / 1.5, 1.0);
      float top = 0.014 + 0.026 * depth;         // the burning ground
      // and parcels of fuel thrown up above it, over the general lie of the land:
      // column by column the bumps would cut the flames into streaks
      vec2 w0 = vec2(0.0);
      for (int i = -3; i <= 3; i++) w0 += groundAt(uv.x + float(i) * 0.006);
      w0 /= 7.0;
      float wideDepth = min(w0.g / 1.5, 1.0);
      float wall = 0.03 + uWall * wideDepth;
      float wup = uv.y - w0.r;
      if (w0.g < 0.02 || (up > top && wup > wall) || up < -0.012) return 0.0;
      vec2 q = vec2(uv.x * uAspect, uv.y);
      float t = uTime;
      float patchy = smoothstep(0.35, 0.65, fbm(vec3(q.x * 9.0, t * 0.7, 7.0)));
      float src = smoothstep(top, top * 0.3, up) * mix(1.0, patchy, uFlicker * 0.7)
        * smoothstep(0.04, 0.3, g.g) * (0.5 + 0.7 * depth);
      float w = fbm(vec3(q * vec2(9.0, 5.0) + vec2(0.0, -t * 0.5), t * 1.1));
      src += smoothstep(0.52, 0.6, w) * smoothstep(wall, wall * 0.4, wup)
        * smoothstep(0.02, 0.3, w0.g) * (0.5 + 0.7 * wideDepth);
      float n = fbm2(vec3(q * vec2(7.0, 2.2) - vec2(0.0, t * 1.4), t * 0.8));
      return src * mix(1.0, smoothstep(0.25, 0.75, n) * 1.8, uFlicker);
    }
    void main() {
      vec4 d = texture(uDye, vUv);
      float T = d.r, F = d.g, S = d.b;
      if (vUv.y < groundAt(vUv.x).r - 0.012) { o = vec4(0.0); return; }
      // the gas that ends up downstream swept through the source during this step,
      // so collect fuel along that path instead of stamping it once per step
      vec2 sweep = texture(uVel, vUv).xy * uDt * vec2(1.0 / uAspect, 1.0);
      float total = 0.0;
      for (int k = 0; k < 6; k++) total += sourceAt(vUv + sweep * (float(k) + 0.5) / 6.0);
      total /= 6.0;
      F += uFuel * total * uDt * 3.0;
      float pilotT = uPilot * min(total, 1.0);
      if (T < pilotT) T += (pilotT - T) * (1.0 - exp(-uDt * uPilotRate));
      float on = smoothstep(uIgn - uIgnW * 0.5, uIgn + uIgnW, T);
      float b = F * (1.0 - exp(-uBurn * uDt * on));
      T += uHeat * b;
      F -= b;
      S += uSmoke * b;
      T *= exp(-uDt * uCool * (0.8 + 1.2 * T * T));
      F *= exp(-uDt * uFuelDecay);
      S *= exp(-uDt * uSmokeFade);
      o = vec4(min(T, 4.0), min(F, 3.0), min(S, 3.0), b / max(uDt, 1e-4));
    }`,
        ambient: `uniform sampler2D uDye; uniform vec2 uStep;
    // temperature of the surrounding air: a wide gaussian-ish blur, written to a coarse grid
    void main() {
      float s = 0.0, w = 0.0;
      for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
        float k = exp(-float(i * i + j * j) / 6.0);
        s += k * texture(uDye, vUv + vec2(float(i), float(j)) * uStep).r;
        w += k;
      }
      o = vec4(s / w, 0.0, 0.0, 1.0);
    }`,
        curl: `uniform sampler2D uVel; uniform vec2 uTexel; uniform float uH;
    void main() {
      float l = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y, r = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
      float b = texture(uVel, vUv - vec2(0.0, uTexel.y)).x, t = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
      o = vec4(((r - l) - (t - b)) / (2.0 * uH), 0.0, 0.0, 1.0);
    }`,
        forces: NOISE + GROUND + `uniform sampler2D uVel, uDye, uCurl, uRow; uniform vec2 uTexel;
    uniform float uDt, uTime, uAspect, uBuoy, uWeight, uWind, uGust, uTurb, uTurbScale, uSwirl, uH, uRel, uVmax;
    void main() {
      if (solid(vUv)) { o = vec4(0.0); return; }
      vec2 v = texture(uVel, vUv).xy;
      vec2 vn = texture(uVel, vUv - vec2(uTexel.x, 0.0)).xy + texture(uVel, vUv + vec2(uTexel.x, 0.0)).xy
              + texture(uVel, vUv - vec2(0.0, uTexel.y)).xy + texture(uVel, vUv + vec2(0.0, uTexel.y)).xy;
      v = mix(v, vn * 0.25, 0.12); // a little viscosity damps odd-even grid modes
      vec4 d = texture(uDye, vUv);
      float T = d.r, S = d.b;
      vec2 q = vec2(vUv.x * uAspect, vUv.y);
      float Tm = texture(uRow, vUv).r;
      v.y += uDt * (uBuoy * (T - uRel * Tm) - uWeight * S);
      float g = 1.0 + uGust * (fbm(vec3(q.y * 1.3 + q.x * 0.3, uTime * 0.3, 3.0)) * 2.0 - 1.0) * 1.8;
      // wind: drag the air toward the wind speed (gusting), rather than pushing it without limit
      float wk = 1.5 * min(1.0, abs(uWind) * 3.0);
      v.x += (uWind * g * (0.6 + 0.4 * vUv.y) - v.x) * (1.0 - exp(-uDt * wk));
      vec3 P = vec3(q * uTurbScale - vec2(0.0, uTime * 0.9), uTime * 0.35);
      float e = 0.05;
      float n1 = fbm2(P + vec3(0.0, e, 0.0)), n2 = fbm2(P - vec3(0.0, e, 0.0));
      float n3 = fbm2(P + vec3(e, 0.0, 0.0)), n4 = fbm2(P - vec3(e, 0.0, 0.0));
      vec2 cn = vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
      v += uDt * uTurb * 1.5 * cn * (0.1 + min(T, 1.5));
      float wl = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x, wr = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
      float wb = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x, wt = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
      float wc = texture(uCurl, vUv).x;
      vec2 N = vec2(abs(wr) - abs(wl), abs(wt) - abs(wb));
      N /= length(N) + 1e-5;
      v += uDt * uSwirl * 10.0 * uH * vec2(N.y, -N.x) * wc;
      float sp = length(v);
      if (sp > uVmax) v *= uVmax / sp;
      o = vec4(v, 0.0, 1.0);
    }`,
        // at the ground the air beyond is the mirror of the air here
        divergence: GROUND + `uniform sampler2D uVel, uDye; uniform vec2 uTexel; uniform float uH, uExpand;
    void main() {
      if (solid(vUv)) { o = vec4(0.0); return; }
      vec2 dx = vec2(uTexel.x, 0.0), dy = vec2(0.0, uTexel.y);
      vec2 C = texture(uVel, vUv).xy;
      vec2 L = texture(uVel, vUv - dx).xy, R = texture(uVel, vUv + dx).xy;
      vec2 B = texture(uVel, vUv - dy).xy, T = texture(uVel, vUv + dy).xy;
      if (solid(vUv - dx)) L.x = -C.x;
      if (solid(vUv + dx)) R.x = -C.x;
      if (solid(vUv - dy) || vUv.y - uTexel.y < 0.0) B.y = -C.y;
      float div = ((R.x - L.x) + (T.y - B.y)) / (2.0 * uH);
      div -= uExpand * 0.12 * texture(uDye, vUv).a;
      o = vec4(div, 0.0, 0.0, 1.0);
    }`,
        pressure: GROUND + `uniform sampler2D uP, uDiv; uniform vec2 uTexel; uniform float uH;
    void main() {
      ivec2 c = ivec2(gl_FragCoord.xy), s = textureSize(uP, 0);
      vec2 dx = vec2(uTexel.x, 0.0), dy = vec2(0.0, uTexel.y);
      float pc = texelFetch(uP, c, 0).x;
      float pl = c.x > 0 ? (solid(vUv - dx) ? pc : texelFetch(uP, c - ivec2(1, 0), 0).x) : 0.0;
      float pr = c.x < s.x - 1 ? (solid(vUv + dx) ? pc : texelFetch(uP, c + ivec2(1, 0), 0).x) : 0.0;
      float pb = c.y > 0 && !solid(vUv - dy) ? texelFetch(uP, c - ivec2(0, 1), 0).x : pc;
      float pt = c.y < s.y - 1 ? texelFetch(uP, c + ivec2(0, 1), 0).x : 0.0;
      o = vec4((pl + pr + pb + pt - uH * uH * texelFetch(uDiv, c, 0).x) * 0.25, 0.0, 0.0, 1.0);
    }`,
        gradient: GROUND + `uniform sampler2D uP, uVel; uniform vec2 uTexel; uniform float uH;
    void main() {
      if (solid(vUv)) { o = vec4(0.0); return; }
      ivec2 c = ivec2(gl_FragCoord.xy), s = textureSize(uP, 0);
      vec2 dx = vec2(uTexel.x, 0.0), dy = vec2(0.0, uTexel.y);
      bool sl = solid(vUv - dx), sr = solid(vUv + dx), sb = c.y == 0 || solid(vUv - dy);
      float pc = texelFetch(uP, c, 0).x;
      float pl = c.x > 0 ? (sl ? pc : texelFetch(uP, c - ivec2(1, 0), 0).x) : 0.0;
      float pr = c.x < s.x - 1 ? (sr ? pc : texelFetch(uP, c + ivec2(1, 0), 0).x) : 0.0;
      float pb = sb ? pc : texelFetch(uP, c - ivec2(0, 1), 0).x;
      float pt = c.y < s.y - 1 ? texelFetch(uP, c + ivec2(0, 1), 0).x : 0.0;
      vec2 v = texelFetch(uVel, c, 0).xy - vec2(pr - pl, pt - pb) / (2.0 * uH);
      if (sb) v.y = max(v.y, 0.0);
      if (sl) v.x = max(v.x, 0.0);
      if (sr) v.x = min(v.x, 0.0);
      o = vec4(v, 0.0, 1.0);
    }`,
        // a ragged ball of burning fuel
        splat: NOISE + `uniform sampler2D uSrc; uniform vec2 uPoint; uniform vec4 uVal; uniform float uR, uAspect, uTime;
    void main() {
      vec2 d = (vUv - uPoint) * vec2(uAspect, 1.0);
      float a = fbm(vec3(d * 9.0 / uR * 0.12, uTime)), b = fbm(vec3(d * 30.0 / uR * 0.12 + 5.0, uTime + 4.0));
      float g = smoothstep(1.0, 0.35, length(d) / uR * (0.55 + 1.3 * a)) * smoothstep(0.3, 0.6, b);
      o = texture(uSrc, vUv) + uVal * g;
    }`,
        // velocity outward and up from a point
        blast: `uniform sampler2D uSrc; uniform vec2 uPoint; uniform float uR, uAspect, uOut, uUp;
    void main() {
      vec2 d = (vUv - uPoint) * vec2(uAspect, 1.0);
      float g = exp(-dot(d, d) / (uR * uR));
      o = texture(uSrc, vUv) + vec4(d / uR * uOut * g + vec2(0.0, uUp * g), 0.0, 0.0);
    }`,
        bloomPre: FIRE + `uniform sampler2D uDye;
    void main() {
      float a; vec3 e = fireEmit(texture(uDye, vUv).r, a);
      float br = max(e.r, max(e.g, e.b));
      o = vec4(e * smoothstep(0.4, 1.6, br), 1.0);
    }`,
        down: `uniform sampler2D uSrc; uniform vec2 uTexel;
    void main() {
      vec4 s = texture(uSrc, vUv) * 4.0;
      s += texture(uSrc, vUv + uTexel * vec2(-1, -1)) + texture(uSrc, vUv + uTexel * vec2(1, -1));
      s += texture(uSrc, vUv + uTexel * vec2(-1, 1)) + texture(uSrc, vUv + uTexel * vec2(1, 1));
      o = s / 8.0;
    }`,
        up: `uniform sampler2D uSrc, uLow; uniform vec2 uTexel; uniform float uRadius;
    void main() {
      vec4 s = texture(uLow, vUv + uTexel * vec2(-2, 0)) + texture(uLow, vUv + uTexel * vec2(2, 0));
      s += texture(uLow, vUv + uTexel * vec2(0, -2)) + texture(uLow, vUv + uTexel * vec2(0, 2));
      s += (texture(uLow, vUv + uTexel * vec2(-1, -1)) + texture(uLow, vUv + uTexel * vec2(1, -1))
          + texture(uLow, vUv + uTexel * vec2(-1, 1)) + texture(uLow, vUv + uTexel * vec2(1, 1))) * 2.0;
      o = texture(uSrc, vUv) + uRadius * s / 12.0;
    }`,
        composite: NOISE + FIRE + `uniform sampler2D uDye, uPic, uBloom, uGlowTex;
    uniform float uTime, uAspect, uOpacity, uSmokeDark, uDetail, uShimmer, uShimScale, uGlow, uBloomK, uReact, uFade;
    vec3 shoulder(vec3 c) {
      vec3 k = 0.72 + 0.28 * (1.0 - exp(-(c - 0.72) / 0.28));
      return mix(c, k, step(0.72, c));
    }
    float top(vec3 c) { return max(c.r, max(c.g, c.b)); }
    void main() {
      vec2 uv = vUv;
      vec2 qa = vec2(uv.x * uAspect, uv.y);
      vec3 gl = texture(uGlowTex, uv).rgb;
      // heat haze: how much hot gas sits around and just below this point
      float heat = 0.0;
      heat += texture(uDye, uv + vec2(0.0, -0.03)).r;
      heat += texture(uDye, uv + vec2(0.025, -0.06)).r;
      heat += texture(uDye, uv + vec2(-0.025, -0.06)).r;
      heat += texture(uDye, uv + vec2(0.0, -0.1)).r;
      heat = clamp(heat * 0.35, 0.0, 1.2);
      vec4 d0 = texture(uDye, uv);
      vec3 bloom = texture(uBloom, uv).rgb * uBloomK;
      // nothing here: leave the game's own canvas alone
      if (max(heat, d0.r + d0.b) < 0.004 && top(gl) < 0.004 && top(bloom) < 0.004) { o = vec4(0.0); return; }
      vec2 hz = vec2(fbm2(vec3(qa * uShimScale + vec2(0.0, -uTime * 2.2), uTime * 0.9)),
                     fbm2(vec3(qa * uShimScale + vec2(5.2, -uTime * 2.2), uTime * 0.9 + 3.0))) - 0.5;
      vec3 bg = pow(texture(uPic, uv + hz * uShimmer * 0.016 * heat).rgb, vec3(2.2));
      // firelight
      bg *= 1.0 + uGlow * gl * 0.5;
      bg += uGlow * gl * 0.035;
      // flame, frayed by fine displacement
      vec2 dv = vec2(fbm2(vec3(qa * 34.0 - vec2(0.0, uTime * 3.5), uTime * 1.3)),
                     fbm2(vec3(qa * 34.0 + vec2(7.0, -uTime * 3.5), uTime * 1.3 + 2.0))) - 0.5;
      vec4 d = texture(uDye, uv + dv * uDetail * 0.008);
      // photographic texture: upward-streaming streaks and fine flicker, strongest at the thin edges
      float streak = fbm2(vec3(qa.x * 38.0 + dv.x * 9.0, qa.y * 6.0 - uTime * 2.8, uTime * 0.6));
      float fine = vnoise(vec3(qa * vec2(110.0, 26.0) - vec2(0.0, uTime * 6.0), uTime * 2.2));
      float thin = 1.0 - smoothstep(0.2, 1.2, d.r);
      float Tr = d.r * (1.0 + uDetail * (0.9 * (streak - 0.5) + 0.45 * (fine - 0.5)) * (0.5 + thin) * smoothstep(0.12, 0.5, d.r));
      Tr += uReact * 0.08 * d.a;
      float a;
      vec3 e = fireEmit(max(Tr, 0.0), a);
      float sm = (1.0 - exp(-d.b * 1.3)) * uSmokeDark;
      bg = mix(bg, vec3(0.025, 0.017, 0.012), sm);
      vec3 col = bg * (1.0 - a * uOpacity) + e * (1.0 - sm * 0.5) + bloom;
      col = pow(clamp(shoulder(col), 0.0, 1.0), vec3(1.0 / 2.2));
      float cover = clamp(2.0 * a + 6.0 * top(e) + 6.0 * top(bloom) + 3.0 * sm + 3.0 * heat + 2.0 * top(gl), 0.0, 1.0) * uFade;
      o = vec4(col * cover, cover);
    }`
    };

    // the last pass for a picture in linear light, seen through a camera
    SRC.compositeInside = SRC.composite
        .replace('uniform float uTime', 'uniform vec3 uView; uniform float uTime')
        .replace('vec2 uv = vUv;', 'vec2 uv = (vUv - 0.5) * uView.z + uView.xy;')
        .replace('{ o = vec4(0.0); return; }', '{ o = vec4(texture(uPic, vUv).rgb, 1.0); return; }')
        .replace(/pow\(texture\(uPic, uv \+ (.*?)\)\.rgb, vec3\(2\.2\)\)/, 'texture(uPic, vUv + $1).rgb')
        .replace('+ e * (1.0', '+ min(e, 6.0) * vec3(0.62, 0.42, 0.34) * (1.0')
        .replace(/col = pow\(clamp[\s\S]*\}\s*$/, 'o = vec4(mix(texture(uPic, vUv).rgb, col, uFade), 1.0); }');

    function make() {
    var gl = null, overlay = null, PR = null, vao = null;
    var T = null;          // textures and targets
    var ground = null;     // Float32Array behind T.ground
    var time = 0, acc = 0;
    var quiet = Infinity;  // s since fuel last burned

    function compile(type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    }

    function program(vs, body) {
        var p = gl.createProgram();
        gl.attachShader(p, vs);
        gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + body));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        var u = {};
        var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) {
            var info = gl.getActiveUniform(p, i);
            u[info.name] = { loc: gl.getUniformLocation(p, info.name), type: info.type };
        }
        return { p: p, u: u };
    }

    function draw(target, name, uni) {
        var pr = PR[name], unit = 0;
        gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
        gl.viewport(0, 0, target ? target.w : overlay.width, target ? target.h : overlay.height);
        gl.useProgram(pr.p);
        for (var key in pr.u) {
            var info = pr.u[key], v = uni[key];
            if (v === undefined) throw new Error('missing uniform ' + key + ' of ' + name);
            switch (info.type) {
                case gl.SAMPLER_2D:
                    gl.activeTexture(gl.TEXTURE0 + unit);
                    gl.bindTexture(gl.TEXTURE_2D, v.tex || v);
                    gl.uniform1i(info.loc, unit++);
                    break;
                case gl.FLOAT: gl.uniform1f(info.loc, v); break;
                case gl.FLOAT_VEC2: gl.uniform2fv(info.loc, v); break;
                case gl.FLOAT_VEC3: gl.uniform3fv(info.loc, v); break;
                case gl.FLOAT_VEC4: gl.uniform4fv(info.loc, v); break;
            }
        }
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function makeTex(w, h, ifmt, fmt, type, filter, data) {
        var tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (w) gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
        return tex;
    }

    function target(w, h, single) {
        var tex = single ? makeTex(w, h, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST)
                         : makeTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
        var fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float targets');
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { tex: tex, fbo: fbo, w: w, h: h };
    }

    function pair(w, h, single) {
        return {
            read: target(w, h, single), write: target(w, h, single),
            swap: function () { var t = this.read; this.read = this.write; this.write = t; }
        };
    }

    function buildLut() {
        var n = 256, data = new Float32Array(n * 4);
        for (var i = 0; i < n; i++) {
            var t = i / (n - 1) * 2, k = 1;
            while (k < PALETTE.length - 1 && t > PALETTE[k][0]) k++;
            var a = PALETTE[k - 1], b = PALETTE[k], f = (t - a[0]) / (b[0] - a[0]);
            for (var c = 0; c < 4; c++) data[i * 4 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
        }
        return makeTex(n, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, gl.LINEAR, data);
    }

    // Programs, textures and targets for a frame of W x H.
    function build(W, H, withPic) {
        var vs = compile(gl.VERTEX_SHADER, VS);
        PR = {};
        for (var k in SRC) if (withPic ? k !== 'compositeInside' : k !== 'composite') PR[k] = program(vs, SRC[k]);
        vao = gl.createVertexArray();
        var ny = GRID, nx = Math.round(GRID * W / H);
        T = {
            nx: nx, ny: ny, aspect: nx / ny,
            vel: pair(nx, ny), pres: pair(nx, ny, true),
            div: target(nx, ny, true), curl: target(nx, ny, true),
            row: target(Math.round(nx / 8), Math.round(ny / 8)),
            dye: pair(nx * DETAIL, ny * DETAIL),
            hat: target(nx * DETAIL, ny * DETAIL), bar: target(nx * DETAIL, ny * DETAIL),
            down: [], up: [], lut: buildLut(), ground: null,
            pic: withPic ? makeTex(0, 0, 0, 0, 0, gl.LINEAR) : null
        };
        for (var i = 0, w = 640, h = Math.round(640 / T.aspect); i < 6; i++) {
            T.down.push(target(w, h));
            T.up.push(target(w, h));
            w = Math.max(2, w >> 1);
            h = Math.max(2, h >> 1);
        }
    }

    // The same fire inside a context that is already there (paint.js): no
    // overlay, and the picture goes from texture to target, brighter than 1.
    function initInside(context, W, H) {
        gl = context;
        overlay = { width: W, height: H };
        try {
            build(W, H, false);
            api.ok = true;
        } catch (e) { console.warn('fire inside the picture:', e.message); }
        return api.ok;
    }

    // Puts the overlay right above the game canvas. Safe to call again.
    function init(below) {
        if (overlay) return;
        overlay = document.createElement('canvas');
        overlay.id = 'fireCanvas';
        overlay.style.display = 'none';
        below.parentNode.insertBefore(overlay, below.nextSibling);
        overlay.addEventListener('webglcontextlost', function () { api.ok = false; hide(); });
        try {
            gl = overlay.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
            if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
            build(below.width, below.height, true);
            api.ok = true;
        } catch (e) {
            console.warn('fire without WebGL:', e.message);
        }
    }

    function hide() {
        quiet = Infinity;
        if (overlay.style) overlay.style.display = 'none';
    }

    function active() {
        return api.ok && quiet < TAIL;
    }

    function reset() {
        if (!api.ok) return;
        [T.vel, T.dye, T.pres].forEach(function (p) {
            draw(p.read, 'clear', { uVal: [0, 0, 0, 0] });
            draw(p.write, 'clear', { uVal: [0, 0, 0, 0] });
        });
        hide();
    }

    // The fireball of the impact. x, y in game px; H is the height of the frame;
    // size 1 is that of a fire bomb.
    function ignite(x, y, W, H, size) {
        size = size || 1;
        if (!api.ok) return;
        if (!active()) reset();
        quiet = 0;
        var at = [x / W, 1 - y / H + 0.02];
        draw(T.dye.write, 'splat', { uSrc: T.dye.read, uPoint: at, uR: 0.17 * size, uAspect: T.aspect, uTime: time + x, uVal: [0.8, 1.6, 0.3, 0] });
        T.dye.swap();
        draw(T.vel.write, 'blast', { uSrc: T.vel.read, uPoint: at, uR: 0.2 * size, uAspect: T.aspect, uOut: 1.8 * size, uUp: 0.3 + (1 - size) * 0.9 });
        T.vel.swap();
    }

    function uploadGround(hm, fires, H) {
        var w = hm.length;
        if (!T.ground) {
            ground = new Float32Array(w * 4);
            T.ground = makeTex(w, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, gl.LINEAR, ground);
        }
        for (var x = 0; x < w; x++) {
            ground[x * 4] = 1 - hm[x] / H;
            var depth = 0;
            for (var i = 0; i < fires.length; i++) depth += fires[i].fuel[x];
            ground[x * 4 + 1] = depth;
        }
        gl.bindTexture(gl.TEXTURE_2D, T.ground);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, 1, gl.RGBA, gl.FLOAT, ground);
    }

    // wind in game units, -10..10
    function update(dt, hm, fires, wind, H) {
        if (!active()) return;
        if (fires.length) quiet = 0;
        else quiet += dt;
        if (quiet >= TAIL) { hide(); return; }
        uploadGround(hm, fires, H);
        acc += dt;
        for (var n = 0; acc >= STEP && n < 3; n++) { acc -= STEP; step(STEP, wind * 0.06); }
        if (acc > STEP) acc = 0;
    }

    function step(dt, wind) {
        time += dt;
        var texel = [1 / T.nx, 1 / T.ny];
        var h = 1 / T.ny; // cell size in frame heights (cells are square)
        draw(T.dye.write, 'combust', {
            uDye: T.dye.read, uVel: T.vel.read, uGround: T.ground, uDt: dt, uTime: time, uAspect: T.aspect,
            uFuel: P.fuelRate, uFlicker: P.flicker, uPilot: P.pilot, uIgn: P.ignition, uBurn: P.burnRate,
            uHeat: P.heat, uCool: P.cooling, uSmoke: P.smokeYield, uSmokeFade: P.smokeFade, uIgnW: P.ignW,
            uFuelDecay: P.fuelDecay, uPilotRate: P.pilotRate, uWall: P.wall
        });
        T.dye.swap();
        draw(T.row, 'ambient', { uDye: T.dye.read, uStep: [1 / T.row.w, 1 / T.row.h] });
        draw(T.curl, 'curl', { uVel: T.vel.read, uTexel: texel, uH: h });
        draw(T.vel.write, 'forces', {
            uVel: T.vel.read, uDye: T.dye.read, uCurl: T.curl, uRow: T.row, uGround: T.ground, uTexel: texel,
            uDt: dt, uTime: time, uAspect: T.aspect, uBuoy: P.buoyancy, uWeight: P.smokeWeight, uWind: wind,
            uGust: P.gusts, uTurb: P.turbulence, uTurbScale: P.turbScale, uSwirl: P.swirl, uH: h, uRel: P.rel, uVmax: P.vmax
        });
        T.vel.swap();
        draw(T.div, 'divergence', { uVel: T.vel.read, uDye: T.dye.read, uGround: T.ground, uTexel: texel, uH: h, uExpand: P.expansion });
        draw(T.pres.write, 'copy', { uSrc: T.pres.read, uMul: P.pmul });
        T.pres.swap();
        for (var i = 0; i < PRESSURE; i++) {
            draw(T.pres.write, 'pressure', { uP: T.pres.read, uDiv: T.div, uGround: T.ground, uTexel: texel, uH: h });
            T.pres.swap();
        }
        draw(T.vel.write, 'gradient', { uP: T.pres.read, uVel: T.vel.read, uGround: T.ground, uTexel: texel, uH: h });
        T.vel.swap();
        draw(T.vel.write, 'advect', { uVel: T.vel.read, uSrc: T.vel.read, uDt: dt, uDiss: Math.exp(-P.drag * dt), uAspect: T.aspect, uOpen: 0 });
        T.vel.swap();
        draw(T.hat, 'advect', { uVel: T.vel.read, uSrc: T.dye.read, uDt: dt, uDiss: 1, uAspect: T.aspect, uOpen: 1 });
        draw(T.bar, 'advect', { uVel: T.vel.read, uSrc: T.hat, uDt: -dt, uDiss: 1, uAspect: T.aspect, uOpen: 0 });
        draw(T.dye.write, 'maccormack', { uVel: T.vel.read, uSrc: T.dye.read, uHat: T.hat, uBar: T.bar, uDt: dt, uAspect: T.aspect });
        T.dye.swap();
    }

    function composed(pic) {
        return {
            uDye: T.dye.read, uPic: pic, uBloom: T.up[0], uGlowTex: T.up[3], uTime: time, uAspect: T.aspect,
            uOpacity: P.opacity, uSmokeDark: P.smokeDark, uDetail: P.detail, uShimmer: P.shimmer,
            uShimScale: P.shimmerScale, uGlow: P.glow, uBloomK: P.bloom * 0.35, uReact: P.react,
            uFade: Math.min(1, (TAIL - quiet) / FADE)
        };
    }

    function glowPasses() {
        var look = { uLut: T.lut, uTempScale: P.tempScale, uExposure: P.exposure, uCore: P.core, uHue: api.hue };
        draw(T.down[0], 'bloomPre', Object.assign({ uDye: T.dye.read }, look));
        var n = T.down.length, i;
        for (i = 1; i < n; i++) {
            draw(T.down[i], 'down', { uSrc: T.down[i - 1], uTexel: [1 / T.down[i - 1].w, 1 / T.down[i - 1].h] });
        }
        draw(T.up[n - 1], 'copy', { uSrc: T.down[n - 1], uMul: 1 });
        for (i = n - 2; i >= 0; i--) {
            var low = T.up[i + 1];
            draw(T.up[i], 'up', { uSrc: T.down[i], uLow: low, uTexel: [1 / low.w, 1 / low.h], uRadius: 0.35 + P.bloomRadius * 1.1 });
        }
        return look;
    }

    // From the texture `from` into the target `to`; view: the middle (x, y from below) and size of what is seen, 0..1.
    function renderInside(from, to, view) {
        var look = glowPasses();
        draw(to, 'compositeInside', Object.assign(composed(from), { uView: view }, look));
    }

    // scene: the game canvas, already drawn for this frame
    function render(scene) {
        if (!active()) return;
        var oh = Math.min(MAX_H, scene.height), ow = Math.round(scene.width * oh / scene.height);
        if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
        overlay.style.display = 'block';
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, T.pic);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);

        var look = glowPasses();
        draw(null, 'composite', Object.assign(composed(T.pic), look));
    }

    var api = { ok: false, hue: 0, // which metal colours it, see HUE in paint-glsl.js
        P: P, init: init, initInside: initInside, reset: reset, ignite: ignite, update: update, render: render, renderInside: renderInside, active: active };
    return api;
    }

    SE.makeFireGl = make;
    SE.fireGl = make();
})(window.SE);
