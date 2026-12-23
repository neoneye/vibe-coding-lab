// Canvas effects of the longer-lasting weapons: particles, lightning, rain,
// cracks, flying debris, camera shake. Also the stand-ins for spectacle.js
// where there is no WebGL2. Looks only.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var MAX = 900;
    var parts = [];
    var shakeAmp = 0;
    var clock = 0;
    var DIRT = ['#6b4a26', '#8a6a35', '#4e3519', '#a3814a'];

    var kinds = {};    // hazard kind -> {emit, back, front, plain}, see elements-fx.js

    function reset() {
        parts = [];
        shakeAmp = 0;
    }

    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

    // kind: 'bit' falls, 'puff' grows and fades, 'spark' is a short bright streak,
    // 'fall' is drawn into `into` (a hazard), 'ember' glows and falls, 'flake' drifts
    function add(p) {
        if (parts.length < MAX) parts.push(Object.assign({ t: 0, vx: 0, vy: 0, size: 2, life: 1, kind: 'bit' }, p));
    }

    function dust(x, y, n, power) {
        for (var i = 0; i < n; i++) {
            add({ kind: 'puff', x: x + rand(-12, 12), y: y - rand(0, 4), vx: rand(-1, 1) * power, vy: -rand(0.1, 0.7) * power,
                  size: rand(4, 10), life: rand(0.5, 1.1), color: '150,118,78' });
        }
    }

    function rubble(x, y, n, power) {
        for (var i = 0; i < n; i++) {
            add({ x: x + rand(-8, 8), y: y, vx: rand(-0.7, 0.7) * power, vy: -rand(0.4, 1) * power,
                  size: rand(1.5, 3.5), life: rand(0.6, 1.4), color: pick(DIRT) });
        }
    }

    function sparks(x, y, n, power) {
        for (var i = 0; i < n; i++) {
            var a = rand(Math.PI, 2 * Math.PI);
            add({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * power * rand(0.3, 1), vy: Math.sin(a) * power * rand(0.3, 1),
                  size: 1.5, life: rand(0.25, 0.6), color: '190,210,255' });
        }
    }

    // Black powder: a tongue of fire and a lot of smoke.
    function gunsmoke(m, angle) {
        var a = angle * Math.PI / 180, cx = Math.cos(a), cy = -Math.sin(a);
        for (var i = 0; i < 26; i++) {
            var v = rand(20, 190);
            add({ kind: 'puff', x: m.x + cx * 6, y: m.y + cy * 6, vx: cx * v + rand(-26, 26), vy: cy * v + rand(-26, 16),
                  size: rand(4, 10), life: rand(0.7, 1.8), color: pick(['225,222,214', '190,188,182', '160,158,152']) });
        }
        for (i = 0; i < 24; i++) {
            var f = rand(120, 420);
            add({ kind: 'ember', x: m.x + cx * 5, y: m.y + cy * 5, vx: cx * f + rand(-50, 50), vy: cy * f + rand(-50, 50),
                  size: rand(1.2, 3), life: rand(0.08, 0.35), color: pick(['255,220,130', '255,160,60']), light: true });
        }
        shake(3);
    }

    function shake(px) { shakeAmp = Math.max(shakeAmp, px); }

    function shakeOffset() {
        if (shakeAmp < 0.3) return { x: 0, y: 0 };
        return { x: Math.sin(clock * 71) * shakeAmp, y: Math.sin(clock * 83 + 1) * shakeAmp };
    }

    function ground(game, x) {
        return game.hm[Math.max(0, Math.min(game.hm.length - 1, Math.round(x)))];
    }

    function update(dt, game) {
        clock += dt;
        shakeAmp *= Math.exp(-dt * 5);
        game.hazards.forEach(function (h) { emit(h, dt, game); });
        game.projectiles.forEach(function (p) {
            if (p.fuse !== undefined || (p.weapon.type === 'keg' && Math.random() < dt * 20)) {
                if (Math.random() < dt * 70) {
                    add({ kind: 'ember', x: p.x, y: p.y - 6, vx: rand(-60, 60), vy: rand(-110, -20), size: rand(1, 2), life: rand(0.15, 0.4),
                          color: pick(['255,230,150', '255,180,70']), light: true });
                }
            }
            if (Math.abs(p.roll || 0) > 35 && Math.random() < dt * 34) dust(p.x, ground(game, p.x), 1, 26);
            if (!p.drilling) return;
            var gy = ground(game, p.x);
            if (Math.random() < dt * 40) rubble(p.x, gy, 1, 110);
            if (Math.random() < dt * 25) dust(p.x, gy, 1, 22);
            shake(1.1);
        });
        parts = parts.filter(function (p) {
            p.t += dt;
            if (p.t >= p.life) return false;
            if (p.kind === 'fall') return fallIn(p, dt);
            if (p.kind === 'puff') {
                p.vx *= Math.exp(-dt * 2.5);
                p.vy *= Math.exp(-dt * 2.5);
                p.x += (p.vx + game.wind * 2) * dt;
            } else if (p.kind === 'flake') {
                p.x += (p.vx + Math.sin(p.t * 5 + p.life * 40) * 14 + game.wind * 2) * dt;
            } else {
                p.vy += (p.light ? 160 : 420) * dt;
                p.x += p.vx * dt;
            }
            p.y += p.vy * dt;
            return (p.kind !== 'bit' && p.kind !== 'ember') || p.vy < 0 || p.y < ground(game, p.x) + 4;
        });
    }

    // Soil on its way into a black hole: pulled, and carried round.
    function fallIn(p, dt) {
        var dx = p.into.x - p.x, dy = p.into.y - p.y, d = Math.hypot(dx, dy);
        if (d < SE.spectacle.HORIZON * 1.3 || p.into.done) return false;
        var pull = 26000 / (d + 30), turn = 13000 / (d + 30);
        p.vx += (dx / d * pull - dy / d * turn) * dt;
        p.vy += (dy / d * pull + dx / d * turn) * dt;
        p.vx *= Math.exp(-dt * 1.2);
        p.vy *= Math.exp(-dt * 1.2);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return true;
    }

    function emit(h, dt, game) {
        var n;
        if (kinds[h.kind]) {
            kinds[h.kind].emit(h, dt, game);
        } else if (h.kind === 'hole' && h.strength > 0.2) {
            for (n = dt * 190 * h.strength; n > 0 && Math.random() < n; n--) {
                var x = h.x + rand(-1, 1) * rand(0.2, 1) * 190;
                add({ kind: 'fall', x: x, y: ground(game, x) - 1, vx: 0, vy: rand(-30, -5), size: rand(1.2, 3), life: 3,
                      color: pick(DIRT), into: h });
            }
            shake(1.6 * h.strength);
        } else if (h.kind === 'quake') {
            var Q = SE.hazards.QUAKE, d = h.t * Q.speed;
            cracks(h);
            [-1, 1].forEach(function (dir) {
                var x = h.x + dir * d;
                if (d < Q.reach && x > 0 && x < game.hm.length) {
                    rubble(x, ground(game, x), Math.random() < dt * 90 ? 2 : 0, 190 * (1 - d / Q.reach) + 40);
                    dust(x, ground(game, x), Math.random() < dt * 70 ? 1 : 0, 50);
                }
            });
            // dust shaken loose behind the front
            if (Math.random() < dt * 45) {
                var bx = h.x + rand(-1, 1) * Math.min(d, Q.reach) * 0.9;
                dust(bx, ground(game, bx), 1, 26);
            }
            shake(6.5 * Math.max(0, 1 - h.t / (Q.reach / Q.speed + Q.shake)));
        } else if (h.kind === 'twister' && h.strength > 0.2) {
            if (Math.random() < dt * 60) dust(h.x + rand(-30, 30), h.y, 1, 60);
            if (Math.random() < dt * 40) rubble(h.x + rand(-14, 14), h.y, 1, 170);
            shake(0.9 * h.strength);
        }
    }

    // ------------------------------------------------------------- drawing

    // Behind the tanks.
    function drawBack(ctx, game) {
        game.hazards.forEach(function (h) {
            if (h.kind === 'quake') drawCracks(ctx, h, game);
            if (h.kind === 'twister') drawDebris(ctx, h, game, false);
            if (h.kind === 'storm') drawRain(ctx, h, game);
            if (kinds[h.kind] && kinds[h.kind].back) kinds[h.kind].back(ctx, h, game);
        });
    }

    // In front of the tanks.
    function drawFront(ctx, game) {
        game.projectiles.forEach(function (p) { if (p.drilling) drawHump(ctx, p, game); });
        parts.forEach(function (p) {
            var f = p.t / p.life;
            if (p.kind === 'puff') {
                ctx.fillStyle = 'rgba(' + p.color + ',' + (0.38 * (1 - f)).toFixed(3) + ')';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * (0.7 + 1.6 * f), 0, 7);
                ctx.fill();
            } else if (p.kind === 'ember') {
                ctx.fillStyle = 'rgba(' + p.color + ',' + (1 - f * f).toFixed(3) + ')';
                ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
            } else if (p.kind === 'flake') {
                ctx.fillStyle = 'rgba(' + p.color + ',' + (0.9 * Math.sin(Math.PI * f)).toFixed(3) + ')';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, 7);
                ctx.fill();
            } else if (p.kind === 'spark') {
                ctx.strokeStyle = 'rgba(' + p.color + ',' + (1 - f).toFixed(3) + ')';
                ctx.lineWidth = p.size;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
                ctx.stroke();
            } else {
                ctx.globalAlpha = Math.min(1, 3 * (1 - f));
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
                ctx.globalAlpha = 1;
            }
        });
        game.hazards.forEach(function (h) {
            if (h.kind === 'twister') drawDebris(ctx, h, game, true);
            if (kinds[h.kind] && kinds[h.kind].front) kinds[h.kind].front(ctx, h, game);
            if (!SE.spectacle.ok) {
                if (kinds[h.kind] && kinds[h.kind].plain) kinds[h.kind].plain(ctx, h, game);
                drawPlain(ctx, h);
            }
            if (h.kind === 'storm') drawBolts(ctx, h);
        });
    }

    // The ground lifts over a mole.
    function drawHump(ctx, p, game) {
        ctx.fillStyle = '#6b4a26';
        ctx.beginPath();
        var first = true;
        for (var x = Math.max(0, Math.round(p.x) - 26); x <= Math.min(game.hm.length - 1, p.x + 26); x++) {
            var k = Math.cos((x - p.x) / 26 * Math.PI / 2);
            var y = game.hm[x] - 5 * k * k - 1.5 * Math.sin(x * 1.7 + clock * 40) * k;
            if (first) ctx.moveTo(x, game.hm[x] + 2);
            first = false;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(Math.min(game.hm.length - 1, p.x + 26), ground(game, p.x + 26) + 2);
        for (x = Math.min(game.hm.length - 1, Math.round(p.x) + 26); x >= Math.max(0, p.x - 26); x--) ctx.lineTo(x, game.hm[x] + 2);
        ctx.fill();
    }

    function drawRain(ctx, h, game) {
        var s = SE.hazards.stormStrength(h), S = SE.hazards.STORM;
        if (s <= 0) return;
        ctx.fillStyle = 'rgba(8, 10, 24, ' + (0.28 * s).toFixed(3) + ')';
        ctx.fillRect(-12, -12, game.hm.length + 24, 640);
        ctx.strokeStyle = 'rgba(170, 190, 225, ' + (0.3 * s).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var i = 0; i < 260; i++) {
            var n = Math.sin(i * 127.1 + 3) * 43758.5, m = Math.sin(i * 311.7 + 1) * 24634.6;
            var fx = n - Math.floor(n), fy = (m - Math.floor(m) + h.t * (1.35 + 0.5 * fx)) % 1;
            var lean = game.wind * 4;
            var y = S.y + 24 + fy * 430;
            var x = h.x + (fx - 0.5) * 2.1 * S.half + lean * fy;
            if (x < 0 || x >= game.hm.length || y > ground(game, x)) continue;
            ctx.moveTo(x, y);
            ctx.lineTo(x - lean * 0.03, y - 13);
        }
        ctx.stroke();
    }

    function drawBolts(ctx, h) {
        if (h.flash > 0) {
            ctx.fillStyle = 'rgba(205, 218, 255, ' + (0.3 * h.flash * h.flash).toFixed(3) + ')';
            ctx.fillRect(-12, -12, 984, 624);
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        h.bolts.forEach(function (b) {
            if (b.t > 0.45) return;
            // it flickers: several strokes run down the same channel
            var a = (1 - b.t / 0.45) * (0.62 + 0.38 * Math.sin(b.t * 70));
            [[13, 0.10], [6, 0.22], [2.4, 1]].forEach(function (pass) {
                b.paths.forEach(function (path, k) {
                    ctx.strokeStyle = k === 0 && pass[0] < 3 ? 'rgba(255,255,255,' + a.toFixed(3) + ')'
                        : 'rgba(130,160,255,' + (a * pass[1] * (k ? 0.6 : 1)).toFixed(3) + ')';
                    ctx.lineWidth = pass[0] * (k ? 0.45 : 1);
                    ctx.beginPath();
                    path.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
                    ctx.stroke();
                });
            });
            var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 46);
            g.addColorStop(0, 'rgba(220,230,255,' + (0.9 * a).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(110,140,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(b.x, b.y, 46, 0, 7);
            ctx.fill();
        });
        ctx.restore();
    }

    function cracks(h) {
        if (h.cracks) return;
        h.cracks = [];
        for (var i = 0; i < 11; i++) {
            var pts = [[0, 0]], x = 0, y = 0;
            for (var k = 0; k < 7; k++) { x += rand(-9, 9); y += rand(4, 13); pts.push([x, y]); }
            h.cracks.push({ dx: rand(-1, 1) * SE.hazards.QUAKE.reach * 0.8, pts: pts });
        }
    }

    function drawCracks(ctx, h, game) {
        var Q = SE.hazards.QUAKE;
        cracks(h);
        h.cracks.forEach(function (c) {
            var since = h.t - Math.abs(c.dx) / Q.speed;
            if (since <= 0) return;
            var x0 = h.x + c.dx;
            if (x0 < 4 || x0 > game.hm.length - 5) return;
            var grow = Math.min(1, since / 0.35);
            var a = Math.min(1, Math.max(0, (Q.reach / Q.speed + Q.shake - h.t) / 0.6));
            var y0 = ground(game, x0);
            ctx.strokeStyle = 'rgba(24, 14, 6, ' + (0.85 * a).toFixed(3) + ')';
            ctx.beginPath();
            c.pts.forEach(function (p, i) {
                if (i > grow * c.pts.length) return;
                ctx.lineWidth = 2.5;
                if (i) ctx.lineTo(x0 + p[0], y0 + p[1]); else ctx.moveTo(x0, y0);
            });
            ctx.stroke();
        });
    }

    // Bits of ground going round in the funnel, far side and near side.
    function drawDebris(ctx, h, game, near) {
        for (var i = 0; i < 110; i++) {
            var n = Math.sin(i * 91.7 + 2) * 35437.3, m = Math.sin(i * 47.3 + 7) * 28411.9;
            n -= Math.floor(n);
            m -= Math.floor(m);
            var u = ((m + h.t * (0.2 + 0.25 * n)) % 1) * 0.75;
            var ph = n * 6.283 + h.t * h.dir * (9 - 4 * u);
            if ((Math.cos(ph) > 0) !== near) continue;
            var R = (18 + 100 * Math.pow(u, 1.5)) * h.strength;
            var x = h.x + Math.sin(ph) * R, y = h.y - u * Math.min(440, h.y - 24) - 4;
            ctx.globalAlpha = (near ? 0.95 : 0.5) * h.strength * (1 - u);
            ctx.fillStyle = DIRT[i % DIRT.length];
            var s = 2 + (i % 4);
            ctx.fillRect(x - s / 2, y - s / 2, s, s * 0.7);
        }
        ctx.globalAlpha = 1;
    }

    // Without WebGL2.
    function drawPlain(ctx, h) {
        var i;
        if (h.kind === 'hole') {
            var R = SE.spectacle.HORIZON * 1.6 * h.strength;
            var g = ctx.createRadialGradient(h.x, h.y, R, h.x, h.y, R * 4 + 1);
            g.addColorStop(0, 'rgba(255,190,110,' + (0.8 * h.strength).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(255,90,20,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(h.x, h.y, R * 4 + 1, R * 1.3 + 1, -0.17, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(h.x, h.y, R, 0, 7);
            ctx.fill();
        } else if (h.kind === 'twister') {
            for (i = 0; i < 34; i++) {
                var u = i / 33;
                ctx.fillStyle = 'rgba(150,132,114,' + (0.22 * h.strength * (1.1 - u)).toFixed(3) + ')';
                ctx.beginPath();
                ctx.ellipse(h.x + Math.sin(u * 5.5 - h.t * 3) * 13 * u, h.y - u * 380, 11 + 96 * Math.pow(u, 1.5), 10, 0, 0, 7);
                ctx.fill();
            }
        } else if (h.kind === 'storm') {
            var s = SE.hazards.stormStrength(h), S = SE.hazards.STORM;
            for (i = 0; i < 26; i++) {
                var lit = 46 + (i % 5) * 9 + 150 * h.flash;
                ctx.fillStyle = 'rgba(' + Math.round(lit) + ',' + Math.round(lit + 2) + ',' + Math.round(lit + 14) + ',' + (0.6 * s).toFixed(3) + ')';
                ctx.beginPath();
                ctx.arc(h.x + (((i * 0.618) % 1) - 0.5) * 2 * S.half, S.y + Math.sin(i * 2.4) * 22, 26 + (i % 4) * 8, 0, 7);
                ctx.fill();
            }
        }
    }

    SE.fx = {
        DIRT: DIRT, parts: function () { return parts; },
        reset: reset, update: update, drawBack: drawBack, drawFront: drawFront,
        kinds: kinds, add: add, rand: rand, ground: ground,
        gunsmoke: gunsmoke, shake: shake, shakeOffset: shakeOffset, dust: dust, rubble: rubble, sparks: sparks
    };
})(window.SE);
