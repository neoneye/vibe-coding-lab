// Fire: burning fuel as a thin liquid on the terrain. fuel[x] is its depth in
// px on column x. It flows towards the lower surface, pools in hollows and
// burns away; the ground itself is not changed.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var VOLUME = 950;      // px^2 of fuel in one bomb
    var SPLASH = 140;      // px to each side that the bomb throws its fuel
    var SPLASH_UP = 45;    // px of rising ground the splash still clears
    var POUR_TIME = 0.25;  // s to spill it
    var FLOW = 0.25;       // share of a level difference evened out per step
    var FLOW_MAX = 0.35;   // most of a column's fuel that leaves one way per step
    var BURN = 0.35;       // px/s that a film burns away
    var BURN_DEEP = 0.6;   // more px/s per px of depth
    var LIT = 0.04;        // thinner than this shows no flame and does no harm
    var MAX_TIME = 8;      // s
    var DPS = 28;          // damage per second to a tank with fire all along its hull
    var FULL_HEAT = 1.5;   // px of fuel that burns at full heat
    var MAX_DAMAGE = 95;   // per tank and bomb
    var REACH_Y = 16;      // px above or below the tank's ground that fire still reaches

    // volume and splash: for anything but the bomb
    function start(atX, hm, volume, splash) {
        volume = (volume || VOLUME) * SE.env.blast;
        splash = Math.round((splash || SPLASH) * Math.sqrt(SE.env.blast));
        var width = hm.length;
        var x = Math.max(0, Math.min(width - 1, Math.round(atX)));
        var from = x, to = x;
        while (from > 0 && from > x - splash && hm[from - 1] > hm[x] - SPLASH_UP) from--;
        while (to < width - 1 && to < x + splash && hm[to + 1] > hm[x] - SPLASH_UP) to++;
        return {
            x: x,
            from: from, to: to, // the splash
            volume: volume, splash: splash,
            fuel: new Float64Array(width),
            out: new Float64Array(width + 1), // flow over each column border, scratch
            lo: from, hi: to,                 // columns that may hold fuel
            t: 0,
            done: false,
            heat: new Map(),   // tank -> damage so far, with fractions
            burned: new Map()  // tank -> whole hit points taken
        };
    }

    // dt should be the fixed sim step: the flow rates are per step.
    function step(f, dt, hm, tanks) {
        if (f.done) return;
        var fuel = f.fuel, out = f.out, w = fuel.length, x;
        f.t += dt;
        if (f.t <= POUR_TIME + dt / 2) {
            // most of it where the bomb struck, thinning out to the sides
            var share = f.volume * dt / POUR_TIME / (f.splash + 1);
            for (x = f.from; x <= f.to; x++) {
                fuel[x] += share * (1 - Math.abs(x - f.x) / (f.splash + 1));
            }
            f.lo = Math.min(f.lo, f.from);
            f.hi = Math.max(f.hi, f.to);
        }

        // out[i]: what crosses from column i-1 to column i. Over the sides of
        // the map it runs off.
        var lo = f.lo, hi = f.hi;
        for (x = lo; x <= hi + 1; x++) {
            var l = x - 1, r = x;
            var fl = l >= 0 ? fuel[l] : 0, fr = r < w ? fuel[r] : 0;
            var diff;
            if (l < 0) diff = -fr;
            else if (r >= w) diff = fl;
            else diff = (hm[r] - fr) - (hm[l] - fl); // > 0: the left surface is higher
            out[x] = diff > 0 ? Math.min(diff * FLOW, fl * FLOW_MAX)
                              : -Math.min(-diff * FLOW, fr * FLOW_MAX);
        }
        for (x = lo; x <= hi + 1; x++) {
            if (x - 1 >= 0) fuel[x - 1] -= out[x];
            if (x < w) fuel[x] += out[x];
        }
        lo = Math.max(0, lo - 1);
        hi = Math.min(w - 1, hi + 1);

        var left = 0;
        for (x = lo; x <= hi; x++) {
            // under water it goes out
            if (hm.sea && hm.sea.kind === 'water' && hm[x] > hm.sea.y + 2) fuel[x] = 0;
            fuel[x] = Math.max(0, fuel[x] - (BURN + BURN_DEEP * fuel[x]) * dt);
            if (fuel[x] > LIT) left++;
        }
        while (lo <= hi && fuel[lo] === 0) lo++;
        while (hi >= lo && fuel[hi] === 0) hi--;
        f.lo = lo;
        f.hi = hi;

        for (var i = 0; i < tanks.length; i++) {
            if (tanks[i].alive) scorch(f, tanks[i], dt, hm);
        }
        if ((left === 0 && f.t > POUR_TIME) || f.t > MAX_TIME) f.done = true;
    }

    function scorch(f, tank, dt, hm) {
        var half = SE.Tank.BODY_W / 2;
        var cx = Math.round(tank.x);
        var ground = tank.y + SE.Tank.BODY_H / 2;
        var sum = 0;
        for (var c = cx - half; c <= cx + half; c++) {
            if (c < f.lo || c > f.hi || f.fuel[c] <= LIT) continue;
            if (Math.abs(hm[c] - ground) > REACH_Y) continue;
            sum += Math.min(1, f.fuel[c] / FULL_HEAT);
        }
        if (sum === 0) return;
        var before = f.heat.get(tank) || 0;
        var heat = Math.min(MAX_DAMAGE, before + DPS * sum / (2 * half + 1) * dt);
        f.heat.set(tank, heat);
        var dmg = Math.min(tank.hp, Math.floor(heat) - Math.floor(before));
        if (dmg <= 0) return;
        tank.hp -= dmg;
        f.burned.set(tank, (f.burned.get(tank) || 0) + dmg);
        if (tank.hp === 0) tank.alive = false;
    }

    // What a bomb at column x would do to a tank standing at {x, y}.
    function estimate(x, hm, tank) {
        var dummy = { x: tank.x, y: tank.y, hp: Infinity, alive: true };
        var f = start(x, hm);
        while (!f.done) step(f, 1 / 240, hm, [dummy]);
        return f.heat.get(dummy) || 0;
    }

    SE.fire = { LIT: LIT, MAX_DAMAGE: MAX_DAMAGE, start: start, step: step, estimate: estimate };
})(window.SE);
