// More hazards (see hazards.js): frost, flood, volcano, swarm, sunbeam. Pure
// rules, no drawing. Events beside those of hazards.js:
//   {type: 'freeze', tank}         it misses its next turn
//   {type: 'fire', fire}           burning fuel, to be stepped like any SE.fire
//   {type: 'erupt', x, y}          a burst from the vent
//   {type: 'pop', x, y}            a drone went off
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var H = SE.hazards.helpers;
    var clamp = H.clamp, smooth = H.smooth, col = H.col;

    // Moves a standing tank sideways by dx if it may: on the map, not into
    // another tank, not up a wall. Returns whether it moved.
    function shove(tank, dx, climb, w) {
        var dir = dx > 0 ? 1 : -1;
        var nx = tank.x + dx;
        if (nx < SE.drive.EDGE || nx > w.W - 1 - SE.drive.EDGE) return false;
        if ((w.hm[col(w, tank.x)] - w.hm[col(w, tank.x + dir * 8)]) / 8 > climb) return false;
        for (var i = 0; i < w.tanks.length; i++) {
            var o = w.tanks[i];
            if (o === tank || !o.alive || o.air) continue;
            var gap = Math.abs(o.x - nx);
            if (gap < SE.drive.TANK_GAP && gap < Math.abs(o.x - tank.x)) return false;
        }
        tank.x = nx;
        return true;
    }

    function wholeColumns(w) {
        w.tanks.forEach(function (t) { if (t.alive && !t.air) { t.x = Math.round(t.x); t.settle(w.hm); } });
    }

    // ------------------------------------------------------------- frost

    var FROST = {
        reach: 150, speed: 150,      // px to each side, px/s
        damage: 16,
        slip: 0.9,                   // how much of gravity a tank feels on ice
        damp: 0.7, rough: 5,         // per second; per second off the ice
        maxSpeed: 170,
        settle: 1.9, most: 5.5       // s: no end before, no slide after
    };

    function initFrost(hz) {
        hz.lo = hz.x;
        hz.hi = hz.x;
        hz.chilled = new Set();
        hz.still = 0;
        hz.speed = new Map(); // tank -> px/s
    }

    function stepFrost(hz, dt, w) {
        var events = [];
        var r = Math.min(FROST.reach, hz.t * FROST.speed);
        hz.lo = hz.x - r;
        hz.hi = hz.x + r;
        w.tanks.forEach(function (t) {
            if (!t.alive || hz.chilled.has(t) || t.x < hz.lo || t.x > hz.hi) return;
            hz.chilled.add(t);
            H.hurt(t, FROST.damage * (1 - 0.5 * Math.abs(t.x - hz.x) / FROST.reach), 'cold', events);
            if (!t.alive) return;
            hz.speed.set(t, 0);
            // not twice running: a tank that just missed a turn gets the next one
            if (t.thawed) return;
            t.frozen = 1;
            events.push({ type: 'freeze', tank: t });
        });
        var moving = false;
        hz.speed.forEach(function (v, t) {
            if (!t.alive || hz.t > FROST.most) return;
            var slope = (w.hm[col(w, t.x + 7)] - w.hm[col(w, t.x - 7)]) / 14; // > 0: down to the right
            v += SE.physics.GRAVITY * FROST.slip * slope / (1 + slope * slope) * dt;
            v *= Math.exp(-dt * (t.x >= hz.lo && t.x <= hz.hi ? FROST.damp : FROST.rough));
            v = clamp(v, -FROST.maxSpeed, FROST.maxSpeed);
            if (!shove(t, v * dt, 3, w)) v = 0;
            hz.speed.set(t, v);
            if (Math.abs(v) > 4) moving = true;
        });
        H.ride(w);
        hz.still = moving ? 0 : hz.still + dt; // a tank that turns round is not still
        if (hz.t > FROST.settle && (hz.still > 0.3 || hz.t > FROST.most)) {
            wholeColumns(w);
            hz.done = true;
        }
        return events;
    }

    // ------------------------------------------------------------- flood

    var FLOOD = {
        volume: 11000, pour: 1.7, spread: 34,  // px^2, s, px to each side
        gravity: 240, drag: 1.1, thick: 90,    // thick: px^2/s, evens out the flow
        stay: 4.6, drain: 16, most: 9,         // s, px/s after that, s
        push: 0.75, minDepth: 5,               // of the water's speed; px
        over: 13, drown: 10,                   // px that covers a tank, damage per second
        sub: 1 / 400                           // s, longest step that is stable
    };

    function initFlood(hz, hm) {
        hz.depth = new Float64Array(hm.length);
        hz.flow = new Float64Array(hm.length + 1); // px^2/s over the border left of the column
        hz.lo = Math.round(hz.x); // columns that may be wet
        hz.hi = hz.lo;
    }

    function stepFlood(hz, dt, w) {
        var events = [];
        var n = Math.ceil(dt / FLOOD.sub);
        for (var k = 0; k < n; k++) stepWater(hz, dt / n, w);
        w.tanks.forEach(function (t) {
            if (!t.alive || t.air) return;
            var c = col(w, t.x), d = hz.depth[c];
            if (d > FLOOD.minDepth) {
                var u = (hz.flow[c] + hz.flow[c + 1]) / 2 / d;
                shove(t, clamp(u, -220, 220) * FLOOD.push * Math.min(1, d / 14) * dt, 2, w);
            }
            if (d > FLOOD.over) H.heat(hz, t, FLOOD.drown * Math.min(1, (d - FLOOD.over) / 8 + 0.4) * dt);
        });
        H.ride(w);
        H.settleHeat(hz, 'drowned', events, false);
        var wet = false;
        for (var x = hz.lo; x <= hz.hi; x++) if (hz.depth[x] > 0.8) { wet = true; break; }
        if (hz.t > FLOOD.most || (hz.t > FLOOD.pour && !wet)) {
            H.settleHeat(hz, 'drowned', events, true);
            wholeColumns(w);
            hz.done = true;
        }
        return events;
    }

    // Shallow water as columns joined by pipes: level differences drive the
    // flow, and no column can give more than it has. The sides of the map are open.
    function stepWater(hz, dt, w) {
        var d = hz.depth, q = hz.flow, hm = w.hm, n = d.length, x;
        if (hz.t < FLOOD.pour) {
            var from = col(w, hz.x - FLOOD.spread), to = col(w, hz.x + FLOOD.spread);
            hz.lo = Math.min(hz.lo, from);
            hz.hi = Math.max(hz.hi, to);
            for (x = from; x <= to; x++) d[x] += FLOOD.volume / FLOOD.pour / (to - from + 1) * dt;
        }
        var keep = Math.exp(-FLOOD.drag * dt);
        var lo = Math.max(0, hz.lo - 1), hi = Math.min(n - 1, hz.hi + 1);
        for (x = lo; x <= hi + 1; x++) {
            var l = x - 1, r = x;
            var dl = l >= 0 ? d[l] : 0, dr = r < n ? d[r] : 0;
            var gl = l >= 0 ? hm[l] : hm[0] + 30, gr = r < n ? hm[r] : hm[n - 1] + 30;
            var diff = (gr - dr) - (gl - dl);      // > 0: the left surface is higher
            var deep = Math.max(0, diff > 0 ? Math.min(dl, gr - (gl - dl)) : Math.min(dr, gl - (gr - dr)));
            q[x] = (q[x] + FLOOD.gravity * Math.min(deep, 80) * clamp(diff, -40, 40) * dt) * keep;
            if ((q[x] > 0 && dl <= 0) || (q[x] < 0 && dr <= 0)) q[x] = 0;
        }
        var before = lo > 0 ? q[lo - 1] : 0;
        for (x = lo; x <= hi + 1; x++) {
            var here = q[x];
            q[x] += FLOOD.thick * dt * (before - 2 * here + (x < n ? q[x + 1] : 0));
            before = here;
        }
        for (x = lo; x <= hi; x++) {
            var out = Math.max(0, -q[x]) + Math.max(0, q[x + 1]);
            if (out * dt > d[x]) {
                var s = out > 0 ? d[x] / (out * dt) : 0;
                if (q[x] < 0) q[x] *= s;
                if (q[x + 1] > 0) q[x + 1] *= s;
            }
        }
        var dry = hz.t > FLOOD.stay ? FLOOD.drain * dt : 0.25 * dt;
        for (x = lo; x <= hi; x++) d[x] = Math.max(0, d[x] + (q[x] - q[x + 1]) * dt - dry);
        while (lo < hi && d[lo] === 0) lo++;
        while (hi > lo && d[hi] === 0) hi--;
        hz.lo = lo;
        hz.hi = hi;
    }

    // ------------------------------------------------------------- volcano

    var VOLCANO = {
        grow: 1.7, height: 95, half: 84,     // s, px, px
        crater: 12, dip: 46,                 // px
        bombs: 16, every: 0.19,              // s between them
        radius: 22, damage: 26,
        lavaVolume: 560, lavaSplash: 26,
        after: 0.8, top: 70                  // s; px, no cone above this
    };

    function initVolcano(hz, hm) {
        hz.before = Float64Array.from(hm);
        hz.next = 0;
        hz.bombs = [];
        hz.flowed = false;
        hz.vent = hm[Math.round(hz.x)];
    }

    function stepVolcano(hz, dt, w) {
        var events = [], x;
        if (hz.t - dt < VOLCANO.grow) {
            var k = smooth(0, VOLCANO.grow, hz.t);
            for (x = col(w, hz.x - VOLCANO.half); x <= col(w, hz.x + VOLCANO.half); x++) {
                var e = Math.abs(x - hz.x);
                var up = VOLCANO.height * Math.pow(1 - e / (VOLCANO.half + 1), 1.35) -
                    VOLCANO.dip * Math.exp(-Math.pow(e / VOLCANO.crater, 2));
                w.hm[x] = Math.max(Math.min(VOLCANO.top, hz.before[x]), hz.before[x] - Math.max(0, up) * k);
            }
            H.ride(w);
        }
        hz.vent = w.hm[col(w, hz.x)];
        if (!hz.flowed && hz.t > VOLCANO.grow) {
            hz.flowed = true;
            // it spills over both rims
            [-1, 1].forEach(function (s) {
                events.push({ type: 'fire', fire: SE.fire.start(hz.x + s * 24, w.hm, VOLCANO.lavaVolume / 2, VOLCANO.lavaSplash) });
            });
        }
        while (hz.next < VOLCANO.bombs && hz.t > VOLCANO.grow + hz.next * VOLCANO.every) {
            var side = hz.next % 2 ? 1 : -1;
            hz.next++;
            hz.bombs.push({
                x: hz.x, y: hz.vent - 8, t: 0,
                vx: side * (20 + 135 * hz.rng()), vy: -(190 + 150 * hz.rng()), size: 3 + 2.5 * hz.rng()
            });
            events.push({ type: 'erupt', x: hz.x, y: hz.vent - 6 });
        }
        hz.bombs = hz.bombs.filter(function (b) {
            b.t += dt;
            SE.physics.step(b, w.wind * 0.5, dt);
            if (b.x < -40 || b.x > w.W + 40) return false;
            var hitTank = w.tanks.some(function (t) {
                return t.alive && !t.air && Math.hypot(t.x - b.x, t.y - b.y) < 15;
            });
            if (b.t < 0.25 || !(hitTank || (b.vy > 0 && b.y >= w.hm[col(w, b.x)]))) return true;
            H.blast(b.x, Math.min(b.y, w.hm[col(w, b.x)]), VOLCANO.radius, VOLCANO.damage, w, 'lava', events);
            return false;
        });
        var last = VOLCANO.grow + VOLCANO.bombs * VOLCANO.every;
        if (hz.t > last + VOLCANO.after && hz.bombs.length === 0) hz.done = true;
        return events;
    }

    // ------------------------------------------------------------- swarm

    var SWARM = {
        count: 18, life: 3.4,            // s of battery
        speed: 185, turn: 560,           // px/s, px/s^2
        sense: 380, clear: 24,           // px; px kept above the ground on the way
        hit: 13, damage: 6, rise: 0.45   // px; ; s of climbing before the hunt
    };

    function initSwarm(hz, hm, opts) {
        hz.owner = opts.owner || null;
        hz.drones = [];
        for (var i = 0; i < SWARM.count; i++) {
            var a = Math.PI * (1.15 + 0.7 * (i + hz.rng()) / SWARM.count);
            var v = 110 + 90 * hz.rng();
            hz.drones.push({
                x: hz.x, y: hz.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                wait: hz.rng() * 0.5, phase: hz.rng() * 6, life: SWARM.life + hz.rng() * 0.6, trail: []
            });
        }
    }

    function stepSwarm(hz, dt, w) {
        var events = [];
        var cx = 0, cy = 0;
        hz.drones.forEach(function (d) { cx += d.x / hz.drones.length; cy += d.y / hz.drones.length; });
        hz.drones = hz.drones.filter(function (d, i) {
            d.life -= dt;
            if (d.life <= 0) { events.push({ type: 'pop', x: d.x, y: d.y, dud: true }); return false; }
            var ax = 0, ay = 0;
            var target = null, best = SWARM.sense;
            if (hz.t > SWARM.rise + d.wait) {
                w.tanks.forEach(function (t) {
                    if (!t.alive || t.air || t === hz.owner) return;
                    var far = Math.hypot(t.x - d.x, t.y - d.y);
                    if (far < best) { best = far; target = t; }
                });
            }
            if (target) {
                ax = (target.x - d.x) / best;
                ay = (target.y - d.y) / best;
            } else {
                // circle with the others
                ax = (cx - d.x) / 90 + Math.sin(hz.t * 3 + d.phase) * 0.8;
                ay = (cy - 30 - d.y) / 90 + Math.cos(hz.t * 2.6 + d.phase) * 0.8;
            }
            // keep apart
            for (var k = 0; k < hz.drones.length; k++) {
                var o = hz.drones[k];
                var dx = d.x - o.x, dy = d.y - o.y, gap = Math.hypot(dx, dy);
                if (k !== i && gap < 18 && gap > 0.01) { ax += dx / gap * 0.7; ay += dy / gap * 0.7; }
            }
            // over the ground, except for the last dive
            if (!target || best > 60) {
                var ahead = d.x + (d.vx > 0 ? 1 : -1) * 34;
                var top = Math.min(w.hm[col(w, ahead)], w.hm[col(w, d.x)], w.hm[col(w, (ahead + d.x) / 2)]);
                var room = top - SWARM.clear - d.y;
                if (room < 0) ay -= Math.min(3, -room / 12);
            }
            d.vx += ax * SWARM.turn * dt;
            d.vy += ay * SWARM.turn * dt;
            var v = Math.hypot(d.vx, d.vy);
            if (v > SWARM.speed) { d.vx *= SWARM.speed / v; d.vy *= SWARM.speed / v; }
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            for (var j = 0; j < w.tanks.length; j++) {
                var t = w.tanks[j];
                if (!t.alive || t.air || t === hz.owner) continue;
                if (Math.hypot(t.x - d.x, t.y - d.y) < SWARM.hit) {
                    events.push({ type: 'pop', x: d.x, y: d.y });
                    H.heat(hz, t, SWARM.damage);
                    return false;
                }
            }
            if (d.x < -30 || d.x > w.W + 30) return false;
            if (d.y > w.hm[col(w, d.x)]) { events.push({ type: 'pop', x: d.x, y: w.hm[col(w, d.x)] }); return false; }
            return true;
        });
        H.settleHeat(hz, 'drones', events, false);
        if (hz.drones.length === 0) {
            H.settleHeat(hz, 'drones', events, true);
            hz.done = true;
        }
        return events;
    }

    // ------------------------------------------------------------- sunbeam

    var BEAM = {
        charge: 1.1, sweep: 2.3, fade: 0.45,  // s
        half: 95,                             // px to each side of the mark
        width: 10, cut: 175,                  // px, px/s in its middle
        reach: 15, burn: 190                  // px from the middle, damage per second
    };

    function initBeam(hz, hm, opts) {
        hz.dir = opts.dir || 1;
        hz.mark = hz.x;
        hz.x = hz.mark - hz.dir * BEAM.half;
    }

    function stepBeam(hz, dt, w) {
        var events = [];
        var on = hz.t - BEAM.charge;
        hz.strength = smooth(0, 0.18, on) * smooth(BEAM.sweep + BEAM.fade, BEAM.sweep, on);
        hz.x = clamp(hz.mark + hz.dir * BEAM.half * (2 * clamp(on / BEAM.sweep, 0, 1) - 1), 0, w.W - 1);
        if (hz.strength > 0) {
            for (var c = col(w, hz.x - BEAM.width * 2); c <= col(w, hz.x + BEAM.width * 2); c++) {
                var g = Math.exp(-Math.pow((c - hz.x) / BEAM.width, 2));
                w.hm[c] = Math.min(w.H - 4, w.hm[c] + BEAM.cut * g * hz.strength * dt);
            }
            w.tanks.forEach(function (t) {
                if (!t.alive) return;
                var d = Math.abs(t.x - hz.x);
                if (d < BEAM.reach) H.heat(hz, t, BEAM.burn * (1 - 0.5 * d / BEAM.reach) * hz.strength * dt);
            });
            H.ride(w);
        }
        hz.y = w.hm[col(w, hz.x)];
        H.settleHeat(hz, 'beam', events, false);
        if (on > BEAM.sweep + BEAM.fade) {
            H.settleHeat(hz, 'beam', events, true);
            hz.done = true;
        }
        return events;
    }

    SE.hazards.register('frost', initFrost, stepFrost);
    SE.hazards.register('flood', initFlood, stepFlood);
    SE.hazards.register('volcano', initVolcano, stepVolcano);
    SE.hazards.register('swarm', initSwarm, stepSwarm);
    SE.hazards.register('beam', initBeam, stepBeam);
    Object.assign(SE.hazards, { FROST: FROST, FLOOD: FLOOD, VOLCANO: VOLCANO, SWARM: SWARM, BEAM: BEAM });
})(window.SE);
