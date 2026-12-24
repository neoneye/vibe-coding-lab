// What stands on the battlefield and what lies buried in it, painted once onto
// sheets for paint.js: one sheet for the colour, one for the relief (red) and
// for what shines by itself (green). Pictures only.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // Draws the same shapes on both sheets. Heights are 0..1.
    function Ink(w, h, scale) {
        this.c = sheet(w, h, scale);
        this.h = sheet(w, h, scale);
        this.scale = scale;
    }
    function sheet(w, h, scale) {
        var c = document.createElement('canvas');
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        var g = c.getContext('2d');
        g.scale(scale, scale);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        return g;
    }
    function level(v, lamp) { return 'rgb(' + Math.round(255 * Math.max(0, Math.min(1, v))) + ',' + Math.round(255 * (lamp || 0)) + ',0)'; }

    Ink.prototype.both = function (f) { f(this.c); f(this.h); return this; };
    Ink.prototype.at = function (x, y, a, s, f) {
        this.both(function (g) { g.save(); g.translate(x, y); if (a) g.rotate(a); if (s && s !== 1) g.scale(s, s); });
        f(this);
        return this.both(function (g) { g.restore(); });
    };
    Ink.prototype.path = function (f, colour, height, lamp) {
        this.c.fillStyle = colour;
        this.h.fillStyle = typeof height === 'number' ? level(height, lamp) : height;
        return this.both(function (g) { g.beginPath(); f(g); g.fill(); });
    };
    Ink.prototype.poly = function (pts, colour, height, lamp) {
        return this.path(function (g) { pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); }, colour, height, lamp);
    };
    Ink.prototype.box = function (x, y, w, h, colour, height, lamp) { return this.path(function (g) { g.rect(x, y, w, h); }, colour, height, lamp); };
    // round in section: high in the middle, low at the sides
    Ink.prototype.ball = function (x, y, rx, ry, colour, height, lamp) {
        var top = height === undefined ? 1 : height, g = this.h.createRadialGradient(0, 0, 0, 0, 0, 1);
        [0, 0.3, 0.6, 0.8, 0.92, 1].forEach(function (k) { g.addColorStop(k, level(top * (0.25 + 0.75 * Math.sqrt(1 - k * k)), lamp)); });
        this.c.fillStyle = colour;
        this.h.fillStyle = g;
        return this.both(function (q) { q.save(); q.translate(x, y); q.scale(rx, ry); q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill(); q.restore(); });
    };
    Ink.prototype.tube = function (x0, y0, x1, y1, w0, w1, colour, height, lamp) {
        var len = Math.hypot(x1 - x0, y1 - y0) || 1, a = Math.atan2(y1 - y0, x1 - x0), top = height === undefined ? 0.8 : height;
        var m = Math.max(w0, w1) / 2, g = this.h.createLinearGradient(0, -m, 0, m);
        [0, 0.15, 0.35, 0.5, 0.65, 0.85, 1].forEach(function (k) { g.addColorStop(k, level(top * (0.2 + 0.8 * Math.sqrt(1 - (2 * k - 1) * (2 * k - 1))), lamp)); });
        this.c.fillStyle = colour;
        this.h.fillStyle = g;
        return this.both(function (q) {
            q.save(); q.translate(x0, y0); q.rotate(a);
            q.beginPath(); q.moveTo(0, -w0 / 2); q.lineTo(len, -w1 / 2); q.arc(len, 0, w1 / 2, -Math.PI / 2, Math.PI / 2); q.lineTo(0, w0 / 2); q.arc(0, 0, w0 / 2, Math.PI / 2, 1.5 * Math.PI); q.fill();
            q.restore();
        });
    };
    Ink.prototype.words = function (text, x, y, size, colour) {
        this.c.fillStyle = colour;
        this.c.font = 'bold ' + size + 'px "Arial Narrow", Arial, sans-serif';
        this.c.textAlign = 'center';
        this.c.fillText(text, x, y);
        return this;
    };

    // ------------------------------------------------------------- buried

    var BONE = '#d9cba6', BONE2 = '#b9a77d', DARK = '#1a1410';

    function bone(k, x0, y0, x1, y1, w) {
        k.tube(x0, y0, x1, y1, w, w, BONE);
        var a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, r = w * 0.62;
        [[x0, y0], [x1, y1]].forEach(function (p) { [-1, 1].forEach(function (s) { k.ball(p[0] + Math.cos(a) * s * w * 0.42, p[1] + Math.sin(a) * s * w * 0.42, r, r, BONE); }); });
    }
    function skull(k, x, y, r) {
        k.ball(x, y, r, r * 0.95, BONE, 1).box(x - r * 0.45, y + r * 0.55, r * 1.05, r * 0.62, BONE, 0.6);
        k.ball(x - r * 0.18, y + r * 0.12, r * 0.24, r * 0.28, DARK, 0.1).ball(x + r * 0.42, y + r * 0.12, r * 0.24, r * 0.28, DARK, 0.1).poly([[x + r * 0.08, y + r * 0.6], [x + r * 0.14, y + r * 0.36], [x + r * 0.22, y + r * 0.6]], DARK, 0.1);
        for (var i = 0; i < 4; i++) k.box(x - r * 0.35 + i * r * 0.24, y + r * 0.78, r * 0.05, r * 0.36, DARK, 0.2);
    }

    var RELICS = [
        { w: 170, h: 74, draw: function (k, rng) {          // something large that did not see it coming either
            var i, x, y, px = 0, py = 0;
            function spine(u) { return [-78 + 150 * u, 4 - 20 * Math.sin(u * Math.PI) - 16 * u * u + (u < 0.35 ? 26 * (0.35 - u) : 0)]; }
            for (i = 0; i <= 30; i++) { var s = spine(i / 30); x = s[0]; y = s[1]; var big = 1.6 + 3.4 * Math.sin(Math.min(1, i / 22) * Math.PI * 0.62); k.ball(x, y, big * 0.75, big, BONE, 0.8); if (i % 1 === 0) k.tube(x, y, x - 1.5, y - big * 1.8, 1.3, 0.7, BONE2, 0.55); }
            for (i = 0; i < 9; i++) { var c = spine(0.42 + i * 0.045), len = 21 - Math.abs(i - 3.5) * 2.4; px = c[0]; py = c[1];
                for (var j = 0; j < 7; j++) { var nx = px + 1.7 - j * 0.85, ny = py + len / 7; k.tube(px, py, nx, ny, 2.1, 1.7, BONE, 0.7); px = nx; py = ny; } }
            var hip = spine(0.38); bone(k, hip[0], hip[1] + 2, hip[0] + 13, hip[1] + 20, 5); bone(k, hip[0] + 13, hip[1] + 20, hip[0] + 2, hip[1] + 38, 3.8); bone(k, hip[0] + 2, hip[1] + 38, hip[0] + 15, hip[1] + 41, 2.4);
            var sh = spine(0.84); bone(k, sh[0], sh[1] + 9, sh[0] + 5, sh[1] + 16, 2); bone(k, sh[0] + 5, sh[1] + 16, sh[0] + 11, sh[1] + 14, 1.6);
            var hd = spine(1); x = hd[0]; y = hd[1];
            k.poly([[x - 5, y - 6], [x + 7, y - 13], [x + 20, y - 9], [x + 28, y - 1], [x + 27, y + 3], [x + 4, y + 5], [x - 5, y + 3]], BONE, 0.95);
            k.poly([[x - 3, y + 5], [x + 5, y + 8], [x + 25, y + 7], [x + 26, y + 10], [x + 6, y + 14], [x - 3, y + 10]], BONE2, 0.75);
            k.ball(x + 7, y - 6, 2.8, 2.6, DARK, 0.1).ball(x + 16, y - 4, 3.4, 2, DARK, 0.15).ball(x + 24, y - 2, 1, 1.1, DARK, 0.15);
            for (i = 0; i < 8; i++) k.poly([[x + 6 + i * 2.6, y + 3], [x + 8.2 + i * 2.6, y + 3], [x + 7 + i * 2.6, y + 7.4 - (i % 2)]], '#efe4c4', 0.9);
        } },
        { w: 30, h: 30, draw: function (k) {                // ammonite
            for (var i = 0; i < 74; i++) { var a = i * 0.27, r = 1 + a * 0.62; k.ball(Math.cos(a) * r, Math.sin(a) * r, 0.9 + a * 0.16, 0.9 + a * 0.16, i % 2 ? '#a8783c' : '#8a5d2b', 0.45 + 0.4 * (i % 2)); }
        } },
        { w: 54, h: 24, draw: function (k) {                // still in there, still waiting
            k.poly([[-26, -6], [-15, -10], [26, -7], [26, 7], [-15, 10], [-26, 6]], '#4a2b15', 0.55).poly([[-24, -4.5], [-14.5, -8], [24, -5.5], [24, 5.5], [-14.5, 8], [-24, 4.5]], '#120c08', 0.15);
            k.at(-17, 0, -1.57, 1, function (q) { skull(q, 0, 0, 4); });
            k.tube(-12, 0, 6, 0, 1.6, 1.4, BONE); for (var i = 0; i < 5; i++) k.tube(-10 + i * 2.4, -4, -10 + i * 2.4, 4, 1, 1, BONE2, 0.6);
            bone(k, 7, -2, 20, -2.6, 1.5); bone(k, 7, 2, 20, 2.6, 1.5); k.tube(-9, -4, -4, -7, 1.3, 1.1, BONE); k.tube(-4, -7, -10, -8, 1.2, 1, BONE); // knocking
        } },
        { w: 62, h: 30, draw: function (k) {                // parked badly
            k.poly([[-29, 4], [-28, -3], [-16, -5], [-9, -13], [10, -13], [18, -5], [28, -3], [30, 4]], '#7c2f21', 0.7).poly([[-13, -5], [-8, -11], [0, -11], [0, -5]], '#15191c', 0.25).poly([[2, -5], [2, -11], [9, -11], [15, -5]], '#15191c', 0.25);
            k.box(-29, 2, 59, 3, '#3a2a22', 0.8); [-17, 17].forEach(function (x) { k.ball(x, 5, 6, 6, '#17130f', 0.75).ball(x, 5, 3, 3, '#7a6a58', 0.95); });
            k.ball(28, -1, 1.6, 1.6, '#d8c890', 0.9).tube(-6, -4, 8, 0, 0.6, 0.6, '#4a1a10', 0.4).box(-3, -2, 5, 1, '#2a0f08', 0.5);
        } },
        { w: 74, h: 34, draw: function (k) {                // visitors
            k.ball(0, -5, 15, 12, '#5f8f92', 0.8, 0.12).ball(-4, -9, 5, 4, '#9fd6d2', 0.95, 0.2).ball(0, 2, 36, 9, '#8d929c', 1).ball(0, -1, 30, 5, '#b4bac4', 0.95);
            for (var i = -4; i <= 4; i++) k.ball(i * 7.4, 4.5 - Math.abs(i) * 0.35, 1.6, 1.4, i % 2 ? '#7cffc4' : '#ffd27a', 1, 0.7);
            k.ball(2, -7, 3, 3.6, '#7fa06a', 0.9).ball(1, -7.6, 0.9, 1.3, DARK, 0.4).ball(3.4, -7.6, 0.9, 1.3, DARK, 0.4);
        } },
        { w: 44, h: 20, draw: function (k) {                // unexploded, apologetic
            k.poly([[-20, -7], [-12, -4], [-12, 4], [-20, 7]], '#39422f', 0.5).path(function (g) { g.ellipse(2, 0, 17, 6.6, 0, 0, 7); }, '#4d5a3c', 0.5).ball(2, 0, 17, 6.6, '#4d5a3c', 1).box(9, -5.6, 2.4, 11.2, '#c49a2a', 0.98);
            k.words('SORRY', 0, 2, 6, '#e8e2d0');
        } },
        { w: 26, h: 26, draw: function (k) {                // naval mine, some way from the sea
            for (var i = 0; i < 9; i++) { var a = i * 0.7; k.tube(Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 12, Math.sin(a) * 12, 2.2, 1.8, '#5b4a3c'); }
            k.ball(0, 0, 9, 9, '#4a443e', 1).ball(-3, -3, 1.2, 1.2, '#7d5a3a', 1).ball(3, 1, 1.2, 1.2, '#7d5a3a', 1).ball(-1, 4, 1.2, 1.2, '#7d5a3a', 1);
        } },
        { w: 28, h: 22, draw: function (k) {                // chest
            k.path(function (g) { g.moveTo(-12, -1); g.quadraticCurveTo(-12, -9, 0, -9); g.quadraticCurveTo(12, -9, 12, -1); }, '#5d3717', 0.7).box(-12, -1, 24, 10, '#6d4320', 0.6);
            [-9, 6].forEach(function (x) { k.box(x, -8, 2.6, 17, '#b98d33', 0.9); }); k.box(-12, -2, 24, 2, '#b98d33', 0.95).box(-2, -3, 4, 5, '#e0b94c', 1);
            for (var i = 0; i < 9; i++) k.ball(-11 + i * 2.7, 9 + (i % 2), 1.5, 1.2, '#e8b93a', 1);
        } },
        { w: 120, h: 34, draw: function (k) {               // mains
            k.tube(-58, -6, -18, -6, 6, 6, '#6b6f70').tube(-18, -6, -18, 9, 6, 6, '#6b6f70').tube(-18, 9, 26, 9, 6, 6, '#7a6552').tube(26, 9, 26, -9, 6, 6, '#7a6552').tube(26, -9, 58, -9, 6, 6, '#6b6f70');
            [[-38, -6, 0], [4, 9, 0], [44, -9, 0]].forEach(function (p) { k.box(p[0] - 2, p[1] - 4.4, 4, 8.8, '#4b4f50', 0.95); });
            k.tube(4, 4, 4, 0, 1.6, 1.6, '#8c2a1c').ball(4, -1, 4, 1.6, '#a43322', 1);
        } },
        { w: 30, h: 26, draw: function (k) {                // fossil of a bath toy
            k.ball(1, 5, 12, 7.5, '#b59a5a', 0.75).ball(-6, -5, 6.4, 6, '#b59a5a', 0.85).poly([[-12, -5], [-17, -3], [-11, -1]], '#8f743c', 0.7).ball(4, 5, 6, 3.6, '#9d8248', 0.95).ball(-8, -6, 1.2, 1.2, DARK, 0.2).poly([[11, 1], [17, -4], [13, 6]], '#a58b4e', 0.7);
        } },
        { w: 36, h: 30, draw: function (k) {                // advice, late
            k.tube(0, 2, 1, 14, 2, 2, '#6a4a2a').at(0, -4, 0.12, 1, function (q) { q.box(-16, -8, 32, 15, '#b8231a', 0.75).box(-14.6, -6.6, 29.2, 12.2, '#d9d2c0', 0.7).words('DO NOT', 0, -1, 5.6, '#8c1a12').words('DIG', 0, 4.4, 5.6, '#8c1a12'); });
        } },
        { w: 40, h: 22, draw: function (k) { skull(k, -12, 1, 6); skull(k, 1, 4, 5.4); skull(k, 12, 0, 6.4); skull(k, -4, -6, 5); bone(k, -17, 10, 16, 9, 2); } },
        { w: 92, h: 60, draw: function (k, rng) {           // an ant nest: chambers and passages
            var last = [0, -26], i, spots = [[-4, -12], [-24, -4], [18, 0], [-32, 14], [2, 12], [32, 16], [-12, 24], [16, 26]];
            spots.forEach(function (p, n) { var q = n ? spots[Math.floor((n - 1) / 2)] : last; k.tube(q[0], q[1], p[0], p[1], 2.6, 2.6, '#0f0a07', 0.05); });
            spots.forEach(function (p) { k.path(function (g) { g.ellipse(p[0], p[1], 9, 4.4, 0.1, 0, 7); }, '#0d0906', 0.03); for (i = 0; i < 5; i++) k.ball(p[0] - 5 + i * 2.4, p[1] + 2.4, 1, 0.8, i % 2 ? '#e0d3b0' : '#7a2a14', 0.6); });
        } }
    ];

    // Paints what is buried into sheets that cover the whole map.
    // hm0: the ground at the start, strata as in terrain.js; amount 0..1.
    function buried(hm0, strata, amount, rng, scale, seaY) {
        var W = hm0.length, k = new Ink(W, 600, scale), placed = [], want = Math.round(amount * 15), tries = 0;
        var order = RELICS.map(function (r, i) { return { r: r, k: i === 0 ? 2 : rng() }; }).sort(function (a, b) { return b.k - a.k; });
        for (var n = 0; n < want && tries < 400; tries++) {
            var r = order[n % order.length].r, s = 0.85 + 0.3 * rng();
            var hw = r.w * s / 2, hh = r.h * s / 2, x = hw + 6 + rng() * (W - 2 * hw - 12), top = 0, bottom = 600;
            for (var c = Math.max(0, Math.floor(x - hw)); c <= Math.min(W - 1, x + hw); c++) { top = Math.max(top, hm0[c]); bottom = Math.min(bottom, strata.deep[c]); }
            var from = top + hh + 10, to = bottom - hh - 12;
            if (to < from) { if (tries % 20 === 19) n++; continue; }
            var y = from + (to - from) * Math.pow(rng(), 0.8);
            if (placed.some(function (p) { return Math.abs(p.x - x) < p.hw + hw + 8 && Math.abs(p.y - y) < p.hh + hh + 6; })) { if (tries % 20 === 19) n++; continue; }
            placed.push({ x: x, y: y, hw: hw, hh: hh });
            k.at(x, y, (rng() - 0.5) * (r.w > 100 ? 0.25 : 0.9), s, function (q) { r.draw(q, rng); });
            n++;
        }
        return k;
    }

    // ------------------------------------------------------------- standing

    function trunk(k, rng, h, colour, spread, leaf) {
        function limb(x, y, a, len, w, n) {
            var x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
            k.tube(x, y, x1, y1, w, w * 0.68, colour, 0.5 + 0.1 * n);
            if (n <= 0) { if (leaf) leaf(x1, y1); return; }
            var forks = 2 + (rng() < 0.45 ? 1 : 0);
            for (var i = 0; i < forks; i++) limb(x1, y1, a + (i - (forks - 1) / 2) * spread * (0.7 + 0.7 * rng()), len * (0.62 + 0.18 * rng()), w * 0.62, n - 1);
        }
        limb(0, 1, -Math.PI / 2 + (rng() - 0.5) * 0.25, h * 0.34, h * 0.1, 4);
    }
    function pine(k, rng, snow) {
        k.tube(0, 1, 0, -10, 3.4, 2.4, '#3b2616');
        for (var i = 0; i < 7; i++) {
            var y = -7 - i * 5.4, w = 12.5 - i * 1.65, pts = [[0, y - 11]], n = 6;
            for (var j = 0; j <= n; j++) pts.push([w * (1 - 2 * j / n), y + (j % 2 ? 2.6 : -0.4) + rng() * 1.4 + Math.abs(1 - 2 * j / n) * 1.6]);
            k.poly(pts, i % 2 ? '#1d3a22' : '#254a2a', 0.35 + 0.07 * i);
            if (snow) k.poly([[0, y - 11], [w * 0.62, y - 3], [w * 0.2, y - 4.4], [-w * 0.1, y - 2.6], [-w * 0.6, y - 3.4]], '#e6eef6', 0.6 + 0.05 * i);
        }
    }
    function bricks(k, x, y, w, h, colour, mortar, high) {
        k.box(x, y, w, h, mortar, high - 0.25);
        for (var r = 0, yy = y; yy < y + h - 0.5; yy += 2.1, r++) for (var xx = x - (r % 2) * 2; xx < x + w; xx += 4.1) {
            var l = Math.max(x, xx + 0.2), e = Math.min(x + w, xx + 3.9);
            if (e - l > 0.4) k.box(l, yy + 0.2, e - l, Math.min(1.7, y + h - yy - 0.2), shade(colour, 0.82 + 0.36 * Math.abs(Math.sin(r * 12.9 + xx * 4.1))), high);
        }
    }
    function shade(hex, f) {
        var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
        return 'rgb(' + c.map(function (v) { return Math.min(255, Math.round(v * f)); }).join(',') + ')';
    }
    function broken(k, pts) { // bites out of a wall's top
        k.both(function (g) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill(); g.restore(); });
    }

    var SIGNS = [['LAST PETROL', 'BEFORE CRATER'], ['SEA VIEWS', 'SOON'], ['FOR SALE', '1 HOLE, DEEP'], ['TWINNED WITH', 'A CRATER'], ['QUIET', 'NEIGHBOURHOOD'], ['YOUR AD', 'WAS HERE'], ['SAFETY', 'FIRST-ISH'], ['OPEN AIR', 'CINEMA']];

    var P = {
        ruin: [46, 40, function (k, rng) {
            bricks(k, -20, -33, 40, 34, '#8a5a44', '#4a3a30', 0.7);
            [[-13, -27], [3, -27], [-13, -13]].forEach(function (p) { k.box(p[0] - 1, p[1] - 1, 10, 11, '#9a8d7c', 0.85).box(p[0], p[1], 8, 9, '#0b0908', 0.05); k.box(p[0] + 3.6, p[1], 0.8, 9, '#6a5a48', 0.6); });
            k.box(4, -13, 9, 14, '#1a100b', 0.05).box(4, -14, 9, 1.4, '#9a8d7c', 0.9);
            broken(k, [[-21, -35], [-21, -25], [-15, -28], [-11, -22], [-5, -31], [1, -33], [6, -24], [12, -27], [15, -17], [21, -14], [21, -35]]);
            k.tube(-4, -31, 4, -36, 1.2, 1, '#3a2a1c').poly([[14, 1], [17, -5], [21, -3], [23, 1]], '#7a5140', 0.6);
        }],
        chimney: [16, 50, function (k) { bricks(k, -4, -46, 8, 47, '#94523c', '#4a342a', 0.7); k.box(-5, -47, 10, 3, '#6d3f30', 0.9); broken(k, [[-6, -50], [-6, -42], [-1, -45], [2, -41], [6, -44], [6, -50]]); }],
        lamp: [18, 34, function (k) { k.tube(0, 1, 0.8, -28, 1.7, 1.1, '#3d4344').tube(0.8, -28, 7, -30.5, 1.1, 1, '#3d4344').poly([[4, -31], [10, -31], [9, -28.4], [5, -28.4]], '#2c3132', 0.8).ball(7, -28, 2, 1, '#ffe2a0', 0.9, 1).box(-1.6, -2, 3.4, 3, '#2c3132', 0.7); }],
        sign: [24, 26, function (k, rng) { k.tube(0, 1, 0, -15, 1.6, 1.6, '#6e6e68').at(0, -17, (rng() - 0.5) * 0.5, 1, function (q) { q.poly([[0, -7.5], [8, 6], [-8, 6]], '#b3221a', 0.8).poly([[0, -4.6], [5.6, 4.6], [-5.6, 4.6]], '#e9e2cc', 0.75).words('!', 0, 3.9, 8, '#17120e'); }); }],
        board: [54, 42, function (k, rng) {
            var t = SIGNS[Math.floor(rng() * SIGNS.length)];
            [-17, 17].forEach(function (x) { k.tube(x, 1, x, -16, 2, 2, '#5b4630'); }); k.at(0, -26, (rng() - 0.5) * 0.1, 1, function (q) {
                q.box(-24, -11, 48, 22, '#54422e', 0.6).box(-22.6, -9.6, 45.2, 19.2, '#d8cba8', 0.75).words(t[0], 0, -1.6, 6.6, '#7c1f16').words(t[1], 0, 6, 5.2, '#2a221a'); });
            broken(k, [[22, -40], [25, -40], [25, -28], [20, -33]]);
        }],
        pole: [30, 46, function (k) { k.tube(0, 1, 0, -43, 2.4, 1.6, '#5a4430').tube(-11, -36, 11, -38, 1.7, 1.5, '#5a4430').tube(-8, -31, 8, -32, 1.4, 1.2, '#5a4430'); [-9, -4, 4, 9].forEach(function (x) { k.ball(x, -39, 0.9, 1.3, '#b9d0cc', 1); }); k.tube(-9, -38, -14, -20, 0.5, 0.5, '#15120f', 0.4); }],
        tower: [32, 54, function (k) {
            [-9, 9].forEach(function (x) { k.tube(x, 1, x * 0.7, -30, 1.6, 1.4, '#5d4a3a'); }); k.tube(-9, -2, 7, -28, 0.9, 0.9, '#4d3c2f').tube(9, -2, -7, -28, 0.9, 0.9, '#4d3c2f').box(-11, -32, 22, 2, '#4d3c2f', 0.7);
            k.tube(-0.01, -32, 0, -47, 20, 20, '#7b6a58', 0.9); k.box(-10, -46, 20, 14, '#80604a', 0.8); for (var i = 0; i < 7; i++) k.box(-10 + i * 2.9, -46, 0.6, 14, '#50392a', 0.55); k.poly([[-12, -46], [0, -53], [12, -46]], '#5a5a58', 0.9).box(-10, -43, 20, 0.9, '#33302c', 0.95).box(-10, -36, 20, 0.9, '#33302c', 0.95);
        }],
        graves: [36, 16, function (k) { [[-12, 9, -0.1], [-1, 11, 0.05], [10, 8, 0.16]].forEach(function (g, i) { k.at(g[0], 1, g[2], 1, function (q) { q.path(function (c) { c.moveTo(-4, 0); c.lineTo(-4, -g[1] + 3); c.arc(0, -g[1] + 3, 4, Math.PI, 0); c.lineTo(4, 0); }, '#8b8a86', 0.75).words(['RIP', 'OOPS', 'BRB'][i], 0, -g[1] + 5, 3, '#33322f'); }); }); }],
        dead: [46, 48, function (k, rng) { trunk(k, rng, 40, '#4d3a2b', 0.75); }],
        burnt: [30, 34, function (k, rng) { trunk(k, rng, 28, '#1f1a18', 0.7); }],
        oak: [48, 48, function (k, rng) { var leaves = []; trunk(k, rng, 34, '#4a3320', 0.7, function (x, y) { leaves.push([x, y]); }); // tufts, the low and shaded ones first
            var tufts = [];
            leaves.forEach(function (l) { for (var j = 0; j < 13; j++) { var a = rng() * 6.283, r = Math.sqrt(rng()); tufts.push([l[0] + Math.cos(a) * r * 6, l[1] + Math.sin(a) * r * 4.4 - 1, Math.sin(a) * r]); } });
            tufts.sort(function (a, b) { return b[2] - a[2]; });
            tufts.forEach(function (t, i) { var u = i / tufts.length, s = 0.8 + 0.9 * ((i * 7) % 5) / 4; k.ball(Math.max(-23, Math.min(23, t[0])), Math.max(-46, t[1]), s * 1.25, s, ['#24401a', '#345622', '#48702a', '#658f34', '#86ad42'][Math.min(4, Math.floor(u * 4 + ((i * 13) % 7) / 6))], 0.35 + 0.65 * u); });
        }],
        pine: [32, 54, function (k, rng) { pine(k, rng, false); }],
        snowpine: [32, 54, function (k, rng) { pine(k, rng, true); }],
        cactus: [26, 34, function (k) {
            var g = '#4b7a3d'; k.tube(0, 2, 0, -27, 6, 5.4, g).tube(-2, -11, -8.5, -11, 3.8, 3.8, g).tube(-8.5, -11, -8.5, -20, 3.8, 3.4, g).tube(2, -15, 8, -15, 3.8, 3.6, g).tube(8, -15, 8, -25, 3.6, 3.2, g);
            for (var i = 0; i < 12; i++) k.tube(-1.6 + (i % 3) * 1.6, -2 - i * 2.1, -1.6 + (i % 3) * 1.6, -3 - i * 2.1, 0.4, 0.4, '#d8e0a8', 1); k.ball(0, -30, 1.8, 1.6, '#e0447a', 1);
        }],
        columns: [44, 36, function (k) { [[-14, 30], [0, 19], [14, 25]].forEach(function (c) { k.box(c[0] - 5, -2, 10, 3, '#b8a582', 0.8).tube(c[0], -2, c[0], -c[1], 7, 6.2, '#cbb893', 0.85); for (var i = -2; i <= 2; i++) k.box(c[0] + i * 1.35 - 0.2, -c[1], 0.45, c[1] - 2, '#94825f', 0.55); broken(k, [[c[0] - 5, -c[1] - 5], [c[0] - 5, -c[1] + 1], [c[0], -c[1] - 2], [c[0] + 2, -c[1] + 3], [c[0] + 5, -c[1] - 1], [c[0] + 5, -c[1] - 5]]); }); k.box(-20, -33, 13, 3.4, '#d8c7a2', 0.9); }],
        cow: [22, 14, function (k) { k.ball(0, -4, 4.6, 4, '#e3dac0', 0.95).poly([[-3, -3], [3, -3], [2, 2], [-2, 2]], '#d8cfb4', 0.8).ball(-1.9, -4, 1.2, 1.3, DARK, 0.1).ball(1.9, -4, 1.2, 1.3, DARK, 0.1).tube(-4, -6, -9, -9, 1.6, 0.8, '#c9bf9f').tube(4, -6, 9, -9, 1.6, 0.8, '#c9bf9f'); }],
        snowman: [18, 26, function (k) { k.ball(0, -5, 6.6, 6, '#eef3f8', 1).ball(0, -14, 4.6, 4.4, '#eef3f8', 1).ball(0, -20.6, 3.4, 3.3, '#eef3f8', 1).path(function (g) { g.arc(0, -21.4, 3.9, Math.PI, 0); }, '#4c5a34', 0.95).box(-5, -22, 10, 1.2, '#3c4829', 1).poly([[0.6, -20.4], [6, -19.6], [0.6, -19.2]], '#e07020', 1).ball(-1.4, -20.6, 0.5, 0.6, DARK, 0.4).ball(1.2, -21, 0.5, 0.6, DARK, 0.4).tube(-4, -15, -9, -19, 0.7, 0.5, '#4a3422').tube(4, -15, 8.6, -12, 0.7, 0.5, '#4a3422'); }],
        igloo: [36, 20, function (k) { k.path(function (g) { g.arc(0, 1, 15, Math.PI, 0); }, '#dfeaf4', 0.5).ball(0, 1, 15, 15, '#dfeaf4', 1); k.both(function (g) { g.clearRect(-20, 1.2, 40, 20); }); for (var i = 0; i < 4; i++) k.box(-15 + i, -3.4 - i * 3.4, 30 - 2 * i, 0.5, '#a9c4dc', 0.6); for (i = -3; i < 4; i++) k.box(i * 4, -3.4 - Math.abs(i % 2) * 3.4, 0.5, 3.4, '#a9c4dc', 0.6); k.path(function (g) { g.arc(4, 1, 5, Math.PI, 0); }, '#0b1420', 0.05).ball(4, -1, 1.8, 1.6, '#ffb054', 0.5, 0.8); }],
        shroom: [40, 44, function (k, rng) { [[0, 36, 15], [-11, 18, 8], [11, 14, 7]].forEach(function (m) { k.tube(m[0], 1, m[0] * 1.05, -m[1] + 3, m[2] * 0.34, m[2] * 0.24, '#b7a6cf', 0.7, 0.08).path(function (g) { g.ellipse(m[0] * 1.05, -m[1] + 3, m[2], m[2] * 0.72, 0, Math.PI, 0); g.ellipse(m[0] * 1.05, -m[1] + 3, m[2], m[2] * 0.16, 0, 0, Math.PI); }, '#7a2a8c', 0.75).ball(m[0] * 1.05 - m[2] * 0.2, -m[1] - m[2] * 0.12, m[2] * 0.7, m[2] * 0.5, '#9a3aa8', 1); for (var i = 0; i < 6; i++) k.ball(m[0] * 1.05 + (rng() - 0.5) * m[2] * 1.4, -m[1] - rng() * m[2] * 0.4, m[2] * 0.09, m[2] * 0.08, '#8dffe0', 1, 0.8); }); }],
        crystal: [34, 32, function (k) { [[-8, 16, -0.4, '#2d9c9a'], [7, 20, 0.35, '#2d7f9c'], [0, 29, 0.03, '#46c8b8']].forEach(function (c) { k.at(c[0], 1, c[2], 1, function (q) { q.poly([[-4, 0], [-4, -c[1] + 6], [0, -c[1]], [0, 0]], c[3], 0.5, 0.2).poly([[4, 0], [4, -c[1] + 6], [0, -c[1]], [0, 0]], shade(c[3], 1.35), 0.95, 0.35); }); }); }],
        tendril: [28, 40, function (k) { [[-6, 26, -1], [1, 37, 1], [7, 22, 1]].forEach(function (t) { var px = t[0], py = 1; for (var i = 1; i <= 16; i++) { var u = i / 16, x = t[0] + t[2] * 6 * Math.sin(u * 3.4), y = 1 - t[1] * u; k.tube(px, py, x, y, 3.2 * (1 - u * 0.7), 3.2 * (1 - u * 0.72), '#25605a', 0.7); px = x; py = y; } k.ball(px, py, 2.4, 2.4, '#c4ff7a', 1, 0.9); }); }],
        eye: [24, 42, function (k) { var px = 0, py = 2; for (var i = 1; i <= 14; i++) { var u = i / 14, x = 4 * Math.sin(u * 4), y = 2 - 30 * u; k.tube(px, py, x, y, 4.4 - 1.6 * u, 4.4 - 1.7 * u, '#b3565a', 0.75); px = x; py = y; } k.ball(px, py - 5, 7.4, 7.2, '#ece2d4', 1).ball(px + 1.6, py - 5.4, 3.6, 3.7, '#4f8a4a', 0.97).ball(px + 2, py - 5.6, 1.8, 1.9, '#0a0808', 0.9).tube(px - 6, py - 3, px - 2.4, py - 5, 0.5, 0.3, '#b32a2a', 0.9).tube(px - 5, py - 8, px - 2, py - 6.6, 0.5, 0.3, '#b32a2a', 0.9); }],
        teeth: [44, 16, function (k) { k.ball(0, 2, 21, 5, '#b8505c', 0.6); for (var i = 0; i < 7; i++) { var x = -16 + i * 5.3, h = 9 + (i % 3) * 1.6; if (i === 4) continue; k.path(function (g) { g.moveTo(x - 2.4, 1); g.quadraticCurveTo(x - 3, -h, x, -h); g.quadraticCurveTo(x + 3, -h, x + 2.4, 1); }, i === 2 ? '#d9b23a' : '#e8dec6', 0.9); } }],
        candle: [18, 36, function (k) { k.tube(0, 2, 0, -22, 6, 6, '#e8e0f0', 0.9); for (var i = 0; i < 5; i++) k.poly([[-3, -2 - i * 4.6], [3, -4.6 - i * 4.6], [3, -2.8 - i * 4.6], [-3, -0.2 - i * 4.6]], '#e04a7c', 0.95); k.tube(0, -22, 0, -25, 0.8, 0.8, '#1a1210').path(function (g) { g.moveTo(0, -34); g.quadraticCurveTo(3.4, -28, 0, -24.4); g.quadraticCurveTo(-3.4, -28, 0, -34); }, '#ffd27a', 0.9, 1); }],
        lolly: [24, 42, function (k) { k.tube(0, 1, 0, -24, 1.8, 1.8, '#f2ece2'); k.ball(0, -30, 9.6, 9.6, '#e8486a', 0.9); for (var i = 0; i < 60; i++) { var a = i * 0.3, r = i * 0.15; k.ball(Math.cos(a) * r, -30 + Math.sin(a) * r, 0.5 + r * 0.09, 0.5 + r * 0.09, '#fbe9ee', 1); } }],
        cane: [20, 36, function (k) { var px = 3, py = 1; for (var i = 1; i <= 26; i++) { var u = i / 26, x = 3, y = 1 - 26 * Math.min(1, u / 0.6); if (u > 0.6) { var a = (u - 0.6) / 0.4 * Math.PI * 1.1; x = 3 - 6 + 6 * Math.cos(a); y = -25 - 6 * Math.sin(a); } k.tube(px, py, x, y, 4, 4, (i >> 1) % 2 ? '#d32a34' : '#f6f0ea', 0.9); px = x; py = y; } }],
        ginger: [44, 40, function (k) { k.box(-15, -20, 30, 21, '#9a5a28', 0.7).poly([[-20, -19], [0, -38], [20, -19]], '#7a4219', 0.85).box(-4, -12, 8, 13, '#5a2d10', 0.4).box(-12.6, -15, 6, 6, '#ffcf6a', 0.4, 0.7).box(6.6, -15, 6, 6, '#ffcf6a', 0.4, 0.7); for (var i = 0; i <= 14; i++) { var u = i / 14; k.ball(-20 + 40 * u, -19 - 19 * (1 - Math.abs(2 * u - 1)) + 0.6, 1.9, 1.7, '#fbf4ee', 1); } [[-8, -27, '#e0444e'], [0, -31, '#4aa84e'], [8, -27, '#e8b838']].forEach(function (c) { k.ball(c[0], c[1], 1.9, 1.9, c[2], 1); }); }],
        amethyst: [40, 34, function (k, rng) {
            for (var i = 0; i < 11; i++) {
                var u = i / 10 - 0.5, h = 12 + 19 * (1 - Math.abs(u) * 1.7) * (0.65 + 0.5 * rng()), w = 2.6 + 2.4 * rng(), c = ['#4a1f86', '#6a34b0', '#8a55cf', '#5b2a9c'][i % 4];
                k.at(u * 25, 1.5, u * 1.25 + (rng() - 0.5) * 0.2, 1, function (q) {
                    q.poly([[-w, 0], [-w, -h + w * 1.5], [-w * 0.2, -h], [-w * 0.1, 0]], shade(c, 0.7), 0.35, 0.05).poly([[-w * 0.1, 0], [-w * 0.2, -h], [w, -h + w * 1.8], [w, 0]], shade(c, 1.45), 0.95, 0.16).poly([[-w * 0.2, -h], [w, -h + w * 1.8], [w * 0.2, -h + w * 2.3]], '#d9bcff', 1, 0.25); });
            }
        }],
        capacitor: [18, 34, function (k) { k.tube(0, 1, 0, -25, 13, 13, '#1b2a55', 0.95).box(-6.5, -25, 3, 26, '#aeb6c4', 0.85).ball(0, -25, 6.5, 2.2, '#c9ced6', 1).box(-3.6, -25.4, 7.2, 0.7, '#5a5f68', 0.5).box(-0.35, -27.2, 0.7, 4, '#5a5f68', 0.5).words('470', 1.6, -12, 4.4, '#d6dcea'); }],
        led: [12, 26, function (k) { k.tube(-2, 1, -2, -10, 0.9, 0.9, '#b9bec6').tube(2, 1, 2, -10, 0.9, 0.9, '#b9bec6').box(-4.6, -11.4, 9.2, 2, '#c0281c', 0.9, 0.3).path(function (g) { g.moveTo(-3.8, -11); g.lineTo(-3.8, -17); g.arc(0, -17, 3.8, Math.PI, 0); g.lineTo(3.8, -11); }, '#e23a28', 0.95, 0.9); }],
        coil: [28, 22, function (k) { k.ball(0, -8, 11, 9, '#2a2c30', 0.7); for (var i = -5; i <= 5; i++) k.tube(i * 1.9, 0, i * 1.5, -16.5 + Math.abs(i) * 0.7, 1.7, 1.7, i % 2 ? '#c8752e' : '#e0924a', 0.95); }],
        heatsink: [40, 26, function (k) { k.box(-17, -5, 34, 6, '#9ba1aa', 0.7); for (var i = 0; i < 9; i++) k.box(-17 + i * 4, -23, 2, 19, i % 2 ? '#b8bec7' : '#8b919a', 0.95); }],
        chip: [46, 18, function (k) { for (var i = 0; i < 9; i++) k.poly([[-19 + i * 4.6, -4], [-17 + i * 4.6, -4], [-17.4 + i * 4.6, 2], [-18.6 + i * 4.6, 2]], '#c3c8d0', 0.9); k.box(-21, -13, 42, 9.6, '#15161a', 0.85).box(-21, -13, 42, 1, '#33353c', 1).words('DO NOT BEND', 0, -6.6, 4.8, '#8d929c'); }],
        aerial: [22, 50, function (k) { k.tube(0, 1, 0, -44, 1.6, 0.8, '#aab0b8'); for (var i = 0; i < 5; i++) k.tube(-8 + i, -20 - i * 5, 8 - i, -20 - i * 5, 0.9, 0.9, '#aab0b8'); k.ball(0, -45, 1.5, 1.5, '#ff4a30', 1, 1); }],
        frog: [15, 11, function (k) {
            k.ball(-3.4, -2.2, 4, 2.6, '#3f7a2c', 0.75).ball(0, -4, 5.6, 3.7, '#5a9c38', 0.9).ball(3.2, -5.2, 3.5, 2.8, '#6bb043', 1).ball(2.6, -2.4, 3.4, 1.8, '#d8d79a', 0.95).tube(3.2, -2, 4.4, 0.4, 1.3, 1, '#4a8a30').tube(-4.6, -1, -1.4, 0.6, 1.6, 1.1, '#4a8a30');
            k.ball(4.0, -7.6, 1.6, 1.6, '#e9c93a', 1).ball(4.4, -7.6, 0.75, 1, '#0c0a08', 0.9); k.box(4.4, -4.6, 2.2, 0.35, '#24401a', 0.5); [[-2, -6], [-0.4, -5], [-4, -4.4]].forEach(function (p) { k.ball(p[0], p[1], 0.8, 0.6, '#356a22', 0.85); });
        }],
        leap: [24, 13, function (k) {
            k.tube(-4, -5, -9.6, -3.2, 2.4, 1.5, '#4a8a30').tube(-9.6, -3.2, -11, -1, 1.2, 1, '#4a8a30').tube(3.4, -5, 8, -2.6, 1.5, 0.9, '#4a8a30').ball(0, -6, 5.8, 2.9, '#5a9c38', 0.9).ball(4.4, -7, 3.2, 2.5, '#6bb043', 1).ball(3.4, -4.7, 3.4, 1.3, '#d8d79a', 0.95);
            k.ball(5.4, -9.2, 1.5, 1.5, '#e9c93a', 1).ball(5.8, -9.2, 0.7, 0.9, '#0c0a08', 0.9);
        }],
        cherry: [20, 22, function (k) { k.ball(-1, -6, 7.4, 7, '#b3101f', 1).ball(-3.6, -9, 1.8, 1.4, '#ff9aa4', 1).tube(0, -12, 5, -20, 0.9, 0.7, '#4f7a2c'); }],
        sheep: [22, 18, function (k, rng) { [-5, -2, 3, 6].forEach(function (x) { k.tube(x, 1, x * 0.95, -5, 1.4, 1.5, '#221c1a'); }); for (var i = 0; i < 22; i++) { var a = i * 2.4, r = Math.sqrt(i / 22); k.ball(Math.cos(a) * r * 6.6, -8.4 + Math.sin(a) * r * 3.6, 2.7, 2.5, i % 3 ? '#e6e0d2' : '#d2cabb', 0.75 + 0.25 * rng()); } k.ball(8.6, -10.4, 2.7, 2.2, '#221c1a', 0.9).tube(6.8, -12, 5.4, -11, 1.1, 0.7, '#221c1a').ball(9.4, -11, 0.5, 0.5, '#f4f0e6', 1); }]
    };
    var STANDS = {
        grass: ['oak', 'pine', 'dead', 'ruin', 'lamp', 'sign', 'board', 'pole', 'graves', 'chimney', 'tower', 'oak'],
        desert: ['cactus', 'cactus', 'columns', 'cow', 'dead', 'board', 'pole', 'sign', 'tower', 'cactus', 'ruin', 'cow'],
        arctic: ['snowpine', 'snowpine', 'snowman', 'igloo', 'dead', 'lamp', 'sign', 'snowpine', 'board', 'pole', 'ruin', 'snowpine'],
        ash: ['burnt', 'burnt', 'ruin', 'chimney', 'graves', 'lamp', 'dead', 'board', 'sign', 'tower', 'pole', 'burnt'],
        alien: ['shroom', 'crystal', 'tendril', 'shroom', 'tendril', 'crystal', 'sign', 'shroom', 'board', 'tendril', 'crystal', 'shroom'],
        flesh: ['eye', 'teeth', 'eye', 'sign', 'eye', 'teeth', 'board', 'eye', 'tendril', 'teeth', 'eye', 'eye'],
        cake: ['candle', 'lolly', 'cane', 'cherry', 'ginger', 'candle', 'cherry', 'cane', 'candle', 'lolly', 'board', 'cherry'],
        geode: ['amethyst', 'amethyst', 'crystal', 'amethyst', 'sign', 'amethyst', 'lamp', 'crystal', 'amethyst', 'board', 'graves', 'amethyst'],
        circuit: ['capacitor', 'chip', 'led', 'coil', 'heatsink', 'capacitor', 'aerial', 'chip', 'led', 'sign', 'capacitor', 'heatsink']
    };

    // A stone for a tank of an earlier round, with its name on it.
    function stone(f) {
        return [26, 28, function (k) {
            k.path(function (c) { c.moveTo(-10.5, 2); c.lineTo(-10.5, -15); c.arc(0, -15, 10.5, Math.PI, 0); c.lineTo(10.5, 2); }, '#6f6e6a', 0.6).path(function (c) { c.moveTo(-9.4, 2); c.lineTo(-9.4, -14.6); c.arc(0, -14.6, 9.4, Math.PI, 0); c.lineTo(9.4, 2); }, '#a09e97', 0.85);
            var n = f.name.toUpperCase();
            k.words(n, 0, -12.4, Math.min(5.6, 26 / Math.max(3, n.length)), '#201c18').words('ROUND ' + f.round, 0, -7.4, 3, '#3a342c').words('GOT THE POINT', 0, -3.6, 1.95, '#3a342c');
        }];
    }
    // The sheet of everything that can stand on this ground: {ink, cells: [{w, h, uv}], sheep, frog, graves},
    // the last three being where the sheep, the frogs and the stones for `fallen` begin.
    function standing(ground, rng, scale, fallen) {
        fallen = fallen || [];
        var plain = STANDS[ground].length, names = STANDS[ground].concat(['sheep', 'frog', 'leap'], fallen.map(function (f) { return stone(f); })), cell = 58, cols = 5, rows = Math.ceil(names.length / cols);
        var k = new Ink(cell * cols, cell * rows, scale), W = cell * cols, H = cell * rows;
        var cells = names.map(function (n, i) {
            var p = Array.isArray(n) ? n : P[n], x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
            k.at(x + cell / 2, y + cell - 3, 0, 1, function (q) { p[2](q, rng); });
            return { name: Array.isArray(n) ? 'graves' : n, w: p[0], h: p[1] + 2, uv: [(x + cell / 2 - p[0] / 2) / W, (y + cell - 1 - p[1] - 2) / H, (x + cell / 2 + p[0] / 2) / W, (y + cell - 1) / H] };
        });
        return { ink: k, cells: cells, sheep: plain, frog: plain + 1, graves: plain + 3 };
    }

    // The town on the horizon: red how light a wall is, green what still burns or shines in it.
    function town(rng) {
        var c = document.createElement('canvas');
        c.width = 1500; c.height = 260;
        var g = c.getContext('2d'), x = -20;
        while (x < 1500) {
            if (rng() < 0.2) { x += 20 + rng() * 70; continue; }
            var w = 16 + rng() * 42, mid = Math.exp(-Math.pow((x - 750) / 420, 2)), h = 24 + (30 + 170 * mid) * rng() * rng() + 30 * rng(), y = 260 - h;
            var lit = 60 + rng() * 110, i;
            g.fillStyle = 'rgb(' + Math.round(lit) + ',0,0)';
            g.beginPath(); g.moveTo(x, 260); g.lineTo(x, y + rng() * 14);
            for (i = 1; i < 5; i++) g.lineTo(x + w * i / 5, y + (rng() < 0.4 ? rng() * h * 0.3 : rng() * 5));
            g.lineTo(x + w, y + rng() * 18); g.lineTo(x + w, 260); g.fill();
            g.fillStyle = 'rgb(' + Math.round(lit * 0.45) + ',0,0)';
            g.fillRect(x + w * 0.62, y + 18, w * 0.38, h);
            for (var wy = y + 20; wy < 250; wy += 7) for (var wx = x + 3; wx < x + w - 4; wx += 5.4) if (rng() < 0.62) {
                g.fillStyle = rng() < 0.07 ? 'rgb(150,' + Math.round(130 + rng() * 120) + ',0)' : 'rgb(14,0,0)'; g.fillRect(wx, wy, 2.6, 3.6);
            }
            if (rng() < 0.3) { g.strokeStyle = 'rgb(40,0,0)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + w / 2, y + 6); g.lineTo(x + w / 2 + (rng() - 0.5) * 16, y - 12 - rng() * 22); g.stroke(); }
            x += w + (rng() < 0.5 ? 1 : rng() * 16);
        }
        return c;
    }

    SE.paintProps = { buried: buried, standing: standing, town: town, STANDS: STANDS };
})(window.SE);
