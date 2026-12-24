// Tank entity: state + procedural drawing (flag-striped hull).
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // the letters over the painted picture
    SE.LETTERS = function (px) { return '600 ' + px + 'px "Avenir Next Condensed", "DIN Condensed", "Roboto Condensed", "Arial Narrow", sans-serif'; };

    var BODY_W = 26;
    var BODY_H = 12;

    function Tank(opts) {
        this.x = opts.x;
        this.y = 0;
        this.country = opts.country;           // entry from SE.COUNTRIES
        this.control = opts.control;           // 'human' | 'ai'
        this.difficulty = opts.difficulty || 'normal';
        this.name = opts.name;
        this.maxHp = SE.env.hp;
        this.hp = this.maxHp;
        this.alive = true;
        this.angle = opts.facingLeft ? 135 : 45;
        this.power = 60;
        this.weaponIdx = 0;
        this.ammo = SE.rules.ammunition(opts.rng || Math.random);
        this.style = opts.style || 'balanced'; // how an AI plays, see env.js
        this.grudge = null;   // the tank that last hurt it
        this.lastMiss = null; // {targetName, dx} — AI shot correction memory
        this.movesInRow = 0;  // turns in a row spent on driving
        this.air = null;      // while a twister has it, see hazards.js
        this.frozen = 0;      // turns it will miss
        this.thawed = false;  // it just missed one, and cannot be frozen again yet
        this.kick = 0;        // 1 when it has just fired, then down to 0; only drawn
        this.tilt = 0;        // rad, only drawn
        this.threatX = null;  // where an enemy shell landed close since the last turn
    }

    // Snap the tank onto the terrain surface. Returns how far it fell
    // (positive = downward). Dirt mounds lift the tank (negative, no damage).
    Tank.prototype.settle = function (hm) {
        var xi = Math.min(hm.length - 1, Math.max(0, Math.round(this.x)));
        var newY = hm[xi] - BODY_H / 2;
        var fall = newY - this.y;
        this.y = newY;
        return fall;
    };

    Tank.prototype.fallDamage = function (dist) {
        return dist > 40 ? Math.floor((dist - 40) * 0.5) : 0;
    };

    Tank.prototype.weapon = function () {
        return SE.WEAPONS[this.weaponIdx];
    };

    // Cycle to the next weapon that still has ammo.
    Tank.prototype.cycleWeapon = function (dir) {
        var n = SE.WEAPONS.length;
        for (var k = 1; k <= n; k++) {
            var idx = (this.weaponIdx + dir * k + n * k) % n;
            if (this.ammo[SE.WEAPONS[idx].id] > 0) {
                this.weaponIdx = idx;
                return;
            }
        }
    };

    Tank.prototype.muzzle = function () {
        var a = this.angle * Math.PI / 180;
        var len = 18;
        return {
            x: this.x + Math.cos(a) * len,
            y: this.y - 4 - Math.sin(a) * len
        };
    };

    Tank.prototype.drawModern = function (ctx, barrelColor) {
        var x = this.x, y = this.y;
        // barrel
        var m = this.muzzle();
        ctx.strokeStyle = barrelColor || '#000000';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y - 4);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();

        // hull: three flag stripes, clipped to a rounded shape
        var w = BODY_W, h = BODY_H;
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
        } else {
            ctx.rect(x - w / 2, y - h / 2, w, h);
        }
        ctx.clip();
        var stripes = this.country.stripes || this.country.colors;
        var n = stripes.length;
        for (var i = 0; i < n; i++) {
            ctx.fillStyle = stripes[i];
            ctx.fillRect(x - w / 2, y - h / 2 + (h / n) * i, w, h / n + 1);
        }
        var canton = this.country.canton;
        if (canton) {
            var cw = w * 0.45, ch = h * 0.55;
            ctx.fillStyle = canton.color;
            ctx.fillRect(x - w / 2, y - h / 2, cw, ch);
            ctx.fillStyle = canton.stars;
            for (var row = 0; row < 2; row++) {
                for (var col = 0; col < 3; col++) {
                    ctx.fillRect(x - w / 2 + 2 + col * 3.5 + (row % 2) * 1.75,
                                 y - h / 2 + 1.5 + row * 3, 1, 1);
                }
            }
        }
        ctx.restore();
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
        } else {
            ctx.rect(x - w / 2, y - h / 2, w, h);
        }
        ctx.stroke();

        // treads
        ctx.fillStyle = '#333';
        ctx.fillRect(x - w / 2 - 1, y + h / 2 - 2, w + 2, 4);
    };

    // barrelColor comes from the renderer (contrast-picked against the sky);
    // black is the default when none is given.
    Tank.prototype.draw = function (ctx, isActive, barrelColor) {
        if (!this.alive) return;
        var x = this.x, y = this.y;

        ctx.save();
        if (this.tilt) {
            ctx.translate(x, y);
            ctx.rotate(this.tilt);
            ctx.translate(-x, -y);
        }
        if (this.weapon().old) SE.machines.draw(ctx, this, isActive);
        else this.drawModern(ctx, barrelColor);
        ctx.restore();

        if (this.frozen > 0) SE.fx.drawIce(ctx, this);

        this.drawLabel(ctx, isActive);
    };

    // Name and hit points, higher over the tall old machines. large: over the
    // painted tanks, which are bigger.
    Tank.prototype.drawLabel = function (ctx, isActive, large) {
        var x = this.x, y = this.y;
        y -= this.weapon().old ? 14 : 0;
        if (large) {
            y -= 20 + 15 * (SE.look.tankSize - 1.2); // the eyes and the turret grow with it
            ctx.lineJoin = 'round';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.font = SE.LETTERS(13);
            ctx.textAlign = 'center';
            ctx.strokeText(this.name, x, y - 26);
        }
        ctx.font = large ? SE.LETTERS(13) : '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isActive ? '#ffee66' : '#e8e8e8';
        ctx.fillText(this.name, x, y - 26);
        var hpFrac = Math.max(0, this.hp) / this.maxHp;
        ctx.fillStyle = '#00000088';
        ctx.fillRect(x - 15, y - 22, 30, 4);
        ctx.fillStyle = hpFrac > 0.5 ? '#5fd35f' : hpFrac > 0.25 ? '#e6c229' : '#e05252';
        ctx.fillRect(x - 15, y - 22, 30 * hpFrac, 4);

        if (isActive) {
            ctx.fillStyle = '#ffee66';
            ctx.beginPath();
            ctx.moveTo(x, y - 34);
            ctx.lineTo(x - 4, y - 40);
            ctx.lineTo(x + 4, y - 40);
            ctx.closePath();
            ctx.fill();
        }
    };

    Tank.BODY_W = BODY_W;
    Tank.BODY_H = BODY_H;
    SE.Tank = Tank;
})(window.SE);
