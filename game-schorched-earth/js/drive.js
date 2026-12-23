// Driving: a turn can be spent on moving sideways instead of firing. Pure
// planning only — game.js animates the result.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // SE.env.fuel: px of ground covered per move, measured along the slope
    var EDGE = 20;        // closest a tank gets to the side of the map
    var TANK_GAP = 56;    // closest two tanks get; keeps their labels apart
    var CLIMB_SPAN = 12;  // columns ahead (half a tank) that the climb is judged over
    var CLIMB_MAX = 2.5;  // steepest climb, rise over run
    var DROP_MIN = 4;     // a steeper step down than this is a fall, not a slope

    // How far `tank` gets in direction dir (-1 left, 1 right). Returns
    //   {steps: [{x, y, cost, fall}], stop, other}
    // one step per terrain column. y is the surface, `fall` is how far the tank
    // has dropped so far without support. stop says what ended the drive:
    // 'fuel' | 'edge' | 'tank' (then `other` is that tank) | 'steep'.
    function plan(tank, dir, hm, tanks) {
        var steps = [];
        var x = Math.round(tank.x);
        var used = 0, fall = 0;
        for (;;) {
            var nx = x + dir;
            if (nx < EDGE || nx > hm.length - 1 - EDGE) return { steps: steps, stop: 'edge' };
            var other = tankInWay(tank, x, nx, tanks);
            if (other) return { steps: steps, stop: 'tank', other: other };
            var ahead = Math.min(hm.length - 1, Math.max(0, x + dir * CLIMB_SPAN));
            if ((hm[x] - hm[ahead]) / CLIMB_SPAN > CLIMB_MAX) return { steps: steps, stop: 'steep' };
            var drop = hm[nx] - hm[x];
            var falling = drop > DROP_MIN;
            var cost = falling ? 1 : Math.sqrt(1 + drop * drop); // falling takes no fuel
            if (used + cost > SE.env.fuel) return { steps: steps, stop: 'fuel' };
            used += cost;
            fall = falling ? fall + drop : 0;
            steps.push({ x: nx, y: hm[nx], cost: cost, fall: fall });
            x = nx;
        }
    }

    // Tanks that already stand too close may part, but not close in.
    function tankInWay(tank, x, nx, tanks) {
        for (var i = 0; i < tanks.length; i++) {
            var t = tanks[i];
            if (t === tank || !t.alive) continue;
            var gap = Math.abs(t.x - nx);
            if (gap < TANK_GAP && gap < Math.abs(t.x - x)) return t;
        }
        return null;
    }

    // The first n steps of a plan, with the fall damage of each landing.
    function take(drivePlan, n) {
        var steps = drivePlan.steps.slice(0, n);
        return steps.map(function (s, i) {
            var lands = s.fall > 0 && (i === steps.length - 1 || steps[i + 1].fall === 0);
            return {
                x: s.x, y: s.y, cost: s.cost,
                dmg: lands ? SE.Tank.prototype.fallDamage(s.fall) : 0
            };
        });
    }

    SE.drive = { get FUEL() { return SE.env.fuel; }, EDGE: EDGE, TANK_GAP: TANK_GAP, plan: plan, take: take };
})(window.SE);
