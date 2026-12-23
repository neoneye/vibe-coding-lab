// Weapons that keep going after they land: storm, quake, twister, black hole.
// Pure rules, no drawing. A hazard is stepped with a world
//   w = {hm, tanks, wind, W, H}
// changes it, and returns what happened as events:
//   {type: 'hit', tank, dmg, why}          hit points are already taken
//   {type: 'blast', x, y, radius}          an explosion, already applied
//   {type: 'bolt', x, y}                   a lightning strike
//   {type: 'lift', tank} {type: 'land', tank}
// Randomness comes from the hazard's own seed, so a trial can be repeated.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var NONE = [];

    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
    function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function col(w, x) { return clamp(Math.round(x), 0, w.hm.length - 1); }

    // Takes whole hit points and reports it.
    function hurt(tank, dmg, why, events) {
        dmg = Math.min(tank.hp, Math.round(dmg));
        if (dmg <= 0 || !tank.alive) return;
        tank.hp -= dmg;
        if (tank.hp === 0) tank.alive = false;
        events.push({ type: 'hit', tank: tank, dmg: dmg, why: why });
    }

    // Steady damage: collects fractions, and reports once in settleHeat.
    function heat(hz, tank, amount) {
        var before = hz.heat.get(tank) || 0;
        hz.heat.set(tank, before + amount);
        var dmg = Math.min(tank.hp, Math.floor(before + amount) - Math.floor(before));
        if (dmg <= 0) return;
        tank.hp -= dmg;
        hz.taken.set(tank, (hz.taken.get(tank) || 0) + dmg);
        if (tank.hp === 0) tank.alive = false;
    }

    function settleHeat(hz, why, events, all) {
        hz.taken.forEach(function (dmg, tank) {
            if (!all && tank.alive) return;
            hz.taken.delete(tank);
            events.push({ type: 'hit', tank: tank, dmg: dmg, why: why });
        });
    }

    function blast(x, y, radius, maxDamage, w, why, events) {
        var hits = SE.applyExplosion(x, y, { type: 'missile', radius: radius, maxDamage: maxDamage },
            w.hm, w.tanks, w.H);
        events.push({ type: 'blast', x: x, y: y, radius: radius * SE.env.blast });
        hits.forEach(function (h) {
            events.push({ type: 'hit', tank: h.tank, dmg: h.dmg, why: h.fall ? 'fall' : why });
        });
    }

    // Ground that moved under standing tanks.
    function ride(w) {
        w.tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(w.hm); });
    }

    // Keeps a tank that was put down at x clear of the others: the nearest
    // free place, so labels do not run into each other.
    function freeSpot(tank, x, w) {
        var edge = SE.drive.EDGE, gap = SE.drive.TANK_GAP;
        function free(at) {
            return at >= edge && at <= w.W - 1 - edge && w.tanks.every(function (t) {
                return t === tank || !t.alive || t.air || Math.abs(t.x - at) >= gap;
            });
        }
        x = clamp(Math.round(x), edge, w.W - 1 - edge);
        for (var d = 0; d < w.W; d++) {
            if (free(x + d)) return x + d;
            if (free(x - d)) return x - d;
        }
        return x;
    }

    // ------------------------------------------------------------- tanks in the air

    // tank.air = {vx, vy, top, spin, carried}. Falls until it lands.
    function fly(tank, dt, w, events) {
        var a = tank.air;
        a.vy += SE.physics.GRAVITY * dt;
        tank.x = clamp(tank.x + a.vx * dt, SE.drive.EDGE, w.W - 1 - SE.drive.EDGE);
        tank.y += a.vy * dt;
        tank.tilt = (tank.tilt || 0) + a.spin * dt;
        a.top = Math.min(a.top, tank.y);
        if (a.vy <= 0 || tank.y < w.hm[col(w, tank.x)] - SE.Tank.BODY_H / 2) return;
        var top = a.top;
        tank.air = null;
        tank.tilt = 0;
        tank.x = freeSpot(tank, tank.x, w);
        tank.settle(w.hm);
        events.push({ type: 'land', tank: tank });
        hurt(tank, tank.fallDamage(tank.y - top), 'fall', events);
    }

    // ------------------------------------------------------------- storm

    var STORM = {
        gather: 1.2, every: 0.5, strikes: 6, fade: 0.9,
        y: 84, half: 165,        // where the cloud hangs and how far to each side it strikes
        drift: 6,                // px/s per unit of wind
        metal: 30,               // a tank counts as this many px higher than it is
        direct: 24, near: 12, nearDist: 42,
        scar: 13                 // radius of the hole a bolt leaves
    };

    function stepStorm(hz, dt, w) {
        var events = [];
        hz.x = clamp(hz.x + w.wind * STORM.drift * dt, 0, w.W);
        hz.flash = Math.max(0, hz.flash - dt * 3.5);
        hz.bolts.forEach(function (b) { b.t += dt; });
        while (hz.next < STORM.strikes && hz.t >= STORM.gather + hz.next * STORM.every) {
            hz.next++;
            strike(hz, w, events);
        }
        if (hz.t >= STORM.gather + (STORM.strikes - 1) * STORM.every + STORM.fade) hz.done = true;
        return events;
    }

    // 0..1, how much of the storm is there
    function stormStrength(hz) {
        var end = STORM.gather + (STORM.strikes - 1) * STORM.every + STORM.fade;
        return smooth(0, STORM.gather, hz.t) * smooth(end, end - STORM.fade, hz.t);
    }

    // Lightning takes the highest point below the cloud, more or less; it
    // avoids a place it has just been.
    function strike(hz, w, events) {
        var best = null;
        function consider(x, top, tank) {
            var score = -top - 0.12 * Math.abs(x - hz.x) + hz.rng() * 24;
            hz.struck.forEach(function (sx) { score -= 62 * Math.exp(-Math.pow((sx - x) / 34, 2)); });
            if (!best || score > best.score) best = { score: score, x: x, y: top, tank: tank };
        }
        var from = col(w, hz.x - STORM.half), to = col(w, hz.x + STORM.half);
        for (var c = from; c <= to; c += 3) consider(c, w.hm[c], null);
        w.tanks.forEach(function (t) {
            if (t.alive && t.x >= from && t.x <= to) consider(t.x, t.y - 16 - STORM.metal, t);
        });
        var y = best.tank ? best.tank.y - 8 : best.y;
        hz.struck.push(best.x);
        hz.flash = 1;
        var fromX = clamp(hz.x + (hz.rng() - 0.5) * 120, best.x - 110, best.x + 110);
        hz.bolts.push({ t: 0, x: best.x, y: y, paths: boltPaths(fromX, STORM.y + 20, best.x, y, hz.rng) });
        events.push({ type: 'bolt', x: best.x, y: y, tank: best.tank });
        if (best.tank) hurt(best.tank, STORM.direct, 'lightning', events);
        else SE.terrain.carve(w.hm, best.x, best.y, STORM.scar, w.H);
        w.tanks.forEach(function (t) {
            if (!t.alive || t === best.tank) return;
            var d = Math.hypot(t.x - best.x, t.y - best.y);
            if (d < STORM.nearDist) hurt(t, STORM.near * (1 - d / STORM.nearDist) + 2, 'lightning', events);
        });
        ride(w);
    }

    // A jagged main channel and a few side branches, as lists of [x, y].
    function boltPaths(x0, y0, x1, y1, rng) {
        function jag(ax, ay, bx, by, rough) {
            var pts = [[ax, ay], [bx, by]];
            for (var k = 0; k < 6; k++) {
                var out = [pts[0]];
                for (var i = 1; i < pts.length; i++) {
                    var p = pts[i - 1], q = pts[i];
                    var len = Math.hypot(q[0] - p[0], q[1] - p[1]);
                    out.push([(p[0] + q[0]) / 2 + (rng() - 0.5) * len * rough,
                              (p[1] + q[1]) / 2 + (rng() - 0.5) * len * rough * 0.4], q);
                }
                pts = out;
            }
            return pts;
        }
        var main = jag(x0, y0, x1, y1, 0.42);
        var paths = [main];
        for (var b = 0; b < 5; b++) {
            var at = main[Math.floor(main.length * (0.15 + 0.6 * rng()))];
            var len = (y1 - at[1]) * (0.25 + 0.35 * rng());
            paths.push(jag(at[0], at[1], at[0] + (rng() - 0.5) * len * 1.6, at[1] + len, 0.5));
        }
        return paths;
    }

    // ------------------------------------------------------------- quake

    var QUAKE = {
        reach: 340, speed: 280,      // px, px/s
        shake: 1.2,                  // s that the ground heaves once the wave is there
        heave: 34, beats: 2.6,       // px, per second
        sigma: 46, level: 0.92,      // how far, and how much, peaks are evened out
        damage: 40
    };

    function startQuake(hz, hm) {
        hz.before = Float64Array.from(hm);
        hz.after = new Float64Array(hm.length);
        var kernel = [], sum = 0, r = QUAKE.sigma * 3;
        for (var i = -r; i <= r; i++) {
            var g = Math.exp(-i * i / (2 * QUAKE.sigma * QUAKE.sigma));
            kernel.push(g);
            sum += g;
        }
        for (var x = 0; x < hm.length; x++) {
            var k = QUAKE.level * smooth(QUAKE.reach, QUAKE.reach * 0.45, Math.abs(x - hz.x));
            hz.after[x] = hm[x];
            if (k === 0) continue;
            var s = 0;
            for (i = -r; i <= r; i++) s += kernel[i + r] * hm[clamp(x + i, 0, hm.length - 1)];
            hz.after[x] += (s / sum - hm[x]) * k;
        }
    }

    // The ground at column x, t seconds into the quake.
    function quakeGround(hz, x, t) {
        var d = Math.abs(x - hz.x);
        var since = t - d / QUAKE.speed;
        if (since <= 0 || d >= QUAKE.reach) return hz.before[x];
        var base = hz.before[x] + (hz.after[x] - hz.before[x]) * smooth(0.15, QUAKE.shake, since);
        if (since >= QUAKE.shake) return base;
        return base - QUAKE.heave * (1 - d / QUAKE.reach) * Math.sin(Math.PI * since / QUAKE.shake) *
            Math.sin(2 * Math.PI * QUAKE.beats * since);
    }

    function stepQuake(hz, dt, w) {
        var events = [];
        var last = QUAKE.reach / QUAKE.speed + QUAKE.shake;
        var end = hz.t >= last;
        for (var x = 0; x < w.hm.length; x++) {
            w.hm[x] = Math.min(SE.terrain.floorAt(w.hm, x, w.H), end ? hz.after[x] : quakeGround(hz, x, hz.t));
        }
        ride(w);
        w.tanks.forEach(function (t) {
            if (!t.alive || hz.shaken.has(t)) return;
            var d = Math.abs(t.x - hz.x);
            if (d >= QUAKE.reach || hz.t < d / QUAKE.speed + 0.3) return;
            hz.shaken.add(t);
            hurt(t, QUAKE.damage * (1 - d / QUAKE.reach) * (0.6 + 0.8 * prominence(hz.before, t.x)), 'quake', events);
        });
        if (end) {
            w.tanks.forEach(function (t) {
                if (!t.alive) return;
                var c = col(w, t.x);
                hurt(t, t.fallDamage(hz.after[c] - hz.before[c]), 'fall', events);
            });
            hz.done = true;
        }
        return events;
    }

    // 0..1: how much the place stands out above the land around it. Hilltops
    // shake harder than valleys.
    function prominence(hm, x) {
        var s = 0, n = 0;
        for (var i = -70; i <= 70; i += 10) { s += hm[clamp(Math.round(x) + i, 0, hm.length - 1)]; n++; }
        return clamp((s / n - hm[clamp(Math.round(x), 0, hm.length - 1)]) / 50, 0, 1);
    }

    // ------------------------------------------------------------- twister

    var TWISTER = {
        form: 0.6, live: 4.2, fade: 0.8,
        speed: 45, perWind: 6,      // px/s, and more per unit of wind
        reach: 26, grab: 12,        // px from the core that catches a tank, and the damage
        carry: 1.2, lift: 105,      // s, px/s
        orbit: 26, dig: 12          // px around the core; px/s of soil taken
    };

    function stepTwister(hz, dt, w) {
        var events = [];
        var life = TWISTER.form + TWISTER.live;
        hz.strength = smooth(0, TWISTER.form, hz.t) * smooth(life + TWISTER.fade, life, hz.t);
        if (hz.t < life + TWISTER.fade) {
            var v = TWISTER.speed + TWISTER.perWind * Math.abs(w.wind);
            hz.x += (hz.dir * v + 40 * Math.sin(hz.t * 2.1 + hz.phase)) * hz.strength * dt;
            // off the map it is gone, apart from what it still carries
            if (hz.x < 0 || hz.x > w.W - 1) { hz.x = clamp(hz.x, 0, w.W - 1); hz.t = Math.max(hz.t, life); }
            for (var c = col(w, hz.x - 24); c <= col(w, hz.x + 24); c++) {
                var g = 1 - Math.pow((c - hz.x) / 24, 2);
                if (g > 0) SE.terrain.dig(w.hm, c, TWISTER.dig * g * hz.strength * dt, w.H);
            }
            ride(w);
            w.tanks.forEach(function (t) {
                if (!t.alive || t.air || hz.caught.has(t) || hz.strength < 0.6) return;
                if (Math.abs(t.x - hz.x) > TWISTER.reach) return;
                hz.caught.add(t);
                hurt(t, TWISTER.grab, 'twister', events);
                if (!t.alive) return;
                t.air = { vx: 0, vy: 0, top: t.y, spin: hz.dir * 7, carried: 0, phase: Math.asin(clamp((t.x - hz.x) / TWISTER.orbit, -1, 1)) };
                events.push({ type: 'lift', tank: t });
            });
        }
        var aloft = false;
        w.tanks.forEach(function (t) {
            if (!t.alive || !t.air) return;
            aloft = true;
            var a = t.air;
            if (a.carried === null) { fly(t, dt, w, events); return; }
            a.carried += dt;
            var ph = a.phase + a.carried * 8;
            t.x = clamp(hz.x + Math.sin(ph) * TWISTER.orbit, SE.drive.EDGE, w.W - 1 - SE.drive.EDGE);
            t.y -= TWISTER.lift * dt;
            t.tilt = (t.tilt || 0) + a.spin * dt;
            a.top = Math.min(a.top, t.y);
            if (a.carried >= TWISTER.carry) {
                a.carried = null; // let go
                a.vx = hz.dir * 60 + Math.cos(ph) * 70;
                a.vy = -50;
            }
        });
        hz.y = w.hm[col(w, hz.x)];
        if (hz.t >= life + TWISTER.fade && !aloft) hz.done = true;
        return events;
    }

    // ------------------------------------------------------------- black hole

    var HOLE = {
        open: 0.5, pull: 2.8, shut: 0.35,
        reach: 270, drag: 130,        // px, px/s at the rim of the hole
        climb: 3,                     // steepest slope a tank is dragged up
        hover: 34,                    // px above the ground
        dig: 95, digRate: 30,         // px, px/s
        crushDist: 62, crush: 11,     // px, damage per second
        blast: 64, damage: 36
    };

    function stepHole(hz, dt, w) {
        var events = [];
        var shutAt = HOLE.open + HOLE.pull;
        hz.strength = smooth(0, HOLE.open, hz.t) * (hz.t < shutAt ? 1 : clamp(1 - (hz.t - shutAt) / HOLE.shut, 0, 1));
        var s = hz.strength;
        for (var c = col(w, hz.x - HOLE.dig); c <= col(w, hz.x + HOLE.dig); c++) {
            var g = 1 - Math.pow((c - hz.x) / HOLE.dig, 2);
            if (g > 0) SE.terrain.dig(w.hm, c, HOLE.digRate * g * g * s * dt, w.H - 4);
        }
        var want = Math.min(hz.y0, w.hm[col(w, hz.x)] - HOLE.hover);
        hz.y = Math.max(hz.y, Math.max(want, w.hm[col(w, hz.x)] - HOLE.hover)); // sinks along with the ground
        w.tanks.forEach(function (t) {
            if (!t.alive || t.air) return;
            drag(hz, t, s, dt, w);
        });
        ride(w);
        w.tanks.forEach(function (t) {
            if (!t.alive || t.air) return;
            var d = Math.hypot(t.x - hz.x, t.y - hz.y);
            if (d < HOLE.crushDist) heat(hz, t, HOLE.crush * s * Math.min(1, 2 * (1 - d / HOLE.crushDist) + 0.25) * dt);
        });
        settleHeat(hz, 'crushed', events, false);
        if (hz.t >= shutAt + HOLE.shut) {
            settleHeat(hz, 'crushed', events, true);
            w.tanks.forEach(function (t) { t.x = Math.round(t.x); });
            blast(hz.x, Math.min(hz.y + 10, w.hm[col(w, hz.x)]), HOLE.blast, HOLE.damage, w, 'collapse', events);
            hz.done = true;
        }
        return events;
    }

    function drag(hz, t, s, dt, w) {
        var dx = hz.x - t.x, d = Math.abs(dx);
        if (d < 2 || d > HOLE.reach) return;
        var dir = dx > 0 ? 1 : -1;
        var nx = t.x + dir * Math.min(d, HOLE.drag * s * Math.pow(1 - d / HOLE.reach, 0.6) * dt);
        nx = clamp(nx, SE.drive.EDGE, w.W - 1 - SE.drive.EDGE);
        if ((w.hm[col(w, t.x)] - w.hm[col(w, t.x + dir * 8)]) / 8 > HOLE.climb) return; // held by a wall
        for (var i = 0; i < w.tanks.length; i++) {
            var o = w.tanks[i];
            if (o === t || !o.alive || o.air) continue;
            var gap = Math.abs(o.x - nx);
            if (gap < SE.drive.TANK_GAP && gap < Math.abs(o.x - t.x)) return;
        }
        t.x = nx;
    }

    // ------------------------------------------------------------- common

    var STEPS = { storm: stepStorm, quake: stepQuake, twister: stepTwister, hole: stepHole };
    var INITS = {};

    // Adds a kind: init(hz, hm, opts) and step(hz, dt, w) -> events.
    function register(kind, init, step) {
        INITS[kind] = init;
        STEPS[kind] = step;
    }

    // dir: which way the shell was going; wind decides for a twister if there is any.
    // owner: the tank that fired it.
    function start(kind, x, y, hm, opts) {
        var rng = SE.mulberry32(opts.seed || 1);
        x = clamp(x, 0, hm.length - 1);
        var hz = {
            kind: kind, x: x, y: y, x0: x, y0: y, t: 0, done: false, strength: 0, rng: rng,
            heat: new Map(), taken: new Map()
        };
        if (kind === 'storm') Object.assign(hz, { next: 0, flash: 0, bolts: [], struck: [] });
        if (kind === 'quake') { hz.shaken = new Set(); startQuake(hz, hm); }
        if (kind === 'twister') {
            hz.dir = Math.abs(opts.wind) >= 0.5 ? (opts.wind > 0 ? 1 : -1) : (opts.dir || 1);
            hz.phase = rng() * 6;
            hz.caught = new Set();
            hz.y = hm[Math.round(x)];
        }
        if (kind === 'hole') { hz.y0 = y - HOLE.hover; hz.y = hz.y0; }
        if (INITS[kind]) INITS[kind](hz, hm, opts);
        return hz;
    }

    function step(hz, dt, w) {
        if (hz.done) return NONE;
        hz.t += dt;
        return STEPS[hz.kind](hz, dt, w);
    }

    SE.hazards = {
        register: register,
        helpers: { clamp: clamp, smooth: smooth, col: col, hurt: hurt, heat: heat, settleHeat: settleHeat, blast: blast, ride: ride },
        start: start, step: step, stormStrength: stormStrength,
        STORM: STORM, QUAKE: QUAKE, TWISTER: TWISTER, HOLE: HOLE
    };
})(window.SE);
