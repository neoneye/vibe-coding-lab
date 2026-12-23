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

    // The ground of a round. opts: {land, relief, rough} as in env.js; without
    // them it is hills. Other lands are made of the same hills, pressed into shape.
    function generate(width, height, rng, opts) {
        rng = rng || Math.random;
        opts = opts || {};
        var relief = opts.relief === undefined ? 1 : opts.relief, rough = opts.rough === undefined ? 1 : opts.rough;
        var land = opts.land || 'hills';
        if (land === 'random') land = ['hills', 'peaks', 'mesas', 'canyon', 'islands', 'bowl', 'moon', 'towers'][Math.floor(rng() * 8)];
        var hm = displaced(width, height, rng, relief * (land === 'hills' ? 1 : land === 'peaks' ? 0.8 : 0.3), rough);
        if (land !== 'hills') shape(hm, land, height, rng, relief, rough);
        return hm;
    }

    // Midpoint displacement over a 2^k+1 grid, interpolated to `width` columns.
    function displaced(width, height, rng, relief, rough) {
        var k = 8;
        var n = (1 << k) + 1; // 257 control points
        var pts = new Float64Array(n);
        var minY = height * 0.25;
        var maxY = height * 0.9;
        pts[0] = height * (0.55 + rng() * 0.3);
        pts[n - 1] = height * (0.55 + rng() * 0.3);
        var amplitude = height * 0.45 * relief;
        var roughness = 0.55 + (rough - 1) * 0.15; // 0.4 .. 0.7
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

    function smooth(a, b, v) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

    // hm comes in as low hills; every land lays its own form under them.
    function shape(hm, land, height, rng, relief, rough) {
        var w = hm.length, x, i, k;
        var form = new Float64Array(w); // 0 low .. 1 high
        var grain = new Float64Array(w), mean = 0;
        for (x = 0; x < w; x++) mean += hm[x] / w;
        for (x = 0; x < w; x++) grain[x] = hm[x] - mean;
        var side = rng() < 0.5 ? -1 : 1;
        if (land === 'peaks') {
            // sharp mountains
            var peaks = [];
            for (i = 0; i < 6; i++) peaks.push({ x: w * (i + 0.2 + 0.6 * rng()) / 6, h: 0.45 + 0.55 * rng(), r: w * (0.07 + 0.09 * rng()) });
            for (x = 0; x < w; x++) for (i = 0; i < peaks.length; i++) form[x] = Math.max(form[x], peaks[i].h * Math.pow(Math.max(0, 1 - Math.abs(x - peaks[i].x) / peaks[i].r / 1.6), 1.25));
        } else if (land === 'mesas') {
            // flat tops with steep sides
            var at = 0, level = rng();
            while (at < w) {
                var to = Math.min(w, at + w * (0.08 + 0.13 * rng())), next = Math.round(rng() * 4) / 4;
                for (x = Math.floor(at); x < to; x++) form[x] = level + (next - level) * smooth(to - 22, to - 2, x);
                level = next;
                at = to;
            }
        } else if (land === 'canyon') {
            var mid = w * (0.42 + 0.16 * rng()), wide = w * (0.13 + 0.05 * rng());
            for (x = 0; x < w; x++) {
                var d = Math.abs(x - mid) / wide;
                form[x] = 0.12 + 0.3 * smooth(0.45, 0.62, d) + 0.28 * smooth(0.85, 1.05, d) + 0.25 * smooth(1.3, 1.6, d);
            }
        } else if (land === 'islands') {
            var n = 3 + Math.floor(rng() * 2);
            for (x = 0; x < w; x++) {
                k = Math.sin(((x / w) * n + 0.5 * (n % 2)) * Math.PI * 2 - Math.PI / 2 + side * 0.5) * 0.5 + 0.5;
                form[x] = 0.05 + 0.75 * Math.pow(k, 0.8);
            }
        } else if (land === 'bowl') {
            for (x = 0; x < w; x++) form[x] = 0.08 + 0.92 * Math.pow(Math.abs(x / w * 2 - 1), 2.2);
        } else if (land === 'moon') {
            for (x = 0; x < w; x++) form[x] = 0.5;
            for (i = 0; i < 9; i++) {
                var cx = rng() * w, r = w * (0.02 + 0.075 * rng() * rng() + 0.012);
                for (x = 0; x < w; x++) {
                    var e = Math.abs(x - cx) / r;
                    if (e < 1) form[x] -= 0.0042 * r * (1 - e * e);
                    form[x] += 0.0016 * r * Math.exp(-Math.pow((e - 1.08) / 0.16, 2)); // the rim
                }
            }
        } else if (land === 'towers') {
            var pos = -20;
            while (pos < w) {
                var width = 62 + 60 * rng(), top = 0.12 + 0.88 * rng() * rng();
                for (x = Math.max(0, Math.round(pos)); x < Math.min(w, pos + width); x++) form[x] = top;
                pos += width;
                var gap = 18 + 34 * rng();
                for (x = Math.max(0, Math.round(pos)); x < Math.min(w, pos + gap); x++) form[x] = 0.03;
                pos += gap;
            }
        }
        var flat = land === 'towers' ? 0.12 : land === 'mesas' ? 0.25 : land === 'moon' ? 0.45 : 0.75;
        for (x = 0; x < w; x++) {
            var y = height * 0.86 - form[x] * height * 0.56 * Math.min(1.12, relief) + grain[x] * flat * (0.4 + 0.6 * Math.min(1.5, rough));
            hm[x] = Math.min(height * 0.9, Math.max(height * 0.25, y));
        }
    }

    // ------------------------------------------------------------- liquid

    // hm.sea = {kind: 'water' | 'acid' | 'lava', y} rides along like the strata.
    function sea(kind, level, height) {
        return !kind || kind === 'none' ? null : { kind: kind, y: height * (0.93 - 0.5 * level / 100) };
    }

    var PERILS = {
        magma: { why: 'magma', dmg: 15 },
        water: { why: 'drowning', dmg: 20, depth: 14 }, // over the turret
        acid:  { why: 'acid', dmg: 15, depth: 4 },
        lava:  { why: 'lava', dmg: 30, depth: 2 }
    };

    // What a tank at column x suffers at the start of each of its turns: {why, dmg}, or null.
    function peril(hm, x) {
        var c = Math.max(0, Math.min(hm.length - 1, Math.round(x)));
        if (hm.sea && hm[c] - hm.sea.y > PERILS[hm.sea.kind].depth) return PERILS[hm.sea.kind];
        return inMagma(hm, x) ? PERILS.magma : null;
    }

    // The nearest column to x on dry land within reach; if there is none, an
    // islet is raised at x. Before the strata are laid.
    function dryLand(hm, x, reach) {
        if (!hm.sea) return x;
        var w = hm.length, c;
        function dry(at) {
            if (at < 24 || at > w - 25) return false;
            for (var k = -12; k <= 12; k += 4) if (hm[at + k] > hm.sea.y - 3) return false;
            return true;
        }
        for (var d = 0; d <= reach; d++) {
            if (dry(x + d)) return x + d;
            if (dry(x - d)) return x - d;
        }
        for (c = Math.max(0, x - 80); c <= Math.min(w - 1, x + 80); c++) {
            var up = hm.sea.y - 16 + 50 * smooth(26, 80, Math.abs(c - x)) + 2 * Math.sin(c * 0.4);
            hm[c] = Math.min(hm[c], up);
        }
        return x;
    }

    // ------------------------------------------------------------- loose ground

    // The steepest step from column to column that ground this loose holds, in px.
    function repose(loose) { return loose > 0 ? 0.55 + 7 * Math.pow(1 - loose, 2) : Infinity; }

    // One sweep of sliding, from left to right and back: every step steeper than
    // `steep` loses half of what is too much, from the higher column to the lower
    // one. Nothing is made or lost, and nothing is taken out of the magma.
    // Returns the most that moved.
    function slump(hm, steep) {
        var last = hm.length - 1, most = 0;
        for (var i = 0; i < 2 * last; i++) {
            var x = i < last ? i : 2 * last - 1 - i;
            var step = hm[x + 1] - hm[x]; // > 0: x is the higher one
            var over = Math.abs(step) - steep;
            if (over <= 0) continue;
            var give = Math.sign(step) * over * 0.5;
            var from = give > 0 ? x : x + 1;
            if (hm[from] + Math.abs(give) > floorAt(hm, from, Infinity)) continue;
            hm[x] += give;
            hm[x + 1] -= give;
            most = Math.max(most, over);
        }
        return most;
    }

    // Until it holds, at the start of a round.
    function settle(hm, loose) {
        var steep = repose(loose);
        for (var i = 0; i < 6000 && slump(hm, steep) > 0.05; i++) { /* sliding */ }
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
        sea: sea, peril: peril, dryLand: dryLand, repose: repose, slump: slump, settle: settle,
        dig: dig, floorAt: floorAt, inMagma: inMagma, MIDDLE_HARDNESS: MIDDLE_HARDNESS
    };
})(window.SE);
