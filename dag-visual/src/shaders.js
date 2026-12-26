// Shaders for the slow blocks that need noise, several passes or more than one picture. gpu.js runs them.
// `LIB` holds the same helpers as rust/src/blocks/tools.rs. Between the passes colours are premultiplied, 0 to 255.
const Shaders = (() => {
  const LIB = `uniform sampler2D B, D, E, F; uniform vec4 L; uniform vec2 solid; uniform ivec2 full;
#define T(t, p) texelFetch(t, p, 0)
#define HERE ivec2(gl_FragCoord.xy)
uint mix32(uint h) { h ^= h >> 16; h *= 0x85ebca6bu; h ^= h >> 13; h *= 0xc2b2ae35u; return h ^ (h >> 16); }
uint hash(int seed, int x, int y) { uint a = mix32(uint(seed) * 0x9E3779B1u ^ 0x5bd1e995u), b = mix32(a ^ uint(x) * 0x27d4eb2fu); return mix32(b + uint(y) * 0x165667b1u); }
float unit(uint h) { return float(h >> 8) / 16777216.; }
float round_(float v) { return floor(v + .5); }
float ramp(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float angle(float y, float x) { return x == 0. && y == 0. ? 0. : atan(y, x); }
// the rest of a division, never negative; the half keeps a rounded quotient on the right side
int wrap(int x, int n) { return x - n * int(floor((float(x) + .5) / float(n))); }
float bumps(int seed, float x, float y) {
  vec2 f = floor(vec2(x, y)), t = vec2(x, y) - f; ivec2 i = ivec2(f); t = t * t * (3. - 2. * t);
  float a = unit(hash(seed, i.x, i.y)), b = unit(hash(seed, i.x + 1, i.y)), c = unit(hash(seed, i.x, i.y + 1)), d = unit(hash(seed, i.x + 1, i.y + 1));
  a += (b - a) * t.x; c += (d - c) * t.x; return a + (c - a) * t.y; }
float lean(int seed, int i, int j, float dx, float dy) { uint h = hash(seed, i, j); return (float(h & 0xffffu) / 32767.5 - 1.) * dx + (float(h >> 16) / 32767.5 - 1.) * dy; }
float slopes(int seed, float x, float y, int w, int h) {
  float xf = floor(x), yf = floor(y), u = x - xf, v = y - yf; int x0 = wrap(int(xf), w), y0 = wrap(int(yf), h), x1 = x0 + 1 == w ? 0 : x0 + 1, y1 = y0 + 1 == h ? 0 : y0 + 1;
  float s = u * u * u * (u * (u * 6. - 15.) + 10.), t = v * v * v * (v * (v * 6. - 15.) + 10.);
  float a = lean(seed, x0, y0, u, v), b = lean(seed, x1, y0, u - 1., v), c = lean(seed, x0, y1, u, v - 1.), d = lean(seed, x1, y1, u - 1., v - 1.);
  a += (b - a) * s; c += (d - c) * s; return (a + (c - a) * t) * 1.7; }
float layers(int seed, float x, float y, int w, int h, int count, float gain) {
  float sum = 0., k = 1., all = 0.; int f = 1;
  for (int i = 0; i < count; i++) { sum += slopes(seed + i * 57, x * float(f), y * float(f), w * f, h * f) * k; all += k * k; k *= gain; f *= 2; }
  return sum / sqrt(all); }
// colours: 'A' of the first pass is the picture itself, straight; solid.x is 255 when a picture without any alpha is meant to be seen
vec4 straight(sampler2D t, ivec2 p, float s) { vec4 c = floor(T(t, p) * 255. + .5); return vec4(c.rgb, max(c.a, s)); }
vec4 pre(vec4 c) { return vec4(c.rgb * c.a / 255., c.a); }
vec4 col(int i) { return pre(C[i]); }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a / 255.); }
vec4 lit(vec4 c, float l) { return l <= 1. ? vec4(c.rgb * l, c.a) : mix(c, vec4(c.a), min((l - 1.) * .6, 1.)); }
float light(vec3 c) { return dot(c, vec3(.299, .587, .114)) / 255.; }
float tone(vec4 p) { return clamp((dot(p.rgb, vec3(.299, .587, .114)) + 255. - p.a) / 255., 0., 1.); }
void bytes(vec4 c) { o = clamp(floor(c + .5), 0., 255.) / 255.; }
void done(vec4 c) { bytes(vec4(c.a > 0. ? c.rgb * (255. / c.a) : vec3(0.), c.a)); }
// reads between pixels; (0, 0) is the middle of the first one, and outside the edge continues
vec4 look(sampler2D t, vec2 u) { ivec2 e = textureSize(t, 0) - 1; u = min(max(u, 0.), vec2(e)); ivec2 i = ivec2(u), j = min(i + 1, e); vec2 f = u - vec2(i);
  vec4 a = T(t, i), c = T(t, ivec2(i.x, j.y)); a += (T(t, ivec2(j.x, i.y)) - a) * f.x; c += (T(t, j) - c) * f.x; return a + (c - a) * f.y; }
// scattered points, one in each cell of a grid that repeats
struct Near { float first, edge, round; int id; vec2 to; };
Near cell(int seed, int cols, int rows, float scatter, float x, float y) {
  cols = clamp(cols, 1, 2048); rows = clamp(rows, 1, 2048);
  ivec2 at = ivec2(floor(vec2(x, y))); vec2 q[25]; float a = 1e9; int best = 0;
  for (int n = 0; n < 25; n++) { int i = at.x + n % 5 - 2, j = at.y + n / 5 - 2; uint h = hash(seed, wrap(i, cols), wrap(j, rows));
    q[n] = vec2(i, j) + .5 + (vec2(h & 0xffffu, h >> 16) / 65536. - .5) * scatter - vec2(x, y); float d = dot(q[n], q[n]); if (d < a) { a = d; best = n; } }
  vec2 m = q[best]; float edge = 1e9, sum = 0.;
  for (int n = 0; n < 25; n++) { vec2 e = q[n] - m; float l = dot(e, e); if (n != best && l > 1e-8) { float k = dot(m + q[n], e) * .5 / sqrt(l); edge = min(edge, k); k = 1. / (k * k + 1e-6); sum += k * k; } }
  return Near(sqrt(a), max(edge, 0.), 1. / sqrt(sqrt(sum)), wrap(at.y + best / 5 - 2, rows) * cols + wrap(at.x + best % 5 - 2, cols), m); }
`;
  const LIT = `// how a surface is lit whose heights are in one channel of a picture
float steep = 1.;
float relief(sampler2D t, float direction, bool tiled, int ch) {
  ivec2 p = HERE, e = textureSize(t, 0) - 1, a = p - 1, b = p + 1; if (a.x < 0) a.x = tiled ? e.x : 0; if (a.y < 0) a.y = tiled ? e.y : 0; if (b.x > e.x) b.x = tiled ? 0 : e.x; if (b.y > e.y) b.y = tiled ? 0 : e.y;
  float turn = direction * PI / 180., dx = (T(t, ivec2(b.x, p.y))[ch] - T(t, ivec2(a.x, p.y))[ch]) * .5 * steep, dy = (T(t, ivec2(p.x, b.y))[ch] - T(t, ivec2(p.x, a.y))[ch]) * .5 * steep;
  return max((1. - dx * sin(turn) + dy * cos(turn)) / sqrt(1. + dx * dx + dy * dy), 0.); }
`;
  const PER = `ivec2 fit(float s) { return ivec2(max(floor(vec2(full) / s + .5), 1.)); }
`;
  // every body below is one pass
  const G = {
    load: `void main() { o = pre(straight(A, HERE, solid.x)); }`,
    tones: `void main() { o = vec4(tone(T(A, HERE)), 0., 0., 0.); }`,
    // a soft box along one direction (K.zw), K.x whole pixels and K.y of one more to each side
    box: `void main() { ivec2 p = HERE, d = ivec2(K.zw), e = from - 1; int r = int(K.x); vec4 s = (T(A, clamp(p - d * (r + 1), ivec2(0), e)) + T(A, clamp(p + d * (r + 1), ivec2(0), e))) * K.y; for (int k = -r; k <= r; k++) s += T(A, clamp(p + d * k, ivec2(0), e)); o = max(s / ((K.x + K.y) * 2. + 1.), 0.); }`,
    // the same for a wide one: B has the sums of L.x pixels in a row
    sums: `void main() { ivec2 p = HERE, d = ivec2(K.zw), e = from - 1; int m = int(L.x); p -= d * (m - 1); vec4 s = vec4(0.); for (int k = 0; k < m; k++) s += T(A, clamp(p + d * k, ivec2(0), e)); o = s; }`,
    wide: `void main() { ivec2 p = HERE, d = ivec2(K.zw), e = from - 1, g = textureSize(B, 0) - 1; int r = int(K.x), m = int(L.x), n = 2 * r + 1, q = n / m; vec4 s = (T(A, clamp(p - d * (r + 1), ivec2(0), e)) + T(A, clamp(p + d * (r + 1), ivec2(0), e))) * K.y;
      for (int k = 0; k < q; k++) s += T(B, clamp(p + d * (k * m - r + m - 1), ivec2(0), g)); for (int k = q * m; k < n; k++) s += T(A, clamp(p + d * (k - r), ivec2(0), e)); o = max(s / ((K.x + K.y) * 2. + 1.), 0.); }`,

    clouds: PER + `float thick(float x, float y, int n, ivec2 w) { int seed = int(P[13]); float a = layers(seed, x, y, w.x, w.y, n, .55), b = layers(seed + 500, x * 2. + .37, y * 2., w.x * 2, w.y * 2, max(n - 2, 1), .5), t = P[7] * .02 * PI * .5; return a * (.86 + .14 * cos(t)) + b * .35 * sin(t + a * 2.); }
      void main() {
        bool level = P[2] != 1.; float wide = max(P[3], 8.), limit = .75 - P[4] * .016, soft = .12 + P[5] * .012, turn = P[8] * PI / 180.; int detail = clamp(int(P[6]), 1, 8), n = detail; vec2 at = gl_FragCoord.xy, sun = vec2(sin(turn), -cos(turn)), big = vec2(fit(wide)); ivec2 w = level ? ivec2(big) : ivec2(4096);
        float v = at.y / float(size.y), mist = 0.; vec4 sky = mix(col(9), col(10), level ? v : pow(v, 1.4)); vec2 u = at * big / vec2(size);
        if (!level) { float away = .55 / (1.06 - v); n = max(detail - int(max(log2(away * .35), 0.)), 1); u = vec2((at.x - float(size.x) * .5) / wide * away + 512., away * float(size.y) * .55 / wide * 1.6 + 512.); mist = ramp(2., 8., away); sun.y = -sun.y; }
        float d = thick(u.x, u.y, n, w), cover = ramp(limit, limit + soft, d); if (cover <= 0.) { done(sky); return; }
        float more = thick(u.x + sun.x * .16, u.y + sun.y * .16, clamp(n - 1, 1, 4), w) - d, dark = clamp(.35 + more * .9 + (d - limit) * .55, 0., 1.);
        done(over(mix(col(11), col(12), dark * dark * (3. - 2. * dark)) * cover * (1. - mist), sky)); }`,

    folds: PER + `void main() { ivec2 w = fit(max(P[2], 8.)); vec2 p = floor(gl_FragCoord.xy) * K.x * vec2(w) / vec2(full); float s = P[3] * .01; int seed = int(P[10]);
      p += vec2(layers(seed, p.x, p.y, w.x, w.y, 3, .5), layers(seed + 900, p.x, p.y, w.x, w.y, 3, .5)) * s * .6; o = vec4(p + vec2(layers(seed + 300, p.x, p.y, w.x, w.y, 3, .5), layers(seed + 600, p.x, p.y, w.x, w.y, 3, .5)) * s * .5, 0., 0.); }`,
    marble: PER + `ivec2 w; vec2 u; float line(int s, int f, float k) { float n = 1. - min(abs(layers(s, u.x * float(f), u.y * float(f), w.x * f, w.y * f, 2, .45)) * k, 1.); return n * n; }
      void main() { w = fit(max(P[2], 8.)); u = look(A, floor(gl_FragCoord.xy) / K.x).xy; float many = P[4] * .01, thin = 2. + P[5] * .2; int seed = int(P[10]);
        float base = layers(seed + 40, u.x, u.y, w.x, w.y, 5, .55), main_ = line(seed + 71, 1, thin) * ramp(-.5, .6, base + many - .4), hair = line(seed + 83, 3, thin * 1.2) * ramp(0., .8, many + base * .6 - .2) * .55;
        done(mix(mix(col(7), col(8), clamp(.5 + base * .7, 0., 1.) * P[6] * .01), col(9), min(max(main_, hair) * min(many * 2., 1.), 1.))); }`,

    // A: for each board its middle, depth, slope and shift; tone and number of knots; then the knots
    wood: `void main() {
      bool lying = P[3] == 1.; int boards = clamp(int(P[2]), 1, 40), seed = int(P[11]); vec2 at = lying ? gl_FragCoord.yx : gl_FragCoord.xy; float board = K.x, k = 1. / 160., wobble = P[5] * .01, fibre = P[7] * .01;
      int id = min(int(at.x / board), boards - 1); vec4 b = T(A, ivec2(0, id)), b2 = T(A, ivec2(1, id)); float s = (at.x - float(int(at.x / board)) * board) * k, t = at.y * k, gap = boards == 1 ? 1. : ramp(.3, 2.2, min(s / k, board - s / k));
      float sway = slopes(seed + 1, s * .8 + b.w, t * .35, 4096, 4096) * wobble * .28, ripple = slopes(seed + 2, s * 5. + b.w, t * 1.6, 4096, 4096) * wobble * .03, x = s - b.x + sway, inside = 0., ring = 0.;
      for (int i = 0; i < int(b2.y); i++) { vec3 q = T(A, ivec2(2 + i, id)).xyz; float dx = s - q.x, dy = (t - q.y) * .55, d = length(vec2(dx, dy)) / q.z;
        if (d < 6.) { x += (dx < 0. ? -1. : 1.) * q.z * 1.1 * exp(-d * d * .22) * (1. - exp(-d * 2.)); float e = ramp(1.25, .8, d + ripple * 4.); if (e > inside) { inside = e; ring = (d + ripple * 3.) * 3.; } } }
      float r = length(vec2(x, b.y + b.z * t + sway * .4)) + ripple, phase = r * max(P[4], 1.) * .22 * 3. + slopes(seed + 3, r * 7., b.w, 4096, 4096) * .8, f = fract(inside > .5 ? ring : phase), line = f * f * f * ramp(1., .93, f);
      float hair = slopes(seed + 4, s * 110., t * 3. + b.w, 1 << 20, 4096), pore = ramp(.45, .8, slopes(seed + 6, s * 160., t * 9. + b.w, 1 << 20, 4096)), v = .12 + line * .75 + hair * .13 * fibre + pore * .35 * fibre + inside * (.32 + .2 * line);
      float shine = 1. + P[8] * .01 * .35 * slopes(seed + 5, s * 1.2 + b.w, t * 5., 4096, 4096) + (boards > 1 ? (b2.x - .5) * .22 : 0.);
      done(lit(mix(col(9), col(10), clamp(v, 0., 1.)), shine * (.25 + .75 * gap))); }`,

    // K.x is 1 for the heights and 0 for the colours; A has the heights
    cells: PER + `void main() {
      float wide = max(P[2], 2.), gap = max(P[5], 0.) * .005, soft = max(max(P[6], 0.) * .004, .7 / wide); ivec2 n = fit(wide); vec2 at = gl_FragCoord.xy * (vec2(n) / vec2(size)); int show = int(P[4]);
      Near q = cell(int(P[11]), n.x, n.y, clamp(P[3] * .01, 0., 1.), at.x, at.y); float own = unit(mix32(uint(q.id) ^ 0x9e37u)), inside = ramp(gap - soft * .5, gap + soft * .5, q.edge);
      if (K.x == 1.) { float t = clamp((q.round - gap * .7) / .36, 0., 1.); o = vec4(pow(t * (2. - t), .7) * wide * .2 + own * .5, 0., 0., 0.); return; }
      vec4 one = col(7), two = col(8), line = col(9), c;
      if (show < 2) { c = mix(line, mix(one, two, own), inside); if (show == 1) c = lit(c, relief(A, P[10], true, 0)); }
      else if (show == 2) { float r = min(q.first / .62, 1.), s = 1. - min(length(q.to - vec2(.13, .17)) / .09, 1.); c = mix(line, mix(mix(one, two, min(r * r * r * .75 + clamp(.35 - q.to.y, 0., 1.) * .3 + own * .12, 1.)), vec4(255.), s * s * .9), inside); }
      else if (show == 3) c = mix(one, two, min(q.first * 1.25, 1.));
      else c = mix(line, mix(one, two, min(q.edge * 2.2, 1.)), inside);
      done(c); }`,

    cracksField: PER + `void main() { float wide = max(P[2], 8.), k = P[5] * .01 * wide * .07; ivec2 n = fit(wide) * 3; vec2 p = floor(gl_FragCoord.xy) * 2. * (vec2(n) / vec2(full)); int seed = int(P[11]);
      o = vec4(layers(seed + 2, p.x, p.y, n.x, n.y, 4, .6) * k, layers(seed + 3, p.x, p.y, n.x, n.y, 4, .6) * k, .65 + .5 * slopes(seed + 4, p.x, p.y, n.x, n.y), 0.); }`,
    cracksCut: PER + `void main() { float wide = max(P[2], 8.), open = max(P[4], 0.), lift = P[6] * .01, amount = P[7] * .01; ivec2 n = fit(wide), m = fit(wide * .42); int seed = int(P[11]);
      vec4 f = look(A, floor(gl_FragCoord.xy) * .5); vec2 p = gl_FragCoord.xy + f.xy, u = p * vec2(n) / vec2(size); Near one = cell(seed, n.x, n.y, .95, u.x, u.y);
      float shut = ramp(amount - .12, amount + .02, unit(hash(seed + 5, one.id, 0)) * .9), d = one.edge * wide / (max(f.z, .15) * (1. - shut * .8)), other = 1e6;
      if (amount > 0. && unit(hash(seed + 6, one.id, 1)) <= P[3] * .01 * 1.2) { u = p * vec2(m) / vec2(size); other = cell(seed + 1, m.x, m.y, .95, u.x, u.y).edge * wide * .42 / (max(f.z, .15) * .55); }
      d = min(d, other); float reach = amount <= 0. ? 0. : clamp(open * .5 + .5 - d, 0., 1.);
      o = vec4(exp(-d / (wide * .07 + 1.)) * lift * wide * .05 - reach * min(open * .4, 3.) * lift, reach, 0., 0.); }`,
    cracks: `void main() { done(mix(lit(K.x == 1. ? T(B, HERE) : col(8), relief(A, P[10], true, 0)), col(9), T(A, HERE).y)); }`,

    brick: `void main() {
      float gap = max(P[4], 0.), wear = P[6] * .01, rough = P[7] * .01, vary = P[8] * .01, bw = K.x, bh = K.y; int bond = int(P[5]), seed = int(P[13]), cols = int(K.z), rows = int(K.w); ivec2 n = ivec2(L.xy);
      vec2 p = gl_FragCoord.xy, q = p * (vec2(n) / vec2(size)); float bend = slopes(seed + 1, q.x, q.y, n.x, n.y), other = slopes(seed + 2, q.x, q.y, n.x, n.y), ty = (p.y + other * wear * bh * .09) / bh, j = floor(ty); int row = wrap(int(j), rows);
      float shift = bond == 1 ? float(row % 3) / 3. : bond == 2 ? 0. : float(row & 1) * .5, tx = (p.x + bend * wear * bh * .09) / bw + shift, i = floor(tx), u = tx - i, wide = bw;
      if (bond == 3) { bool small = u >= 2. / 3.; wide = small ? bw / 3. : bw * 2. / 3.; u = small ? (u - 2. / 3.) * 3. : u * 1.5; i = i * 2. + (small ? 1. : 0.); }
      float v = ty - j, round = max(wear * bh * .35, .6), ex = abs(u - .5) * wide - wide * .5 + gap * .5 + round, ey = abs(v - .5) * bh - bh * .5 + gap * .5 + round, d = length(max(vec2(ex, ey), 0.)) + min(max(ex, ey), 0.) - round;
      uint id = hash(seed + 5, wrap(int(i), bond == 3 ? cols * 2 : cols), row); float grain = layers(seed + 3, q.x, q.y, n.x, n.y, 5, .75), speck = unit(hash(seed, HERE.x, HERE.y)) - .5;
      if (L.z == 1.) { float edge = ramp(1., -round - 1., d); o = vec4(edge * bh * .09 + rough * (grain * bh * .035 + speck * .7) + (unit(id ^ 77u) - .5) * edge, 0., 0., 0.); return; }
      float shade = 1. + (unit(mix32(id)) - .5) * vary * .7 + rough * (grain * .22 + speck * .18);
      vec4 c = lit(mix(col(9), col(10), clamp(unit(id) * vary + grain * .18 * rough, 0., 1.)), shade);
      done(lit(mix(lit(col(11), 1. + rough * (speck * .3 + grain * .1)), c, clamp(.5 - d, 0., 1.)), relief(A, P[12], true, 0))); }`,

    // the bends for the three sizes of facets side by side in two pictures
    crumpleBend: `void main() { vec2 p = floor(gl_FragCoord.xy) * 4. * K.x; int seed = int(P[10]); o = vec4(layers(seed + 40, p.x, p.y, 4096, 4096, 2, .5), layers(seed + 41, p.x, p.y, 4096, 4096, 2, .5), 0., 0.) * .12; }`,
    crumpleFacets: `void main() { float z = 0., crease = 0., size_ = max(P[3], 10.), depth = P[6] * .01; vec2 at = floor(gl_FragCoord.xy); int seed = int(P[10]);
      for (int k = 0; k < 3; k++) { float wide = k == 0 ? 1. : k == 1 ? .45 : .2, share = k == 0 ? 1. : k == 1 ? .62 : .36, c = size_ * wide; vec2 b = (k == 0 ? look(A, at * .25) : k == 1 ? look(B, at * .25) : look(D, at * .25)).xy;
        Near q = cell(seed + k, 256, 256, 1., at.x / c + 64.3 + b.x, at.y / c + 64.7 + b.y); float up = unit(mix32(uint(q.id) ^ 0x51f3u)) < .5 ? 1. : -1., strong = .4 + .6 * unit(mix32(uint(q.id) ^ 0x77a1u)), far = q.edge * c * .6;
        z += q.edge * c * .42 * up * strong * share * depth; if (far < 7.) crease = max(crease, exp(-far) * strong * share); }
      o = vec4(z, crease, 0., 0.); }`,
    crumpleFolds: `float near(float v, float p, int n) { float k = floor(v / p + .5); return k < .5 || k > float(n) - .5 ? 1e6 : abs(v - k * p); }
      float lean_(int k, float t) { return (k & 1) == 0 ? t : 1. - t; }
      void main() { ivec2 n = clamp(ivec2(P[4], P[5]), 1, 12); vec2 f = gl_FragCoord.xy, p = vec2(size) / vec2(n); ivec2 i = ivec2(f / p); vec2 u = f / p - vec2(i); float rough = layers(int(P[10]), f.x * .03, f.y * .03, 4096, 4096, 4, .6), dx = near(f.x, p.x, n.x), dy = near(f.y, p.y, n.y);
        float z = ((n.x > 1 ? lean_(i.x, u.x) * p.x * .12 : 0.) + (n.y > 1 ? lean_(i.y, u.y) * p.y * .12 : 0.) + rough * 1.6 - 2.2 * exp(-min(dx * .35, 80.)) - 2.2 * exp(-min(dy * .35, 80.))) * P[6] * .01;
        float d = min(dx, dy), cross_ = max(1. - min(length(vec2(dx, dy)), 1e5) / 14., 0.); o = vec4(z, max(exp(-min(d * .55, 80.)) * (.55 + rough * .6), cross_ * cross_ * (.9 + rough)), 0., 0.); }`,
    crumple: `void main() { ivec2 p = HERE, e = size - 1; vec4 paper = col(8), c = paper;
      if (K.x == 1.) { vec2 s = vec2(T(A, ivec2(min(p.x + 1, e.x), p.y)).x - T(A, ivec2(max(p.x - 1, 0), p.y)).x, T(A, ivec2(p.x, min(p.y + 1, e.y))).x - T(A, ivec2(p.x, max(p.y - 1, 0))).x); c = look(B, vec2(p) + s * 1.5); }
      float scratch = unit(hash(int(P[10]) + 9, p.x, p.y)) * .35 + .8; c = mix(c, paper * c.a / 255., clamp(T(A, p).y * P[7] * .01 * scratch * .8, 0., 1.)); done(lit(c, relief(A, P[9], false, 0))); }`,

    // K: feed and kill; A: the two substances
    reaction: `void main() { ivec2 p = HERE, a = p - 1, b = p + 1, e = size - 1; if (a.x < 0) a.x = e.x; if (a.y < 0) a.y = e.y; if (b.x > e.x) b.x = 0; if (b.y > e.y) b.y = 0;
      vec2 m = T(A, p).xy, d = (T(A, ivec2(p.x, a.y)).xy + T(A, ivec2(p.x, b.y)).xy + T(A, ivec2(a.x, p.y)).xy + T(A, ivec2(b.x, p.y)).xy) * .2 + (T(A, a).xy + T(A, ivec2(b.x, a.y)).xy + T(A, ivec2(a.x, b.y)).xy + T(A, b).xy) * .05 - m;
      float r = m.x * m.y * m.y; o = vec4(m.x + d.x - r + K.x * (1. - m.x), m.y + d.y * .5 + r - (K.x + K.y) * m.y, 0., 0.); }`,
    reactionShow: `vec4 bell(float t) { return vec4((1. - t) * (1. - t) * (1. - t), 3. * t * t * t - 6. * t * t + 4., -3. * t * t * t + 3. * t * t + 3. * t + 1., t * t * t) / 6.; }
      void main() { vec2 p = gl_FragCoord.xy * vec2(from) / vec2(size) - .5, i = floor(p); vec4 kx = bell(p.x - i.x), ky = bell(p.y - i.y); float v = 0., soft = .16 * (1. - clamp(P[8] * .01, 0., 1.)) + .02;
        for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) v += T(A, ivec2(wrap(int(i.x) - 1 + x, from.x), wrap(int(i.y) - 1 + y, from.y))).y * kx[x] * ky[y];
        done(mix(col(9), col(10), ramp(.2 - soft, .2 + soft, v))); }`,

    fireFuel: `void main() { ivec2 a = HERE * int(K.x), b = min(a + int(K.x), from); float s = 0.; for (int y = a.y; y < b.y; y++) for (int x = a.x; x < b.x; x++) { vec4 c = straight(A, ivec2(x, y), solid.x); s += light(c.rgb) * c.a; } o = vec4(s / 255. / float((b.x - a.x) * (b.y - a.y)) * P[3] * .01, 0., 0., 0.); }`,
    fireCool: `void main() { vec2 p = floor(gl_FragCoord.xy) / vec2(K.x, K.x * 1.7); int seed = int(P[10]); float n = bumps(seed, p.x, p.y) * .65 + bumps(seed + 1, p.x * 2.3, p.y * 2.3) * .35; o = vec4(n * n * n * 5. * K.y, 0., 0., 0.); }`,
    // A: the heat, B: the cooling, D: the fuel; K: whole and partial wind, step, 1 when the ground burns
    fire: `int seed, now; float ground(ivec2 p) { return now == 0 ? 0. : P[3] * .01 * (.5 + .5 * unit(hash(seed, (p.y - size.y) * size.x + p.x, now - 1))); }
      float at(int x, int y) { x = wrap(x, size.x); return y < size.y ? T(A, ivec2(x, y)).x : K.w == 1. ? ground(ivec2(x, y)) : 0.; }
      void main() { ivec2 p = HERE; seed = int(P[10]); now = int(K.z); int i = p.x - int(K.x) - 2; float b1 = at(i + 1, p.y + 1), b2 = at(i + 2, p.y + 1), a = at(i, p.y + 1) + b1 + b2 + at(i + 1, p.y + 2), b = b1 + b2 + at(i + 3, p.y + 1) + at(i + 2, p.y + 2);
        float fuel = K.w == 1. ? (p.y == size.y - 1 ? P[3] * .01 : 0.) : T(D, p).x;
        o = vec4(max((b + (a - b) * K.y) * .25 - T(B, ivec2(p.x, p.y + now)).x, fuel * (.7 + .3 * unit(hash(seed, p.x, p.y * 4099 + now)))), 0., 0., 0.); }`,
    fireShow: `void main() { float k = 1. / K.x, v = look(A, gl_FragCoord.xy * k - .5).x; v = clamp(floor(v * 1023.), 0., 1023.) / 1023. * 3.; float hot = min(v, 1.), warm = clamp(v - .75, 0., 1.4) / 1.4, core = clamp(v - 2., 0., 1.); int t = int(P[8]);
      vec3 c = t == 0 ? vec3(hot, warm, core) : t == 1 ? vec3(core, warm, hot) : t == 2 ? vec3(core, hot, warm * .7) : t == 3 ? vec3(hot, core, warm) : vec3(v / 3.); float most = max(c.r, max(c.g, c.b)); bool clear = P[9] == 1.;
      bytes(vec4(c * (clear && most > 0. ? 255. / most : 255.), clear ? most * 255. : 255.)); }`,

    waterBend: `void main() { vec2 p = floor(gl_FragCoord.xy) * 3. * K.x, q = p * .45; int seed = int(P[8]); float s = P[3] * .01 * (max(P[0], .5) * .9 + 3.); o = vec4(layers(seed, p.x, p.y, 4096, 4096, 3, .6) * s, layers(seed + 9, p.x, p.y, 4096, 4096, 3, .6) * s, layers(seed + 20, q.x, q.y, 4096, 4096, 4, .6), 0.); }`,
    waterMove: `void main() { vec2 p = floor(gl_FragCoord.xy); o = look(A, p + look(B, p / 3.).xy); }`,
    squares: `void main() { float l = dot(T(A, HERE).rgb, vec3(.3, .59, .11)); o = vec4(l * l, 0., 0., 0.); }`,
    // of eight soft spots around a pixel, the ones that are most even count; A: colours, B: mean squares, K.x: radius
    patches: `void main() { vec4 sum = vec4(0.); float all = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * PI * .25; ivec2 p = clamp(ivec2(floor(gl_FragCoord.xy) + vec2(cos(a), sin(a)) * K.x * .75 + .5), ivec2(0), from - 1); vec4 q = T(A, p); float l = dot(q.rgb, vec3(.3, .59, .11)), v = 1. / (1.5 + max(T(B, p).x - l * l, 0.)); v = v * v * v; sum += q * v; all += v; } o = sum / all; }`,
    waterShade: `void main() { float s = max(P[1], 2.), v = (1. - tone(T(A, HERE))) * s, f = floor(v); o = vec4((f + ramp(.35, .65, v - f)) / s, 0., 0., 0.); }`,
    waterGrain: `void main() { vec2 p = floor(gl_FragCoord.xy) * .21; o = vec4(layers(int(P[8]) + 30, p.x, p.y, 4096, 4096, 3, .7), 0., 0., 0.); }`,
    // A: the patches, B: their density, D: the same blurred, E: the grain, F: the bends
    water: `void main() { ivec2 at = HERE; vec4 p = T(A, at), paper = col(7), q = paper; float own = T(B, at).x, z = T(E, at).x, grain = P[4] * .01, margin = P[6] * .01, rim = min(max(own - T(D, at).x, 0.) * 3.2 * P[2] * .01, .8);
      float settle = 1. + grain * (-.55 * z * (.4 + own) + look(F, vec2(at) / 3.).z * .35), amount = max((1. - P[5] * .01 * .45) * settle * (1. + rim * 1.4) * (.62 + own * .55), 0.);
      q.rgb = paper.rgb * pow(clamp((p.rgb + 255. - p.a) / 255., .02, 1.), vec3(amount));
      if (margin > 0.) { ivec2 e = min(at, size - 1 - at); vec2 u = vec2(at) * K.x * .8; q = mix(paper, q, ramp(margin * .25 - .004, margin * .25 + .004, float(min(e.x, e.y)) / float(min(size.x, size.y)) + layers(int(P[8]) + 40, u.x, u.y, 4096, 4096, 4, .65) * .03)); }
      done(lit(q, 1. + (relief(E, 315., false, 0) - 1.) * grain * .35)); }`,

    // A: the softened picture, B: which places of a cell get ink first
    halftone: `float raw(vec2 u) { int s = int(P[2]); if (s == 0) return .5 + .25 * (cos(u.x * 2. * PI) + cos(u.y * 2. * PI)); if (s == 1) return .5 + .5 * cos(u.y * 2. * PI); vec2 a = abs(u - floor(u) - .5); return s == 2 ? 1. - a.x - a.y : 1. - 2. * max(a.x, a.y); }
      float bend(float v) { return clamp(.5 + (v - .5) * (1. + P[4] * .02), 0., 1.); }
      float own(float v, float black) { return clamp((v - black) / max(1. - black, .01), 0., 1.); }
      void main() { float size_ = max(P[0], 2.), edge = min(2.2 / size_, 1.); bool four = P[1] == 0.; vec4 p = col(7);
        for (int n = 0; n < (four ? 4 : 1); n++) {
          vec4 ink = !four ? col(6) : n == 0 ? vec4(255., 232., 20., 255.) : n == 1 ? vec4(0., 158., 226., 255.) : n == 2 ? vec4(226., 20., 126., 255.) : vec4(28., 26., 28., 255.);
          vec2 d = (!four ? vec2(0.) : n == 0 ? vec2(.6, -.8) : n == 1 ? vec2(-.9, .3) : n == 2 ? vec2(.7) : vec2(0.)) * P[5]; float turn = ((!four ? 45. : n == 0 ? 0. : n == 1 ? 15. : n == 2 ? 75. : 45.) + P[3]) * PI / 180., s = sin(turn), c = cos(turn), amount;
          vec2 f = gl_FragCoord.xy - d; vec4 q = P[5] == 0. || !four ? T(A, HERE) : look(A, floor(gl_FragCoord.xy) - d);
          if (four) { vec3 k = 1. - (q.rgb + 255. - q.a) / 255.; float black = min(k.r, min(k.g, k.b)); black *= black; amount = bend(n == 3 ? black : own(n == 0 ? k.b : n == 1 ? k.r : k.g, black)); } else amount = bend(1. - tone(q));
          float w = clamp(raw(vec2(f.x * c + f.y * s, f.y * c - f.x * s) / size_), 0., 1.) * 255.99; int i = int(w); float a = T(B, ivec2(i, 0)).x, rank = a + (T(B, ivec2(i + 1, 0)).x - a) * (w - float(i));
          float cover = clamp((amount * (1. + edge) - rank - edge * .5) / edge + .5, 0., 1.);
          if (cover > 0.) p = four ? vec4(p.rgb * (1. - cover + cover * ink.rgb / 255.), max(p.a, cover * 255.)) : mix(p, over(ink, p), cover); }
        done(p); }`,

    // the direction of the shapes at every fourth pixel, as the double angle in four positive parts
    shapes: `float at(int x, int y) { return T(A, clamp(ivec2(x, y), ivec2(0), from - 1)).x; } void main() { ivec2 p = HERE * 4; float dx = at(p.x + 2, p.y) - at(p.x - 2, p.y), dy = at(p.x, p.y + 2) - at(p.x, p.y - 2), a = dx * dx - dy * dy, b = 2. * dx * dy; o = max(vec4(a, -a, b, -b), 0.); }`,
    flowTurn: `void main() { vec2 p = floor(gl_FragCoord.xy) * 4., q = p - vec2(full) * .5; int field = int(P[2]); float a, k = 1. / max(P[3], 8.);
      if (K.x == 1.) { vec4 g = look(A, p * .25); a = angle(g.z - g.w, g.x - g.y) * .5 + PI * .5; } else a = field == 2 ? angle(q.y, q.x) + PI * .5 : field == 3 ? 0. : layers(int(P[10]) + 5, p.x * k, p.y * k, 4096, 4096, 2, .4) * 3.6;
      a = (a + P[7] * PI / 180.) * 2.; o = vec4(cos(a), sin(a), 0., 0.); }`,
    flowWay: `void main() { vec2 p = floor(gl_FragCoord.xy), q = look(A, p * .25).xy; float a = angle(q.y, q.x) * .5; ivec2 i = ivec2(p * K.x); o = vec4(cos(a), sin(a), unit(hash(int(P[10]), i.x, i.y)), 0.); }`,
    flow: `void main() { ivec2 p = HERE; vec4 own = T(A, p), tint = K.z == 1. ? T(B, p) : vec4(0.); float sum = own.z, n = 1., hop = K.x; int steps = int(K.y);
      for (int side = 0; side < 2; side++) { vec2 f = gl_FragCoord.xy, d = side == 0 ? own.xy : -own.xy;
        for (int k = 0; k < steps; k++) { f += d * hop; if (f.x < 0. || f.y < 0. || f.x >= float(size.x) || f.y >= float(size.y)) break; ivec2 j = ivec2(f); vec4 w = T(A, j); sum += w.z; n += 1.; if (K.z == 1.) tint += T(B, j); d = dot(w.xy, d) < 0. ? -w.xy : w.xy; } }
      float v = (sum / n - .5) * sqrt(max(n / max(P[5], 1.), 1.)) * 1.5, s = P[6] * .01; done(K.z == 1. ? lit(tint / n, 1. + v * s * .6) : mix(col(8), col(9), clamp(.5 + v * s * .7, 0., 1.))); }`,

    guide: `void main() { o = vec4(light(T(A, HERE).rgb * 255.), 0., 0., 0.); }`,
    // adds one of the soft pictures; A: the sum so far, B: the picture, D: the map; K: where it counts most, and its neighbours
    blurmap: `void main() { float s = P[1] * .01, depth = P[2] * .01, m = look(D, gl_FragCoord.xy * vec2(textureSize(D, 0)) / vec2(size) - .5).x, t = clamp((abs(m - s) / max(s, 1. - s) - depth) / max(1. - depth, .01), 0., 1.);
      float k = t < K.x ? (t - K.y) / (K.x - K.y) : t < K.z ? 1. - (t - K.x) / (K.z - K.x) : K.z < 0. ? 1. : 0.; o = clamp(k, 0., 1.) * T(B, HERE); if (K.w == 1.) o += T(A, HERE); }`,
    finish: `void main() { done(T(A, HERE)); }`,

    beam: `void main() { vec4 c = over(pre(straight(A, HERE, solid.x)), vec4(0., 0., 0., 255.)); o = c * c / 255.; }`,
    crt: `float fall(float x) { float t = max(1. - x * .125, 0.); t *= t; t *= t; return t * t; }
      void main() { float lines = clamp(P[0], 20., 2000.), gap = P[1] * .01, strength = P[4] * .01, bulge = P[5] * .01, w = float(size.x), h = float(size.y), shift = P[6] * .01 * w * .006, step_ = h / lines; int mask = int(P[2]), ms = clamp(int(P[3]), 1, 12);
        vec2 u = gl_FragCoord.xy / vec2(size) * 2. - 1., b = u * (1. + bulge * .03) * (1. + bulge * vec2(.14, .18) * u.yx * u.yx), a = max(abs(b) - .95 + bulge * .05, 0.); float r = .05 + bulge * .05, d = length(a) / r, corner = 1.; if (max(abs(b.x), abs(b.y)) > 1.) d = max(d, 1.);
        if (bulge > 0.) corner = clamp(1. - (d - 1.) * r * w * .5, 0., 1.); if (corner <= 0.) { done(col(9)); return; }
        float sx = (b.x * .5 + .5) * w - .5, sy = (b.y * .5 + .5) * lines - .5, row = round_(sy); vec3 sum = vec3(0.);
        for (int n = -1; n <= 1; n++) { float line = row + float(n), cy = (line + .5) * step_ - .5; vec3 q = vec3(look(A, vec2(sx - shift * (.3 + b.x), cy)).r, look(A, vec2(sx, cy)).g, look(A, vec2(sx + shift * (.3 + b.x), cy)).b);
          for (int i = 0; i < 3; i++) { float wide = .28 + .22 * sqrt(q[i] / 255.) + (1. - min(gap, 1.)) * .35, e = (sy - line) / wide; sum[i] += q[i] * fall(e * e * 1.1) * min(.62 / min(wide, .62), 1.35) * (gap > 1. ? 1. : .72 + .28 * gap); } }
        ivec2 m = HERE / ms; vec3 k = vec3(1.); if (mask > 0) { int c = mask == 2 ? ((m.x * 2 + (m.y / 2) % 2 * 3) / 2) % 3 : m.x % 3; k = vec3(c == 0, c == 1, c == 2); if (mask == 3 && (m.y + ((m.x / 3) % 2 == 0 ? 0 : 2)) % 4 == 0) k = vec3(0.); }
        float share = mask == 0 ? 1. : mask == 3 ? 4. : 3., shade = 1. - P[8] * .01 * .55 * ramp(.45, 1.45, length(u)); vec3 g = look(B, vec2(sx, (b.y * .5 + .5) * h - .5)).rgb;
        vec3 c = (sum * 1.18 * (1. + (k * share - 1.) * strength * .75) + g * P[7] * .01 * .22) * shade; done(mix(col(9), vec4(sqrt(min(c, 255.) * 255.), 255.), corner)); }`,

    droste: `vec2 mid; float side(vec2 q) { vec4 s = vec4(mid, vec2(size) - mid); if (P[6] == 1.) return length(q) / max(min(min(s.x, s.y), min(s.z, s.w)), 1.); return max(q.x < 0. ? -q.x / max(s.x, 1.) : q.x / max(s.z, 1.), q.y < 0. ? -q.y / max(s.y, 1.) : q.y / max(s.w, 1.)); }
      void main() { mid = vec2(size) * (.5 + vec2(P[0], P[1]) * .005); float step_ = log(1. / clamp(P[2] * .01, .02, .95)), bend = clamp(P[3], -6., 6.) * step_ / (2. * PI), border = P[7] * .01, long_ = max(float(min(size.x, size.y)) * .5, 1.); vec2 f = gl_FragCoord.xy - mid; if (abs(f.x) + abs(f.y) < .01) f.x = .01;
        float r = log(length(f) / long_), a = angle(f.y, f.x), lr = r + a * bend - P[4] * .01 * step_, la = a - r * bend + P[5] * PI / 180.; vec2 m = exp(lr) * long_ * vec2(cos(la), sin(la)), u = vec2(dot(m, f), m.y * f.x - m.x * f.y) / dot(f, f), j = vec2(u.x + u.y * bend, u.y - u.x * bend); vec4 sum = vec4(0.);
        for (int n = 0; n < 4; n++) { vec2 e = vec2(n & 1, n >> 1) * .5 - .25, q = m + vec2(j.x * e.x - j.y * e.y, j.y * e.x + j.x * e.y); float d = max(side(q), 1e-9), g = exp(-(floor(log(d) / step_) + 1.) * step_); q *= g; d *= g; sum += (border > 0. && d > 1. - border ? col(8) : look(A, q + mid - .5)) * .25; }
        done(sum); }`,

    vignette: `void main() { vec2 a = vec2(size) * .5, r = a + (min(a.x, a.y) - a) * P[3] * .01, d2 = abs(gl_FragCoord.xy - vec2(size) * (.5 + vec2(P[4], P[5]) * .005)) / r; float big = P[1] * .01, soft = max(P[2] * .01, .01), near = big * 1.4 - soft * .7, shape = 2. + 6. * P[6] * .01; vec4 own = straight(A, HERE, solid.x), p = pre(own), tint = col(7);
      if (d2.x + d2.y <= near) { bytes(own); return; }
      float d = shape > 2.01 ? pow(pow(d2.x, shape) + pow(d2.y, shape), 1. / shape) : length(d2), t = ramp(near, big * 1.4 + soft * .7, d) * clamp(P[0] * .01, 0., 1.);
      if (P[8] == 1.) { vec4 q = vec4(own.r == 0. ? 0. : pow(own.r / 255., 1. + t * 2.5), own.g == 0. ? 0. : pow(own.g / 255., 1. + t * 2.5), own.b == 0. ? 0. : pow(own.b / 255., 1. + t * 2.5), 1.) * p.a; done(mix(q, over(tint * p.a / 255., q), t * t * .85)); } else done(mix(p, tint, t)); }`,

    // A: the picture itself. Where the shape is, and then the nearest pixel outside (xy) and inside (zw) for each pixel
    neonShape: `void main() { vec4 c = straight(A, HERE, solid.x); o = vec4(P[0] == 1. ? clamp((light(c.rgb) * c.a / 255. - P[1] * .01) * 4. + .5, 0., 1.) : c.a / 255., 0., 0., 0.); }`,
    neonSeed: `void main() { vec2 p = floor(gl_FragCoord.xy); o = T(A, HERE).x >= .5 ? vec4(-1., -1., p) : vec4(p, -1., -1.); }`,
    neonJump: `void main() { ivec2 p = HERE; vec2 f = vec2(p); int k = int(K.x); vec4 best = vec4(-1.); float a = 1e12, b = 1e12;
      for (int n = 0; n < 9; n++) { ivec2 q = p + ivec2(n % 3 - 1, n / 3 - 1) * k; if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) continue; vec4 s = T(A, q); vec2 d = s.xy - f; float e = dot(d, d); if (s.x >= 0. && e < a) { a = e; best.xy = s.xy; } d = s.zw - f; e = dot(d, d); if (s.z >= 0. && e < b) { b = e; best.zw = s.zw; } } o = best; }`,
    neonInside: `void main() { o = T(B, HERE).x >= .5 ? T(A, HERE) : vec4(0.); }`,
    // A: the nearest pixels, B: the shape, D: its colours spread out; K.x is 1 for the bright core of the tube
    neonTube: `void main() { ivec2 p = HERE; vec4 s = T(A, p); float v = T(B, p).x, most = float(size.x + size.y), width = max(P[2], .5), offset = P[3], r = width * .5; bool in_ = v >= .5; vec2 f = vec2(p);
      float d = in_ ? (s.x < 0. ? most : min(length(s.xy - f), most)) - .5 : .5 - (s.z < 0. ? most : min(length(s.zw - f), most)); if (abs(d) < 1.1) d = d * .5 + (v - .5) * .9;
      float e = abs(d - offset); if (P[4] == 1.) e = min(e, abs(d - offset - width * 3.)); float cover = K.y == 0. ? 0. : clamp(r + .5 - e, 0., 1.);
      if (K.x == 1.) { float t = min(e / max(r, .5), 1.); o = vec4(cover * (1. - t * t * .85), 0., 0., 0.); return; }
      vec4 q = col(8); if (P[7] == 1.) { q = T(D, p); q = vec4(q.rgb * 255. / max(max(q.r, max(q.g, q.b)), 1.), 255.); } o = q * cover; }`,
    add: `void main() { o = T(B, HERE) * K.x; if (K.y == 1.) o += T(A, HERE); }`,
    // A: the light, B: the tube, D: its core, E: the wall
    neon: `void main() { ivec2 at = HERE; vec4 l = T(A, at), tube = T(B, at), p = col(9); float core = T(D, at).x, haze = 1.;
      if (K.x == 1.) { vec4 q = look(E, gl_FragCoord.xy * vec2(textureSize(E, 0)) / vec2(size) - .5); q.rgb *= P[10] * .01 + (1. - exp(-min(l.rgb / 255. * .9, 80.))) * 2.2; p = over(q, p); haze = .22; }
      p.a = min(p.a + (1. - p.a / 255.) * max(l.r, max(l.g, l.b)) * haze, 255.); p.rgb = min(p.rgb + l.rgb * haze * max(1. - p.rgb / 255., 0.), p.a);
      vec4 hot = mix(tube, vec4(255. * max(core, 0.)), .78 * clamp(core, 0., 1.)); float a = max(tube.a, hot.a); done(over(vec4(min(hot.rgb, a), a), p)); }`,

    tilt: `vec3 right, down, front; float away, zoom;
      bool find(vec2 u, out vec3 r) { if (abs(front.z) < 1e-5) return false; vec3 ray = vec3(u / zoom, -away); float t = -away * front.z / dot(ray, front); if (!(t > 0.) || t > 400.) return false; vec3 p = vec3(ray.xy * t, away + ray.z * t); r = vec3(dot(p, right), dot(p, down), t); return true; }
      vec3 turn(vec3 v, vec3 s, vec3 c) { float x = v.x * c.z - v.y * s.z, y = v.x * s.z + v.y * c.z, z = -x * s.y; x *= c.y; return vec3(x, y * c.x - z * s.x, y * s.x + z * c.x); }
      vec4 round_about(vec2 u) { vec2 f = floor(u), m = u - f; ivec2 a = ivec2(wrap(int(f.x), from.x), wrap(int(f.y), from.y)), b = a + 1; if (b.x == from.x) b.x = 0; if (b.y == from.y) b.y = 0; return mix(mix(T(A, a), T(A, ivec2(b.x, a.y)), m.x), mix(T(A, ivec2(a.x, b.y)), T(A, b), m.x), m.y); }
      void main() { vec3 a = vec3(P[0], P[1], P[2]) * PI / 180., s = sin(a), c = cos(a), g, g1, g2; right = turn(vec3(1., 0., 0.), s, c); down = turn(vec3(0., 1., 0.), s, c); front = cross(right, down); away = float(max(size.x, size.y)) * .55 / max(P[3] * .01, .01); zoom = max(P[4], 1.) * .01;
        vec2 mid = vec2(size) * .5, u = gl_FragCoord.xy - mid - vec2(P[5], P[6]) * .005 * vec2(size); vec4 back = col(8), q = vec4(0.); int n = 4; bool tiled = P[7] == 1.;
        if (find(u, g) && find(u + vec2(1., 0.), g1) && find(u + vec2(0., 1.), g2)) n = clamp(int(ceil(max(length(g1.xy - g.xy), length(g2.xy - g.xy)) - 1e-4)) + 1, 2, 8);
        for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) { vec4 t = back; if (find(u + (vec2(i, j) + .5) / float(n) - .5, g)) { vec2 p = g.xy + mid; if (tiled) t = mix(over(round_about(p - .5), back), back, clamp((g.z - 4.) / 24., 0., 1.)); else if (p.x >= 0. && p.y >= 0. && p.x < float(size.x) && p.y < float(size.y)) t = over(look(A, p - .5), back); } q += t; }
        done(q / float(n * n)); }`,

    // A: fine and B: broad blur of the brightness, D: calm brightness, E: colours
    pencil: `void main() { ivec2 p = HERE; vec2 f = vec2(p); float near = T(A, p).x, far = T(B, p).x, line = P[0] * .01, shade = P[2] * .01, long_ = max(P[3], 2.), grain = P[5] * .01; bool own = P[6] == 1.; int seed = int(P[9]); vec4 tint = own ? T(E, p) : vec4(0.), paper = col(8);
      float tooth = bumps(seed + 50, f.x * .9, f.y * .9) * .6 + unit(hash(seed + 51, p.x, p.y)) * .4, edge = max((far - near) / max(far, .08), 0.), ink = ramp(.03, .5, edge * (.5 + line * .7)) * min(line, 1.2) * .85, dark = max(1. - T(D, p).x, 0.);
      if (own) dark = max(dark, 1. - (min(tint.r, min(tint.g, tint.b)) + 255. - tint.a) / 255. * 1.05);
      for (int n = 0; n < 3; n++) { float need = n == 0 ? .06 : n == 1 ? .4 : .68; if (dark <= need) break; float a = (P[4] + (n == 0 ? 0. : n == 1 ? 32. : -48.)) * PI / 180., s = sin(a), c = cos(a), u = f.x * c + f.y * s, lane = (f.y * c - f.x * s + sin(u / long_ * .7) * 1.6) * .55;
        float v = bumps(seed + n, u / long_ + unit(hash(seed + 7, int(lane), n)) * 9., lane), k = min((dark - need) * 1.5, 1.); ink += ramp(.75 - k * .7, 1.1 - k * .35, v) * shade * (.2 + k * .42); }
      float rough = tooth * grain, touch = min(ink * ramp(rough * .9 - .35, rough * .9 + .3, ink + .1), 1.); vec4 sheet = lit(paper, 1. - grain * .05 * tooth); done(mix(sheet, over(own ? over(lit(tint, .88), paper) : col(7), sheet), min(touch, .94))); }`,

    bloomPick: `void main() { vec4 p = T(A, HERE); float l = P[0] * .01, m = max(p.r, max(p.g, p.b)) / 255., k = ramp(l - .08, l + .12, m) * m * m * 1.4; o = vec4(p.rgb * k * K.rgb, 0.); }`,
    // light that fades along a line: every pass doubles how far it has come
    streak: `void main() { ivec2 p = HERE, q = p - ivec2(K.xy); o = T(A, p); if (all(greaterThanEqual(q, ivec2(0))) && all(lessThan(q, size))) o += T(A, q) * K.z; }`,
    bloom: `void main() { vec4 p = P[6] == 1. ? vec4(0., 0., 0., 255.) : T(A, HERE); vec3 g = T(B, HERE).rgb * P[2] * .01; float a = min(p.a + max(g.r, max(g.g, g.b)), 255.); done(vec4(min(p.rgb + (255. - p.rgb * .85) * (1. - exp(-min(g / 255., 80.))), a), a)); }`,

    globe: `void main() { float turn = P[2] * PI / 180., tilt = P[3] * PI / 180., radius = float(min(size.x, size.y)) * .5 * max(P[4] * .01, .01), lamp = P[6] * PI / 180., air = P[9] * .01; bool mirror = P[12] == 1.; int many = clamp(int(P[5]), 1, 16); float repeat = float(mirror ? (many + 1) / 2 * 2 : many);
      vec3 l = vec3(sin(lamp) * .75, cos(lamp) * .75, .66); vec2 f = vec2(gl_FragCoord.x - float(size.x) * .5, float(size.y) * .5 - gl_FragCoord.y), s = vec2(from); float d = length(f), st = sin(turn), ct = cos(turn), sp = sin(tilt), cp = cos(tilt); vec4 p = col(11);
      if (air > 0. && d > radius - 1.) { float side = dot(f, l.xy) / max(d, 1e-6) / .75 * .5 + .5; p = over(col(10) * min(exp(-min(max(d - radius, 0.) / (radius * .07), 80.)) * air * (.25 + .75 * side * side), 1.), p); }
      float cover = clamp(radius + .5 - d, 0., 1.);
      if (cover > 0.) { vec4 sum = vec4(0.);
        for (int n = 0; n < 4; n++) { vec2 e = (f + vec2(n & 1, n >> 1) * .5 - .25) / radius; float z = sqrt(max(1. - dot(e, e), 0.)), ay = e.y * cp + z * sp, az = z * cp - e.y * sp, bx = e.x * ct - az * st, bz = az * ct + e.x * st, k = (angle(bx, bz) / (2. * PI) + .5) * repeat;
          if (mirror) { float t = k * .5 - floor(k * .5); k = 1. - abs(t * 2. - 1.); } else k = fract(k);
          float u = k * s.x - .5, v = clamp((.5 - asin(clamp(ay, -1., 1.)) / PI) * s.y - .5, 0., s.y - 1.), x = floor(u), x0 = mirror ? clamp(x, 0., s.x - 1.) : x < 0. ? x + s.x : x, x1 = mirror ? clamp(x + 1., 0., s.x - 1.) : x + 1. >= s.x ? x + 1. - s.x : x + 1.; sum += mix(look(A, vec2(x0, v)), look(A, vec2(x1, v)), u - x) * .25; }
        vec2 n = f / radius; float nz = sqrt(max(1. - dot(n, n), 0.)), b = max(dot(vec3(n, nz), l), 0.); vec4 q = lit(sum, max(1. + (.1 + b * 1.12 - 1.) * P[7] * .01, 0.)); q = mix(q, vec4(255.), min(pow(max(dot(vec3(n, nz), normalize(l + vec3(0., 0., 1.))), 0.), 60.) * P[8] * .01 * .8, 1.) * q.a / 255.);
        nz = 1. - nz; q = over(col(10) * min(nz * nz * nz * air * .8 * (.15 + b), 1.) * q.a / 255., q); p = mix(p, over(q, p), cover); }
      done(p); }`,

    // brightness and its square; then, once they are blurred, a line that fits the surroundings of each pixel
    near1: `void main() { float l = light(T(A, HERE).rgb * 255.); o = vec4(l, l * l, 0., 0.); }`,
    near2: `void main() { vec2 q = T(A, HERE).xy; float v = max(q.y - q.x * q.x, 0.), a = v / (v + .012); o = vec4(a, q.x * (1. - a), 0., 0.); }`,
    // A: the picture itself, B: broad and D: narrow surroundings; K.x is 1 for Shadows and Highlights
    relight: `void main() { vec4 p = straight(A, HERE, 0.); float l = light(p.rgb), v, vivid = 0.; vec2 q = T(B, HERE).xy; float base = l * q.x + q.y;
      if (K.x == 1.) { float up = P[0] * .01, reach = P[2] * .01, b = clamp(base, 0., 1.), dark = 1. - ramp(0., .15 + reach * .8, b), bright = ramp(.85 - reach * .8, 1., b), whole = pow(max(b, .004), exp2(-up * dark * 1.3 + P[1] * .01 * bright * 1.6)); v = whole + (l - b) * (1. + .25 * abs(up) * dark) * clamp(whole / max(b, .02), .6, 1.8); vivid = P[4] * .01; }
      else { float amount = P[0] * .01, r = 2. * l - 1.; vec2 n = T(D, HERE).xy; v = l + ((l - base) * amount * 1.5 * (amount > 0. ? 1. - r * r * r * r : .6) + (l - l * n.x - n.y) * P[2] * .01 * 3.); }
      v = clamp(v, 0., 1.); float k = l > .002 ? v / l : 1., s = 1. + clamp(k - 1., -.6, 1.5) * vivid; vec3 c = l > .002 ? p.rgb * k : p.rgb + v * 255.; bytes(vec4(v * 255. + (c - v * 255.) * s, p.a)); }`,

    // four samples, K.x + K.y * i along the line (K.zw)
    motion: `void main() { vec4 s = vec4(0.); float all = 0.; for (int i = 0; i < 4; i++) { float k = exp(-L.x * float(i)); s += look(A, floor(gl_FragCoord.xy) + K.zw * (K.x + K.y * float(i))) * k; all += k; } o = s / all; }`,
    motionEnd: `void main() { vec4 q = T(A, HERE); float b = P[4] * .01; if (b != 1.) { q.a = min(q.a * max(b, 1.), 255.); q.rgb = min(q.rgb * b, q.a); } done(q); }`,

    // the round in which a pixel goes, 0 for the background and 1e6 for what still stands
    thinStart: `void main() { vec4 c = straight(A, HERE, solid.x); o = vec4(c.a > 127. && (light(c.rgb) > P[1] * .01) != (P[0] == 1.) ? 1e6 : 0., 0., 0., 0.); }`,
    thin: `int on(ivec2 p) { return any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, size)) ? 0 : T(A, p).x == 1e6 ? 1 : 0; }
      void main() { ivec2 p = HERE; float v = T(A, p).x; o = vec4(v, 0., 0., 0.); if (v != 1e6) return; int b[8]; b[0] = on(p + ivec2(0, -1)); b[1] = on(p + ivec2(1, -1)); b[2] = on(p + ivec2(1, 0)); b[3] = on(p + ivec2(1, 1)); b[4] = on(p + ivec2(0, 1)); b[5] = on(p + ivec2(-1, 1)); b[6] = on(p + ivec2(-1, 0)); b[7] = on(p + ivec2(-1, -1));
        int count = 0, turns = 0; for (int i = 0; i < 8; i++) { count += b[i]; turns += (1 - b[i]) * b[(i + 1) & 7]; } bool free = K.y == 0. ? b[0] * b[2] * b[4] == 0 && b[2] * b[4] * b[6] == 0 : b[0] * b[2] * b[6] == 0 && b[0] * b[4] * b[6] == 0; if (count >= 2 && count <= 6 && turns == 1 && free) o.x = K.x; }`,
    most: `void main() { ivec2 a = HERE * 8; float m = 0.; for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) { ivec2 p = a + ivec2(x, y); if (p.x < from.x && p.y < from.y) { float v = T(A, p).x; if (v < 1e6) m = max(m, v); } } o = vec4(m, 0., 0., 0.); }`,
    copy: `void main() { o = T(A, HERE); }`,
    oil: `void main() { steep = P[4] * .01; vec4 c = T(A, HERE); done(P[4] > 0. ? lit(c, 1. + (relief(B, 315., false, 0) - 1.) * .8) : c); }`,
    thinShow: `void main() { o = floor(T(A, HERE).x > K.x ? C[3] : C[4]) / 255.; }`,
  };

  // ---- brush strokes: many small rectangles, each on top of the ones before -------------------------------------
  // A: the paint below this layer, B: the colours to reach, D: the direction of the shapes, E: the order.
  // K: columns, distance between two strokes, how wrong a place must be, size of the brush; L.x: the layer
  const STROKE = {
    corner: `uint s; uint next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; } float lot() { return unit(next()); }
      flat out vec4 pen, way[14]; flat out vec3 kind; flat out uint id;
      void main() {
        int i = int(T(E, ivec2(gl_InstanceID & 1023, gl_InstanceID >> 10)).x), cols = int(K.x), n = 1; float big = K.w, vary = P[3] * .01, turn = P[6] * PI / 180.; gl_Position = vec4(2., 2., 2., 1.);
        s = hash(int(hash(int(P[7]) + int(L.x), i, 3)), 17, 71) | 1u; vec2 q, e = vec2(full); q.x = (float(i % cols) + lot()) * K.y; q.y = (float(i / cols) + lot()) * K.y;
        vec4 aim = look(B, q); vec3 off = abs(aim.rgb - look(A, q).rgb); if (off.r + off.g + off.b < K.z) return;
        float shade = (lot() - .5) * vary * 60.; vec3 hue; hue.r = lot(); hue.g = lot(); hue.b = lot(); pen = vec4(clamp(aim.rgb + shade + (hue - .5) * vary * 30., 0., aim.a), aim.a);
        float wide = big * .5 * (.8 + .4 * lot()), hop = big * .7; int most = 1 + int(P[1] * .01 * 9. * (.6 + .8 * lot())); vec2 pts[28], old = vec2(0.), lo = q, hi = q; for (int k = 0; k < 28; k++) pts[k] = q;
        for (int k = 0; k < most; k++) { vec4 g = look(D, q * .25); float a = angle(g.z - g.w, g.x - g.y) * .5 + PI * .5 + turn; vec2 d = vec2(cos(a), sin(a)); if (k == 0) { if ((next() & 1u) == 0u) d = -d; } else if (dot(old, d) < 0.) d = -d;
          q += d * hop; if (q.x < -big || q.y < -big || q.x > e.x + big || q.y > e.y + big) break; vec3 c = abs(look(B, q).rgb - aim.rgb); if (n > 2 && c.r + c.g + c.b > 70.) break; old = d; pts[n++] = q; lo = min(lo, q); hi = max(hi, q); }
        id = next(); kind = vec3(wide, hop, n); for (int k = 0; k < 14; k++) way[k] = vec4(pts[k * 2], pts[k * 2 + 1]);
        lo = max(trunc(lo - wide - 1.), 0.); hi = min(trunc(hi + wide + 1.), e - 1.) + 1.; gl_Position = vec4(vec2((gl_VertexID & 1) == 0 ? lo.x : hi.x, gl_VertexID < 2 ? lo.y : hi.y) / e * 2. - 1., 0., 1.); }`,
    pixel: `flat in vec4 pen, way[14]; flat in vec3 kind; flat in uint id; float hair(int k) { return unit(hash(int(id), k, 5)); }
      void main() { vec2 f = floor(gl_FragCoord.xy), a = way[0].xy; float wide = kind.x, hop = kind.y, near = 1e30, along = 0., side = 0., bristle = P[5] * .01; int n = int(kind.z);
        for (int k = 1; k < n; k++) { vec2 b = (k & 1) == 1 ? way[k >> 1].zw : way[k >> 1].xy, d = (b - a) / hop, e = f - a; float t = clamp(dot(e, d), 0., hop); vec2 g = e - d * t; float l = dot(g, g); if (l < near) { near = l; along = float(k - 1) * hop + t; side = g.y * d.x - g.x * d.y; } a = b; }
        if (near >= (wide + .5) * (wide + .5)) discard;
        float d = sqrt(near), across = (side / wide + 1.) * 8.; int k = min(int(max(across, 0.)), 16); float h = hair(k); h += (hair(k + 1) - h) * clamp(across - float(k), 0., 1.);
        float dry = 1. - ramp(.55, 1.05, along / (float(n - 1) * hop + wide) + h * .35 * bristle) * min(bristle, 1.), cover = clamp(wide + .5 - d, 0., 1.) * dry, r = d / wide; if (cover <= 0.) discard;
        o = vec4(lit(pen, 1. + (h - .5) * .22 * bristle).rgb * cover, cover); r *= r; o2 = vec4((.5 + h * bristle * .8 + r * r * .5) * sqrt(K.w) * .5 * cover, 0., 0., .65 * cover); }`,
  };
  // ---- the same random numbers as in tools.rs, for what is drawn by lot before the shaders start ----
  const mix32 = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  const hash = (seed, x, y) => mix32((mix32(mix32(Math.imul(seed, 0x9E3779B1) ^ 0x5bd1e995) ^ Math.imul(x, 0x27d4eb2f)) + Math.imul(y, 0x165667b1)) | 0);
  const fr = Math.fround;
  function lots(seed) {
    let s = (hash(seed, 17, 71) | 1) >>> 0;
    const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
    return { unit: () => (next() >>> 8) / 16777216, below: (n) => Math.floor(next() * Math.max(n, 1) / 4294967296) };
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), fit = (w, s) => Math.max(1, Math.round(w / s));

  // ---- one recipe for each block: [pictures it needs, pictures it can take, 1 when it makes its own size, passes] ----
  // g.pass(shader, inputs, { w, h, n, K, L }) draws into a new picture with n numbers per pixel, or into the result
  // when n is missing. A recipe that returns false before it draws leaves the work to the processor.
  const RATES = [[0.0367, 0.0649], [0.0545, 0.062], [0.029, 0.057], [0.039, 0.058], [0.046, 0.0632], [0.018, 0.051], [0.014, 0.054]];
  const ranks = [];
  const R = {
    gfx_clouds: [0, 0, 1, (g) => g.pass('clouds')],
    gfx_marble: [0, 0, 1, (g) => { const s = Math.max(g.P[2], 8) > 60 ? 4 : 1; g.pass('marble', [g.pass('folds', [], { ...g.grid(s), n: 2, K: [s] })], { K: [s] }); }],
    gfx_wood: [0, 0, 1, (g) => {
      const { P, w, h } = g, boards = clamp(P[2], 1, 40), [across, along] = P[3] === 1 ? [h, w] : [w, h], board = fr(across / boards), k = fr(1 / 160), t = new Float32Array(62 * boards * 4);
      for (let b = 0; b < boards; b++) {
        const r = lots((Math.imul(P[11], 131) + b) | 0), n = Math.min(60, Math.trunc(along * k * board * k * P[6] * 0.01 * 0.9 + r.unit())), at = b * 62 * 4;
        for (let i = 0; i < n; i++) { const x = r.unit() * board * k, y = r.unit() * along * k; t.set([x, y, 0.035 + 0.075 * r.unit() * r.unit(), 0], at + 8 + i * 4); }
        const middle = (r.unit() * 1.4 - 0.2) * board * k, depth = 0.15 + r.unit() * 0.7, slope = (r.unit() - 0.5) * 0.12, shift = r.unit() * 90; t.set([middle, depth, slope, shift, r.unit(), n], at);
      }
      g.pass('wood', [g.numbers(62, boards, 4, t)], { K: [board] });
    }],
    gfx_cells: [0, 0, 1, (g) => g.pass('cells', g.P[4] === 1 ? [g.pass('cells', [], { n: 1, K: [1] })] : [])],
    gfx_cracks: [0, 1, 1, (g) => { const cut = g.pass('cracksCut', [g.pass('cracksField', [], { ...g.grid(2), n: 4 })], { n: 2 }); g.pass('cracks', g.in[0] ? [cut, g.load()] : [cut], { K: [g.in[0] ? 1 : 0] }); }],
    gfx_brick: [0, 0, 1, (g) => {
      const { P, w, h } = g, step = [2, 3, 1, 2][P[5]], cols = fit(w, Math.max(P[2], 4)), rows = Math.max(1, Math.round(h / Math.max(P[3], 3) / step)) * step, bh = h / rows, cell = Math.max(bh, 4) * 0.7, K = [w / cols, bh, cols, rows], L = [fit(w, cell), fit(h, cell), 1];
      const z = g.pass('brick', [], { n: 1, K, L }); g.pass('brick', [z], { K, L: [L[0], L[1], 0] });
    }],
    gfx_crumple: [0, 1, 1, (g) => {
      const size = Math.max(g.P[3], 10), z = g.P[2] === 1 ? g.pass('crumpleFolds', [], { n: 2 }) : g.pass('crumpleFacets', [1, 0.45, 0.2].map((k) => g.pass('crumpleBend', [], { ...g.grid(4), n: 2, K: [2 / (size * k)] })), { n: 2 });
      g.pass('crumple', g.in[0] ? [z, g.load()] : [z], { K: [g.in[0] ? 1 : 0] });
    }],
    gfx_reaction: [0, 1, 1, (g) => {
      const { P, w, h } = g, scale = clamp(P[2], 1, 16), gw = clamp(Math.trunc(w / scale), 4, 2048), gh = clamp(Math.trunc(h / scale), 4, 2048), steps = clamp(P[6], 0, 20000);
      const most = Math.floor(400e6 / (gw * gh)); // the same limit as in the Rust block, or the two would show different moments
      if (steps > most) g.warn = `Reaction stopped at time ${most}. A larger Scale gets further.`;
      const [f, k] = RATES[Math.min(P[3], 6)], K = [f + P[4] * 0.0001, k + P[5] * 0.00005], r = lots(P[11]), t = new Float32Array(gw * gh * 2);
      if (K[0] < 0.0285 || K[1] < 0.0555) return false; // these never come to rest, so the smallest rounding grows into another picture
      for (let i = 0; i < t.length; i += 2) t[i] = 1;
      if (g.in[0]) {
        const d = g.in[0].data();
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const p = (Math.min(Math.trunc((y + 0.5) * h / gh), h - 1) * w + Math.min(Math.trunc((x + 0.5) * w / gw), w - 1)) * 4; if (fr(d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) > 127.5) { const i = (y * gw + x) * 2; t[i] = 0.5; t[i + 1] = 0.2 + 0.1 * r.unit(); } }
      } else for (let n = clamp(P[7], 1, 2000); n > 0; n--) { const sx = r.below(gw), sy = r.below(gh); for (let y = 0; y < Math.min(5, gh); y++) for (let x = 0; x < Math.min(5, gw); x++) { const i = ((sy + y) % gh * gw + (sx + x) % gw) * 2; t[i] = 0.5; t[i + 1] = 0.25 + 0.1 * r.unit(); } }
      g.pass('reactionShow', [g.repeat('reaction', g.numbers(gw, gh, 2, t), Math.min(steps, most), { K })]);
    }],
    gfx_fire: [0, 1, 1, (g) => {
      const { P, w, h } = g, steps = clamp(P[2], 0, 1000), cell = clamp(P[7], 1, 32), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), wind = P[5] * 0.01, part = [Math.floor(wind), wind - Math.floor(wind)], ground = g.in[0] ? 0 : 1;
      if (steps < 1) return false;
      const fuel = ground ? null : g.pass('fireFuel', [g.raw(0)], { w: gw, h: gh, n: 1, K: [cell] }), cool = g.pass('fireCool', [], { w: gw, h: gh + steps, n: 1, K: [Math.min(gw, gh) * (0.015 + P[6] * 0.0016), P[4] * 0.05 / Math.min(gh, gw * 2)] });
      g.pass('fireShow', [g.repeat('fire', g.numbers(gw, gh, 1, new Float32Array(gw * gh)), steps, { more: fuel ? [cool, fuel] : [cool], K: (n) => [...part, n, ground] })], { K: [cell] });
    }],
    gfx_watercolor: [1, 1, 0, (g) => {
      const wash = Math.max(g.P[0], 0.5), K = [1 / (wash * 7 + 12)], bend = g.pass('waterBend', [], { ...g.grid(3), n: 4, K }), moved = g.pass('waterMove', [g.load(), bend], { n: 4 });
      const flat = g.pass('patches', [g.soften(moved, wash * 0.5), g.soften(g.pass('squares', [moved], { n: 1 }), wash * 0.5)], { n: 4, K: [wash] }), dense = g.pass('waterShade', [flat], { n: 1 });
      g.pass('water', [flat, dense, g.soften(dense, 2 + wash * 0.35), g.pass('waterGrain', [], { n: 1 }), bend], { K });
    }],
    gfx_halftone: [1, 1, 0, (g) => {
      const s = clamp(g.P[2], 0, 3), t = fr(2 * Math.PI);
      if (!ranks[s]) {
        const all = new Float32Array(4096), at = (i) => fr(i / 64 + fr(0.0078)), c = (v) => fr(Math.cos(fr(v * t)));
        for (let i = 0; i < 4096; i++) { const u = at(i % 64), v = at(i >> 6), a = Math.abs(fr(u - 0.5)), b = Math.abs(fr(v - 0.5)); all[i] = s === 0 ? 0.5 + fr(0.25 * fr(c(u) + c(v))) : s === 1 ? 0.5 + fr(0.5 * c(v)) : s === 2 ? fr(1 - a) - b : 1 - 2 * Math.max(a, b); }
        ranks[s] = Float32Array.from({ length: 257 }, (_, k) => 1 - all.reduce((n, v) => n + (v < k / 256), 0) / 4096);
      }
      g.pass('halftone', [g.soften(g.load(), Math.max(g.P[0], 2) * 0.22), g.numbers(257, 1, 1, ranks[s])]);
    }],
    gfx_flow: [0, 1, 1, (g) => {
      const { P } = g, px = g.in[0] ? g.load() : null, along = px && P[2] === 1, length = clamp(P[4], 0, 200), hop = clamp(length / 24, 1, 3.5), grid = g.grid(4); let edges = null;
      if (along) edges = g.soften(g.pass('shapes', [g.soften(g.pass('tones', [px], { n: 1 }), 1.5)], { w: Math.floor(g.w / 4) + 1, h: Math.floor(g.h / 4) + 1, n: 4 }), Math.max(P[3], 8) * 0.05);
      const way = g.pass('flowWay', [g.pass('flowTurn', edges ? [edges] : [], { ...grid, n: 2, K: [along ? 1 : 0] })], { n: 4, K: [fr(1 / Math.max(P[5], 1))] });
      g.pass('flow', px ? [way, px] : [way], { K: [hop, Math.ceil(fr(fr(length * 0.5) / fr(hop))), px ? 1 : 0] });
    }],
    gfx_blurmap: [2, 2, 0, (g) => {
      const S = [0, 0.06, 0.15, 0.32, 0.6, 1], px = g.load(), map = g.pass('guide', [g.raw(1)], { w: g.in[1].w, h: g.in[1].h, n: 1 }); let sum = null;
      S.forEach((s, i) => { const soft = g.soften(px, g.P[0] * s), next = g.pass('blurmap', [sum || px, soft, map], { n: 4, K: [s, i ? S[i - 1] : -1, i < 5 ? S[i + 1] : -1, sum ? 1 : 0] }); if (soft !== px) g.free(soft); if (sum) g.free(sum); sum = next; });
      g.pass('finish', [sum]);
    }],
    gfx_crt: [1, 1, 0, (g) => { const b = g.pass('beam', [g.raw(0)], { n: 4 }); g.pass('crt', [g.soften(b, 0.6), g.soften(b, g.w * 0.018)]); }],
    gfx_droste: [1, 1, 0, (g) => g.pass('droste', [g.load()])],
    gfx_vignette: [1, 1, 0, (g) => g.pass('vignette', [g.raw(0)])],
    gfx_neon: [1, 2, 0, (g) => {
      const { P, w, h } = g, width = Math.max(P[2], 0.5), shape = g.pass('neonShape', [g.raw(0)], { n: 1 }), size = Math.min(w, h) * 0.01 * P[6] * 0.01, K = [0, 1]; let near = g.pass('neonSeed', [shape], { n: 4 }), sum = null;
      for (let k = 2 ** Math.ceil(Math.log2(Math.max(w, h)) - 1); k >= 1; k /= 2) { const t = g.pass('neonJump', [near], { n: 4, K: [k] }); g.free(near); near = t; }
      for (const k of [2, 1]) { const t = g.pass('neonJump', [near], { n: 4, K: [k] }); g.free(near); near = t; } // two more rounds find what the jumps missed
      const all = [near, shape, P[7] === 1 ? g.soften(g.pass('neonInside', [g.load(), shape], { n: 4 }), width * 1.5 + 2) : shape], tube = g.pass('neonTube', all, { n: 4, K }), core = g.pass('neonTube', all, { n: 1, K: [1, 1] });
      for (const [r, k] of [[width * 0.8 + 1, 0.9], [size * 2.2 + width, 1.5], [size * 9 + width, 3.2]]) { const b = g.soften(tube, r), t = g.pass('add', [sum || b, b], { n: 4, K: [k * P[5] * 0.01, sum ? 1 : 0] }); g.free(b); if (sum) g.free(sum); sum = t; }
      g.pass('neon', g.in[1] ? [sum, tube, core, g.load(1)] : [sum, tube, core], { K: [g.in[1] ? 1 : 0] });
    }],
    gfx_tilt: [1, 1, 0, (g) => g.pass('tilt', [g.load()])],
    gfx_pencil: [1, 1, 0, (g) => { const px = g.load(), l = g.pass('tones', [px], { n: 1 }), r = Math.max(g.P[1], 0.5), t = [g.soften(l, r * 0.35), g.soften(l, r * 1.3), g.soften(l, 2.5)]; if (g.P[6] === 1) t.push(g.soften(px, 3)); g.pass('pencil', t); }],
    gfx_bloom: [1, 1, 0, (g) => {
      const { P } = g, px = g.load(), bright = g.pass('bloomPick', [px], { n: 4, K: g.F.slice(20, 23) }); let sum = null;
      const add = (t, k) => { const next = g.pass('add', [sum || t, t], { n: 4, K: [k, sum ? 1 : 0] }); if (t !== bright) g.free(t); if (sum) g.free(sum); sum = next; };
      for (const [r, k] of [[0.25, 0.9], [0.7, 0.7], [2, 0.9]]) add(g.soften(bright, Math.max(P[1], 0) * r), k);
      if (P[3] !== 0 && P[4] > 0) {
        const keep = Math.exp(-3 / P[4]);
        for (const [dx, dy] of [[], [[1, 0]], [[1, 1], [1, -1]], [[1, 0], [0, 1]]][P[3]]) for (const s of [1, -1]) {
          let run = bright;
          for (let n = 1, k = keep; k > 1e-5 && n < Math.max(g.w, g.h); n *= 2, k *= k) { const t = g.pass('streak', [run], { n: 4, K: [dx * s * n, dy * s * n, k] }); if (run !== bright) g.free(run); run = t; }
          add(run, (1 - keep) * 2);
        }
      }
      g.pass('bloom', [px, sum]);
    }],
    gfx_globe: [1, 1, 1, (g) => g.pass('globe', [g.load()])],
    gfx_shadowlight: [1, 1, 0, (g) => g.pass('relight', [g.raw(0), g.around(Math.max(g.P[3], 1))], { K: [1] })],
    gfx_clarity: [1, 1, 0, (g) => g.pass('relight', [g.raw(0), g.around(Math.max(g.P[1], 1)), g.around(1.5)])],
    gfx_motionblur: [1, 1, 0, (g) => {
      const { P } = g, length = P[1], turn = P[0] * Math.PI / 180, fade = P[3] * 0.04, sign = P[2] === 2 ? 1 : -1; let rounds = 1, px;
      if (length < 0.5 && P[4] === 100) return false;
      while (4 ** rounds < length) rounds++;
      const step = length / 4 ** rounds; px = g.load();
      for (let r = 0; r < rounds; r++) { const gap = step * 4 ** r, t = g.pass('motion', [px], { n: 4, K: [r === 0 && P[2] === 0 ? step * (4 ** rounds - 1) * -0.5 * sign : 0, gap * sign, Math.cos(turn), Math.sin(turn)], L: [P[2] === 0 ? 0 : fade * gap / Math.max(length, 0.5)] }); g.free(px); px = t; }
      g.pass('motionEnd', [px]);
    }],
    gfx_oil: [1, 1, 0, (g) => {
      if (!g.mixes || !g.opaque()) return false;
      const { P, w, h } = g, brush = Math.max(P[0], 2), detail = P[2] * 0.01, px = g.load(), z = g.numbers(w, h, 1, new Float32Array(w * h)), r = lots(P[7]);
      const shapes = g.soften(g.pass('shapes', [g.soften(g.pass('tones', [px], { n: 1 }), 1.5)], { w: Math.floor(w / 4) + 1, h: Math.floor(h / 4) + 1, n: 4 }), brush * 1.5 * 0.25); let paint = g.soften(px, brush);
      for (let n = 0; n < 1 + clamp(Math.ceil(fr(fr(P[2] * fr(0.01)) * 3)), 0, 3); n++) {
        const size = Math.max(brush * 0.5 ** n, 1.2); if (n > 0 && size < 1.3) break;
        const step = fr(Math.max(size * 0.85, 2)), cols = Math.trunc(fr(w / step)) + 1, count = cols * (Math.trunc(fr(h / step)) + 1), tall = Math.ceil(count / 1024), order = new Float32Array(tall * 1024), aim = g.soften(px, size * 0.45);
        for (let i = 0; i < count; i++) order[i] = i;
        for (let i = count - 1; i > 0; i--) { const j = r.below(i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }
        const next = g.pass('copy', [paint], { n: 4 });
        g.strokes([next, z], [paint, aim, shapes, g.numbers(1024, tall, 1, order)], count, { K: [cols, step, n === 0 ? -1 : 34 * (1.15 - detail) + 6, size], L: [n] });
        g.free(paint); if (aim !== px) g.free(aim); paint = next;
      }
      g.pass('oil', [paint, z]);
    }],
    gfx_thinning: [1, 1, 0, (g) => {
      let t = g.pass('thinStart', [g.raw(0)], { n: 1 }), round = 0, last = 0;
      do { // sixteen rounds at a time, then a look at the last round in which a pixel went
        t = g.repeat('thin', t, 32, { K: (n) => [round + (n >> 1) + 1, n & 1] }); round += 16;
        let m = t, w = g.w, h = g.h; while (w > 1 || h > 1) { w = Math.ceil(w / 8); h = Math.ceil(h / 8); const s = g.pass('most', [m], { w, h, n: 1 }); if (m !== t) g.free(m); m = s; }
        last = g.value(m);
      } while (last === round);
      g.pass('thinShow', [t], { K: [Math.ceil(fr(fr(g.P[2] * fr(0.01)) * (last + 1)))] });
    }],
  };
  return { LIB, LIT, STROKE, G, R };
})();
