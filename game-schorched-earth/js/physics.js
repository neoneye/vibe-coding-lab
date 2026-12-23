// Ballistics. Angle convention: 0 = right, 90 = straight up, 180 = left.
// Canvas y grows downward, so upward velocity is negative vy.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var GRAVITY = 240;    // px/s^2
    var WIND_ACCEL = 6;   // px/s^2 per wind unit (wind ranges about -10..10)
    var DRAG = 0.22;      // per second, for every unit of air above the normal
    var SPEED_PER_POWER = 4.4; // muzzle speed = power * this (power 0..100)

    // flight: what a weapon does differently, {speed, g, w}: factors on muzzle
    // speed, gravity and wind.
    // Heavy gravity comes with a somewhat stronger charge, or nobody would reach anybody.
    function launchVelocity(angleDeg, power, flight) {
        var a = angleDeg * Math.PI / 180;
        var charge = Math.pow(Math.max(1, SE.env.gravity), 0.35);
        var speed = power * SPEED_PER_POWER * charge * (flight && flight.speed !== undefined ? flight.speed : 1);
        return { vx: Math.cos(a) * speed, vy: -Math.sin(a) * speed };
    }

    function step(p, wind, dt) {
        var f = p.flight;
        var hold = f && f.w !== undefined ? f.w : 1, air = SE.env.air;
        p.vx += wind * WIND_ACCEL * hold * air * dt;
        p.vy += GRAVITY * SE.env.gravity * (f && f.g !== undefined ? f.g : 1) * dt;
        if (air > 1) { // thick air also slows a shot down
            var drag = 1 - DRAG * (air - 1) * Math.min(1.5, hold) * dt;
            p.vx *= drag;
            p.vy *= drag;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
    }

    // The sides of the map. Returns true when the shot is gone for good.
    function edge(p, W) {
        if (SE.env.walls === 'bounce') {
            if (p.x < 0) { p.x = -p.x; p.vx = Math.abs(p.vx) * 0.92; p.walls = (p.walls || 0) + 1; }
            else if (p.x > W - 1) { p.x = 2 * (W - 1) - p.x; p.vx = -Math.abs(p.vx) * 0.92; p.walls = (p.walls || 0) + 1; }
        } else if (SE.env.walls === 'wrap') {
            if (p.x < 0) { p.x += W - 1; p.walls = (p.walls || 0) + 1; }
            else if (p.x > W - 1) { p.x -= W - 1; p.walls = (p.walls || 0) + 1; }
        }
        return p.x < -50 || p.x > W + 50;
    }

    // Simulate a shot against the heightmap. Returns {hitX, hitY, t} on
    // surface impact, or null if it leaves the world sideways / times out.
    function simulateShot(x0, y0, angleDeg, power, wind, hm, W, H, flight) {
        var v = launchVelocity(angleDeg, power, flight);
        var p = { x: x0, y: y0, vx: v.vx, vy: v.vy, flight: flight };
        var dt = 1 / 240;
        var maxT = SE.env.gravity < 1 ? 60 : 30;
        for (var t = 0; t < maxT; t += dt) {
            step(p, wind, dt);
            if (edge(p, W)) return null;
            if (p.y > H + 50) return null;
            var xi = Math.round(p.x);
            if (xi >= 0 && xi < hm.length && p.y >= hm[xi]) {
                return { hitX: p.x, hitY: p.y, t: t };
            }
        }
        return null;
    }

    SE.physics = {
        get GRAVITY() { return GRAVITY * SE.env.gravity; },
        WIND_ACCEL: WIND_ACCEL,
        SPEED_PER_POWER: SPEED_PER_POWER,
        launchVelocity: launchVelocity,
        step: step,
        edge: edge,
        simulateShot: simulateShot
    };
})(window.SE);
