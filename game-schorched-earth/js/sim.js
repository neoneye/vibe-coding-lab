// What a shot does, without drawing it: shared by the game (impact) and by the
// AI, which tries its shots on copies before it picks a weapon (trial).
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // The shots that leave when `tank` fires: one, or a volley.
    function launch(tank, weapon, seed) {
        var m = tank.muzzle();
        var volley = weapon.volley || { count: 1, spread: 0, speed: 0, time: 0 };
        var rng = SE.mulberry32(seed || 1);
        var shots = [];
        for (var i = 0; i < volley.count; i++) {
            var off = volley.count > 1 ? (rng() + rng() - 1) : 0;
            var v = SE.physics.launchVelocity(tank.angle + off * volley.spread, tank.power, weapon.flight);
            var k = volley.count > 1 ? 1 + (rng() * 2 - 1) * volley.speed : 1;
            shots.push(new SE.Projectile({
                x: m.x, y: m.y, vx: v.vx * k, vy: v.vy * k,
                weapon: weapon, shooter: tank, wait: rng() * volley.time
            }));
        }
        return shots;
    }

    // A shell of `weapon` goes off at x, y. Changes hm and tanks, and returns
    // {hits, fire, hazard}; fire and hazard are to be stepped until done.
    function impact(x, y, weapon, proj, w, seed) {
        var out = { hits: [], fire: null, hazard: null };
        if (weapon.type === 'hazard') {
            out.hazard = SE.hazards.start(weapon.hazard, x, y, w.hm,
                { wind: w.wind, dir: proj && proj.vx < 0 ? -1 : 1, seed: seed, owner: proj && proj.shooter });
            return out;
        }
        out.hits = SE.applyExplosion(x, y, weapon, w.hm, w.tanks, w.H);
        if (weapon.type === 'fire') out.fire = SE.fire.start(x, w.hm, weapon.volume, weapon.splash);
        return out;
    }

    function copyTank(t) {
        return Object.assign(Object.create(SE.Tank.prototype), { hp: 100, alive: true, angle: 45, power: 60 }, t);
    }

    // Fires `weapon` from tanks[me] on copies. Returns the hit points every
    // tank would lose, and as .frozen which ones would miss a turn.
    function trial(tanks, me, angle, power, weapon, wind, hm, W, H) {
        var w = { hm: Float64Array.from(hm), tanks: tanks.map(copyTank), wind: wind, W: W, H: H };
        w.hm.strata = hm.strata; // the copy digs through the same layers
        w.hm.sea = hm.sea;
        var shooter = w.tanks[me];
        shooter.angle = angle;
        shooter.power = power;
        var flying = launch(shooter, weapon, 1);
        var fires = [], hazards = [];
        var dt = 1 / 240;
        for (var i = 0; i < 240 * 40 && (flying.length || fires.length || hazards.length); i++) {
            var next = [];
            for (var p = 0; p < flying.length; p++) {
                var events = flying[p].update(dt, wind, w.hm, W, H, w.tanks);
                flying[p].notes.length = 0;
                if (!events) { next.push(flying[p]); continue; }
                for (var e = 0; e < events.length; e++) {
                    if (events[e].type === 'split') next = next.concat(events[e].children);
                    if (events[e].type !== 'explode') continue;
                    var out = impact(events[e].x, events[e].y, weapon, flying[p], w, 1);
                    if (out.fire) fires.push(out.fire);
                    if (out.hazard) hazards.push(out.hazard);
                }
            }
            flying = next;
            fires = fires.filter(function (f) { SE.fire.step(f, dt, w.hm, w.tanks); return !f.done; });
            // hazards do not need steps this fine
            if (i % 4 === 0) {
                hazards = hazards.filter(function (z) {
                    SE.hazards.step(z, dt * 4, w).forEach(function (ev) { if (ev.type === 'fire') fires.push(ev.fire); });
                    return !z.done;
                });
            }
        }
        var lost = w.tanks.map(function (t, k) {
            var before = tanks[k].hp === undefined ? 100 : tanks[k].hp;
            // and what the place it ends up in will cost it at its next turn
            var after = t.alive && SE.terrain.peril(w.hm, t.x);
            var more = after && !SE.terrain.peril(hm, tanks[k].x) ? Math.min(t.hp, after.dmg) : 0;
            return before - Math.max(0, t.hp) + more;
        });
        // which ones would miss a turn over it
        lost.frozen = w.tanks.map(function (t, k) { return t.alive && !!t.frozen && !tanks[k].frozen; });
        return lost;
    }

    SE.sim = { launch: launch, impact: impact, trial: trial };
})(window.SE);
