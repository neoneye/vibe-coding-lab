// AI aiming: grid-search the ballistic space with simulateShot, refine around
// the best hit, then add difficulty-scaled error. `lastMiss` (signed dx of the
// previous shot vs the same target) lets higher difficulties walk fire onto
// the target.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var DIFFICULTY = {
        easy:   { angleErr: 12,  powerErr: 10, correction: 0.0, dodge: 0.2 },
        normal: { angleErr: 5,   powerErr: 5,  correction: 0.5, dodge: 0.35 },
        hard:   { angleErr: 1.5, powerErr: 2,  correction: 0.9, dodge: 0.5 }
    };

    var NO_SHOT = 30;       // a best shot this far off means something is in the way
    var MAX_MOVES = 2;      // turns in a row spent on looking for a shot
    var MIN_DODGE = 30;     // px; a shorter move is not worth the turn
    var SPOT_STEP = 30;     // columns between the spots that are considered

    function noise(rng, scale) {
        return (rng() + rng() - 1) * scale;
    }

    function searchBest(x0, y0, aimX, wind, hm, W, H, aMin, aMax, aStep, pMin, pMax, pStep) {
        var best = null;
        for (var a = aMin; a <= aMax; a += aStep) {
            for (var p = pMin; p <= pMax; p += pStep) {
                var hit = SE.physics.simulateShot(x0, y0, a, p, wind, hm, W, H);
                if (!hit) continue;
                var err = Math.abs(hit.hitX - aimX);
                if (!best || err < best.err) {
                    best = { angle: a, power: p, err: err, hitX: hit.hitX };
                }
            }
        }
        return best;
    }

    // me/target: {x, y, hp}. Returns {angle, power, weaponId, predictedErr}.
    function planShot(me, target, wind, hm, W, H, difficulty, lastMiss, rng) {
        rng = rng || Math.random;
        var diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;

        var aimX = target.x;
        if (lastMiss && typeof lastMiss.dx === 'number') {
            aimX = target.x - lastMiss.dx * diff.correction;
        }

        var x0 = me.x;
        var y0 = me.y - 10; // roughly the muzzle height
        var best = searchBest(x0, y0, aimX, wind, hm, W, H, 15, 165, 5, 20, 100, 8);
        if (best) {
            var refined = searchBest(x0, y0, aimX, wind, hm, W, H,
                Math.max(15, best.angle - 4), Math.min(165, best.angle + 4), 1,
                Math.max(20, best.power - 6), Math.min(100, best.power + 6), 2);
            if (refined && refined.err < best.err) best = refined;
        }
        if (!best) {
            // Nothing lands (e.g. absurd wind) — lob toward the target and hope.
            best = { angle: target.x > me.x ? 60 : 120, power: 70, err: 9999 };
        }

        var angle = Math.min(165, Math.max(15, best.angle + noise(rng, diff.angleErr)));
        var power = Math.min(100, Math.max(15, best.power + noise(rng, diff.powerErr)));

        var weaponId = pickWeapon(me, target, best, hm, rng);
        return { angle: angle, power: power, weaponId: weaponId, predictedErr: best.err };
    }

    // me.ammo is a map weaponId -> remaining count.
    function pickWeapon(me, target, shot, hm, rng) {
        var ammo = me.ammo || {};
        var predictedErr = shot.err;
        if ((ammo.bigNuke || 0) > 0 && predictedErr < 25 && target.hp > 40) return 'bigNuke';
        if ((ammo.fireBomb || 0) > 0 && predictedErr < 25) {
            // better than a missile where the fuel stays with the target
            var blast = SE.WEAPONS.find(function (w) { return w.id === 'missile'; });
            var asMissile = blast.maxDamage * Math.max(0, 1 - predictedErr / blast.radius);
            if (SE.fire.estimate(shot.hitX, hm, target) > asMissile &&
                SE.fire.estimate(shot.hitX, hm, me) < 5) return 'fireBomb';
        }
        if ((ammo.mirv || 0) > 0 && rng() < 0.25) return 'mirv';
        if ((ammo.missile || 0) > 0) return 'missile';
        return 'babyMissile';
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
        if (rng() >= diff.dodge) return null;
        var now = Math.abs(me.x - me.threatX);
        spots(me, hm, tanks).forEach(function (spot) {
            var gain = Math.abs(spot.x - me.threatX) - now;
            if (gain >= MIN_DODGE && (!best || gain > best.gain)) best = { gain: gain, spot: spot };
        });
        return best ? { steps: best.spot.steps, why: 'dodge' } : null;
    }

    SE.ai = { planShot: planShot, planMove: planMove, DIFFICULTY: DIFFICULTY };
})(window.SE);
