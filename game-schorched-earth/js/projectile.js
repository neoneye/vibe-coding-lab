// Projectile flight + explosion resolution.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var DIRECT_HIT_DIST = 14;
    var ROLL_SPEED = 90;       // px/s along the surface
    var ROLL_MAX_TIME = 4;     // s before a roller gives up and explodes
    var MOLE_SPEED = 170;      // px/s underground
    var MOLE_RANGE = 460;      // px it drills before it goes off
    var MOLE_SENSE = 320;      // px from which it feels a tank
    var MOLE_TURN = 3.6;       // rad/s
    var SHOOTER_GRACE = 0.25;  // s during which the shooter can't be direct-hit

    var KINDS = {};            // weapon type -> {update}, see arsenal.js
    var DRAWS = {};            // weapon id -> draw(ctx, projectile), see machines.js

    function Projectile(opts) {
        this.x = opts.x;
        this.y = opts.y;
        this.vx = opts.vx;
        this.vy = opts.vy;
        this.weapon = opts.weapon;   // entry from SE.WEAPONS
        this.shooter = opts.shooter || null;
        this.isWarhead = !!opts.isWarhead; // MIRV child — never splits again
        this.t = 0;
        this.rolling = false;
        this.rollDir = 0;
        this.rollT = 0;
        this.flight = this.weapon.flight; // see physics.js
        this.wait = opts.wait || 0;       // s before it leaves, in a volley
        this.struck = new Set();          // tanks it has hit, for shots that go on
        this.notes = [];                  // events on the way, see arsenal.js
        this.trail = [];
        this.drilling = false;
        this.drilled = 0;   // px
        this.heading = 0;   // rad, while drilling
        this.closest = Infinity;
    }

    // Advance by dt. Returns null while flying, or a list of events:
    //   {type:'explode', x, y}   — resolve with SE.applyExplosion
    //   {type:'fizzle'}          — left the world sideways, no explosion
    //   {type:'split', children} — MIRV apex; children are new Projectiles
    Projectile.prototype.update = function (dt, wind, hm, W, H, tanks) {
        if (this.wait > 0) {
            this.wait -= dt;
            return null;
        }
        this.t += dt;
        var kind = KINDS[this.weapon.type];
        if (kind) return kind.update(this, dt, wind, hm, W, H, tanks);

        if (this.drilling) {
            return this.updateDrilling(dt, hm, W, H, tanks);
        }
        if (this.rolling) {
            return this.updateRolling(dt, hm, W);
        }

        SE.physics.step(this, wind, dt);
        if (this.trail.length === 0 || this.t - this.trail[this.trail.length - 1].t > 0.03) {
            this.trail.push({ x: this.x, y: this.y, t: this.t });
        }

        if (SE.physics.edge(this, W) || this.y > H + 50) {
            return [{ type: 'fizzle' }];
        }

        // MIRV splits at apex
        if (this.weapon.type === 'mirv' && !this.isWarhead && this.vy >= 0) {
            var children = [];
            for (var i = 0; i < 5; i++) {
                children.push(new Projectile({
                    x: this.x, y: this.y,
                    vx: this.vx + (i - 2) * 30,
                    vy: this.vy,
                    weapon: this.weapon,
                    shooter: this.shooter,
                    isWarhead: true
                }));
            }
            return [{ type: 'split', children: children }];
        }

        // direct tank hit
        for (var j = 0; j < tanks.length; j++) {
            var tank = tanks[j];
            if (!tank.alive) continue;
            if (tank === this.shooter && this.t < SHOOTER_GRACE) continue;
            var dx = tank.x - this.x, dy = tank.y - this.y;
            if (dx * dx + dy * dy < DIRECT_HIT_DIST * DIRECT_HIT_DIST) {
                return [{ type: 'explode', x: this.x, y: this.y }];
            }
        }

        // surface impact
        var xi = Math.round(this.x);
        if (xi >= 0 && xi < hm.length && this.y >= hm[xi]) {
            if (this.weapon.type === 'roller') {
                this.rolling = true;
                this.y = hm[xi] - 2;
                // roll downhill; on a flat/ambiguous slope follow current vx
                var slopeDown = this.slopeDir(hm, xi);
                this.rollDir = slopeDown !== 0 ? slopeDown : (this.vx >= 0 ? 1 : -1);
                return null;
            }
            if (this.weapon.type === 'mole') {
                this.drilling = true;
                this.heading = Math.atan2(this.vy, this.vx);
                return null;
            }
            return [{ type: 'explode', x: this.x, y: Math.min(this.y, hm[xi]) }];
        }
        return null;
    };

    // Through the ground, bending towards the nearest tank it can feel (not the
    // one that fired it). Goes off at a tank, on breaking out into the open, or
    // when its range is used up.
    Projectile.prototype.updateDrilling = function (dt, hm, W, H, tanks) {
        var target = null, best = MOLE_SENSE;
        for (var i = 0; i < tanks.length; i++) {
            var t = tanks[i];
            if (!t.alive) continue;
            var d = Math.hypot(t.x - this.x, t.y - this.y);
            if (d < DIRECT_HIT_DIST + 2 && (t !== this.shooter || this.drilled > 60)) {
                return [{ type: 'explode', x: this.x, y: this.y }];
            }
            if (t !== this.shooter && d < best) { best = d; target = t; }
        }
        // closest it will get
        if (target && best < 34 && best > this.closest) return [{ type: 'explode', x: this.x, y: this.y }];
        this.closest = best;
        // no tank to go for: level out; and stay off the bottom of the map
        var want = target ? Math.atan2(target.y + 4 - this.y, target.x - this.x)
            : (Math.cos(this.heading) >= 0 ? 0 : Math.PI);
        // stay under the surface until the target is close
        var dir = Math.cos(this.heading) >= 0 ? 1 : -1;
        var ahead = hm[Math.max(0, Math.min(hm.length - 1, Math.round(this.x + dir * 30)))];
        if (best > 70 && this.y + Math.tan(want) * dir * 30 < ahead + 14) {
            want = Math.atan2(ahead + 26 - this.y, dir * 30);
        }
        if (this.y > H - 14) want = Math.cos(this.heading) >= 0 ? -0.5 : Math.PI + 0.5;
        var turn = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
        this.heading += Math.max(-MOLE_TURN * dt, Math.min(MOLE_TURN * dt, turn));
        this.x += Math.cos(this.heading) * MOLE_SPEED * dt;
        this.y = Math.min(H - 6, this.y + Math.sin(this.heading) * MOLE_SPEED * dt);
        this.drilled += MOLE_SPEED * dt;
        if (this.trail.length === 0 || this.t - this.trail[this.trail.length - 1].t > 0.03) {
            this.trail.push({ x: this.x, y: this.y, t: this.t, under: true });
        }
        if (this.x < 2 || this.x > W - 3) return [{ type: 'explode', x: this.x, y: this.y }];
        var out = this.y < hm[Math.round(this.x)] - 2 && this.drilled > 20;
        if (out || this.drilled > MOLE_RANGE) return [{ type: 'explode', x: this.x, y: this.y }];
        return null;
    };

    Projectile.prototype.slopeDir = function (hm, xi) {
        var left = hm[Math.max(0, xi - 2)];
        var right = hm[Math.min(hm.length - 1, xi + 2)];
        if (right > left + 0.5) return 1;   // ground drops to the right
        if (left > right + 0.5) return -1;  // ground drops to the left
        return 0;
    };

    Projectile.prototype.updateRolling = function (dt, hm, W) {
        this.rollT += dt;
        var next = this.x + this.rollDir * ROLL_SPEED * dt;
        var xi = Math.round(next);
        if (xi < 1 || xi > hm.length - 2) {
            if (SE.env.walls === 'bounce' && this.rollT < ROLL_MAX_TIME) { this.rollDir = -this.rollDir; return null; }
            if (SE.env.walls === 'wrap' && this.rollT < ROLL_MAX_TIME) { this.x = xi < 1 ? hm.length - 3 : 2; return null; }
        }
        if (xi < 1 || xi > hm.length - 2 || this.rollT > ROLL_MAX_TIME) {
            return [{ type: 'explode', x: this.x, y: this.y }];
        }
        // stop at a local minimum: continuing would mean going uphill
        var here = hm[Math.round(this.x)];
        if (hm[xi] < here - 0.25) {
            return [{ type: 'explode', x: this.x, y: here - 1 }];
        }
        this.x = next;
        this.y = hm[xi] - 2;
        this.trail.push({ x: this.x, y: this.y, t: this.t });
        return null;
    };

    Projectile.prototype.draw = function (ctx) {
        if (this.wait > 0) return;
        if (DRAWS[this.weapon.id]) {
            DRAWS[this.weapon.id](ctx, this);
            return;
        }
        if (this.drilling) {
            this.drawDrill(ctx);
            return;
        }
        ctx.fillStyle = '#ffffffaa';
        for (var i = Math.max(0, this.trail.length - 40); i < this.trail.length; i++) {
            ctx.fillRect(this.trail[i].x - 1, this.trail[i].y - 1, 2, 2);
        }
        ctx.fillStyle = this.weapon.type === 'dirt' ? '#c99b4a'
            : this.weapon.type === 'fire' ? '#ffa020' : '#ff4444';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.weapon.type === 'roller' && this.rolling ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
    };

    // The tunnel behind it, and a bit with a turning thread.
    Projectile.prototype.drawDrill = function (ctx) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(28, 17, 8, 0.75)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        var down = this.trail.filter(function (p) { return p.under; });
        down.concat([this]).forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.heading);
        ctx.fillStyle = '#c9ced6';
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-5, -6.5);
        ctx.lineTo(-5, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8c2f1d';
        ctx.fillRect(-12, -5, 7, 10);
        ctx.strokeStyle = '#5c636e';
        ctx.lineWidth = 1.6;
        for (var k = 0; k < 3; k++) {
            var s = ((this.t * 5 + k / 3) % 1) * 18 - 5, r = (13 - s) / 18 * 6.5;
            ctx.beginPath();
            ctx.moveTo(s, -r);
            ctx.lineTo(s + 2.5, r);
            ctx.stroke();
        }
        ctx.restore();
    };

    // Resolve an explosion: deform terrain, damage tanks by proximity, then
    // settle every living tank and apply fall damage. Mutates tank hp/alive.
    // Returns [{tank, dmg}] for every tank that took damage.
    SE.applyExplosion = function (x, y, weapon, hm, tanks, H) {
        var results = [];
        var radius = weapon.radius * SE.env.blast;
        if (weapon.type === 'dirt') {
            SE.terrain.addDirt(hm, x, radius);
        } else {
            if (weapon.type !== 'fire') SE.terrain.carve(hm, x, y, radius, H);
            for (var i = 0; i < tanks.length; i++) {
                var tank = tanks[i];
                if (!tank.alive) continue;
                var dx = tank.x - x, dy = tank.y - y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < radius) {
                    var dmg = Math.round(weapon.maxDamage * Math.max(0, 1 - dist / radius));
                    if (dmg > 0) {
                        tank.hp -= dmg;
                        results.push({ tank: tank, dmg: dmg });
                    }
                }
            }
        }
        for (var j = 0; j < tanks.length; j++) {
            var t2 = tanks[j];
            if (!t2.alive || t2.air) continue;
            var fall = t2.settle(hm);
            var fdmg = t2.fallDamage(fall);
            if (fdmg > 0) {
                t2.hp -= fdmg;
                results.push({ tank: t2, dmg: fdmg, fall: true });
            }
        }
        for (var k = 0; k < tanks.length; k++) {
            if (tanks[k].alive && tanks[k].hp <= 0) {
                tanks[k].hp = 0;
                tanks[k].alive = false;
            }
        }
        return results;
    };

    Projectile.KINDS = KINDS;
    Projectile.DRAWS = DRAWS;
    SE.Projectile = Projectile;
})(window.SE);
