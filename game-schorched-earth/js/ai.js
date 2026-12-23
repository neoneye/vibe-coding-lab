// AI aiming: grid-search the ballistic space with simulateShot, refine around
// the best hit, then add difficulty-scaled error. `lastMiss` (signed dx of the
// previous shot vs the same target) lets higher difficulties walk fire onto
// the target.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var DIFFICULTY = {
        easy:   { angleErr: 12,  powerErr: 10, correction: 0.0, dodge: 0.2,  whim: 0.5 },
        normal: { angleErr: 5,   powerErr: 5,  correction: 0.5, dodge: 0.35, whim: 0.35 },
        hard:   { angleErr: 1.5, powerErr: 2,  correction: 0.9, dodge: 0.5,  whim: 0.2 }
    };

    var NO_SHOT = 30;       // a best shot this far off means something is in the way
    var MAX_MOVES = 2;      // turns in a row spent on looking for a shot
    var MIN_DODGE = 30;     // px; a shorter move is not worth the turn
    var SPOT_STEP = 30;     // columns between the spots that are considered

    // Which enemy an AI of this style goes for: the nearest, unless it has a reason.
    function pickTarget(me, enemies, style, rng) {
        var want = (SE.rules.AI_STYLE[style] || {}).target;
        if (want === 'grudge' && me.grudge && enemies.indexOf(me.grudge) >= 0) return me.grudge;
        if (want === 'strongest') return enemies.reduce(function (a, b) { return b.hp > a.hp ? b : a; });
        if (want === 'any') return enemies[Math.floor(rng() * enemies.length)];
        return enemies.reduce(function (a, b) { return Math.abs(a.x - me.x) < Math.abs(b.x - me.x) ? a : b; });
    }

    function noise(rng, scale) {
        return (rng() + rng() - 1) * scale;
    }

    function searchBest(x0, y0, aimX, wind, hm, W, H, aMin, aMax, aStep, pMin, pMax, pStep, flight) {
        var best = null;
        for (var a = aMin; a <= aMax; a += aStep) {
            for (var p = pMin; p <= pMax; p += pStep) {
                var hit = SE.physics.simulateShot(x0, y0, a, p, wind, hm, W, H, flight);
                if (!hit) continue;
                var err = Math.abs(hit.hitX - aimX);
                if (!best || err < best.err) {
                    best = { angle: a, power: p, err: err, hitX: hit.hitX };
                }
            }
        }
        return best;
    }

    // me/target: {x, y, hp}, both in tanks if that is given. Returns {angle, power, weaponId, predictedErr}.
    function planShot(me, target, wind, hm, W, H, difficulty, lastMiss, rng, tanks) {
        rng = rng || Math.random;
        var diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;

        var aimX = target.x;
        if (lastMiss && typeof lastMiss.dx === 'number') {
            aimX = target.x - lastMiss.dx * diff.correction;
        }

        var x0 = me.x;
        var y0 = me.y - 10; // roughly the muzzle height
        // the aim depends on how a shot flies
        function aim(flight) {
            if (flight && flight.g === 0) {
                // straight ahead: point at it, as far down as the barrel goes
                var a = Math.atan2(me.y - 4 - target.y, target.x - me.x) * 180 / Math.PI;
                return { angle: a < -90 ? 180 : Math.max(0, a), power: 100, err: 0 };
            }
            // the old weapons are many: a coarser first look at each
            var best = searchBest(x0, y0, aimX, wind, hm, W, H, 15, 165, flight ? 6 : 5, 20, 100, flight ? 12 : 8, flight);
            if (best) {
                var refined = searchBest(x0, y0, aimX, wind, hm, W, H,
                    Math.max(15, best.angle - 4), Math.min(165, best.angle + 4), 1,
                    Math.max(20, best.power - (flight ? 8 : 6)), Math.min(100, best.power + (flight ? 8 : 6)), 2, flight);
                if (refined && refined.err < best.err) best = refined;
            }
            // Nothing lands (e.g. absurd wind) — lob toward the target and hope.
            return best || { angle: target.x > me.x ? 60 : 120, power: 70, err: 9999 };
        }

        var plain = aim();
        var pick = pickWeapon(me, target, plain, aim, wind, hm, W, H, diff, tanks || [me, target], rng);
        var flat = pick.shot.err === 0 && (pick.shot.angle < 15 || pick.shot.angle > 165);
        var angle = Math.min(flat ? 180 : 165, Math.max(flat ? 0 : 15, pick.shot.angle + noise(rng, diff.angleErr) * (flat ? 0.3 : 1)));
        var power = Math.min(100, Math.max(15, pick.shot.power + noise(rng, diff.powerErr)));
        return { angle: angle, power: power, weaponId: pick.id, predictedErr: plain.err };
    }

    // Tries every weapon there is ammo for (me.ammo: weaponId -> count) on
    // copies of the battlefield, at the planned aim and at aims as far off as
    // this player may miss, and takes the one that is worth most: hit points
    // taken from the others, less its own, less what the shot costs.
    function pickWeapon(me, target, plain, aim, wind, hm, W, H, diff, tanks, rng) {
        var ammo = me.ammo || {};
        var style = SE.rules.AI_STYLE[me.style] || {};
        var self = style.self === undefined ? 1.5 : style.self, thrift = style.thrift === undefined ? 1 : style.thrift;
        var whim = diff.whim * (style.whim || 1);
        var mine = tanks.indexOf(me);
        var best = null;
        SE.WEAPONS.forEach(function (weapon) {
            if (weapon.type === 'dirt') return;
            if (weapon.id !== 'babyMissile' && !((ammo[weapon.id] || 0) > 0)) return;
            var shot = weapon.flight ? aim(weapon.flight) : plain;
            var worth = 0;
            [0, -1, 1].forEach(function (k) {
                // hopeless on the mark already: no need to try the misses
                if (k !== 0 && best && worth * 2 - (weapon.price || 0) < best.worth * 0.5 - 8) return;
                var lost = SE.sim.trial(tanks, mine, shot.angle + k * diff.angleErr * 0.5,
                    Math.min(100, shot.power + k * diff.powerErr * 0.3), weapon, wind, hm, W, H);
                lost.forEach(function (dmg, i) {
                    var hp = tanks[i].hp === undefined ? 100 : tanks[i].hp;
                    var kill = dmg >= hp ? 30 : 0;
                    var stuck = lost.frozen[i] ? 24 : 0; // a turn it misses
                    worth += (i === mine ? -self * (dmg + 2 * kill + stuck) : dmg + kill + stuck) * (k === 0 ? 0.5 : 0.25);
                });
            });
            // a little whim, so that equals take turns
            worth = worth * (1 + (rng() - 0.5) * 2 * whim) - (weapon.price || 0) * thrift;
            if (!best || worth > best.worth) best = { worth: worth, id: weapon.id, shot: shot };
        });
        return best;
    }

    // Places the tank can drive to without getting hurt.
    function spots(me, hm, tanks) {
        var found = [];
        [-1, 1].forEach(function (dir) {
            var p = SE.drive.plan(me, dir, hm, tanks);
            for (var n = SPOT_STEP; n < p.steps.length + SPOT_STEP; n += SPOT_STEP) {
                var steps = SE.drive.take(p, n);
                if (steps.some(function (s) { return s.dmg > 0; })) break;
                if (steps.length) found.push({ x: steps[steps.length - 1].x, steps: steps });
            }
        });
        return found;
    }

    // Whether to spend the turn on driving instead of the planned shot, which
    // would miss by predictedErr. Returns {steps, why} for the drive, or null.
    //   why 'shot':  no shot reaches the target from here, one does from there
    //   why 'dodge': shells land close (me.threatX is where), so get away
    // me.movesInRow keeps a tank from driving around forever.
    function planMove(me, target, predictedErr, wind, hm, W, H, tanks, difficulty, rng) {
        rng = rng || Math.random;
        var diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
        var best = null;

        if (predictedErr > NO_SHOT) {
            if (me.movesInRow >= MAX_MOVES) return null;
            spots(me, hm, tanks).forEach(function (spot) {
                var shot = searchBest(spot.x, hm[spot.x] - SE.Tank.BODY_H / 2 - 10, target.x,
                    wind, hm, W, H, 15, 165, 5, 20, 100, 8);
                if (shot && (!best || shot.err < best.err)) best = { err: shot.err, spot: spot };
            });
            return best && best.err < predictedErr / 2 ? { steps: best.spot.steps, why: 'shot' } : null;
        }

        if (typeof me.threatX !== 'number' || me.movesInRow > 0) return null;
        if (target.hp <= 30 && predictedErr < 15) return null; // finish it off instead
        var dodge = (SE.rules.AI_STYLE[me.style] || {}).dodge;
        if (rng() >= diff.dodge * (dodge === undefined ? 1 : dodge)) return null;
        var now = Math.abs(me.x - me.threatX);
        spots(me, hm, tanks).forEach(function (spot) {
            var gain = Math.abs(spot.x - me.threatX) - now;
            if (gain >= MIN_DODGE && (!best || gain > best.gain)) best = { gain: gain, spot: spot };
        });
        return best ? { steps: best.spot.steps, why: 'dodge' } : null;
    }

    SE.ai = { pickTarget: pickTarget, planShot: planShot, planMove: planMove, DIFFICULTY: DIFFICULTY };
})(window.SE);
