// What the old weapons look like: the machine a tank turns into while one is
// chosen, their shots in the air, and what stays stuck in the ground. Looks only.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var WOOD = '#8a5a2b', WOOD_DARK = '#5a3817', WOOD_LIGHT = '#b07a40';
    var IRON = '#2c2f34', BRONZE = '#b07f35', BRONZE_LIGHT = '#e0b568', BRONZE_DARK = '#6e4a1a';
    var STONE = '#8d8a84', STONE_DARK = '#5f5c57';

    function line(ctx, x0, y0, x1, y1, w, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
    }

    function beam(ctx, x0, y0, x1, y1, w) {
        line(ctx, x0, y0, x1, y1, w + 1.4, WOOD_DARK);
        line(ctx, x0, y0, x1, y1, w, WOOD);
    }

    function wheel(ctx, x, y, r, turn) {
        ctx.fillStyle = 'rgba(40, 24, 10, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        for (var i = 0; i < 4; i++) {
            var a = turn + i * Math.PI / 4;
            line(ctx, x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, WOOD_LIGHT);
        }
        ctx.strokeStyle = WOOD_DARK;
        ctx.lineWidth = r > 6 ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r - 0.6, 0, 7);
        ctx.stroke();
        ctx.fillStyle = IRON;
        ctx.beginPath();
        ctx.arc(x, y, r > 6 ? 1.9 : 1.3, 0, 7);
        ctx.fill();
    }

    function flag(ctx, country, x, y, w, h) {
        var stripes = country.stripes || country.colors;
        for (var i = 0; i < stripes.length; i++) {
            ctx.fillStyle = stripes[i];
            ctx.fillRect(x, y + h / stripes.length * i, w, h / stripes.length + 0.4);
        }
        if (country.canton) {
            ctx.fillStyle = country.canton.color;
            ctx.fillRect(x, y, w * 0.45, h * 0.55);
        }
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x, y, w, h);
    }

    // A flag on a pole at the back.
    function pennant(ctx, tank, x, y, dir) {
        line(ctx, x, y + 6, x, y - 15, 1.2, WOOD_DARK);
        flag(ctx, tank.country, dir > 0 ? x - 11 : x, y - 15, 11, 7);
    }

    function aimOf(tank) {
        var a = tank.angle * Math.PI / 180;
        return { x: Math.cos(a), y: -Math.sin(a), dir: tank.angle <= 90 ? 1 : -1 };
    }

    // For machines whose arm does not point where they shoot.
    function aimDots(ctx, tank) {
        var m = tank.muzzle(), a = aimOf(tank);
        ctx.fillStyle = '#ffee66';
        for (var i = 0; i < 4; i++) ctx.fillRect(m.x + a.x * i * 6 - 1, m.y + a.y * i * 6 - 1, 2, 2);
    }

    function boulder(ctx, x, y, r, turn) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn || 0);
        ctx.beginPath();
        for (var i = 0; i < 9; i++) {
            var a = i / 9 * 2 * Math.PI, k = r * (0.86 + 0.16 * Math.sin(i * 5.3));
            if (i) ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); else ctx.moveTo(k, 0);
        }
        ctx.closePath();
        ctx.fillStyle = STONE;
        ctx.fill();
        ctx.strokeStyle = STONE_DARK;
        ctx.lineWidth = Math.max(0.8, r * 0.14);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.35, r * 0.3, 0, 7);
        ctx.fill();
        line(ctx, -r * 0.2, r * 0.1, r * 0.4, r * 0.5, Math.max(0.7, r * 0.1), STONE_DARK);
        ctx.restore();
    }

    function pot(ctx, x, y, turn) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn || 0);
        ctx.fillStyle = '#a5522d';
        ctx.beginPath();
        ctx.ellipse(0, 1, 4.6, 4.2, 0, 0, 7);
        ctx.fill();
        ctx.fillRect(-1.8, -5.4, 3.6, 3);
        ctx.restore();
    }

    function keg(ctx, x, y, turn) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn || 0);
        ctx.fillStyle = WOOD;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 5.6, 0, 0, 7);
        ctx.fill();
        ctx.strokeStyle = WOOD_DARK;
        ctx.lineWidth = 1;
        ctx.stroke();
        line(ctx, -3.4, -5, -3.4, 5, 1.4, IRON);
        line(ctx, 3.4, -5, 3.4, 5, 1.4, IRON);
        ctx.restore();
    }

    // The arm of a machine that throws: 0 at rest, 1 thrown.
    function thrown(tank) {
        var k = tank.kick || 0; // 1 when it has just fired, then down to 0
        return k > 0.85 ? (1 - k) / 0.15 : k / 0.85;
    }

    var MACHINES = {
        cannon: function (ctx, tank) {
            var x = tank.x, y = tank.y, a = aimOf(tank), d = a.dir;
            var back = (tank.kick > 0.6 ? (tank.kick - 0.6) * 2.5 : 0) * 5;
            pennant(ctx, tank, x - d * 13, y, d);
            beam(ctx, x + d * 2, y - 2, x - d * 14, y + 6, 4);   // trail
            ctx.save();
            ctx.translate(x - a.x * back, y - 4 - a.y * back);
            ctx.rotate(Math.atan2(a.y, a.x));
            ctx.fillStyle = BRONZE_DARK;
            ctx.beginPath();
            ctx.moveTo(-8, -4.6);
            ctx.lineTo(20, -2.9);
            ctx.lineTo(20, 2.9);
            ctx.lineTo(-8, 4.6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = BRONZE;
            ctx.fillRect(-7.5, -3.6, 27, 5.2);
            ctx.fillStyle = BRONZE_LIGHT;
            ctx.fillRect(-7, -2.8, 26.5, 1.4);
            ctx.fillStyle = BRONZE_DARK;
            [-5, 3, 11].forEach(function (b) { ctx.fillRect(b, -4.3, 1.4, 8.6); });
            ctx.fillStyle = BRONZE;
            ctx.fillRect(18.5, -3.9, 2.6, 7.8);                  // muzzle ring
            ctx.beginPath();
            ctx.arc(-9.5, 0, 2.1, 0, 7);                         // knob
            ctx.fill();
            ctx.restore();
            wheel(ctx, x + d, y - 0.5, 8.6, x * 0.11);
        },
        catapult: function (ctx, tank) {
            var x = tank.x, y = tank.y, d = aimOf(tank).dir, k = thrown(tank);
            var id = tank.weapon().id;
            beam(ctx, x - 15, y + 2.5, x + 15, y + 2.5, 3.4);
            beam(ctx, x + d * 7, y + 2, x + d * 3, y - 13, 2.6); // upright with its stay
            beam(ctx, x + d * 14, y + 2, x + d * 3, y - 12, 1.8);
            var rest = 2.86, up = 1.45;                          // rad, for d = 1
            var ang = rest + (up - rest) * k;
            var px = x - d * 3, py = y + 1;
            var ex = px + d * Math.cos(ang) * 22, ey = py - Math.sin(ang) * 22;
            beam(ctx, px, py, ex, ey, 2.6);
            ctx.fillStyle = WOOD_DARK;                           // cup
            ctx.beginPath();
            ctx.arc(ex, ey, 4, 0, 7);
            ctx.fill();
            if (!(tank.kick > 0)) {
                if (id === 'greekFire') pot(ctx, ex, ey - 4);
                else if (id === 'powderKeg') keg(ctx, ex, ey - 4);
                else boulder(ctx, ex, ey - 4, 5.4, 0.4);
            }
            ctx.strokeStyle = '#d8c8a0';                         // twisted rope
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, 7);
            ctx.stroke();
            flag(ctx, tank.country, x - 5 + d * 4, y - 1.5, 10, 6);
            wheel(ctx, x - 11, y + 4, 4.2, x * 0.2);
            wheel(ctx, x + 11, y + 4, 4.2, x * 0.2);
        },
        trebuchet: function (ctx, tank) {
            var x = tank.x, y = tank.y, d = aimOf(tank).dir, k = thrown(tank);
            beam(ctx, x - 14, y + 6, x + 14, y + 6, 3);
            beam(ctx, x - 10, y + 5, x, y - 15, 2.6);
            beam(ctx, x + 10, y + 5, x, y - 15, 2.6);
            beam(ctx, x - 6, y - 3, x + 6, y - 3, 1.6);
            flag(ctx, tank.country, x - 5, y - 2, 10, 6);
            var rest = 3.62, up = 1.2;
            var ang = rest + (up - rest) * k;
            var px = x, py = y - 15, c = d * Math.cos(ang), s = -Math.sin(ang);
            beam(ctx, px - c * 9, py - s * 9, px + c * 23, py + s * 23, 2.6);
            ctx.fillStyle = IRON;                                // counterweight hangs
            ctx.fillRect(px - c * 9 - 4.5, py - s * 9 - 1, 9, 9);
            ctx.fillStyle = '#4b4f57';
            ctx.fillRect(px - c * 9 - 4.5, py - s * 9 - 1, 9, 2);
            var ex = px + c * 23, ey = py + s * 23;
            if (!(tank.kick > 0)) {
                line(ctx, ex, ey, ex + d * 8, y + 4, 0.9, '#d8c8a0'); // sling
                boulder(ctx, ex + d * 9, y + 2.5, 4.6, 0.9);
            } else {
                line(ctx, ex, ey, ex + d * 7, ey + 5, 0.9, '#d8c8a0');
            }
        },
        ballista: function (ctx, tank) {
            var x = tank.x, y = tank.y, a = aimOf(tank), d = a.dir;
            pennant(ctx, tank, x - d * 12, y, d);
            beam(ctx, x - d * 9, y + 6, x, y - 4, 2.6);
            beam(ctx, x + d * 9, y + 6, x, y - 4, 2.6);
            wheel(ctx, x - 9, y + 4, 4.2, x * 0.2);
            wheel(ctx, x + 9, y + 4, 4.2, x * 0.2);
            var loose = tank.kick > 0;
            ctx.save();
            ctx.translate(x, y - 5);
            ctx.rotate(Math.atan2(a.y, a.x));
            line(ctx, -13, 0, 15, 0, 4.4, WOOD_DARK);
            line(ctx, -13, 0, 15, 0, 3, WOOD);
            var tip = loose ? 7 : 4, nock = loose ? 9 : -8;
            ctx.strokeStyle = WOOD_DARK;                         // limbs
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(tip, -12);
            ctx.quadraticCurveTo(14, -7, 12, 0);
            ctx.quadraticCurveTo(14, 7, tip, 12);
            ctx.stroke();
            ctx.strokeStyle = '#e6dcc0';                         // string
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(tip, -12);
            ctx.lineTo(nock, 0);
            ctx.lineTo(tip, 12);
            ctx.stroke();
            if (!loose) shaft(ctx, 20, 26, 1.8);
            ctx.restore();
        },
        bow: function (ctx, tank) {
            var x = tank.x, y = tank.y, a = aimOf(tank), d = a.dir;
            beam(ctx, x - 13, y + 5, x + 13, y + 5, 3);
            wheel(ctx, x - 9, y + 5, 3.6, x * 0.2);
            wheel(ctx, x + 9, y + 5, 3.6, x * 0.2);
            var loose = tank.kick > 0.3;
            [-6, 0, 6].forEach(function (off, i) {
                ctx.save();
                ctx.translate(x + off, y - 5);
                ctx.rotate(Math.atan2(a.y, a.x));
                ctx.strokeStyle = WOOD_LIGHT;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(2, 0, 11, -1.15, 1.15);
                ctx.stroke();
                ctx.strokeStyle = '#e6dcc0';
                ctx.lineWidth = 0.7;
                ctx.beginPath();
                ctx.moveTo(2 + Math.cos(1.15) * 11, -Math.sin(1.15) * 11);
                ctx.lineTo(loose ? 6.5 : -2, 0);
                ctx.lineTo(2 + Math.cos(1.15) * 11, Math.sin(1.15) * 11);
                ctx.stroke();
                if (!loose || i === 1) shaft(ctx, 15, 17, 1);
                ctx.restore();
            });
            flag(ctx, tank.country, x - 7, y - 1, 14, 6); // painted on the shield in front
        }
    };

    // An arrow or bolt along +x with its tip at tipX.
    function shaft(ctx, tipX, len, w) {
        line(ctx, tipX - len, 0, tipX, 0, w, '#d9c39a');
        ctx.fillStyle = '#c3cad2';
        ctx.beginPath();
        ctx.moveTo(tipX + 3 * w, 0);
        ctx.lineTo(tipX - w, -1.7 * w);
        ctx.lineTo(tipX - w, 1.7 * w);
        ctx.fill();
        ctx.fillStyle = '#e9e4da';
        ctx.fillRect(tipX - len, -1.5 * w, 4 * w, 3 * w);
        line(ctx, tipX - len, 0, tipX - len + 4 * w, 0, w * 0.8, '#b0413a');
    }

    function draw(ctx, tank, isActive) {
        ctx.lineCap = 'butt';
        MACHINES[tank.weapon().old](ctx, tank);
        if (isActive && ['catapult', 'trebuchet'].indexOf(tank.weapon().old) >= 0) aimDots(ctx, tank);
    }

    // ------------------------------------------------------------- shots

    function tail(ctx, p, color) {
        ctx.fillStyle = color;
        for (var i = Math.max(0, p.trail.length - 26); i < p.trail.length; i++) ctx.fillRect(p.trail[i].x - 0.8, p.trail[i].y - 0.8, 1.6, 1.6);
    }

    function along(ctx, p, f) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        f();
        ctx.restore();
    }

    var SHOTS = {
        cannonball: function (ctx, p) {
            tail(ctx, p, 'rgba(230,230,230,0.45)');
            ctx.fillStyle = '#1d1f23';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.6, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#8b929c';
            ctx.beginPath();
            ctx.arc(p.x - 1.5, p.y - 1.6, 1.4, 0, 7);
            ctx.fill();
        },
        grapeshot: function (ctx, p) {
            ctx.fillStyle = '#23262b';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.2, 0, 7);
            ctx.fill();
            line(ctx, p.x, p.y, p.x - p.vx * 0.02, p.y - p.vy * 0.02, 1, 'rgba(240,240,240,0.5)');
        },
        catapult: function (ctx, p) {
            if (p.roll === undefined) tail(ctx, p, 'rgba(230,230,230,0.35)');
            boulder(ctx, p.x, p.y, 9, p.turn);
        },
        trebuchet: function (ctx, p) {
            tail(ctx, p, 'rgba(230,230,230,0.35)');
            boulder(ctx, p.x, p.y, 10, p.t * 2);
        },
        ballista: function (ctx, p) {
            along(ctx, p, function () {
                line(ctx, -46, 0, -22, 0, 1, 'rgba(255,255,255,0.35)');
                shaft(ctx, 4, 26, 1.8);
            });
        },
        arrows: function (ctx, p) { along(ctx, p, function () { shaft(ctx, 2, 14, 0.9); }); },
        greekFire: function (ctx, p) {
            tail(ctx, p, 'rgba(255,150,50,0.6)');
            pot(ctx, p.x, p.y, p.t * 6);
            ctx.fillStyle = '#ffb040';
            ctx.beginPath();
            ctx.arc(p.x, p.y - 5, 2 + Math.sin(p.t * 40), 0, 7);
            ctx.fill();
        },
        powderKeg: function (ctx, p) { keg(ctx, p.x, p.y, p.turn); },
        kangaroo: function (ctx, p) {
            var d = p.vx >= 0 ? 1 : -1;
            ctx.save();
            ctx.translate(p.x, p.y - 8);
            ctx.scale(d, 1);
            ctx.fillStyle = '#a8703c';
            [[-4, 2, 8, 6, 0.5], [3, -5, 6, 4, 1], [8, -13, 4, 3, 0], [8, -18, 1.2, 4, 0.2], [2, 9, 7, 1.6, -p.vy / 400]].forEach(function (e) { ctx.beginPath(); ctx.ellipse(e[0], e[1], e[2], e[3], e[4], 0, 7); ctx.fill(); });
            line(ctx, -9, 5, -19, 9 - p.vy * 0.02, 3, '#a8703c');
            ctx.fillStyle = '#d02020';
            ctx.beginPath();
            ctx.arc(11 + 3 * Math.sin(p.t * 18), -6, 2.8, 0, 7);
            ctx.fill();
            ctx.restore();
        },
        duck: function (ctx, p) {
            var d = p.vx >= 0 ? 1 : -1, q = 1 + 0.2 * (p.squash || 0) * Math.sin((p.squash || 0) * 9);
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.scale(d * q, 2 - q);
            ctx.fillStyle = '#ffd21f';
            [[-2, 7, 18, 12, 0], [-17, 0, 7, 4, 0.7], [7, -9, 11, 10.5, 0]].forEach(function (e) { ctx.beginPath(); ctx.ellipse(e[0], e[1], e[2], e[3], e[4], 0, 7); ctx.fill(); });
            ctx.fillStyle = '#ff7a1a';
            ctx.beginPath();
            ctx.ellipse(18, -8, 6, 2.6, 0, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(10, -12, 2.2, 0, 7);
            ctx.fill();
            ctx.restore();
        },
        railgun: function (ctx, p) {
            if (p.fromX === undefined) return;
            line(ctx, p.fromX, p.fromY, p.x, p.y, 7, 'rgba(90,170,255,0.35)');
            line(ctx, p.fromX, p.fromY, p.x, p.y, 2, '#eaf6ff');
        }
    };
    Object.keys(SHOTS).forEach(function (id) { SE.Projectile.DRAWS[id] = SHOTS[id]; });

    // Arrows and bolts in the ground, until it moves away under them.
    function drawStuck(ctx, stuck, hm) {
        for (var i = stuck.length - 1; i >= 0; i--) {
            var s = stuck[i];
            if (Math.abs(hm[Math.round(s.x)] - s.ground) > 7) { stuck.splice(i, 1); continue; }
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.a);
            ctx.globalAlpha = 0.9;
            shaft(ctx, 3, s.kind === 'bolt' ? 24 : 13, s.kind === 'bolt' ? 1.6 : 0.9);
            ctx.restore();
        }
    }

    SE.machines = { draw: draw, drawStuck: drawStuck };
})(window.SE);
