// WebGL2 overlay for the weapons that bend or cover the scene: the black hole
// with its lensing and disc, the twister's funnel, the storm cloud, the flood's
// water, the sunbeam, and the shock rings that run out through the picture. Looks only; the rules are in
// hazards.js. Without WebGL2 SE.spectacle.ok is false and fx.js draws plainer
// versions.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var W = 960, H = 600;     // game px
    var MAX_H = 1200;         // px, tallest the overlay is drawn
    var HORIZON = 19;         // px, size of a black hole
    var RINGS = 3;
    var SHOWN = ['hole', 'twister', 'storm', 'flood', 'beam'];

    var VS = '#version 300 es\n' +
        'out vec2 vUv;\n' +
        'void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';

    // Positions are in game px, y down.
    var FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uScene;
uniform float uTime;
uniform vec4 uHole;       // x, y, horizon radius, strength
uniform vec4 uRing[${RINGS}]; // x, y, radius, push in px
uniform vec4 uFunnel;     // x, ground y, height, strength
uniform vec2 uLean;       // how far the top leans, spin direction
uniform vec4 uCloud;      // x, y, half width, strength
uniform vec2 uFlash;      // x, brightness
uniform sampler2D uWater; // per column: surface y, depth, speed
uniform float uWet;
uniform vec4 uBeam;       // x, ground y, half width, strength
const vec2 FRAME = vec2(${W}.0, ${H}.0);

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s / 0.96875; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 scene(vec2 p) { return texture(uScene, vec2(p.x, FRAME.y - p.y) / FRAME).rgb; }

// One wall of the funnel: the noise is wrapped round it and climbs.
float wall(float ang, float u, float spin) {
  float a = ang + uTime * spin * 5.0 + u * 7.0;
  float n = fbm(vec3(cos(a) * 1.5, sin(a) * 1.5, u * 6.0 - uTime * 0.9));
  float f = vnoise(vec3(cos(a) * 4.0, sin(a) * 4.0, u * 24.0 - uTime * 2.0));
  return n * 0.8 + f * 0.2;
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * FRAME;
  vec2 sp = p;
  float cover = 0.0;

  // gravity bends the picture, and the spinning hole drags it round
  vec2 hd = p - uHole.xy;
  float hr = max(length(hd), 0.5), Rs = uHole.z * uHole.w;
  bool holed = uHole.w > 0.0 && hr < 270.0;
  if (holed) {
    float near = smoothstep(270.0, 70.0, hr);
    float RE = Rs * 2.9;
    vec2 q = rot(1.6 * uHole.w * exp(-hr / 50.0)) * hd;
    q -= q / hr * RE * RE / hr;
    sp = uHole.xy + mix(hd, q, near);
    cover = max(cover, smoothstep(0.0, 0.15, near));
  }
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 g = uRing[i];
    if (g.w == 0.0) continue;
    vec2 d = p - g.xy;
    float r = max(length(d), 1.0);
    float k = (r - g.z) / 16.0;
    float push = g.w * exp(-k * k);
    sp -= d / r * push;
    cover = max(cover, smoothstep(0.3, 2.0, abs(push)));
  }
  vec3 col = scene(clamp(sp, vec2(0.5), FRAME - 0.5));

  if (holed) {
    vec2 e = rot(0.17) * hd;
    vec2 q = vec2(e.x, e.y / 0.24);          // the disc, seen almost edge on
    float rd = length(q), a = atan(q.y, q.x);
    float band = smoothstep(Rs * 2.0, Rs * 2.6, rd) * smoothstep(Rs * 7.2, Rs * 3.0, rd);
    vec2 sw = rot(-uTime * 5.0) * vec2(cos(a), sin(a));
    float streak = fbm(vec3(sw * 1.3, rd / Rs * 2.2)) * 0.6 + fbm(vec3(sw * 3.0, rd / Rs * 5.0 + 9.0)) * 0.4;
    streak = smoothstep(0.25, 0.75, streak);
    float dop = 1.0 - 0.7 * cos(a);          // the side that comes towards us is brighter
    vec3 disc = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.86, 0.62), clamp(band * streak * dop, 0.0, 1.0))
      * band * (0.25 + 1.5 * streak) * dop;
    float shadow = smoothstep(Rs * 1.42, Rs * 1.62, hr);
    col *= mix(1.0, shadow, uHole.w) * mix(1.0, 0.55, uHole.w * smoothstep(150.0, 20.0, hr));
    float front = step(0.0, e.y);
    col += disc * mix(shadow, 1.0, front) * uHole.w;
    // the far side of the disc, lensed into a halo round the shadow
    float halo = exp(-pow((hr - Rs * 2.05) / (Rs * 0.34), 2.0)) * (0.55 + 0.45 * smoothstep(0.2, -0.8, e.y / hr));
    float photon = exp(-pow((hr - Rs * 1.64) / (Rs * 0.09 + 0.5), 2.0));
    float hdop = 1.0 - 0.55 * e.x / hr;
    col += (vec3(1.0, 0.62, 0.28) * halo * (0.5 + 0.7 * streak) + vec3(1.0, 0.9, 0.75) * photon * 0.9) * hdop * uHole.w;
    col += vec3(1.0, 0.45, 0.15) * 0.16 * uHole.w * exp(-hr / 70.0);
  }

  // water
  if (uWet > 0.5) {
    float fx = clamp(p.x - 0.5, 0.0, FRAME.x - 1.001);
    vec4 wa = mix(texelFetch(uWater, ivec2(int(fx), 0), 0), texelFetch(uWater, ivec2(int(fx) + 1, 0), 0), fract(fx));
    float depth = wa.g;
    if (depth > 0.25) {
      float soft = smoothstep(0.25, 1.5, depth);
      float ripple = (vnoise(vec3(p.x * 0.09, uTime * 2.6, 1.0)) - 0.5) * 2.6 * min(1.0, depth / 8.0);
      float t = p.y - (wa.r + ripple);                        // below the surface
      float inside = smoothstep(-0.7, 0.7, t) * smoothstep(1.5, -0.5, t - depth - 1.0) * soft;
      if (inside > 0.0) {
        float flow = wa.b;
        vec2 adv = vec2(p.x - flow * 0.35 * fract(uTime * 0.7), p.y);
        vec2 bend = vec2(vnoise(vec3(p * 0.06, uTime * 1.7)), vnoise(vec3(p * 0.06 + 9.0, uTime * 1.7))) - 0.5;
        vec3 w = scene(clamp(p + bend * 7.0, vec2(0.5), FRAME - 0.5));
        float murk = clamp(t / 75.0, 0.0, 1.0);
        w = w * mix(vec3(0.42, 0.66, 0.80), vec3(0.10, 0.22, 0.32), murk) + mix(vec3(0.05, 0.24, 0.36), vec3(0.01, 0.10, 0.22), murk);
        // light playing through it
        float ca = vnoise(vec3(p.x * 0.05 + bend.x * 2.0, p.y * 0.028, uTime * 1.2));
        w += vec3(0.25, 0.42, 0.45) * pow(1.0 - abs(2.0 * ca - 1.0), 10.0) * exp(-t / 40.0) * 0.4;
        // foam on what runs fast, and a bright line along the top
        float fast = smoothstep(45.0, 190.0, abs(flow));
        float fm = fbm(vec3(adv.x * 0.11, adv.y * 0.16, uTime * 2.2));
        float foam = smoothstep(0.62 - 0.28 * fast, 0.8, fm + 0.25 * exp(-t / 5.0)) * (0.15 + 0.85 * fast) * exp(-t / (8.0 + 30.0 * fast));
        w = mix(w, vec3(0.90, 0.96, 1.0), clamp(foam, 0.0, 0.92));
        w += vec3(0.65, 0.8, 0.9) * exp(-pow((t - 0.8) / 1.3, 2.0)) * 0.6;
        col = mix(col, w, inside);
        cover = max(cover, inside);
      }
    }
  }

  // sunbeam
  if (uBeam.w > 0.0) {
    float bx = abs(p.x - uBeam.x), s = uBeam.w;
    float above = smoothstep(uBeam.y + 10.0, uBeam.y - 4.0, p.y);
    float st = fbm(vec3(p.x * 0.10, p.y * 0.012 - uTime * 9.0, uTime * 2.0));
    float wide = uBeam.z * (0.85 + 0.3 * st);
    float core = exp(-pow(bx / wide, 4.0));
    float halo = exp(-bx / (uBeam.z * 2.6)) * (0.55 + 0.9 * st);
    float around = smoothstep(uBeam.y + 110.0, uBeam.y - 30.0, p.y); // the glow dies away slowly
    vec3 a = vec3(1.0, 0.97, 0.88) * core * 1.5 * above + vec3(1.0, 0.58, 0.16) * halo * 0.75 * around;
    float g = length((p - uBeam.xy) * vec2(1.0, 1.25));
    a += vec3(1.0, 0.62, 0.24) * exp(-g / 34.0) * 1.1 + vec3(0.5, 0.2, 0.05) * exp(-g / 110.0) * 0.6;
    a += vec3(0.16, 0.09, 0.03) * exp(-bx / 200.0) * around;
    col += a * s;
    cover = max(cover, clamp(max(a.r, a.g) * s * 8.0, 0.0, 1.0));
  }

  // storm cloud
  if (uCloud.w > 0.0) {
    vec2 q = (p - uCloud.xy) / vec2(uCloud.z * 1.35, 62.0);
    float l = length(q * vec2(1.0, q.y > 0.0 ? 1.15 : 0.8));
    if (l < 2.0) {
      vec2 d = (p - vec2(uCloud.x, 0.0)) * vec2(0.013, 0.019);
      float n = fbm(vec3(d, uTime * 0.22));
      float m = fbm(vec3(d * 2.6 + 4.0, uTime * 0.35));
      float dens = smoothstep(0.0, 0.42, 1.05 - l + (n - 0.5) * 1.5 + (m - 0.5) * 0.5 - (1.0 - uCloud.w) * 1.3);
      float lit = clamp(0.5 - q.y * 0.45 + (n - m) * 1.1, 0.0, 1.0);
      vec3 c = mix(vec3(0.055, 0.06, 0.085), vec3(0.40, 0.41, 0.48), lit * lit);
      float fl = uFlash.y * exp(-pow((p.x - uFlash.x) / 90.0, 2.0));
      c += vec3(0.62, 0.68, 1.0) * (fl * (0.35 + 0.9 * m) + uFlash.y * 0.12);
      col = mix(col, c, dens);
      cover = max(cover, dens);
    }
  }

  // funnel
  if (uFunnel.w > 0.0) {
    float u = (uFunnel.y - p.y) / uFunnel.z;
    if (u > -0.12 && u < 1.2) {
      float uc = clamp(u, 0.0, 1.0);
      float cx = uFunnel.x + uLean.x * uc * uc + sin(uc * 5.5 - uTime * 3.1) * 13.0 * uc + sin(uTime * 2.3) * 5.0 * uc;
      float R = (11.0 + 96.0 * pow(uc, 1.5) + 5.0 * sin(uc * 17.0 + uTime * 4.0) * uc) * (0.35 + 0.65 * uFunnel.w);
      float nx = (p.x - cx) / R;
      float dens = 0.0, shade = 0.0;
      if (abs(nx) < 1.0) {
        float ang = asin(nx);
        float f = wall(ang, uc, uLean.y), b = wall(3.14159 - ang, uc, uLean.y);
        float thick = 0.45 + 0.55 * abs(nx);                 // a hollow tube is denser at its edges
        float soft = smoothstep(1.0, 0.82, abs(nx));
        float df = smoothstep(0.16, 0.55, f) * thick, db = smoothstep(0.2, 0.6, b) * thick;
        df = mix(df, 1.0, 0.25 * (1.0 - uc));
        dens = (1.0 - (1.0 - df) * (1.0 - db)) * soft;
        shade = mix(b * 0.5, f, df) * (0.8 - 0.42 * nx) * (0.75 + 0.5 * smoothstep(0.35, 0.65, f));
      }
      dens *= smoothstep(1.08, 0.8, u) * smoothstep(-0.02, 0.02, u) * uFunnel.w;
      vec3 c = mix(vec3(0.16, 0.12, 0.10), vec3(0.74, 0.64, 0.54), clamp(shade * 1.5, 0.0, 1.0));
      c = mix(c, c * vec3(0.72, 0.76, 0.9), uc);             // dust below, cloud above
      col = mix(col, c, dens * 0.93);
      cover = max(cover, dens);
      // skirt of dust on the ground
      vec2 sk = vec2((p.x - uFunnel.x) / 88.0, (p.y - uFunnel.y + 12.0) / 32.0);
      float sl = length(sk);
      float sn = fbm(vec3(p.x * 0.05 - uTime * uLean.y * 5.0, p.y * 0.07 + uTime, uTime * 1.5));
      float sd = smoothstep(0.0, 0.5, 1.0 - sl + (sn - 0.5) * 1.2) * 0.75 * uFunnel.w;
      col = mix(col, mix(vec3(0.30, 0.22, 0.15), vec3(0.66, 0.53, 0.38), sn), sd);
      cover = max(cover, sd);
    }
  }

  o = vec4(clamp(col, 0.0, 1.0) * cover, cover);
}`;

    var gl = null, overlay = null, prog = null, loc = {}, tex = null, vao = null;
    var water = null, waterData = new Float32Array(W * 4);
    var rings = [];
    var time = 0;

    function compile(type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    }

    // Puts the overlay right above the game canvas. Safe to call again.
    function init(below) {
        if (overlay) return;
        overlay = document.createElement('canvas');
        overlay.id = 'spectacleCanvas';
        overlay.style.display = 'none';
        below.parentNode.insertBefore(overlay, below.nextSibling);
        overlay.addEventListener('webglcontextlost', function () { api.ok = false; overlay.style.display = 'none'; });
        try {
            gl = overlay.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
            if (!gl) return;
            prog = gl.createProgram();
            gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
            gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
            ['uScene', 'uTime', 'uHole', 'uRing', 'uFunnel', 'uLean', 'uCloud', 'uFlash', 'uWater', 'uWet', 'uBeam'].forEach(function (n) {
                loc[n] = gl.getUniformLocation(prog, n);
            });
            vao = gl.createVertexArray();
            tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            water = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, water);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, waterData);
            api.ok = true;
        } catch (e) {
            console.warn('effects without WebGL:', e.message);
        }
    }

    function reset() {
        rings = [];
        if (overlay) overlay.style.display = 'none';
    }

    // A shock ring that pushes the picture outwards by up to `push` px.
    function ring(x, y, push, life) {
        rings.push({ x: x, y: y, push: push, t: 0, life: life || 0.8 });
        if (rings.length > RINGS) rings.shift();
    }

    function update(dt) {
        time += dt;
        rings = rings.filter(function (r) { r.t += dt; return r.t < r.life; });
    }

    // The surface is smoothed a little, so that bumps of the ground do not show
    // through thin water.
    function fillWater(h, hm) {
        for (var x = 0; x < W; x++) {
            var s = 0, d = 0, n = 0;
            for (var k = -5; k <= 5; k++) {
                // where it is dry the ground is the surface, so that a front slopes down
                var c = Math.max(0, Math.min(W - 1, x + k));
                s += hm[c] - h.depth[c];
                n++;
            }
            d = h.depth[x];
            var surface = n ? s / n : hm[x];
            waterData[x * 4] = surface;
            waterData[x * 4 + 1] = d > 0.1 ? Math.max(0, hm[x] - surface) : 0;
            waterData[x * 4 + 2] = d > 1 ? (h.flow[x] + h.flow[x + 1]) / 2 / d : 0;
        }
    }

    // What the shader is told of the hazards and rings; also fills waterData.
    function uniforms(shown, wind, hm) {
        var hole = [0, 0, 0, 0], funnel = [0, 0, 1, 0], lean = [0, 1], cloud = [0, 0, 1, 0], flash = [0, 0];
        var beam = [0, 0, 1, 0], wet = 0;
        shown.forEach(function (h) {
            if (h.kind === 'hole') hole = [h.x, h.y, HORIZON, h.strength];
            if (h.kind === 'beam') beam = [h.x, h.y, SE.hazards.BEAM.width * 0.75, h.strength];
            if (h.kind === 'flood') {
                wet = 1;
                fillWater(h, hm);
            }
            if (h.kind === 'twister') {
                funnel = [h.x, h.y, Math.max(120, Math.min(440, h.y - 24)), h.strength];
                lean = [wind * 5 + h.dir * 14, h.dir];
            }
            if (h.kind === 'storm') {
                var last = h.bolts[h.bolts.length - 1];
                cloud = [h.x, SE.hazards.STORM.y, SE.hazards.STORM.half, SE.hazards.stormStrength(h)];
                flash = [last ? last.paths[0][0][0] : h.x, h.flash];
            }
        });
        var ringData = new Float32Array(RINGS * 4);
        rings.forEach(function (r, i) {
            var f = r.t / r.life;
            ringData.set([r.x, r.y, 12 + r.t * 420, r.push * (1 - f) * (1 - f)], i * 4);
        });
        return { uTime: time, uHole: hole, uRing: ringData, uFunnel: funnel, uLean: lean, uCloud: cloud, uFlash: flash, uBeam: beam, uWet: wet };
    }

    // For the painted picture: null when there is nothing to show.
    function seen(hazards, wind, hm) {
        var shown = hazards.filter(function (h) { return SHOWN.indexOf(h.kind) >= 0; });
        return shown.length || rings.length ? uniforms(shown, wind, hm) : null;
    }

    // scene: the game canvas, already drawn for this frame
    function render(scene, hazards, wind, hm) {
        if (!api.ok) return;
        var shown = hazards.filter(function (h) { return SHOWN.indexOf(h.kind) >= 0; });
        if (shown.length === 0 && rings.length === 0) {
            overlay.style.display = 'none';
            return;
        }
        var u = uniforms(shown, wind, hm), wet = u.uWet;

        var oh = Math.min(MAX_H, scene.height), ow = Math.round(scene.width * oh / scene.height);
        if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
        overlay.style.display = 'block';
        gl.viewport(0, 0, ow, oh);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
        gl.useProgram(prog);
        gl.uniform1i(loc.uScene, 0);
        gl.uniform1f(loc.uTime, u.uTime);
        gl.uniform4fv(loc.uHole, u.uHole);
        gl.uniform4fv(loc.uRing, u.uRing);
        gl.uniform4fv(loc.uFunnel, u.uFunnel);
        gl.uniform2fv(loc.uLean, u.uLean);
        gl.uniform4fv(loc.uCloud, u.uCloud);
        gl.uniform2fv(loc.uFlash, u.uFlash);
        gl.uniform4fv(loc.uBeam, u.uBeam);
        gl.uniform1f(loc.uWet, wet);
        gl.uniform1i(loc.uWater, 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, water);
        if (wet) {
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, 1, gl.RGBA, gl.FLOAT, waterData);
        }
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    var api = { ok: false, FS: FS, nothing: function () { return uniforms([], 0, null); }, HORIZON: HORIZON, seen: seen, water: waterData, init: init, reset: reset, ring: ring, update: update, render: render };
    SE.spectacle = api;
})(window.SE);
