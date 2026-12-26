// Shader versions of the blocks that take the longest, for WebGL2 in the worker.
// Each does the same sums as the Rust block of the same name; rounding can differ by a step or so.
const Gpu = (() => {
  let gl = null, on = false, fbo = null, vao = null, floats = false;
  const programs = new Map(), textures = new Map(); // key of a result -> { t, used }
  let clock = 0;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D A; uniform ivec2 size, from; uniform float P[24]; uniform vec4 C[24]; uniform vec4 K;
out vec4 o;
const float PI = 3.14159265358979;
float remap(float v, float a, float b, float c, float d) { return c + (d - c) * (v - a) / (b - a); }
vec4 px(ivec2 p) { return floor(texelFetch(A, p, 0) * 255. + .5); }
// Tile, Clamp, or a fixed colour outside: the entries of the Mode lists
vec4 edge(ivec2 p, int mode) {
  if (mode == 0) p = ((p % from) + from) % from;
  else if (mode == 1) p = clamp(p, ivec2(0), from - 1);
  else if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, from))) return vec4(mode == 3 ? 127. : mode == 4 ? 255. : 0.);
  return px(p);
}
vec4 between(vec2 u, int mode) {
  vec2 f = floor(u), m = u - f; ivec2 i = ivec2(f);
  return mix(mix(edge(i, mode), edge(i + ivec2(1, 0), mode), m.x), mix(edge(i + ivec2(0, 1), mode), edge(i + 1, mode), m.x), m.y);
}
void put(vec4 c) { o = floor(clamp(c, 0., 255.) + .001) / 255.; }
float zoomOf(float v) { return exp(v * .01 * log(1.75)); }
vec2 aspect(float v) { float a = (1. - cos(clamp(v * .005 + .5, .05, .95) * PI)) * .5 * PI * .5; return vec2(cos(a), sin(a)) * sqrt(2.); }
`;
  const CURVE = `vec3 curve(vec3 v, float k, float b) { return floor(255. * clamp(pow(max(v, 0.), vec3(max(k, .05))) * b, 0., 1.) + .002); }
`;
  const S = {
    gfx_hsvadjust: CURVE + `void main() {
      vec4 p = px(ivec2(gl_FragCoord.xy)); vec3 c = p.rgb / 255.;
      float hue = P[0] / 360., sat = P[1] / 100.; if (sat < 0.) { sat = -sat; hue += .5; }
      float mn = min(c.r, min(c.g, c.b)), mx = max(c.r, max(c.g, c.b)), d = mx - mn, h = 0., s = 0.;
      if (d > 0.) { vec3 f = ((mx - c) / 6. + d / 2.) / d; h = c.r == mx ? f.b - f.g : c.g == mx ? 1. / 3. + f.r - f.b : 2. / 3. + f.g - f.r; h = h < 0. ? h + 1. : h > 1. ? h - 1. : h; s = d / mx; }
      h = mod(h + hue, 1.) * 6.; s = clamp(s * sat, 0., 1.);
      float i = floor(h), f = h - i, a = mx * (1. - s), b = mx * (1. - s * f), t = mx * (1. - s * (1. - f));
      vec3 q = i == 0. ? vec3(mx, t, a) : i == 1. ? vec3(b, mx, a) : i == 2. ? vec3(a, mx, t) : i == 3. ? vec3(a, b, mx) : i == 4. ? vec3(t, a, mx) : vec3(mx, a, b);
      put(vec4(curve(q, P[2] / 100., P[3] / 100.), p.a)); }`,
    gfx_rgbleak: CURVE + `void main() {
      vec4 p = px(ivec2(gl_FragCoord.xy)); vec3 c = p.rgb / 255.;
      vec3 v = vec3(P[0] * c.r + P[3] * c.g + P[4] * c.b, P[1] * c.g + P[5] * c.r + P[6] * c.b, P[2] * c.b + P[7] * c.r + P[8] * c.g) * .01;
      float k = max(P[9] * .01, .05); if (mod(k, 2.) == 0.) v = abs(v);
      put(vec4(curve(v, k, P[10] * .01), p.a)); }`,
    gfx_twirl: `void main() {
      vec2 d = (floor(gl_FragCoord.xy) - vec2(size) * .5) * aspect(P[9]), half_ = vec2(from) * .5; float z = zoomOf(P[4]);
      float rad = (P[7] / 180. + P[5] * .01 * length(d) * z * (P[6] > 0. ? 1. / (P[6] + .5) : 0.)) * PI, c = cos(rad) * z, s = sin(rad) * z;
      vec2 u = vec2(d.y * s + d.x * c, d.y * c - d.x * s) + vec2(P[2], P[3]) * .01 * half_ + half_;
      put(P[10] == 0. ? between(u, int(P[8])) : edge(ivec2(floor(u)), int(P[8]))); }`,
    gfx_topolar: `void main() {
      vec2 at = floor(gl_FragCoord.xy); float rad = at.x * 2. * PI / float(size.x) + remap(P[6], -100., 100., 0., 1.) * 2. * PI, r = at.y;
      if (P[7] != 0. && int(at.y) > size.y / 2) r = float(size.y - 1) - at.y;
      put(between(vec2(cos(rad), sin(rad)) * r * zoomOf(P[4]) + vec2(from) * (vec2(P[2], P[3]) * .005 + .5), int(P[5]))); }`,
    gfx_frompolar: `void main() {
      vec2 d = floor(gl_FragCoord.xy) - vec2(size) * (vec2(P[2], P[3]) * .005 + .5);
      float t = (d == vec2(0.) ? 0. : atan(d.y, d.x) / (2. * PI)) + P[6] * .005 + .5; if (t < 0.) t += 1.; if (t > 1.) t -= 1.;
      put(between(vec2(t * float(from.x), length(d) * zoomOf(P[4])), int(P[5]))); }`,
    gfx_kaleidoscope: `float bend(float k, float at) {
        float v = k + (k < -1. ? 2. : k < 0. ? 1. : k < 1. ? 0. : -1.), t = (1. - cos(v * PI)) * .5;
        if (k >= 0. && k < 1. && t == 0.) return 0.;
        float a = (1. + cos(at * PI * 2.)) * -.5; a *= a; float b = (a * a - .5) * .333; a = (a - .5) * .333;
        return k < -1. ? mix(-b, -a, t) : k < 0. ? mix(-a, 0., t) : k < 1. ? mix(0., a, t) : mix(a, b, t); }
      void main() {
        vec2 c = vec2(size - 1) * .5, at = floor(gl_FragCoord.xy); bool right = at.x > c.x; if (right) at.x = float(size.x - 1) - at.x;
        float x = at.x - c.x, y = c.y - at.y, len = length(vec2(x, y)), t = x == 0. && y == 0. ? 0. : atan(y, x) / (2. * PI);
        if (right) t = y > 0. ? .5 - t : -(.5 + t);
        t += P[15] / 360.; float spiral = P[14] * .001 / (2. * PI); if (abs(P[14] * .001) > .00628) t += exp(len * .0045) * spiral;
        if (abs(P[10]) > .1) len *= sin(len * pow(4., P[12] * .01) * .1 * remap(P[11], 0., 100., .1, 1.)) * .1 * P[10] * .01 + 1.;
        len *= zoomOf(P[2]);
        float f = fract(fract(t) * (max(floor(P[3]), 0.) + 1.)), skew = P[13] * .005 + .5, b = P[4] / 180. * PI, e = P[5] / 180. * PI;
        float across = f > skew ? remap(f, skew, 1., 1., 0.) : remap(f, 0., skew, 0., 1.);
        float r = len * (bend(P[8] * .01, f) + bend(P[9] * .01, across) + 1.), rad = -((e - b) * across + min(b, e));
        put(between(vec2(cos(rad), sin(rad)) * r + (vec2(P[6], P[7]) * .005 + .5) * vec2(from), int(P[16]))); }`,
    gfx_radial: `float ease(float v) { return (1. - cos(v * PI)) * .5; }
      void main() {
        vec2 d = floor(gl_FragCoord.xy) * 2. / vec2(size - 1) - 1., c = vec2(P[2], P[3]) * .01, i = d - c; float radius = remap(P[4], 0., 100., .03, 1.), rv = length(i), soft = P[7] * .01;
        if (dot(d, d) >= 1.) { put(C[6]); return; } if (rv <= radius) { put(C[5]); return; }
        float qa = dot(i, i), qb = 2. * dot(c, i), disc = qb * qb - 4. * qa * (dot(c, c) - 1.); if (disc < .0001) { put(C[6]); return; }
        float diff = length((-qb + sqrt(disc)) / (2. * qa) * i) - radius, p = diff > .001 ? (rv - radius) / diff : -1., v1 = ease(p);
        put(mix(C[5], C[6], soft < 0. ? mix(p, v1, soft + 1.) : mix(v1, ease(v1), soft))); }`,
    gfx_flare: `float rnd(int x) { int s = x * 71; s ^= s * 8192; int v = s * (s * s * 15731 + 789221) + 1376312589; return 1. - float(v & 0x7fffffff) / 1073741824.; }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy); vec2 pos = vec2(P[7], P[8]) * .01 * vec2(size) * .5, q = vec2(size / 2 - at) + pos; vec2 sq = trunc(q * q);
        float m = 1. - P[2] * .01, lin = remap(P[3], 0., 100., .22, 0.), mid = P[4] * .4, wid = remap(P[5], 0., 100., .4, 45.), rays = remap(P[6], 0., 100., 1.5, .5) * PI;
        float d = (sq.x + sq.y) * m * .0125, a = exp(-d * d * .5) * m + exp(-d * lin) * (1. - m);
        if (d >= mid - wid && d <= mid + wid) { float r = abs(d - mid) / wid; a += (1. - r * r * (3. - 2. * r)) * .05; }
        vec2 e = vec2(at) - pos - vec2(size) * .5; float ang = (sin(rays) + 1.5) / 2.5 * (e == vec2(0.) ? 0. : atan(e.x, -e.y)) + PI, n = ang * 10., i = floor(n);
        float t = ang / PI * 10. + mix(rnd(int(i)), rnd(int(i) + 1), n - i) + 1., v = (t - trunc(t) - .5) * 3.; v = abs(v * v * v * v * v) * .1;
        put(vec4(255. * min(a + v / (1. + d * .05), 1.))); }`,
    gfx_perlin: `uniform highp isampler2D perm;
      int pm(int i) { return texelFetch(perm, ivec2(i & 255, 0), 0).r; }
      int noise(ivec3 p) {
        ivec3 c = (p + (p.x + p.y + p.z) / 3) & ~0xffff; ivec3 v = (p - c + (c.x + c.y + c.z) / 6) >> 4, a, b;
        if (v.x >= v.y) { if (v.y >= v.z) { a = ivec3(1, 0, 0); b = ivec3(1, 1, 0); } else if (v.x >= v.z) { a = ivec3(1, 0, 0); b = ivec3(1, 0, 1); } else { a = ivec3(0, 0, 1); b = ivec3(1, 0, 1); } }
        else if (v.y < v.z) { a = ivec3(0, 0, 1); b = ivec3(0, 1, 1); } else if (v.x < v.z) { a = ivec3(0, 1, 0); b = ivec3(0, 1, 1); } else { a = ivec3(0, 1, 0); b = ivec3(1, 1, 0); }
        ivec3 w = (c >> 16) & 255; int sum = 0;
        for (int n = 0; n < 4; n++) {
          ivec3 k = n == 0 ? ivec3(0) : n == 1 ? a : n == 2 ? b : ivec3(1), d = v - (k << 12) + n * 682; int t = 10066329 - d.x * d.x - d.y * d.y - d.z * d.z; if (t <= 0) continue;
          int h = pm(w.x + k.x + pm(w.y + k.y + pm(w.z + k.z))) & 15, s = (h & 1) != 0 ? -1 : 1, r = (h & 2) != 0 ? -1 : 1;
          int dt = (h < 8 ? d.x : d.y) * s + (h < 4 ? d.y : h == 12 || h == 14 ? d.x : d.z) * r; t >>= 12; t = t * t >> 12; sum += (t * t >> 8) * dt;
        } return sum >> 7; }
      int mx(int t, int a, int b) { return a + (t * (b - a) >> 12); }
      float wave(float x) { x *= PI * 1.33; if (x < -PI) x += 2. * PI; else if (x > PI) x -= 2. * PI; return 4. / PI * x - 4. / (PI * PI) * x * abs(x); }
      float pw(float a, float b) { float x = float(floatBitsToInt(a)) / 8388608. - 127., y = fract(x), i = b * (x + (y - y * y) * .346607); y = fract(i); return intBitsToFloat(int((i + 127. - (y - y * y) * .33971) * 8388608.)); }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy), w = (at * (268369920 / (size - 1))) >> 16; int mode = int(P[5]); float s = 0., k = 1., fade = P[6] * .01;
        for (int n = 0; n < int(P[4]); n++) {
          float span = exp2(P[3]) * .375 * exp2(float(n)); int lo = int(-span * 65536.), ex = int(2. * span * 65536.), z = int((float(n + 1) + P[2] / 400. * 1000.) * 65536.);
          ivec2 q = lo + at * ivec2(floor(2. * span / (vec2(size) - .5) * 65536.));
          float v = float(mx(w.y, mx(w.x, noise(ivec3(q.x + ex, q.y + ex, z)), noise(ivec3(q.x, q.y + ex, z))), mx(w.x, noise(ivec3(q.x + ex, q.y, z)), noise(ivec3(q, z))))) / 65536.;
          if (mode >= 2) v = mode == 2 ? wave(v) : v + wave(v);
          v *= k; if ((mode & 1) == 1) v = fade < 0. && (n & 1) == 1 ? -abs(v) : abs(v);
          s += v; k *= fade; }
        s *= P[7] * .01 * (mode < 2 ? .6 : mode == 2 ? .5 : .4); if ((mode & 1) == 0) s = (s + 1.) / 2.;
        put(vec4((C[9] + (C[10] - C[9]) * pw(max(s, .00001), P[8] * .01)).rgb, 0.)); }`,
    gfx_quaternion: `vec4 c4; float slice; int rounds;
      float reach(vec3 p, out float near) {
        vec4 q = vec4(p, slice); float grow = 1., m = dot(q, q); near = m;
        for (int i = 0; i < rounds; i++) { grow *= 4. * m; q = vec4(q.x * q.x - dot(q.yzw, q.yzw), 2. * q.x * q.yzw) + c4; m = dot(q, q); near = min(near, m); if (m > 64.) break; }
        return m <= 1. ? 0. : .25 * sqrt(m / max(grow, 1e-30)) * log(m); }
      vec4 pre(vec4 c) { return vec4(c.rgb * c.a / 255., c.a); }
      void main() {
        float turn = P[7] * PI / 180., tilt = P[8] * PI / 180., lamp = P[11] * PI / 180.; c4 = vec4(P[2], P[3], P[4], P[5]) * .01; slice = P[6] * .01; rounds = clamp(int(P[10]), 1, 40);
        mat3 world = mat3(cos(turn), 0., -sin(turn), 0., 1., 0., sin(turn), 0., cos(turn)) * mat3(1., 0., 0., 0., cos(tilt), sin(tilt), 0., -sin(tilt), cos(tilt));
        vec4 skin = pre(C[12]), fold = pre(C[13]), back = pre(C[14]), q = back; float scale = .62 / (max(P[9], 1.) * .01) / float(min(size.x, size.y)), e2 = scale * 2.5;
        vec3 eye = world * vec3(0., 0., 5.), light = normalize(world * normalize(vec3(sin(lamp), cos(lamp), .9)));
        vec2 at = gl_FragCoord.xy - vec2(size) * .5; vec3 dir = normalize(world * vec3(at.x * scale, -at.y * scale, -1.));
        float b = dot(eye, dir), room = b * b - dot(eye, eye) + 1.75 * 1.75, near;
        if (room > 0.) {
          float root = sqrt(room), t = max(-b - root, 0.), end = root - b; int steps = 0; bool hit = false;
          while (t < end && steps < 160) { float d = reach(eye + dir * t, near); if (d < e2) { hit = true; break; } t += d; steps++; }
          if (hit) {
            float keep = near, any; vec3 p = eye + dir * (t - e2), n = vec3(0.), k; float e = e2 * 1.5;
            k = vec3(1., -1., -1.); n += k * reach(p + k * e, any); k = vec3(-1., -1., 1.); n += k * reach(p + k * e, any); k = vec3(-1., 1., -1.); n += k * reach(p + k * e, any); k = vec3(1.); n += k * reach(p + k * e, any);
            n *= 1. / sqrt(max(dot(n, n), 1e-12)); float open = 1. / (1. + float(steps) * .02), glint = pow(max(dot(n, normalize(light - dir)), 0.), 40.) * 90. * open, rim = clamp(1. + dot(n, dir), 0., 1.); rim = rim * rim * rim * .25;
            float shade = (.22 + .2 * n.y + max(dot(n, light), 0.) * .85 + rim) * open * 1.15; q = mix(fold, skin, clamp(sqrt(keep) * 1.4, 0., 1.));
            q.rgb = clamp(q.rgb * shade + glint * q.a / 255., 0., q.a); q += back * (1. - q.a / 255.); } }
        o = floor(vec4(q.a > 0. ? q.rgb * 255. / q.a : vec3(0.), q.a) + .5) / 255.; }`,
  };
  // Passes of blocks that need several. They keep fractions between the passes.
  const BOX = `vec4 at(int k, ivec2 p, ivec2 d, int mode) { p += d * k; if (mode == 0) p = clamp(p, ivec2(0), from - 1); else if (mode == 1) { if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, from))) return vec4(0.); } else p = ((p % from) + from) % from; return texelFetch(A, p, 0); }
    void main() { ivec2 p = ivec2(gl_FragCoord.xy), d = ivec2(K.zw); int r = int(K.x), mode = int(P[4]); vec4 s = (at(-r - 1, p, d, mode) + at(r + 1, p, d, mode)) * K.y; for (int k = -r; k <= r; k++) s += at(k, p, d, mode); o = s / ((K.x + K.y) * 2. + 1.); }`;
  const BOOST = `void main() { put(texelFetch(A, ivec2(gl_FragCoord.xy), 0) * P[1] * 2.55); }`;
  const LOWER = `void main() { ivec2 p = ivec2(gl_FragCoord.xy); float s = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) s += texelFetch(A, (p + ivec2(x, y) + from) % from, 0).r; o = vec4(s * K.x, 0., 0., 0.); }`;
  const LEVEL = `void main() { o = vec4(texelFetch(A, ivec2(gl_FragCoord.xy), 0).r * 2. - 1., 0., 0., 0.); }`;
  const SLOPE = `ivec2 p; float h(int x, int y) { return texelFetch(A, (p + ivec2(x, y) + from) % from, 0).r; }
    float rnd(float v) { for (int i = 0; i < 3; i++) v = mix(v, -cos(clamp((v + 1.) / 2., 0., 1.) * PI), clamp(P[3] * .01, 0., 1.)); return v; }
    void main() { p = ivec2(gl_FragCoord.xy); float m = exp2(P[1] / 25.) - 1., a = h(-1, -1), c = h(1, -1), e = h(-1, 1), g = h(1, 1);
      vec2 s = clamp(vec2(a + h(-1, 0) * m + e - c - h(1, 0) * m - g, a + h(0, -1) * m + c - e - h(0, 1) * m - g), -1., 1.); s = vec2(rnd(s.x), rnd(s.y)) * P[4] * .01;
      put(vec4(255. * (1. - length(s) / sqrt(2.)), 127.5 * (s.y + 1.), 127.5 * (s.x + 1.), 0.)); }`;

  function start() {
    if (gl) return true;
    try {
      gl = new OffscreenCanvas(8, 8).getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      floats = !!gl.getExtension('EXT_color_buffer_float');
      fbo = gl.createFramebuffer(); vao = gl.createVertexArray();
      gl.bindVertexArray(vao); gl.disable(gl.BLEND); gl.disable(gl.DITHER); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      return true;
    } catch { gl = null; return false; }
  }
  function program(name, body) {
    let p = programs.get(name);
    if (p) return p;
    p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, HEAD + body]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    p.u = Object.fromEntries(['A', 'size', 'from', 'P', 'C', 'K', 'perm'].map((n) => [n, gl.getUniformLocation(p, n)]));
    programs.set(name, p);
    return p;
  }
  function texture(w, h, inner, format, type, data = null) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h);
    if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return t;
  }
  let permTex = null;
  function draw(p, target, w, h, src, sw, sh, P, C, K = [0, 0, 0, 0]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h); gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    gl.uniform1i(p.u.A, 0); gl.uniform2i(p.u.size, w, h); gl.uniform2i(p.u.from, sw, sh); gl.uniform1fv(p.u.P, P); gl.uniform4fv(p.u.C, C); gl.uniform4fv(p.u.K, K);
    if (p.u.perm) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, permTex); gl.uniform1i(p.u.perm, 1); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const PERM = [151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180];

  /** Splits the parameter words into numbers and colours, by position. */
  function read(words) {
    const P = new Float32Array(24), C = new Float32Array(96), f = new Float32Array(1), i = new Int32Array(f.buffer), F = (w) => { i[0] = w; return f[0]; };
    for (let k = 0, n = 0; k < words.length && n < 24; n++) {
      const t = words[k++];
      if (t === 0) P[n] = F(words[k++]); else if (t === 1 || t === 2) P[n] = words[k++];
      else if (t === 3) { for (let c = 0; c < 4; c++) C[n * 4 + c] = Math.trunc(F(words[k++]) * 255); } else k += 1 + Math.ceil(words[k] / 4);
    }
    return { P, C };
  }
  /** The block's picture as { w, h, read(into) }, or null when the processor should do it. */
  function run(name, words, inputs, limit) {
    if (!on) return null;
    const multi = name === 'gfx_blur' || name === 'gfx_bumpmap';
    if (!S[name] && !multi) return null;
    const { P, C } = read(words), src = inputs[0], makes = !/adjust|leak|blur|bump/.test(name);
    const cl = (v) => Math.min(limit, Math.max(1, v)), w = makes ? cl(P[0]) : src.w, h = makes ? cl(P[1]) : src.h;
    const generates = /radial|flare|perlin|quaternion/.test(name);
    if (generates ? inputs.length : inputs.length !== 1) return null;
    if (w * h < 60000 || w < 2 || h < 2 || Math.max(w, h, src?.w || 0, src?.h || 0) > 4096) return null;
    if (name === 'gfx_perlin' && (P[3] < 0 || P[3] + P[4] > 9 || P[4] > 8)) return null; // the numbers overflow there
    if (name === 'gfx_kaleidoscope' && Math.abs(P[13]) >= 100) return null;
    let sizes = null;
    if (name === 'gfx_blur') {
      const n = Math.max(0, Math.min(16, P[2])), r = Math.max(0, 2 ** (P[0] / 12.5) - 1) * 0.775 ** n, asp = Math.min(1, Math.max(0, P[3] * 0.005 + 0.5)), a = asp <= 0 ? 0 : asp >= 1 ? Math.PI / 2 : (1 - Math.cos(asp * Math.PI)) / 2 * Math.PI / 2;
      sizes = [r * Math.cos(a), r * Math.sin(a)]; sizes.n = n;
      if (Math.max(...sizes) > 48 || !floats) return null; // a wide box is quicker with running sums on the processor
    }
    if (name === 'gfx_bumpmap' && !floats) return null;
    if (gl.isContextLost()) { gl = null; programs.clear(); textures.clear(); permTex = null; on = start(); return null; }
    const made = [], tmp = (f) => { const t = f ? texture(w, h, f === 1 ? gl.R32F : gl.RGBA32F) : texture(w, h, gl.RGBA8); made.push(t); return t; };
    let input = null;
    if (src) {
      let e = textures.get(src.key);
      if (!e) { e = { t: texture(src.w, src.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src.data()) }; textures.set(src.key, e); }
      e.used = ++clock; input = e.t;
      if (textures.size > 6) { const [k, old] = [...textures].sort((a, b) => a[1].used - b[1].used)[0]; gl.deleteTexture(old.t); textures.delete(k); }
    }
    if (name === 'gfx_perlin' && !permTex) permTex = texture(256, 1, gl.R32I, gl.RED_INTEGER, gl.INT, new Int32Array(PERM));
    const target = texture(w, h, gl.RGBA8);
    if (name === 'gfx_blur') {
      const box = program('box', BOX), t = [tmp(4), tmp(4)]; let at = input, k = 0;
      for (let n = 0; n < sizes.n; n++) for (const v of [0, 1]) { const r = sizes[v]; if (!(r > 0)) continue; draw(box, t[k], w, h, at, w, h, P, C, [Math.floor(r), r - Math.floor(r), 1 - v, v]); at = t[k]; k ^= 1; }
      draw(program('boost', BOOST), target, w, h, at, w, h, P, C);
    } else if (name === 'gfx_bumpmap') {
      const t = [tmp(1), tmp(1)]; let k = 0; draw(program('level', LEVEL), t[0], w, h, input, w, h, P, C);
      for (let n = 0; n < Math.min(20, P[0]); n++) { draw(program('lower', LOWER), t[k ^ 1], w, h, t[k], w, h, P, C, [P[2] * 0.01 / 9, 0, 0, 0]); k ^= 1; }
      draw(program('slope', SLOPE), target, w, h, t[k], w, h, P, C);
    } else draw(program(name, S[name]), target, w, h, input, src?.w || 1, src?.h || 1, P, C);
    return { w, h, read(into) { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, into); for (const t of made) gl.deleteTexture(t); gl.deleteTexture(target); } };
  }
  /** Prepares one shader ahead of its first use, since that takes a moment. False when all are ready. */
  const PASSES = [['box', BOX, 1], ['boost', BOOST], ['level', LEVEL, 2], ['lower', LOWER, 2], ['slope', SLOPE]];
  function warm() {
    if (!on || gl.isContextLost()) return false;
    const next = [...Object.entries(S), ...PASSES].find(([n, , f]) => !programs.has(n) && !(f && !floats));
    if (!next) return false;
    if (!permTex) permTex = texture(256, 1, gl.R32I, gl.RED_INTEGER, gl.INT, new Int32Array(PERM));
    const a = texture(4, 4, gl.RGBA8), b = texture(4, 4, next[2] === 1 ? gl.RGBA32F : next[2] ? gl.R32F : gl.RGBA8);
    draw(program(next[0], next[1]), b, 4, 4, a, 4, 4, new Float32Array(24), new Float32Array(96));
    gl.finish(); gl.deleteTexture(a); gl.deleteTexture(b);
    return true;
  }
  return { run, warm, forget(key) { const e = textures.get(key); if (e) { gl.deleteTexture(e.t); textures.delete(key); } }, set(v) { on = v && start(); return on; }, get on() { return on; }, names: [...Object.keys(S), 'gfx_blur', 'gfx_bumpmap'] };
})();
