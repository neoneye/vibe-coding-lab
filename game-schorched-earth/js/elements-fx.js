// Canvas effects of the hazards in elements.js, plugged into fx.js: what they
// throw off (emit), what is drawn behind and in front of the tanks, and the
// stand-in for spectacle.js (plain). Looks only.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var fx = SE.fx, rand = fx.rand, add = fx.add, ground = fx.ground;

    // a fixed number 0..1 for a column or an index
    function pin(i) {
        var n = Math.sin(i * 127.1 + 11.7) * 43758.5453;
        return n - Math.floor(n);
    }

    function glow(ctx, x, y, r, color, a) {
        if (r <= 0 || a <= 0) return;
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + color + ',' + a.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + color + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
    }

    // ------------------------------------------------------------- frost

    fx.kinds.frost = {
        emit: function (h, dt, game) {
            for (var c = Math.max(0, Math.ceil(h.lo)); c <= Math.min(game.hm.length - 1, h.hi); c++) {
                game.frost[c] = Math.min(1, game.frost[c] + dt * 2.5);
                game.scorch[c] = Math.max(0, game.scorch[c] - dt * 2);
            }
            var edge = h.t * SE.hazards.FROST.speed < SE.hazards.FROST.reach;
            [h.lo, h.hi].forEach(function (x) {
                if (!edge || Math.random() > dt * 70) return;
                add({ kind: 'puff', x: x + rand(-6, 6), y: ground(game, x) - rand(0, 10), vx: rand(-25, 25), vy: rand(-30, -4),
                      size: rand(7, 15), life: rand(0.6, 1.3), color: '205,232,255' });
            });
            for (var n = dt * 46; n > 0 && Math.random() < n; n--) {
                var sx = rand(h.lo, h.hi);
                add({ kind: 'flake', x: sx, y: ground(game, sx) - rand(0, 120), vx: rand(-12, 12), vy: rand(6, 34),
                      size: rand(1, 2.2), life: rand(0.7, 1.8), color: '235,247,255' });
            }
        },
        back: function (ctx, h) {
            var a = Math.max(0, 1 - h.t / 1.4);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, h.x, h.y0, 40 + h.t * 150, '90,160,255', 0.4 * a * a);
            glow(ctx, h.x, h.y0, 20 + h.t * 50, '235,250,255', 0.9 * a * a);
            ctx.restore();
        }
    };

    // The rime that frost leaves on the ground for the rest of the round.
    function drawFrost(ctx, hm, frost) {
        for (var x = 0; x < hm.length; x++) {
            if (frost[x] <= 0) continue;
            ctx.globalAlpha = 0.88 * frost[x];
            ctx.fillStyle = pin(x) > 0.5 ? '#d7ecfb' : '#b9dcf4';
            ctx.fillRect(x, hm[x], 1, 3 + 3 * pin(x + 0.5));
            if (pin(x * 3.3) < 0.8) continue;
            var tall = (3 + 9 * pin(x * 1.9)) * frost[x], lean = (pin(x * 5.1) - 0.5) * 7;
            ctx.fillStyle = pin(x * 2.7) > 0.5 ? '#eaf6ff' : '#9fcdf0';
            ctx.beginPath();
            ctx.moveTo(x - 1.8, hm[x] + 1);
            ctx.lineTo(x + lean, hm[x] - tall);
            ctx.lineTo(x + 1.8, hm[x] + 1);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------- flood

    fx.kinds.flood = {
        emit: function (h, dt, game) {
            var F = SE.hazards.FLOOD;
            if (h.t < F.pour) {
                for (var n = dt * 260; n > 0 && Math.random() < n; n--) {
                    add({ x: h.x + rand(-16, 16), y: ground(game, h.x) - rand(0, 10), vx: rand(-85, 85), vy: rand(-330, -120),
                          size: rand(1.4, 3.2), life: 1.5, color: Math.random() < 0.4 ? '#e8f6ff' : '#7fc0e6' });
                }
                fx.shake(1.2);
            }
            // spray where it runs fast
            for (var k = 0; k < 3; k++) {
                var x = Math.floor(rand(h.lo, h.hi + 1)), d = h.depth[x];
                if (!(d > 3)) continue;
                var u = (h.flow[x] + h.flow[x + 1]) / 2 / d;
                if (Math.abs(u) > 70 && Math.random() < dt * 60) {
                    add({ x: x, y: ground(game, x) - d, vx: u * rand(0.5, 1.1), vy: rand(-90, -25), size: rand(1, 2.2), life: 0.8, color: '#e8f6ff' });
                }
            }
        },
        plain: function (ctx, h, game) {
            ctx.fillStyle = 'rgba(60, 135, 190, 0.6)';
            ctx.beginPath();
            var open = false, from = 0;
            for (var x = h.lo; x <= h.hi + 1; x++) {
                var wet = x <= h.hi && h.depth[x] > 0.3;
                if (wet && !open) { open = true; from = x; ctx.moveTo(x, game.hm[x]); }
                if (wet) ctx.lineTo(x, game.hm[x] - h.depth[x]);
                if (!wet && open) {
                    open = false;
                    for (var b = x - 1; b >= from; b--) ctx.lineTo(b, game.hm[b]);
                    ctx.closePath();
                }
            }
            ctx.fill();
        }
    };

    // ------------------------------------------------------------- volcano

    fx.kinds.volcano = {
        emit: function (h, dt, game) {
            var V = SE.hazards.VOLCANO;
            var growing = h.t < V.grow;
            fx.shake(growing ? 4 : 2.2);
            if (growing) {
                for (var n = dt * 90; n > 0 && Math.random() < n; n--) {
                    var x = h.x + rand(-1, 1) * V.half * 0.8;
                    fx.rubble(x, ground(game, x), 1, 120);
                    if (Math.random() < 0.4) fx.dust(x, ground(game, x), 1, 40);
                }
                return;
            }
            var live = h.next < V.bombs;
            for (n = dt * (live ? 42 : 12); n > 0 && Math.random() < n; n--) {
                add({ kind: 'puff', x: h.x + rand(-9, 9), y: h.vent - rand(0, 12), vx: rand(-22, 22), vy: rand(-190, -70),
                      size: rand(8, 18), life: rand(1.2, 2.4), color: pickOne(['48,42,40', '70,60,55', '34,30,30']) });
            }
            if (live) {
                for (n = dt * 110; n > 0 && Math.random() < n; n--) {
                    add({ kind: 'ember', x: h.x + rand(-6, 6), y: h.vent - 4, vx: rand(-110, 110), vy: rand(-340, -130),
                          size: rand(1.2, 2.8), life: rand(0.6, 1.5), color: pickOne(['255,190,80', '255,120,30', '255,235,170']) });
                }
            }
            h.bombs.forEach(function (b) {
                for (var m = dt * 50; m > 0 && Math.random() < m; m--) {
                    add({ kind: 'ember', x: b.x + rand(-2, 2), y: b.y + rand(-2, 2), vx: b.vx * 0.2 + rand(-12, 12), vy: b.vy * 0.2,
                          size: rand(1, 2.4), life: rand(0.25, 0.6), color: '255,140,50', light: true });
                }
                if (Math.random() < dt * 24) {
                    add({ kind: 'puff', x: b.x, y: b.y, vx: 0, vy: -8, size: rand(3, 6), life: rand(0.5, 0.9), color: '60,52,48' });
                }
            });
        },
        front: function (ctx, h) {
            var V = SE.hazards.VOLCANO;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var hot = h.t < V.grow ? 0.35 * h.t / V.grow : (h.next < V.bombs ? 1 : Math.max(0, 1 - h.t + V.grow + V.bombs * V.every));
            var flick = 0.8 + 0.2 * Math.sin(h.t * 31) * Math.sin(h.t * 17);
            glow(ctx, h.x, h.vent - 4, 120, '255,90,20', 0.42 * hot * flick);
            glow(ctx, h.x, h.vent - 2, 34, '255,200,110', 0.9 * hot * flick);
            h.bombs.forEach(function (b) {
                glow(ctx, b.x, b.y, b.size * 4.5, '255,110,30', 0.6);
                ctx.fillStyle = '#ffdf9a';
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.size, 0, 7);
                ctx.fill();
            });
            ctx.restore();
        }
    };

    function pickOne(list) { return list[Math.floor(Math.random() * list.length)]; }

    // ------------------------------------------------------------- swarm

    fx.kinds.swarm = {
        emit: function (h) {
            h.drones.forEach(function (d) {
                d.trail.push([d.x, d.y]);
                if (d.trail.length > 13) d.trail.shift();
            });
        },
        front: function (ctx, h) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            h.drones.forEach(function (d) {
                for (var i = 1; i < d.trail.length; i++) {
                    ctx.strokeStyle = 'rgba(110,220,255,' + (0.5 * i / d.trail.length).toFixed(3) + ')';
                    ctx.lineWidth = 1.8 * i / d.trail.length;
                    ctx.beginPath();
                    ctx.moveTo(d.trail[i - 1][0], d.trail[i - 1][1]);
                    ctx.lineTo(d.trail[i][0], d.trail[i][1]);
                    ctx.stroke();
                }
                glow(ctx, d.x, d.y, 11, '90,200,255', 0.5);
            });
            ctx.restore();
            h.drones.forEach(function (d) {
                ctx.save();
                ctx.translate(d.x, d.y);
                ctx.rotate(Math.atan2(d.vy, d.vx));
                ctx.fillStyle = '#e6ecf2';
                ctx.beginPath();
                ctx.moveTo(6, 0);
                ctx.lineTo(-4, -3.6);
                ctx.lineTo(-2, 0);
                ctx.lineTo(-4, 3.6);
                ctx.fill();
                ctx.fillStyle = (h.t * 6 + d.phase) % 1 < 0.5 ? '#ff5a3c' : '#5a1a10';
                ctx.fillRect(-1, -1, 2, 2);
                ctx.restore();
            });
        }
    };

    // ------------------------------------------------------------- sunbeam

    fx.kinds.beam = {
        emit: function (h, dt, game) {
            if (!(h.strength > 0.1)) return;
            for (var n = dt * 130 * h.strength; n > 0 && Math.random() < n; n--) {
                add({ kind: 'ember', x: h.x + rand(-7, 7), y: h.y - rand(0, 6), vx: rand(-150, 150), vy: rand(-250, -50),
                      size: rand(1, 2.6), life: rand(0.3, 0.9), color: pickOne(['255,220,140', '255,170,70', '255,250,220']), light: true });
            }
            if (Math.random() < dt * 45) {
                add({ kind: 'puff', x: h.x + rand(-14, 14), y: h.y - 6, vx: rand(-20, 20), vy: rand(-70, -25), size: rand(6, 13),
                      life: rand(0.7, 1.4), color: '90,78,66' });
            }
            for (var c = Math.max(0, Math.round(h.x) - 16); c <= Math.min(game.hm.length - 1, h.x + 16); c++) {
                game.scorch[c] = Math.min(1, game.scorch[c] + dt * 4 * h.strength * (1 - Math.abs(c - h.x) / 17));
                game.frost[c] = Math.max(0, game.frost[c] - dt * 6);
            }
            fx.shake(2 * h.strength);
        },
        // a thin line finds the ground first
        front: function (ctx, h, game) {
            var B = SE.hazards.BEAM;
            if (h.t > B.charge + 0.1) return;
            var f = h.t / B.charge;
            var gy = ground(game, h.x);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(255,190,90,' + (0.25 + 0.6 * f * (0.6 + 0.4 * Math.sin(h.t * 46))).toFixed(3) + ')';
            ctx.lineWidth = 1 + 1.6 * f;
            ctx.beginPath();
            ctx.moveTo(h.x, -12);
            ctx.lineTo(h.x, gy);
            ctx.stroke();
            // and two more close in on it
            ctx.lineWidth = 1;
            [-1, 1].forEach(function (s) {
                ctx.beginPath();
                ctx.moveTo(h.x + s * 60 * (1 - f), -12);
                ctx.lineTo(h.x + s * 60 * (1 - f), ground(game, h.x + s * 60 * (1 - f)));
                ctx.stroke();
            });
            glow(ctx, h.x, gy, 8 + 22 * f, '255,190,90', 0.8 * f);
            ctx.restore();
        },
        plain: function (ctx, h) {
            if (!(h.strength > 0)) return;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            [[46, 0.12], [22, 0.3], [9, 0.9]].forEach(function (p) {
                ctx.fillStyle = 'rgba(255,' + (p[0] < 10 ? '250,225' : '180,70') + ',' + (p[1] * h.strength).toFixed(3) + ')';
                ctx.fillRect(h.x - p[0] / 2, -12, p[0], h.y + 14);
            });
            glow(ctx, h.x, h.y, 70, '255,160,60', 0.8 * h.strength);
            ctx.restore();
        }
    };

    // ------------------------------------------------------------- piano, meteors, swap: only drawn here in the plain picture

    fx.kinds.piano = {
        emit: function () {},
        front: function (ctx, h, game) {
            if (h.landed) return;
            ctx.fillStyle = 'rgba(0,0,0,' + (0.5 * Math.min(1, h.t / 1.4)).toFixed(3) + ')';
            ctx.fillRect(h.x - 22, ground(game, h.x) - 1, 44, 2);
            ctx.save();
            ctx.translate(h.x, h.y);
            ctx.rotate(-h.turn);
            ctx.fillStyle = '#16161a';
            ctx.fillRect(-23, -8, 46, 9);
            ctx.beginPath();
            ctx.moveTo(-21, -9);
            ctx.lineTo(6, -28);
            ctx.lineTo(9, -26);
            ctx.lineTo(-17, -8);
            ctx.fill();
            [-19, 0, 17].forEach(function (x) { ctx.fillRect(x, 0, 3, 11); });
            ctx.fillStyle = '#f2eee2';
            ctx.fillRect(-20, -4, 40, 3);
            ctx.fillStyle = '#16161a';
            for (var i = -18; i < 19; i += 4) ctx.fillRect(i, -4, 1.6, 2);
            ctx.restore();
        }
    };
    fx.kinds.meteors = {
        emit: function (h, dt) {
            h.rocks.forEach(function (r) {
                for (var n = dt * 50; n > 0 && Math.random() < n; n--) add({ kind: 'ember', x: r.x, y: r.y, vx: r.vx * 0.2 + rand(-20, 20), vy: r.vy * 0.2, size: rand(1, 3), life: rand(0.2, 0.6), color: '255,150,50', light: true });
            });
        },
        front: function (ctx, h) {
            h.rocks.forEach(function (r) {
                glow(ctx, r.x, r.y, 26 * r.size, '255,140,40', 0.8);
                ctx.fillStyle = '#3a2a22';
                ctx.beginPath();
                ctx.arc(r.x, r.y, 7 * r.size, 0, 7);
                ctx.fill();
            });
        }
    };
    fx.kinds.swap = {
        emit: function () {},
        front: function (ctx, h, game) {
            [h.owner && h.owner.alive ? h.owner.x : h.x, h.x].forEach(function (x) { glow(ctx, x, ground(game, x) - 10, 44, '150,110,255', 0.8 * (h.strength || 0)); });
        }
    };

    // ------------------------------------------------------------- tanks in ice

    function drawIce(ctx, tank) {
        var x = tank.x, y = tank.y, w = SE.Tank.BODY_W / 2 + 6;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - w - 2, y + 8);
        ctx.lineTo(x - w, y - 7);
        ctx.lineTo(x - w + 7, y - 15);
        ctx.lineTo(x + w - 10, y - 17);
        ctx.lineTo(x + w, y - 8);
        ctx.lineTo(x + w + 3, y + 8);
        ctx.closePath();
        ctx.fillStyle = 'rgba(165, 215, 250, 0.5)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(235, 248, 255, 0.9)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // facets
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - w, y - 7);
        ctx.lineTo(x - 4, y - 4);
        ctx.lineTo(x + w - 10, y - 17);
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 2, y + 8);
        ctx.moveTo(x + w, y - 8);
        ctx.lineTo(x + 9, y + 1);
        ctx.lineTo(x + 2, y + 8);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x - w + 7, y - 15);
        ctx.lineTo(x - w + 13, y - 15);
        ctx.lineTo(x - w + 4, y - 1);
        ctx.lineTo(x - w, y - 1);
        ctx.fill();
        ctx.restore();
    }

    Object.assign(fx, { drawFrost: drawFrost, drawIce: drawIce });
})(window.SE);
