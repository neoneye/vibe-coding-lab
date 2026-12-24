// Tanks, siege engines, a piano and a duck as small solid models for paint.js:
// the meshes, and the lists of parts that make up one of them at this moment.
// Units are game px, x to the right, y up, z towards the viewer; the origin is
// where the game says a tank is, 6 px above the ground.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // ------------------------------------------------------------- matrices, columns first

    function mul(a, b) {
        var o = new Float32Array(16);
        for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        return o;
    }
    function move(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z || 0, 1]); }
    function size(x, y, z) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); }
    function turnX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
    function turnY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
    function turnZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    function chain() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }

    // ------------------------------------------------------------- meshes: flat lists of position and normal

    function tri(out, a, b, c, na, nb, nc) {
        if (!na) {
            var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            var n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1;
            na = nb = nc = [n[0] / l, n[1] / l, n[2] / l];
        }
        out.push(a[0], a[1], a[2], na[0], na[1], na[2], b[0], b[1], b[2], nb[0], nb[1], nb[2], c[0], c[1], c[2], nc[0], nc[1], nc[2]);
    }
    function quad(out, a, b, c, d, n) { tri(out, a, b, c, n && n[0], n && n[1], n && n[2]); tri(out, a, c, d, n && n[0], n && n[2], n && n[3]); }

    // A side view (counter-clockwise) given a depth, with the edges broken.
    function extrude(poly, depth, bevel) {
        var out = [], n = poly.length, cx = 0, cy = 0, inner = [], i;
        poly.forEach(function (p) { cx += p[0] / n; cy += p[1] / n; });
        for (i = 0; i < n; i++) {
            var p = poly[(i + n - 1) % n], q = poly[i], r = poly[(i + 1) % n];
            var a = unit(q[1] - p[1], p[0] - q[0]), b = unit(r[1] - q[1], q[0] - r[0]), m = unit(a[0] + b[0], a[1] + b[1]);
            var k = bevel / Math.max(0.45, m[0] * a[0] + m[1] * a[1]);
            inner.push([q[0] - m[0] * k, q[1] - m[1] * k]);
        }
        var z = depth / 2, rings = [[inner, z], [poly, z - bevel], [poly, -z + bevel], [inner, -z]];
        for (i = 0; i < n; i++) {
            var j = (i + 1) % n;
            for (var s = 0; s < 3; s++) {
                var u = rings[s], v = rings[s + 1];
                quad(out, [u[0][i][0], u[0][i][1], u[1]], [v[0][i][0], v[0][i][1], v[1]], [v[0][j][0], v[0][j][1], v[1]], [u[0][j][0], u[0][j][1], u[1]]);
            }
            tri(out, [cx, cy, z], [inner[i][0], inner[i][1], z], [inner[j][0], inner[j][1], z]);
            tri(out, [cx, cy, -z], [inner[j][0], inner[j][1], -z], [inner[i][0], inner[i][1], -z]);
        }
        return out;
    }
    function unit(x, y) { var l = Math.hypot(x, y) || 1; return [x / l, y / l]; }

    // Turned round the x axis: profile [[x, radius], ...] from left to right.
    function lathe(profile, sides, smooth) {
        var out = [];
        var norm = profile.map(function (p, i) {
            var a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)];
            return unit(-(b[1] - a[1]), b[0] - a[0]);
        });
        for (var i = 0; i < profile.length - 1; i++) {
            var p = profile[i], q = profile[i + 1], flat = unit(-(q[1] - p[1]), q[0] - p[0]);
            for (var k = 0; k < sides; k++) {
                var a = k / sides * 2 * Math.PI, b = (k + 1) / sides * 2 * Math.PI;
                var at = function (pt, ang) { return [pt[0], Math.cos(ang) * pt[1], Math.sin(ang) * pt[1]]; };
                var nn = function (m, ang) { return [m[0], Math.cos(ang) * m[1], Math.sin(ang) * m[1]]; };
                var n0 = smooth ? norm[i] : flat, n1 = smooth ? norm[i + 1] : flat;
                quad(out, at(p, a), at(q, a), at(q, b), at(p, b), [nn(n0, a), nn(n1, a), nn(n1, b), nn(n0, b)]);
            }
        }
        return out;
    }
    function joined(list) { // [[mesh, matrix], ...]
        var out = [];
        list.forEach(function (e) {
            var s = e[0], m = e[1];
            for (var i = 0; i < s.length; i += 6) {
                var x = s[i], y = s[i + 1], z = s[i + 2], a = s[i + 3], b = s[i + 4], c = s[i + 5];
                out.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14],
                    m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c);
            }
        });
        return out;
    }
    function rect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
    function ballProfile(n) { var p = []; for (var i = 0; i <= n; i++) { var a = Math.PI * i / n; p.push([-Math.cos(a), Math.max(0.001, Math.sin(a))]); } return p; }

    function wheelMesh(r, spokes) {
        var rim = [[-0.9, r - 1.5], [-0.9, r - 0.3], [-0.5, r], [0.5, r], [0.9, r - 0.3], [0.9, r - 1.5], [-0.9, r - 1.5]], parts = [[lathe(rim, 22, false), move(0, 0, 0)]];
        parts.push([lathe([[-1.5, 0.01], [-1.5, 1.2], [1.5, 1.2], [1.5, 0.01]], 10, false), move(0, 0, 0)]);
        for (var i = 0; i < spokes; i++) parts.push([extrude(rect(0.8, -0.45, r - 1, 0.45), 0.9, 0.15), chain(turnX(i / spokes * 2 * Math.PI), turnY(0), turnZ(Math.PI / 2))]);
        return joined(parts);
    }

    function trackShape() {
        var p = [], i, a;
        for (i = 0; i <= 5; i++) { a = -Math.PI / 2 + i / 5 * Math.PI * 0.86; p.push([15.2 + Math.cos(a) * 3.6 + (i > 1 ? 0.6 : 0), -2.4 + Math.sin(a) * 3.6]); }
        for (i = 0; i <= 5; i++) { a = Math.PI * 0.64 + i / 5 * Math.PI * 0.86; p.push([-15.2 + Math.cos(a) * 3.6 - (i < 4 ? 0.6 : 0), -2.4 + Math.sin(a) * 3.6]); }
        return p;
    }

    function pianoTop() {
        var p = [[-21, -13], [21, -13]].map(function (q) { return [q[0], q[1]]; });
        p.push([21, -3], [18.5, 2], [13, 4], [7, 6], [3, 10], [0, 15], [-6, 18], [-13, 18], [-19, 15], [-21, 10]);
        return p;
    }

    // built when first needed
    var MAKE = {
        box: function () { return extrude(rect(-0.5, -0.5, 0.5, 0.5), 1, 0.09); },
        ball: function () { return lathe(ballProfile(14), 22, true); },
        lid2: function () { var p = [], i; for (i = 0; i <= 8; i++) { var a = Math.PI / 2 * i / 8; p.push([Math.sin(a), Math.max(0.001, Math.cos(a))]); } p.push([0.98, 0.001]); return lathe([[0, 0.9]].concat(p), 20, true); },
        tooth: function () { return extrude([[-0.5, 0.5], [0, -0.5], [0.5, 0.5]], 0.5, 0.06); },
        gum: function () { return extrude([[-8, 1.6], [-7.2, -1.2], [2, -2.2], [7.4, -1], [8.6, 2.2], [2, 1.2]], 0.8, 0.2); },
        rod: function () { return lathe([[-0.5, 0.01], [-0.5, 0.92], [-0.46, 1], [0.46, 1], [0.5, 0.92], [0.5, 0.01]], 14, false); },
        track: function () { return extrude(trackShape(), 7, 0.7); },
        roadwheel: function () { return lathe([[-0.8, 0.01], [-0.8, 2.6], [0.5, 2.6], [0.8, 2.2], [0.8, 1.5], [0.3, 1.3], [0.9, 0.8], [0.9, 0.01]], 16, false); },
        hull: function () { return extrude([[-16.5, -2], [16, -2], [18.6, 1.4], [13, 4.6], [-15.5, 4.6], [-18.2, 2.2]], 15, 0.8); },
        skirt: function () { return extrude([[-18.6, 0.2], [18.2, 0.2], [19.6, 2], [16.8, 4.6], [-17.6, 4.6], [-19.4, 3]], 1.4, 0.35); },
        deck: function () { return extrude([[-19, 3.4], [18.4, 3.4], [17, 4.7], [-17.8, 4.7]], 23, 0.4); },
        turret: function () { return extrude([[-9.4, 0], [8.2, 0], [10.4, 2.4], [6.6, 6.2], [-6.4, 6.6], [-11.4, 4.2]], 14, 1.2); },
        barrel: function () { return lathe([[0, 0.01], [0, 2.3], [4.6, 2.2], [5, 1.5], [12, 1.35], [12.2, 1.9], [15, 1.85], [15.2, 1.25], [20.2, 1.1], [20.4, 1.95], [23.6, 1.95], [23.8, 1.5], [23.8, 0.7], [21, 0.01]], 14, false); },
        cannon: function () { return lathe([[-10.6, 0.01], [-10.4, 1.7], [-9.4, 2.1], [-8.4, 1.5], [-8, 4.6], [-6.4, 4.7], [-6, 4.1], [3, 3.7], [3.4, 4.2], [4.6, 4.2], [5, 3.4], [11, 3.1], [11.4, 3.6], [12.4, 3.6], [12.8, 3], [18.6, 2.8], [19.2, 3.9], [21, 3.9], [21.4, 3.2], [21.4, 2], [14, 0.01]], 18, false); },
        wheel: function () { return wheelMesh(8.8, 10); },
        cart: function () { return wheelMesh(4.4, 6); },
        keg: function () { return lathe([[-6.4, 0.01], [-6.4, 4.1], [-6.9, 4.6], [-4, 5.6], [0, 6], [4, 5.6], [6.9, 4.6], [6.4, 4.1], [6.4, 0.01]], 16, true); },
        hoop: function () { return lathe([[-0.8, 5.2], [-0.8, 5.95], [0.8, 5.95], [0.8, 5.2]], 16, false); },
        pot: function () { return lathe([[-5, 0.01], [-4.6, 2.4], [-2, 4.6], [1.4, 4.4], [3.4, 2.2], [4.6, 1.8], [5.6, 2.4], [5.6, 1.4], [4, 0.01]], 16, true); },
        drill: function () { var p = [[-6, 0.01], [-6, 6.8]]; for (var i = 0; i <= 9; i++) { var u = i / 9; p.push([-5 + 18 * u, 6.9 * (1 - u) + 0.1]); if (i < 9) p.push([-5 + 18 * (u + 0.055), 5.6 * (1 - u)]); } return lathe(p, 16, false); },
        piano: function () { return extrude(pianoTop().map(function (p) { return [p[0], p[1]]; }), 7, 0.6); },
        lid: function () { return extrude(pianoTop().map(function (p) { return [p[0], p[1]]; }), 1, 0.3); },
        plate: function () { return extrude(pianoTop().map(function (p) { return [p[0] * 0.9, 2.2 + (p[1] - 2.2) * 0.84 + 1.2]; }), 1, 0.2); }
    };

    // ------------------------------------------------------------- parts

    function linear(hex) {
        var n = parseInt(hex.slice(1), 16);
        return [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.pow(v / 255, 2.2); });
    }
    var PAINT = 1, TRACK = 2, WOOD = 3, STONE = 4, KEYS = 5;
    var C = {
        steel: [0.11, 0.115, 0.12], dark: [0.028, 0.028, 0.03], gun: [0.16, 0.165, 0.17], wood: [0.33, 0.16, 0.06], wood2: [0.17, 0.08, 0.03], bronze: [0.62, 0.34, 0.09], iron: [0.09, 0.09, 0.10],
        rope: [0.55, 0.45, 0.26], stone: [0.32, 0.30, 0.27], black: [0.008, 0.008, 0.010], gold: [0.85, 0.52, 0.12], clay: [0.45, 0.13, 0.05], yellow: [1.0, 0.62, 0.015], beak: [0.95, 0.22, 0.01], red: [0.5, 0.05, 0.02], bright: [0.62, 0.64, 0.66], white: [0.8, 0.8, 0.78]
    };

    // An assembly: a list of {mesh, m, color, mat: [pattern, metal, rough, glow], size, band}
    function Kit(base) { this.parts = []; this.base = base; }
    Kit.prototype.add = function (mesh, m, color, mat, extra) {
        this.parts.push(Object.assign({ mesh: mesh, m: mul(this.base, m), color: color, mat: mat || [0, 0, 0.7, 0], size: [1, 1, 1] }, extra));
        return this;
    };
    Kit.prototype.beam = function (x0, y0, x1, y1, w, z, d, color, mat) {
        var len = Math.hypot(x1 - x0, y1 - y0);
        return this.add('box', chain(move((x0 + x1) / 2, (y0 + y1) / 2, z || 0), turnZ(Math.atan2(y1 - y0, x1 - x0)), size(len, w, d || w)), color || C.wood, mat || [WOOD, 0, 0.8, 0]);
    };
    Kit.prototype.flag = function (x, y, z, w, h, bands) { return this.add('box', chain(move(x, y, z), size(w, h, 0.8)), C.white, [PAINT, 0, 0.7, 0], { size: [1, 1, 0], bands: bands }); };

    function bandsOf(country) {
        var s = (country.stripes || country.colors).map(linear);
        return { list: s, canton: country.canton ? linear(country.canton.color) : null };
    }

    var PITCH = 0.24;

    function facing(dir, yaw) { return dir > 0 ? -yaw : -(Math.PI - yaw); }

    // s: what paint.js remembers of this tank {turret: 0 right .. 1 left, dir, roll, tilt, kick, dead}
    function tank(t, s) {
        var view = mul(turnZ(s.tilt), turnX(PITCH));
        var hull = new Kit(mul(view, turnY(facing(s.dir, 0.42)))), bands = bandsOf(t.country);
        var shove = -s.recoil * 1.6;
        hull.base = mul(hull.base, move(shove, 0, 0));
        [-8.6, 8.6].forEach(function (z) { hull.add('track', move(0, 0, z), C.dark, [TRACK, 0.4, 0.7, 0], { shift: s.roll / 2.6 }); });
        for (var i = 0; i < 5; i++) hull.add('roadwheel', chain(move(-12.4 + i * 6.2, -2.7, 12.4), turnY(-Math.PI / 2)), C.steel, [0, 0.4, 0.6, 0]);
        hull.add('hull', move(0, 0, 0), C.gun, [0, 0.35, 0.6, 0]);
        hull.add('deck', move(0, 0, 0), C.gun, [0, 0.4, 0.6, 0]);
        hull.add('skirt', move(0, 0, 12), C.white, [PAINT, 0.12, 0.42, 0], { size: [38, 4.6, 2.4], bands: bands });
        hull.add('box', chain(move(17.6, 2.6, 6), size(1.4, 1.8, 2.4)), [1, 0.85, 0.5], [0, 0, 0.3, 1.3]);
        hull.add('rod', chain(move(-15, 6, -5), size(7, 1.6, 1.6)), C.iron, [0, 0.6, 0.5, 0]); // exhaust
        if (s.dead) return hull.parts;
        if (s.teeth) { // along the skirt, on the side one sees
            var tz = 13.0;
            hull.add('gum', move(9.6, 1.4, tz), [0.16, 0.008, 0.010], [0, 0, 0.35, 0]);
            for (i = 0; i < 7; i++) hull.add('tooth', chain(move(3.4 + i * 2.2, 2.2 + 0.12 * Math.abs(i - 3) * (i > 3 ? 1.6 : 0.4), tz + 0.5), size(2.1, 2.5, 1)), [0.86, 0.84, 0.74], [0, 0, 0.3, 0]);
            for (i = 0; i < 6; i++) hull.add('tooth', chain(move(4.6 + i * 2.1, -0.2 + 0.10 * i * (i > 3 ? 1 : 0), tz + 0.4), turnZ(Math.PI), size(1.7, 1.8, 1)), [0.80, 0.78, 0.68], [0, 0, 0.3, 0]);
        }
        var turn = new Kit(mul(view, turnY(-Math.PI * s.turret)));
        turret(turn, bands, t, s);
        return hull.parts.concat(turn.parts);
    }
    function turret(k, bands, t, s) {
        // the aim is against the horizon, the hull may lean
        var up = t ? (t.angle <= 90 ? t.angle : 180 - t.angle) * Math.PI / 180 - s.tilt * (1 - 2 * s.turret) : 0.1;
        k.add('turret', move(0, 4.6, 0), C.white, [PAINT, 0.12, 0.4, 0], { size: [20, 6.8, 3.3], bands: bands });
        k.add('rod', chain(move(-3, 11.2, 2.5), turnZ(Math.PI / 2), size(1.4, 2.9, 2.9)), C.gun, [0, 0.4, 0.5, 0]);
        k.add('rod', chain(move(-7.5, 17, -4), turnZ(Math.PI / 2 + 0.08), size(13, 0.24, 0.24)), C.dark, [0, 0.5, 0.5, 0]);
        k.add('barrel', chain(move(0, 7, 0), turnZ(up), move(3 - (s ? s.recoil : 0) * 5, 0, 0)), C.gun, [0, 0.65, 0.42, 0]);
        if (s && s.eyes) eyes(k, bands, s);
    }
    // Two eyes on the side one sees. e: {x, y} where they look on the picture, open, brow, small
    function eyes(k, bands, s) {
        var e = s.eyes, far = s.turret > 0.5 ? -1 : 1, paint = bands.list[0], r = 4.3, tremble = e.small > 0.6 ? Math.sin(e.x * 90) * 0.1 : 0;
        [-2.8, 5.7].forEach(function (x, i) {
            var base = chain(move(x, 12.6 + tremble, far * 5.6), turnY(far < 0 ? Math.PI : 0)), rr = r * (i ? 1 : 0.94);
            k.add('ball', chain(base, size(rr, rr, rr)), [0.90, 0.89, 0.84], [0, 0, 0.14, 0.04]);
            // the look is on the picture; from here the picture is upright, whichever way the turret points
            var lx = e.x * 0.60, ly = -e.y * 0.52 - 0.05, lz = Math.sqrt(Math.max(0.1, 1 - lx * lx - ly * ly)), p = 0.66 - 0.24 * e.small;
            k.add('ball', chain(base, move(lx * rr * 0.72, ly * rr * 0.72, lz * rr * 0.72), size(rr * p, rr * p, rr * 0.42)), C.black, [0, 0, 0.08, 0]);
            k.add('ball', chain(base, move(lx * rr * 0.8 + rr * 0.22, ly * rr * 0.8 + rr * 0.26, rr * 1.06), size(rr * 0.13, rr * 0.13, rr * 0.08)), C.white, [0, 0, 0.1, 0.4]);
            var shut = 1.5 - 2.15 * Math.max(0, Math.min(1.3, e.open)), tilt = e.brow * 0.34 * (i ? 1 : -1);
            // brows meet in the middle when it is cross
            k.add('lid2', chain(base, turnZ(tilt), turnX(shut), turnZ(Math.PI / 2), size(rr * 1.13, rr * 1.13, rr * 1.13)), paint, [0, 0.1, 0.4, 0]);
            k.add('lid2', chain(base, turnX(-Math.PI + 0.10 + 0.45 * Math.min(1, e.open)), turnZ(Math.PI / 2), size(rr * 1.1, rr * 1.1, rr * 1.1)), times(paint, 0.55), [0, 0.1, 0.5, 0]);
        });
    }
    function times(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

    // What a tank of an earlier round has become: the hull, and its turret beside it. o: {country, dir, a}
    function wreck(o) {
        var s = { dir: o.dir, roll: 0, tilt: 0.10 * (o.a - 0.5) * 2, recoil: 0, dead: true, turret: 0 };
        var k = new Kit(chain(move(o.dir * 13, 4 + 3 * o.a, 7), turnZ(o.dir * (2.5 + 0.7 * o.a)), turnX(PITCH), turnY(-0.5), move(0, -7, 0)));
        turret(k, bandsOf(o.country), null, null);
        return tank({ country: o.country }, s).concat(k.parts);
    }
    // the turret of a wreck, on its own way
    function loose(country, a) {
        var k = new Kit(chain(turnZ(a), turnX(PITCH), turnY(-0.5), move(0, -7, 0)));
        turret(k, bandsOf(country), null, null);
        return k.parts;
    }

    function pennant(k, x, y, d, bands) { k.beam(x, y - 6, x, y + 16, 1.2, -4, 1.2, C.wood2); k.flag(x - d * 6, y + 12, -4, 12, 7.5, bands); }
    function boulder(k, x, y, z, r, a) { k.add('ball', chain(move(x, y, z), turnZ(a || 0), size(r, r * 0.92, r)), C.stone, [STONE, 0, 0.95, 0]); }

    var MACHINES = {
        cannon: function (k, t, e, bands) {
            var back = s0(t.kick) * 5;
            pennant(k, -13, -1, 1, bands);
            [-3, 3].forEach(function (z) { k.beam(4, 2, -15, -6, 2.6, z, 2.4); });
            k.add('cannon', chain(move(0, 4, 0), turnZ(e.up), move(-back, 0, 0)), C.bronze, [0, 0.95, 0.3, 0]);
            [-6.4, 6.4].forEach(function (z) { k.add('wheel', chain(move(1, 2.6, z), turnY(Math.PI / 2), turnX(e.roll)), C.wood, [WOOD, 0, 0.7, 0]); });
        },
        catapult: function (k, t, e, bands) {
            var u = e.thrown, id = t.weapon().id;
            [-6, 6].forEach(function (z) { k.beam(-16, -2.4, 16, -2.4, 3.4, z, 2.6); k.beam(7, -2, 3, 13, 2.6, z, 2.2); k.beam(14, -2, 3, 12, 1.8, z, 1.6); });
            k.beam(3, 13, 3.02, 13.02, 3, 0, 15); k.beam(-15, -2.4, -14.98, -2.4, 3, 0, 14); k.beam(15, -2.4, 15.02, -2.4, 3, 0, 14);
            var a = 2.86 + (1.45 - 2.86) * u, px = -3, py = -1, ex = px + Math.cos(a) * 23, ey = py + Math.sin(a) * 23;
            k.beam(px, py, ex, ey, 2.6, 0, 2.6);
            k.add('rod', chain(move(px, py, 0), turnY(Math.PI / 2), size(10, 2.6, 2.6)), C.rope, [WOOD, 0, 0.9, 0]);
            k.add('ball', chain(move(ex, ey, 0), size(4.2, 2.2, 4.2)), C.wood2, [WOOD, 0, 0.8, 0]);
            if (!(t.kick > 0)) { if (id === 'greekFire') k.add('pot', chain(move(ex, ey + 5, 0), turnZ(1.57)), C.clay, [0, 0, 0.6, 0]); else if (id === 'powderKeg') keg(k, chain(move(ex, ey + 5, 0), size(0.85, 0.85, 0.85))); else boulder(k, ex, ey + 5, 0, 5.4, 0.4); }
            k.flag(4, 1.5, 7.8, 11, 6.5, bands);
            [-11, 11].forEach(function (x) { [-8.6, 8.6].forEach(function (z) { k.add('cart', chain(move(x, -2, z), turnY(Math.PI / 2), turnX(e.roll * 2)), C.wood2, [WOOD, 0, 0.7, 0]); }); });
        },
        trebuchet: function (k, t, e, bands) {
            var u = e.thrown;
            [-6, 6].forEach(function (z) { k.beam(-15, -5, 15, -5, 3, z, 2.6); k.beam(-10, -4, 0, 17, 2.6, z, 2.2); k.beam(10, -4, 0, 17, 2.6, z, 2.2); k.beam(-6, 3.6, 6, 3.6, 1.7, z, 1.6); });
            k.beam(-14, -5, -13.98, -5, 3, 0, 14); k.beam(14, -5, 14.02, -5, 3, 0, 14); k.add('rod', chain(move(0, 17, 0), turnY(Math.PI / 2), size(15, 1.3, 1.3)), C.iron, [0, 0.8, 0.5, 0]);
            var a = 3.62 + (1.2 - 3.62) * u, c = Math.cos(a), s = Math.sin(a), ex = c * 25, ey = 17 + s * 25;
            k.beam(-c * 9, 17 - s * 9, ex, ey, 2.8, 0, 2.8);
            k.add('box', chain(move(-c * 9, 13 - s * 9, 0), size(9, 9, 8)), C.iron, [0, 0.7, 0.6, 0]);
            if (!(t.kick > 0)) { k.beam(ex, ey, ex + 7, -3, 0.7, 0, 0.7, C.rope); boulder(k, ex + 8, -1.6, 0, 4.8, 0.9); } else k.beam(ex, ey, ex + 6, ey - 6, 0.7, 0, 0.7, C.rope);
            k.flag(0, 1, 7.6, 11, 6.5, bands);
        },
        ballista: function (k, t, e, bands) {
            var loose_ = t.kick > 0;
            pennant(k, -13, -1, 1, bands);
            [-5, 5].forEach(function (z) { k.beam(-9, -5, 0, 5, 2.4, z, 2); k.beam(9, -5, 0, 5, 2.4, z, 2); });
            [-9, 9].forEach(function (x) { [-7, 7].forEach(function (z) { k.add('cart', chain(move(x, -2, z), turnY(Math.PI / 2), turnX(e.roll * 2)), C.wood2, [WOOD, 0, 0.7, 0]); }); });
            var g = new Kit(chain(k.base, move(0, 6, 0), turnZ(e.up)));
            g.beam(-14, 0, 16, 0, 3.4, 0, 3.6);
            // the bow lies across, seen a little from above
            var tip = loose_ ? 6 : 2, nock = loose_ ? 9 : -9;
            [-1, 1].forEach(function (s) {
                bar(g, [13, 0.6, 0], [10, 0.6, s * 9], 2.4, C.wood2); bar(g, [10, 0.6, s * 9], [tip, 0.6, s * 16], 1.7, C.wood2); bar(g, [tip, 0.6, s * 16], [nock, 1.2, 0], 0.6, C.rope);
            });
            if (!loose_) shaft(g, 23, 27, 1.1);
            k.parts = k.parts.concat(g.parts);
        },
        bow: function (k, t, e, bands) {
            k.beam(-14, -4, 14, -4, 2.8, 0, 15); [-9, 9].forEach(function (x) { [-8, 8].forEach(function (z) { k.add('cart', chain(move(x, -2.4, z), turnY(Math.PI / 2), size(1, 0.85, 0.85)), C.wood2, [WOOD, 0, 0.7, 0]); }); });
            [-7, 0, 7].forEach(function (off, i) {
                var g = new Kit(chain(k.base, move(off, 6, (i - 1) * -2), turnZ(e.up))), last = null, loose_ = t.kick > 0.3;
                for (var j = -4; j <= 4; j++) { var a = j / 4 * 1.2, p = [2 + Math.cos(a) * 11 - 3, Math.sin(a) * 11]; if (last) g.beam(last[0], last[1], p[0], p[1], 1.5 - Math.abs(j) * 0.15, 0, 1.4, C.wood); last = p; }
                var tx = 2 + Math.cos(1.2) * 11 - 3, ty = Math.sin(1.2) * 11, nx = loose_ ? tx : -4;
                g.beam(tx, ty, nx, 0, 0.45, 0, 0.45, C.rope); g.beam(tx, -ty, nx, 0, 0.45, 0, 0.45, C.rope);
                if (!loose_) shaft(g, 14, 18, 0.6);
                k.parts = k.parts.concat(g.parts);
            });
            k.flag(0, 0.5, 8.4, 15, 7.5, bands);
        }
    };
    function s0(kick) { return kick > 0.6 ? (kick - 0.6) * 2.5 : 0; }
    function bar(k, a, b, w, color) {
        var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]);
        k.add('box', chain(move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), turnY(-Math.atan2(d[2], d[0])), turnZ(Math.asin(d[1] / len)), size(len, w, w)), color, [WOOD, 0, 0.8, 0]);
    }
    function shaft(k, tip, len, w) {
        k.add('rod', chain(move(tip - len / 2, 1.8, 0), size(len, w, w)), C.rope, [WOOD, 0, 0.8, 0]);
        k.add('box', chain(move(tip, 1.8, 0), turnZ(Math.PI / 4), size(w * 3, w * 3, w)), C.bright, [0, 0.9, 0.3, 0]);
        k.add('box', chain(move(tip - len + 2 * w, 1.8, 0), size(4 * w, w * 4, w * 0.5)), C.red, [0, 0, 0.8, 0]);
    }
    function keg(k, m) { k.add('keg', m, C.wood, [WOOD, 0, 0.7, 0]); [-3.6, 3.6].forEach(function (x) { k.add('hoop', mul(m, move(x, 0, 0)), C.iron, [0, 0.8, 0.5, 0]); }); }

    function machine(t, s) {
        var d = t.angle <= 90 ? 1 : -1, up = (d > 0 ? t.angle : 180 - t.angle) * Math.PI / 180 - s.tilt * d, kick = t.kick || 0;
        var yaw = t.weapon().old === 'cannon' || t.weapon().old === 'ballista' || t.weapon().old === 'bow' ? 0.12 : 0.42;
        var k = new Kit(chain(turnZ(s.tilt), turnX(PITCH), turnY(facing(d, yaw))));
        MACHINES[t.weapon().old](k, t, { up: up, thrown: kick > 0.85 ? (1 - kick) / 0.15 : kick / 0.85, roll: s.roll / 8.8 }, bandsOf(t.country));
        return k.parts;
    }

    // ------------------------------------------------------------- things that fly

    var THINGS = {
        duck: function (p) {
            var q = p.squash || 0, w = 1 + 0.22 * q * Math.sin(q * 9), k = new Kit(chain(turnZ(-Math.sin((p.turn || 0) * 2) * 0.5), turnX(PITCH), turnY(facing(p.vx >= 0 ? 1 : -1, 0.5)), size(w, 2 - w, w))), gl = [0, 0, 0.16, 0.05];
            k.add('ball', chain(move(-2, -7, 0), size(18, 12.5, 14)), C.yellow, gl).add('ball', chain(move(-16, -1, 0), turnZ(-0.7), size(8, 4, 6)), C.yellow, gl).add('ball', chain(move(7, 9, 0), size(11, 10.6, 10.4)), C.yellow, gl);
            [-1, 1].forEach(function (s) { k.add('ball', chain(move(-3, -5, s * 12), turnZ(0.25), size(10, 6.4, 3.4)), C.yellow, gl).add('ball', chain(move(13.6, 12, s * 6.2), size(2.3, 2.8, 2.2)), C.black, [0, 0, 0.08, 0]).add('ball', chain(move(14.9, 13, s * 6.9), size(0.8, 0.9, 0.8)), C.white, [0, 0, 0.1, 1]); });
            k.add('ball', chain(move(19, 8.6, 0), turnZ(0.16), size(6.4, 1.7, 5)), C.beak, gl).add('ball', chain(move(18, 6.2, 0), turnZ(-0.18), size(5, 1.4, 4.2)), C.beak, gl);
            return k.parts;
        },
        piano: function (h) {
            var k = new Kit(chain(turnZ(h.turn || 0), turnX(0.42), turnY(-0.45))), gl = [0, 0.1, 0.07, 0], lay = turnX(Math.PI / 2);
            k.add('piano', chain(move(0, 5, 0), lay), C.black, gl).add('plate', chain(move(0, 9, 0), lay), C.gold, [0, 1, 0.3, 0]);
            k.add('lid', chain(move(-21, 9.4, 0), turnZ(0.72), move(21, 0, 0), lay), C.black, gl);
            k.add('box', chain(move(0, 4, 15.4), size(41, 2, 6)), C.black, gl).add('box', chain(move(0, 5.4, 15.6), size(36, 1, 5)), C.white, [KEYS, 0, 0.2, 0], { size: [1, 1, 1], keys: 36 });
            [[-17, 9], [17, 9], [-9, -14]].forEach(function (l) { k.add('rod', chain(move(l[0], -4, l[1]), turnZ(Math.PI / 2), size(13, 1.5, 1.5)), C.black, gl).add('ball', chain(move(l[0], -10.6, l[1]), size(1.6, 1.6, 1.6)), C.gold, [0, 1, 0.3, 0]); });
            for (var i = 0; i < 9; i++) k.add('box', chain(move(-15 + i * 3, 9.8, -2), turnY(0.12), size(0.25, 0.3, 22 - i * 1.4)), C.bright, [0, 1, 0.3, 0]);
            return k.parts;
        },
        roo: function (p) {
            var stretch = Math.max(-1, Math.min(1, -p.vy / 200)), k = new Kit(chain(turnZ(stretch * 0.25 * (p.vx >= 0 ? 1 : -1)), turnX(PITCH), turnY(facing(p.vx >= 0 ? 1 : -1, 0.35)))), fur = [0.42, 0.20, 0.075], pale = [0.66, 0.44, 0.24], m = [0, 0, 0.8, 0];
            k.add('ball', chain(move(-4, -3, 0), turnZ(0.5), size(8.6, 7, 5.8)), fur, m).add('ball', chain(move(3, 5, 0), turnZ(0.9), size(8.4, 5, 4.4)), fur, m).add('ball', chain(move(2.4, 0, 0), turnZ(0.7), size(6.4, 5, 4.6)), pale, m);
            k.add('ball', chain(move(8.6, 14.6, 0), turnZ(-0.2), size(4.4, 3.2, 2.9)), fur, m).add('ball', chain(move(12.6, 13.4, 0), size(2.8, 1.9, 1.8)), pale, m).add('ball', chain(move(15, 14, 0), size(0.9, 0.8, 1)), C.black, [0, 0, 0.2, 0]);
            k.add('rod', chain(move(-13, -6 + stretch * 3, 0), turnZ(0.35 - stretch * 0.5), size(14, 1.9, 1.9)), fur, m).add('ball', chain(move(-20, -9 + stretch * 7, 0), turnZ(0.2 - stretch * 0.5), size(4.6, 1.3, 1.3)), fur, m);
            [-1, 1].forEach(function (s) {
                k.add('ball', chain(move(7 - s * 0.6, 20, s * 1.7), turnZ(0.2), size(1.3, 4.4, 0.9)), fur, m).add('ball', chain(move(10.4, 15.6, s * 2.3), size(0.7, 0.8, 0.6)), C.black, [0, 0, 0.1, 0]);
                k.add('ball', chain(move(-2, -7, s * 4.4), turnZ(-0.5 - stretch * 0.6), size(6.6, 3.2, 2.3)), fur, m).add('ball', chain(move(2 - stretch * 6, -12 - stretch * 2, s * 4.6), turnZ(-stretch), size(6.8, 1.4, 1.7)), fur, m);
                var punch = Math.max(0, Math.sin(p.t * 16 + (s > 0 ? 0 : Math.PI))) * 5;
                k.add('rod', chain(move(9 + punch / 2, 7.4, s * 3), size(6 + punch, 1.1, 1.1)), fur, m).add('ball', chain(move(13 + punch, 7.6, s * 3), size(3.2, 2.9, 2.8)), [0.75, 0.02, 0.02], [0, 0, 0.2, 0.05]);
            });
            return k.parts;
        },
        keg: function (p) { var k = new Kit(chain(turnX(PITCH), turnY(-0.5), turnZ(0))); keg(k, turnZ(-(p.turn || 0))); return k.parts; },
        pot: function (p) { var k = new Kit(chain(turnX(PITCH), turnZ(-p.t * 6))); k.add('pot', move(0, 0, 0), C.clay, [0, 0, 0.55, 0]); return k.parts; },
        drill: function (p) {
            var k = new Kit(chain(turnZ(-p.heading), turnX(p.t * 24)));
            k.add('drill', move(0, 0, 0), C.bright, [0, 0.9, 0.3, 0]).add('rod', chain(move(-10, 0, 0), size(9, 5.6, 5.6)), C.red, [0, 0.2, 0.4, 0]).add('box', chain(move(-10, 0, 0), size(6, 13, 2)), C.iron, [0, 0.8, 0.5, 0]);
            return k.parts;
        },
        drone: function (h) {
            var k = new Kit(chain(turnX(0.5), turnY(h.t * 1.2)));
            k.add('ball', chain(move(0, 0, 0), size(3.6, 1.8, 2.6)), C.gun, [0, 0.6, 0.3, 0]).add('ball', chain(move(3, 0, 0), size(1, 1, 1)), [1, 0.1, 0.03], [0, 0, 0.3, 3]);
            [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) { k.add('box', chain(move(c[0] * 3, 0.4, c[1] * 3), turnY(-c[0] * c[1] * 0.78), size(7, 0.8, 0.9)), C.dark).add('rod', chain(move(c[0] * 5.4, 1.4, c[1] * 5.4), turnZ(Math.PI / 2), size(0.3, 3.4, 3.4)), [0.3, 0.55, 0.65], [0, 0.4, 0.3, 0.25]); });
            return k.parts;
        }
    };

    SE.paintModels = {
        MAKE: MAKE, tank: tank, machine: machine, loose: loose, wreck: wreck, things: THINGS, linear: linear,
        math: { mul: mul, move: move, size: size, turnX: turnX, turnY: turnY, turnZ: turnZ, chain: chain }
    };
})(window.SE);
