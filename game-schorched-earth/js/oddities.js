// The unreasonable weapons: a piano, a rubber duck, a kangaroo and their
// friends. Pure rules, no drawing; kinds of shots go into Projectile.KINDS as
// in arsenal.js, things that go on after landing into SE.hazards as in
// elements.js. Events beside those:
//   {type: 'crash', x, y}        the piano has arrived
//   {type: 'squeak', x, y}       the duck has touched something
//   {type: 'swap', a, b}         two tanks changed places
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var KINDS = SE.Projectile.KINDS;
    var H = SE.hazards.helpers;
    var clamp = H.clamp, col = H.col;
    var GRACE = 0.25;
    var GONE = [{ type: 'fizzle' }];

    function at(hm, x) { return hm[clamp(Math.round(x), 0, hm.length - 1)]; }

    function fly(p, dt, wind, W, Hh) {
        SE.physics.step(p, wind, dt);
        if (!p.trail.length || p.t - p.trail[p.trail.length - 1].t > 0.03) p.trail.push({ x: p.x, y: p.y, t: p.t });
        return !(SE.physics.edge(p, W) || p.y > Hh + 50);
    }

    function touching(p, tanks, reach) {
        return tanks.filter(function (t) {
            return t.alive && !t.air && !(t === p.shooter && p.t < GRACE) && Math.hypot(t.x - p.x, t.y - p.y) < reach;
        });
    }

    function ride(hm, tanks) {
        tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(hm); });
    }

    // ------------------------------------------------------------- kangaroo: goes off, and hops on

    var HOPS = 4, HOP_RADIUS = 24, HOP_DAMAGE = 24;
    KINDS.hopper = {
        update: function (p, dt, wind, hm, W, Hh, tanks) {
            if (!fly(p, dt, wind, W, Hh)) return GONE;
            var struck = p.t > (p.next || 0) && touching(p, tanks, 14).length > 0;
            var down = p.x >= 0 && p.x <= W - 1 && p.y >= at(hm, p.x);
            if (!struck && !down) return null;
            var y = Math.min(p.y, at(hm, p.x));
            p.hops = (p.hops || 0) + 1;
            if (p.hops > HOPS) return [{ type: 'explode', x: p.x, y: y }];
            H.blast(p.x, y, HOP_RADIUS, HOP_DAMAGE, { hm: hm, tanks: tanks, H: Hh }, 'kick', p.notes);
            // off again, a little lower every time, the way it was going
            var dir = p.vx >= 0 ? 1 : -1, g = SE.physics.GRAVITY;
            p.vx = dir * clamp(Math.abs(p.vx) * 0.9, 45, 110) * Math.sqrt(g / 240);
            p.vy = -(215 - 22 * p.hops) * Math.sqrt(g / 240);
            p.y = Math.min(y, at(hm, p.x)) - 3;
            p.next = p.t + 0.2;
            return null;
        }
    };

    // ------------------------------------------------------------- rubber duck

    var DUCK = { r: 21, spring: 0.66, bounces: 7, life: 9, damage: 20 };
    KINDS.duck = {
        update: function (p, dt, wind, hm, W, Hh, tanks) {
            var fx = p.x;
            if (!fly(p, dt, wind, W, Hh)) return GONE;
            p.turn = (p.turn || 0) + p.vx * 0.012 * dt;
            p.squash = Math.max(0, (p.squash || 0) - dt * 3.5);
            var bounced = false;
            // the highest ground under its belly carries it
            if (p.x >= 0 && p.x <= W - 1) {
                var into = -Infinity, where = 0;
                for (var k = -DUCK.r + 3; k <= DUCK.r - 3; k += 3) {
                    var low = p.y + Math.sqrt(DUCK.r * DUCK.r - k * k) - at(hm, p.x + k);
                    if (low > into) { into = low; where = k; }
                }
                if (into > 0) {
                    var nx = -where / DUCK.r, ny = -Math.sqrt(1 - nx * nx), v = p.vx * nx + p.vy * ny;
                    if (v < 0) {
                        bounced = v < -25;
                        p.vx -= (1 + DUCK.spring) * v * nx;
                        p.vy -= (1 + DUCK.spring) * v * ny;
                        p.vx *= 0.96;
                    }
                    p.x += nx * Math.min(into, 6);
                    p.y -= Math.min(into, 30);
                    if (into > 30) { p.vx = -p.vx * 0.7; p.x = fx; } // a cliff
                }
            }
            touching(p, tanks, DUCK.r + 7).forEach(function (t) {
                if (p.struck.has(t)) return;
                p.struck.add(t);
                var before = p.notes.length;
                H.hurt(t, DUCK.damage, 'duck', p.notes);
                for (; before < p.notes.length; before++) p.notes[before].x = p.x;
                p.vy = -Math.max(120, Math.abs(p.vy) * 0.8) * Math.sqrt(SE.env.gravity);
                bounced = true;
            });
            if (bounced) {
                p.squash = 1;
                p.hits = (p.hits || 0) + 1;
                p.notes.push({ type: 'squeak', x: p.x, y: p.y + DUCK.r });
                if (p.hits % 2 === 0) p.struck.clear(); // a tank can be squeaked twice
            }
            if ((p.hits || 0) >= DUCK.bounces || p.t > DUCK.life) return [{ type: 'explode', x: p.x, y: Math.min(p.y + DUCK.r * 0.6, at(hm, p.x)) }];
            return null;
        }
    };

    // ------------------------------------------------------------- rail gun: straight, through everything

    var RAIL = { reach: 13, dig: 11, ground: 520 };
    KINDS.rail = {
        update: function (p, dt, wind, hm, W, Hh, tanks) {
            if (p.fromX === undefined) { p.fromX = p.x; p.fromY = p.y; }
            var ox = p.x, oy = p.y;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            var n = Math.max(1, Math.ceil(Math.hypot(p.x - ox, p.y - oy)));
            for (var i = 1; i <= n; i++) {
                var x = ox + (p.x - ox) * i / n, y = oy + (p.y - oy) * i / n;
                for (var k = 0; k < tanks.length; k++) {
                    var t = tanks[k];
                    if (!t.alive || t === p.shooter || p.struck.has(t) || Math.hypot(t.x - x, t.y - y) > RAIL.reach) continue;
                    p.struck.add(t);
                    var before = p.notes.length;
                    H.hurt(t, p.weapon.maxDamage, 'rail gun', p.notes);
                    for (; before < p.notes.length; before++) p.notes[before].x = x;
                }
                // the ground above the hole falls into it
                var c = Math.round(x);
                if (c < 0 || c > W - 1 || c === p.lastCol || y < hm[c]) continue;
                p.lastCol = c;
                p.through = (p.through || 0) + 1;
                SE.terrain.dig(hm, c, RAIL.dig * SE.env.blast, Hh);
            }
            ride(hm, tanks);
            if ((p.through || 0) > RAIL.ground || p.x < -40 || p.x > W + 40 || p.y < -60 || p.y > Hh) return [{ type: 'rest', x: p.x, y: p.y }];
            return null;
        }
    };

    // ------------------------------------------------------------- piano

    var PIANO = { whistle: 0.7, from: -70, rest: 1.1, half: 22, damage: 95, crater: 17 };

    function stepPiano(hz, dt, w) {
        var events = [];
        if (hz.landed) {
            if (hz.t - hz.landed > PIANO.rest) hz.done = true;
            return events;
        }
        hz.y = PIANO.from + 0.5 * 620 * Math.pow(Math.max(0, hz.t - PIANO.whistle), 2);
        hz.turn = 0.14 * Math.sin(hz.t * 3);
        var under = null;
        w.tanks.forEach(function (t) { if (t.alive && !t.air && Math.abs(t.x - hz.x) < PIANO.half + 8 && (!under || t.y < under.y)) under = t; });
        var stop = w.hm[col(w, hz.x)] - 11;
        if (under && under.y - 18 < stop && Math.abs(under.x - hz.x) < 16) stop = under.y - 18;
        if (hz.y < stop) return events;
        hz.y = stop;
        hz.landed = hz.t;
        events.push({ type: 'crash', x: hz.x, y: stop + 10 });
        w.tanks.forEach(function (t) {
            if (!t.alive || t.air) return;
            var d = Math.abs(t.x - hz.x);
            if (d < PIANO.half + 10 && Math.abs(t.y - hz.y) < 50) H.hurt(t, PIANO.damage * (1 - 0.6 * d / (PIANO.half + 10)), 'piano', events);
        });
        SE.terrain.carve(w.hm, hz.x, w.hm[col(w, hz.x)], PIANO.crater * SE.env.blast, w.H);
        H.ride(w);
        return events;
    }

    // ------------------------------------------------------------- meteors

    var METEORS = { count: 11, every: 0.24, first: 0.7, spread: 150, radius: 25, damage: 30, speed: 430 };

    function initMeteors(hz, hm, opts) {
        hz.rocks = [];
        hz.next = 0;
        hz.dir = opts.dir || 1;
    }

    function stepMeteors(hz, dt, w) {
        var events = [];
        while (hz.next < METEORS.count && hz.t > METEORS.first + hz.next * METEORS.every) {
            hz.next++;
            var x = clamp(hz.x + (hz.rng() + hz.rng() - 1) * METEORS.spread, 6, w.W - 7);
            var lean = hz.dir * (0.45 + 0.25 * hz.rng()), size = 0.7 + 0.6 * hz.rng();
            var y = w.hm[col(w, x)], up = y + 60;
            hz.rocks.push({ x: x - lean * up, y: -60, vx: lean * METEORS.speed, vy: METEORS.speed, size: size, t: 0, seed: hz.rng() });
        }
        hz.rocks = hz.rocks.filter(function (r) {
            r.t += dt;
            r.x += r.vx * dt;
            r.y += r.vy * dt;
            if (r.y > w.H + 20 || r.x < -700 || r.x > w.W + 700) return false;
            var hit = r.x >= 0 && r.x <= w.W - 1 && r.y >= w.hm[col(w, r.x)];
            hit = hit || w.tanks.some(function (t) { return t.alive && !t.air && Math.hypot(t.x - r.x, t.y - r.y) < 15; });
            if (!hit) return true;
            H.blast(r.x, Math.min(r.y, w.hm[col(w, r.x)]), METEORS.radius * r.size, METEORS.damage * r.size, w, 'meteor', events);
            return false;
        });
        if (hz.next >= METEORS.count && !hz.rocks.length) hz.done = true;
        return events;
    }

    // ------------------------------------------------------------- swap: the shooter and whoever is nearest change places

    var SWAP = { reach: 190, at: 0.7, life: 1.5 };

    function initSwap(hz, hm, opts) { hz.owner = opts.owner || null; }

    function stepSwap(hz, dt, w) {
        var events = [];
        hz.strength = Math.sin(Math.PI * clamp(hz.t / SWAP.life, 0, 1));
        if (!hz.swapped && hz.t >= SWAP.at) {
            hz.swapped = true;
            var me = hz.owner && w.tanks.indexOf(hz.owner) >= 0 && hz.owner.alive && !hz.owner.air ? hz.owner : null, best = null;
            if (me) {
                w.tanks.forEach(function (t) {
                    var d = Math.abs(t.x - hz.x);
                    if (t !== me && t.alive && !t.air && d < SWAP.reach && (!best || d < best.d)) best = { d: d, t: t };
                });
            }
            if (best) {
                var x = me.x;
                me.x = best.t.x;
                best.t.x = x;
                H.ride(w);
                events.push({ type: 'swap', a: me, b: best.t });
            }
        }
        if (hz.t > SWAP.life) hz.done = true;
        return events;
    }

    SE.hazards.register('piano', function (hz) { hz.y = PIANO.from; hz.landed = 0; hz.turn = 0; }, stepPiano);
    SE.hazards.register('meteors', initMeteors, stepMeteors);
    SE.hazards.register('swap', initSwap, stepSwap);
    Object.assign(SE.hazards, { PIANO: PIANO, METEORS: METEORS, SWAP: SWAP, DUCK: DUCK });
})(window.SE);
