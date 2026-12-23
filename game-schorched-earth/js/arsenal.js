// The old weapons: shots that do not simply explode. Each kind is an entry of
// SE.Projectile.KINDS with an update like Projectile.prototype.update; what
// happens on the way goes into p.notes (events as in hazards.js, and 'thud' and
// 'stick'), which the game and the trials of sim.js empty after every step.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var KINDS = SE.Projectile.KINDS;
    var hurt = SE.hazards.helpers.hurt;
    var GRACE = 0.25;    // s in which a shot does not hit the tank that fired it
    var GONE = [{ type: 'fizzle' }];

    function at(hm, x) { return hm[Math.max(0, Math.min(hm.length - 1, Math.round(x)))]; }

    // One step of free flight. False when it has left the map.
    function fly(p, dt, wind, W, H) {
        SE.physics.step(p, wind, dt);
        if (!p.trail.length || p.t - p.trail[p.trail.length - 1].t > 0.03) p.trail.push({ x: p.x, y: p.y, t: p.t });
        return !(SE.physics.edge(p, W) || p.y > H + 50);
    }

    // Hits every tank within reach once; returns how many. dmg may be a function of the tank.
    function strike(p, tanks, reach, dmg, why) {
        var n = 0;
        for (var i = 0; i < tanks.length; i++) {
            var t = tanks[i];
            if (!t.alive || t.air || p.struck.has(t)) continue;
            if (t === p.shooter && p.t < GRACE) continue;
            if (Math.hypot(t.x - p.x, t.y - p.y) >= reach) continue;
            p.struck.add(t);
            n++;
            var before = p.notes.length;
            hurt(t, dmg, why, p.notes);
            for (; before < p.notes.length; before++) p.notes[before].x = p.x;
        }
        return n;
    }

    // Off the ground at p, if it is in it. Returns the speed into the ground, 0 if it is not.
    function bounce(p, hm, fromX, fromY, spring, slide) {
        var g = at(hm, p.x);
        if (p.x < 0 || p.x > hm.length - 1 || p.y < g) return 0;
        var slope = (at(hm, p.x + 4) - at(hm, p.x - 4)) / 8;
        var len = Math.sqrt(1 + slope * slope);
        var nx = slope / len, ny = -1 / len; // out of the ground
        var into = -(p.vx * nx + p.vy * ny);
        if (into > 0) {
            var tx = p.vx + into * nx, ty = p.vy + into * ny; // along it
            p.vx = tx * slide + nx * into * spring;
            p.vy = ty * slide + ny * into * spring;
        }
        // into a wall: back to where it came from
        if (p.y - g > 14) { p.x = fromX; p.y = Math.min(fromY, at(hm, fromX) - 1); }
        else p.y = g - 0.5;
        return Math.max(into, 0.01);
    }

    // Rolling on the ground at p.roll px/s.
    function roll(p, dt, hm, radius, friction) {
        var slope = (at(hm, p.x + 6) - at(hm, p.x - 6)) / 12; // > 0: down to the right
        p.roll += SE.physics.GRAVITY * 0.7 * slope / (1 + slope * slope) * dt;
        p.roll -= Math.sign(p.roll) * Math.min(Math.abs(p.roll), friction * dt);
        var dir = p.roll >= 0 ? 1 : -1;
        if ((at(hm, p.x) - at(hm, p.x + dir * 6)) / 6 > 1.7) p.roll *= -0.25; // a wall
        p.x += p.roll * dt;
        p.y = at(hm, p.x) - radius + 1;
        p.turn = (p.turn || 0) + p.roll / radius * dt;
    }

    // ------------------------------------------------------------- cannonball

    KINDS.ball = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            var fx = p.x, fy = p.y;
            if (!fly(p, dt, wind, W, H)) return GONE;
            var v = Math.hypot(p.vx, p.vy);
            if (strike(p, tanks, 16, p.weapon.maxDamage * Math.min(1, 0.12 + v / 480), 'shot')) {
                p.vx *= 0.55;
                p.vy *= 0.55;
            }
            var hit = bounce(p, hm, fx, fy, 0.42, 0.8);
            if (hit > 0) {
                p.bounces = (p.bounces || 0) + 1;
                if (hit > 40) {
                    p.notes.push({ type: 'thud', x: p.x, y: p.y, power: hit });
                    SE.terrain.carve(hm, p.x, p.y, Math.min(9, 3 + hit / 45), H);
                    tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(hm); });
                }
                if (p.bounces > 7 || Math.hypot(p.vx, p.vy) < 55) return [{ type: 'rest', x: p.x, y: p.y }];
            }
            return null;
        }
    };

    // ------------------------------------------------------------- catapult boulder

    KINDS.boulder = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            var R = 9, v;
            if (p.roll === undefined) {
                if (!fly(p, dt, wind, W, H)) return GONE;
                p.turn = (p.turn || 0) + p.vx * 0.02 * dt;
                v = Math.hypot(p.vx, p.vy);
                strike(p, tanks, 20, p.weapon.maxDamage * Math.min(1, 0.4 + v / 500), 'crushed');
                if (p.x < 0 || p.x > W - 1 || p.y < at(hm, p.x) - R + 2) return null;
                p.notes.push({ type: 'thud', x: p.x, y: p.y, power: v });
                SE.terrain.carve(hm, p.x, at(hm, p.x), 11, H);
                tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(hm); });
                p.roll = p.vx * 0.7;
                p.rolled = 0;
                return null;
            }
            roll(p, dt, hm, R, 30);
            p.rolled += dt;
            if (p.x < 3 || p.x > W - 4) {
                if (SE.env.walls === 'open') return GONE;
                if (SE.env.walls === 'bounce') { p.x = p.x < 3 ? 3 : W - 4; p.roll *= -0.6; } else p.x = p.x < 3 ? W - 5 : 4;
            }
            v = Math.abs(p.roll);
            if (v > 25 && strike(p, tanks, 20, 14 + v * 0.16, 'crushed')) p.roll *= 0.6;
            p.slow = v < 14 ? (p.slow || 0) + dt : 0;
            if (p.slow > 0.3 || p.rolled > 5) {
                p.notes.push({ type: 'thud', x: p.x, y: p.y, power: 60 });
                return [{ type: 'rest', x: p.x, y: p.y }];
            }
            return null;
        }
    };

    // ------------------------------------------------------------- powder keg

    KINDS.keg = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            if (p.fuse !== undefined) {
                p.fuse -= dt;
                if (p.fuse <= 0) return [{ type: 'explode', x: p.x, y: Math.min(p.y, at(hm, p.x)) }];
            }
            if (p.roll !== undefined) {
                roll(p, dt, hm, 7, 34);
                p.x = Math.max(4, Math.min(W - 5, p.x));
                return null;
            }
            var fx = p.x, fy = p.y;
            if (!fly(p, dt, wind, W, H)) return GONE;
            p.turn = (p.turn || 0) + p.vx * 0.03 * dt;
            var hit = bounce(p, hm, fx, fy - 6, 0.34, 0.75);
            if (hit > 0) {
                if (p.fuse === undefined) p.fuse = p.weapon.fuse;
                if (hit > 30) p.notes.push({ type: 'thud', x: p.x, y: p.y, power: hit * 0.6 });
                if (hit < 45) p.roll = p.vx;
            }
            return null;
        }
    };

    // ------------------------------------------------------------- ballista bolt

    KINDS.bolt = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            if (!fly(p, dt, wind, W, H)) return GONE;
            if (strike(p, tanks, 15, p.weapon.maxDamage * (p.struck.size ? 0.65 : 1), 'bolt')) {
                p.vx *= 0.75;
                p.vy *= 0.75;
            }
            if (p.x >= 0 && p.x <= W - 1 && p.y > at(hm, p.x)) {
                if (!p.dirt) p.notes.push({ type: 'thud', x: p.x, y: p.y, power: 90 });
                p.dirt = (p.dirt || 0) + Math.hypot(p.vx, p.vy) * dt;
                if (p.dirt > p.weapon.pierce) {
                    p.notes.push({ type: 'stick', x: p.x, y: p.y, a: Math.atan2(p.vy, p.vx), kind: 'bolt' });
                    return [{ type: 'rest', x: p.x, y: p.y }];
                }
            }
            return null;
        }
    };

    // ------------------------------------------------------------- arrows and grapeshot

    KINDS.arrow = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            if (!fly(p, dt, wind, W, H)) return GONE;
            if (strike(p, tanks, 14, p.weapon.maxDamage, 'arrow')) return [{ type: 'rest' }];
            if (p.x < 0 || p.x > W - 1 || p.y < at(hm, p.x)) return null;
            p.notes.push({ type: 'stick', x: p.x, y: p.y, a: Math.atan2(p.vy, p.vx), kind: 'arrow' });
            return [{ type: 'rest' }];
        }
    };

    KINDS.pellet = {
        update: function (p, dt, wind, hm, W, H, tanks) {
            if (!fly(p, dt, wind, W, H)) return GONE;
            // small balls lose their force in the air
            var force = Math.max(0.25, Math.exp(-Math.max(0, p.t - 0.5) * 0.8));
            if (strike(p, tanks, 14, p.weapon.maxDamage * force, 'shot')) return [{ type: 'rest' }];
            if (p.x < 0 || p.x > W - 1 || p.y < at(hm, p.x)) return null;
            p.notes.push({ type: 'thud', x: p.x, y: p.y, power: 25 });
            SE.terrain.carve(hm, p.x, p.y, 4, H);
            tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(hm); });
            return [{ type: 'rest' }];
        }
    };
})(window.SE);
