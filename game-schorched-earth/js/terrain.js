// Terrain heightmap: hm[x] = y of the surface at column x (smaller y = higher
// ground, canvas coordinates). No overhangs, so carving a hole automatically
// models the sand above collapsing into it.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // Small seedable PRNG so terrain/AI math can be tested deterministically.
    SE.mulberry32 = function (seed) {
        var a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    };

    // Midpoint displacement over a 2^k+1 grid, interpolated to `width` columns.
    function generate(width, height, rng) {
        rng = rng || Math.random;
        var k = 8;
        var n = (1 << k) + 1; // 257 control points
        var pts = new Float64Array(n);
        var minY = height * 0.25;
        var maxY = height * 0.9;
        pts[0] = height * (0.55 + rng() * 0.3);
        pts[n - 1] = height * (0.55 + rng() * 0.3);
        var amplitude = height * 0.45;
        var roughness = 0.55;
        for (var step = (n - 1) / 2; step >= 1; step = Math.floor(step / 2)) {
            for (var i = step; i < n; i += step * 2) {
                var mid = (pts[i - step] + pts[i + step]) / 2;
                pts[i] = mid + (rng() * 2 - 1) * amplitude;
            }
            amplitude *= roughness;
            if (step === 1) break;
        }
        var hm = new Float64Array(width);
        for (var x = 0; x < width; x++) {
            var f = (x / (width - 1)) * (n - 1);
            var i0 = Math.floor(f);
            var i1 = Math.min(n - 1, i0 + 1);
            var t = f - i0;
            var y = pts[i0] * (1 - t) + pts[i1] * t;
            hm[x] = Math.min(maxY, Math.max(minY, y));
        }
        return hm;
    }

    // Remove a circular disc of terrain centered at (cx, cy). For each column,
    // the removed thickness is the overlap between the circle and the ground;
    // the surface drops by that amount (collapse included).
    function carve(hm, cx, cy, radius, floorY) {
        var w = hm.length;
        var x0 = Math.max(0, Math.ceil(cx - radius));
        var x1 = Math.min(w - 1, Math.floor(cx + radius));
        for (var x = x0; x <= x1; x++) {
            var dx = x - cx;
            var half = Math.sqrt(radius * radius - dx * dx);
            var top = cy - half;
            var bottom = cy + half;
            var removed = bottom - Math.max(top, hm[x]);
            if (removed > 0) dig(hm, x, removed, floorY === undefined ? Infinity : floorY);
        }
    }

    // The layers under the ground (see strata) ride along on the heightmap as
    // hm.strata, so whatever digs sees them; without them it is all soil.
    var MIDDLE_HARDNESS = 0.5; // the middle layer digs at this rate of soil

    // How deep column x can be dug: floorY, or the magma, which is liquid
    // and does not dig.
    function floorAt(hm, x, floorY) {
        var st = hm.strata;
        return st ? Math.min(floorY, st.deep[x]) : floorY;
    }

    // Lower column x by `amount` of soil's worth of digging: the top soil
    // goes at full rate, the middle layer at MIDDLE_HARDNESS, and nothing
    // digs below floorAt (a column already deeper stays where it is).
    function dig(hm, x, amount, floorY) {
        var y = hm[x], st = hm.strata;
        if (st) {
            var soil = Math.max(0, Math.min(amount, st.mid[x] - y));
            y += soil + (amount - soil) * MIDDLE_HARDNESS;
        } else {
            y += amount;
        }
        var floor = floorAt(hm, x, floorY);
        if (hm[x] < floor) hm[x] = Math.min(y, floor);
    }

    // Is the ground under column x the magma?
    function inMagma(hm, x) {
        var st = hm.strata;
        if (!st) return false;
        var c = Math.max(0, Math.min(hm.length - 1, Math.round(x)));
        return hm[c] >= st.deep[c] - 0.5;
    }

    // Pile a half-disc mound of dirt centered on column cx.
    function addDirt(hm, cx, radius, ceilY) {
        if (ceilY === undefined) ceilY = 20;
        var w = hm.length;
        var x0 = Math.max(0, Math.ceil(cx - radius));
        var x1 = Math.min(w - 1, Math.floor(cx + radius));
        for (var x = x0; x <= x1; x++) {
            var dx = x - cx;
            var half = Math.sqrt(radius * radius - dx * dx);
            hm[x] = Math.max(ceilY, hm[x] - half);
        }
    }

    // The ground under the surface in three materials: the top soil, a darker
    // middle layer from strata.mid[x] down and magma from strata.deep[x] down
    // (canvas y, like hm). Made once per round from the fresh surface: the
    // middle boundary follows a smoothed copy of the hills about 85 px down,
    // the magma lies near the bottom and follows them loosely; both wave a
    // little. Only the picture changes with depth: every layer carves alike.
    function strata(hm, height, rng) {
        rng = rng || Math.random;
        var w = hm.length;
        var s = Float64Array.from(hm);
        // two passes of a wide box blur: the hills without their jags
        for (var pass = 0; pass < 2; pass++) {
            var src = Float64Array.from(s), R = 36;
            for (var x = 0; x < w; x++) {
                var sum = 0, n = 0;
                for (var k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k++) { sum += src[k]; n++; }
                s[x] = sum / n;
            }
        }
        var mean = 0;
        for (var m = 0; m < w; m++) mean += s[m];
        mean /= w;
        // a slow wave: three sines with random wavelengths and phases, -1..1
        var wave = function () {
            var parts = [320, 150, 75].map(function (len) {
                return { k: 2 * Math.PI / (len * (0.8 + rng() * 0.4)), p: rng() * 2 * Math.PI };
            });
            return function (x) {
                return (Math.sin(x * parts[0].k + parts[0].p) * 0.55 +
                        Math.sin(x * parts[1].k + parts[1].p) * 0.3 +
                        Math.sin(x * parts[2].k + parts[2].p) * 0.15);
            };
        };
        var midWave = wave(), deepWave = wave();
        var mid = new Float64Array(w), deep = new Float64Array(w);
        for (var i = 0; i < w; i++) {
            var a = s[i] + 85 + midWave(i) * 30;
            var b = height * 0.915 + (s[i] - mean) * 0.2 + deepWave(i) * 16;
            a = Math.max(a, hm[i] + 25);           // always some top soil
            b = Math.min(height - 6, Math.max(b, a + 22));
            mid[i] = Math.min(a, b - 10);
            deep[i] = b;
        }
        return { mid: mid, deep: deep };
    }

    SE.terrain = {
        generate: generate, carve: carve, addDirt: addDirt, strata: strata,
        dig: dig, floorAt: floorAt, inMagma: inMagma, MIDDLE_HARDNESS: MIDDLE_HARDNESS
    };
})(window.SE);
