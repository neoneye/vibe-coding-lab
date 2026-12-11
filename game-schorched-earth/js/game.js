// Game shell: screens, turn state machine, input, rendering.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var W = 960, H = 600;
    var SIM_DT = 1 / 240;
    var DRIVE_SPEED = 60; // px/s along the ground

    var canvas, ctx;
    var state = 'title'; // title | setup | playing | roundEnd | matchEnd
    var cfg = null;      // from setup screen
    var match = null;    // {slots, totalRounds, round, scores[]}
    var game = null;     // per-round state
    var menuTerrain = null;
    var menuStrata = null;
    var keys = {};
    var autoAdvanceTimer = null;

    // ---------------------------------------------------------------- setup UI

    var SLOT_DEFAULTS = [
        { control: 'human', country: 'iran' },
        { control: 'ai', country: 'usa' },
        { control: 'off', country: 'ukraine' },
        { control: 'off', country: 'russia' }
    ];

    var NAME_MAX = 12; // fits the label over a tank
    var CONTROLS = ['off', 'human', 'ai'];
    var DIFFICULTIES = ['easy', 'normal', 'hard'];
    var ROUNDS = [1, 3, 5];

    // Settings (the battle setup and sound on/off) kept between visits.
    // localStorage may be missing or refuse (a page opened from disk in some
    // browsers, private mode), so both helpers fail quietly.
    var STORE_KEY = 'scorched-earth-settings';
    function loadSettings() {
        try {
            var s = JSON.parse(window.localStorage.getItem(STORE_KEY));
            return s && typeof s === 'object' ? s : {};
        } catch (e) { return {}; }
    }
    function saveSettings(patch) {
        try {
            var s = loadSettings();
            Object.keys(patch).forEach(function (k) { s[k] = patch[k]; });
            window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
        } catch (e) { /* not stored, still playable */ }
    }

    // a saved slot, or the default when it is missing or does not fit
    function savedSlot(saved, i) {
        var d = SLOT_DEFAULTS[i], s = saved && saved[i];
        if (!s || typeof s !== 'object') s = {};
        var known = SE.COUNTRIES.some(function (c) { return c.id === s.country; });
        return {
            control: CONTROLS.indexOf(s.control) >= 0 ? s.control : d.control,
            country: known ? s.country : d.country,
            difficulty: DIFFICULTIES.indexOf(s.difficulty) >= 0 ? s.difficulty : 'normal',
            name: typeof s.name === 'string' ? s.name.slice(0, NAME_MAX) : ''
        };
    }

    function saveSetup() {
        var slots = [];
        document.querySelectorAll('#slots .slot').forEach(function (row) {
            slots.push({
                control: row.querySelector('.selControl').value,
                country: row.querySelector('.selCountry').value,
                difficulty: row.querySelector('.selDifficulty').value,
                name: row.querySelector('.inpName').value
            });
        });
        saveSettings({
            slots: slots,
            rounds: parseInt(document.getElementById('selRounds').value, 10)
        });
    }

    function buildSlots() {
        var settings = loadSettings();
        if (ROUNDS.indexOf(settings.rounds) >= 0) {
            document.getElementById('selRounds').value = String(settings.rounds);
        }
        var host = document.getElementById('slots');
        host.innerHTML = '';
        for (var s = 0; s < 4; s++) {
            var row = document.createElement('div');
            row.className = 'slot';
            row.innerHTML =
                '<span class="slotnum">' + (s + 1) + '</span>' +
                '<select class="selControl">' +
                    '<option value="off">Off</option>' +
                    '<option value="human">Human</option>' +
                    '<option value="ai">AI</option>' +
                '</select>' +
                '<input class="inpName" type="text" maxlength="' + NAME_MAX + '"' +
                    ' spellcheck="false" autocomplete="off" aria-label="Name of player ' + (s + 1) + '">' +
                '<span class="flagchip"></span>' +
                '<select class="selCountry">' +
                    SE.COUNTRIES.map(function (c) {
                        return '<option value="' + c.id + '">' + c.name + '</option>';
                    }).join('') +
                '</select>' +
                '<select class="selDifficulty">' +
                    '<option value="easy">Easy</option>' +
                    '<option value="normal" selected>Normal</option>' +
                    '<option value="hard">Hard</option>' +
                '</select>';
            host.appendChild(row);
            var d = savedSlot(settings.slots, s);
            row.querySelector('.selControl').value = d.control;
            row.querySelector('.selCountry').value = d.country;
            row.querySelector('.selDifficulty').value = d.difficulty;
            row.querySelector('.inpName').value = d.name;
            row.querySelectorAll('select').forEach(function (sel) {
                sel.addEventListener('change', function () { refreshSlots(); saveSetup(); });
            });
            row.querySelector('.inpName').addEventListener('input', saveSetup);
        }
        refreshSlots();
    }

    function refreshSlots() {
        document.querySelectorAll('#slots .slot').forEach(function (row) {
            var control = row.querySelector('.selControl').value;
            row.classList.toggle('off', control === 'off');
            row.querySelector('.selDifficulty').style.visibility =
                control === 'ai' ? 'visible' : 'hidden';
            var country = countryById(row.querySelector('.selCountry').value);
            paintFlagChip(row.querySelector('.flagchip'), country);
            // an empty name box plays under the country's name
            row.querySelector('.inpName').placeholder = country.name;
        });
    }

    function flagChipInner(country) {
        var stripes = country.stripes || country.colors;
        var html = stripes.map(function (c) {
            return '<i style="background:' + c +
                ';height:' + (100 / stripes.length) + '%"></i>';
        }).join('');
        if (country.canton) {
            html += '<b style="background-color:' + country.canton.color +
                ';background-image:radial-gradient(circle, ' + country.canton.stars +
                ' 30%, transparent 40%);background-size:3.5px 2.75px"></b>';
        }
        return html;
    }

    function paintFlagChip(el, country) {
        el.innerHTML = flagChipInner(country);
    }

    function countryById(id) {
        for (var i = 0; i < SE.COUNTRIES.length; i++) {
            if (SE.COUNTRIES[i].id === id) return SE.COUNTRIES[i];
        }
        return SE.COUNTRIES[0];
    }

    function applyPreset(kind) {
        var rows = document.querySelectorAll('#slots .slot');
        var set = function (i, control, country) {
            rows[i].querySelector('.selControl').value = control;
            if (country) rows[i].querySelector('.selCountry').value = country;
        };
        if (kind === '1p') {
            set(0, 'human', 'iran'); set(1, 'ai', 'usa');
            set(2, 'off'); set(3, 'off');
        } else if (kind === '2p') {
            set(0, 'human', 'ukraine'); set(1, 'human', 'russia');
            set(2, 'off'); set(3, 'off');
        } else if (kind === 'ai') {
            set(0, 'ai', 'iran'); set(1, 'ai', 'ukraine');
            set(2, 'ai', 'russia'); set(3, 'ai', 'usa');
        }
        refreshSlots();
        saveSetup();
    }

    function readConfig() {
        var slots = [];
        var usedNames = {};
        document.querySelectorAll('#slots .slot').forEach(function (row, i) {
            var control = row.querySelector('.selControl').value;
            if (control === 'off') return;
            var country = countryById(row.querySelector('.selCountry').value);
            // names tell the tanks apart (the AI remembers its misses by
            // name), so a repeated one gets a number
            var base = row.querySelector('.inpName').value.trim().replace(/\s+/g, ' ') || country.name;
            var name = base;
            while (usedNames[name]) name = base + ' ' + (++usedNames[base]);
            usedNames[name] = usedNames[name] || 1;
            slots.push({
                control: control,
                country: country,
                name: name,
                difficulty: row.querySelector('.selDifficulty').value,
                slotIdx: i
            });
        });
        return {
            slots: slots,
            rounds: parseInt(document.getElementById('selRounds').value, 10)
        };
    }

    // ---------------------------------------------------------------- screens

    function showScreen(id) {
        ['title', 'setup', 'roundEnd', 'matchEnd'].forEach(function (s) {
            document.getElementById(s).classList.toggle('hidden', s !== id);
        });
        document.getElementById('hud').classList.toggle('hidden', id !== null);
        if (id !== null) document.getElementById('hud').classList.add('hidden');
        showPads(id === null);
    }

    // the touch controls beside the stage, shown with the HUD
    function showPads(on) {
        ['padL', 'padR'].forEach(function (p) {
            document.getElementById(p).classList.toggle('hidden', !on);
        });
    }

    function showHud() {
        ['title', 'setup', 'roundEnd', 'matchEnd'].forEach(function (s) {
            document.getElementById(s).classList.add('hidden');
        });
        document.getElementById('hud').classList.remove('hidden');
        showPads(true);
    }

    var bannerTimer = null;
    function banner(msg, ms) {
        var el = document.getElementById('banner');
        el.textContent = msg;
        el.classList.remove('hidden');
        el.style.opacity = 1;
        if (bannerTimer) clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { el.style.opacity = 0; }, ms || 1400);
    }

    // ---------------------------------------------------------------- match flow

    function startMatch() {
        cfg = readConfig();
        if (cfg.slots.length < 2) {
            banner('Need at least 2 tanks', 1800);
            return;
        }
        match = {
            slots: cfg.slots,
            totalRounds: cfg.rounds,
            round: 0,
            scores: cfg.slots.map(function () { return 0; })
        };
        startRound();
    }

    function startRound() {
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        match.round++;
        var hm = SE.terrain.generate(W, H, Math.random);
        var strata = SE.terrain.strata(hm, H, Math.random);
        hm.strata = strata; // what digs, digs through the layers
        var n = match.slots.length;
        var tanks = match.slots.map(function (slot, i) {
            var margin = 90;
            var x = margin + (W - 2 * margin) * (n === 1 ? 0.5 : i / (n - 1));
            x += (Math.random() * 2 - 1) * 25;
            x = Math.min(W - 40, Math.max(40, Math.round(x)));
            var tank = new SE.Tank({
                x: x,
                country: slot.country,
                control: slot.control,
                difficulty: slot.difficulty,
                name: slot.name,
                facingLeft: x > W / 2
            });
            tank.matchIdx = i;
            tank.settle(hm);
            return tank;
        });
        game = {
            hm: hm,
            strata: strata,
            tanks: tanks,
            wind: Math.round((Math.random() * 2 - 1) * 6),
            turnPtr: (match.round - 1) % n - 1, // beginTurn advances first
            phase: 'idle',
            projectiles: [],
            fires: [],                       // see SE.fire
            hazards: [],                     // see SE.hazards
            hazardAcc: 0,                    // s not yet stepped
            scorch: new Float32Array(W),     // 0..1, how burnt each column looks
            frost: new Float32Array(W),      // 0..1, and how icy
            stuck: [],                       // arrows in the ground, see SE.machines
            explosions: [],
            floats: [],
            aiTimer: 0,
            postTimer: 0,
            shotExplosions: [],
            currentTarget: null,
            move: null,  // while a human picks where to drive, see enterMove
            drive: null  // while a tank drives, see startDrive
        };
        SE.fireGl.init(canvas);
        SE.spectacle.init(canvas); // below the fire
        resetEffects();
        state = 'playing';
        showHud();
        banner('Round ' + match.round + ' of ' + match.totalRounds, 1600);
        beginTurn();
    }

    function resetEffects() {
        SE.fireGl.reset();
        SE.spectacle.reset();
        SE.fx.reset();
    }

    function livingTanks() {
        return game.tanks.filter(function (t) { return t.alive; });
    }

    function currentTank() {
        return game.tanks[game.turnPtr];
    }

    // While a turn is aimed the wind gusts around the turn's wind: every 1.5-4
    // s it heads for a new value up to GUST_RANGE away and eases there. It
    // holds still from the moment of firing, so a shot flies in the wind that
    // was shown when it left (and the AI, which plans and fires at once,
    // plans in the wind it gets).
    var GUST_RANGE = 3;
    function gustWind(dt) {
        var g = game.gust;
        if (!g) return;
        g.timer -= dt;
        if (g.timer <= 0) {
            g.target = Math.max(-10, Math.min(10, g.base + (Math.random() * 2 - 1) * GUST_RANGE));
            g.timer = 1.5 + Math.random() * 2.5;
        }
        game.wind += (g.target - game.wind) * Math.min(1, dt * 0.9);
    }

    var MAGMA_BURN = 15; // hit points a turn in the magma costs

    // The drive out of the magma, the shorter way; null when there is none
    // (stuck by a wall, a tank or the fuel).
    function magmaEscape(tank) {
        var best = null;
        [-1, 1].forEach(function (dir) {
            var p = SE.drive.plan(tank, dir, game.hm, game.tanks);
            for (var i = 0; i < p.steps.length; i++) {
                if (!SE.terrain.inMagma(game.hm, p.steps[i].x)) {
                    // a little further, so the whole tank is out
                    var n = Math.min(p.steps.length, i + 1 + 8);
                    if (!best || n < best.n) best = { plan: p, n: n };
                    break;
                }
            }
        });
        return best && SE.drive.take(best.plan, best.n);
    }

    function beginTurn() {
        var n = game.tanks.length;
        for (var k = 1; k <= n; k++) {
            var idx = (game.turnPtr + k) % n;
            if (game.tanks[idx].alive) { game.turnPtr = idx; break; }
        }
        game.wind = Math.max(-10, Math.min(10,
            game.wind + (Math.random() * 2 - 1) * 3));
        game.gust = { base: game.wind, target: game.wind, timer: 1 + Math.random() * 1.5 };
        game.shotExplosions = [];
        game.currentTarget = null;
        game.move = null;
        var tank = currentTank();
        // magma burns a tank sitting in it, at the start of each of its turns,
        // which gives it the turn to drive out
        if (SE.terrain.inMagma(game.hm, tank.x)) {
            tank.hp = Math.max(0, tank.hp - MAGMA_BURN);
            addFloat(tank, MAGMA_BURN, 'magma');
            SE.fx.sparks(tank.x, tank.y + 6, 14, 120);
            SE.audio.playPop();
            if (tank.hp === 0) {
                tank.alive = false;
                announceDeaths();
                game.phase = 'post';
                game.postTimer = 1.2;
                return;
            }
        }
        if (tank.frozen > 0) {
            tank.frozen--;
            tank.thawed = true;
            game.phase = 'post';
            game.postTimer = 1.4;
            banner(tank.name + ' is frozen and misses a turn', 1300);
            return;
        }
        // if the selected weapon ran dry, hop to one with ammo
        if (tank.ammo[tank.weapon().id] <= 0) tank.cycleWeapon(1);
        if (tank.control === 'ai') {
            game.phase = 'aiThink';
            game.aiTimer = 0.5 + Math.random() * 0.6;
            banner(tank.name + ' (AI) thinking…', 1000);
        } else {
            game.phase = 'aim';
            banner(tank.name + (SE.terrain.inMagma(game.hm, tank.x)
                ? ' — in the magma! Drive out (MOVE)' : ' — your turn'), 1800);
        }
    }

    function aiTakeTurn() {
        var me = currentTank();
        var enemies = livingTanks().filter(function (t) { return t !== me; });
        if (enemies.length === 0) return;
        var target = enemies.reduce(function (a, b) {
            return Math.abs(a.x - me.x) < Math.abs(b.x - me.x) ? a : b;
        });
        // out of the magma first, if it can
        if (SE.terrain.inMagma(game.hm, me.x)) {
            var escape = magmaEscape(me);
            if (escape) {
                banner(me.name + ' climbs out of the magma', 1300);
                driveAlong(escape);
                return;
            }
        }
        var lastMiss = (me.lastMiss && me.lastMiss.targetName === target.name)
            ? me.lastMiss : null;
        var plan = SE.ai.planShot(
            me, target, game.wind, game.hm, W, H, me.difficulty, lastMiss, Math.random, livingTanks());
        var move = SE.ai.planMove(me, target, plan.predictedErr, game.wind, game.hm, W, H,
            game.tanks, me.difficulty, Math.random);
        me.threatX = null;
        if (move) {
            banner(me.name + (move.why === 'dodge' ? ' takes cover' : ' looks for a shot'), 1300);
            driveAlong(move.steps);
            return;
        }
        me.angle = plan.angle;
        me.power = plan.power;
        for (var i = 0; i < SE.WEAPONS.length; i++) {
            if (SE.WEAPONS[i].id === plan.weaponId) { me.weaponIdx = i; break; }
        }
        game.currentTarget = target;
        fire();
    }

    function fire() {
        var tank = currentTank();
        var weapon = tank.weapon();
        if (tank.ammo[weapon.id] <= 0) return;
        tank.ammo[weapon.id]--;
        tank.movesInRow = 0;
        tank.thawed = false;
        tank.kick = 1;
        SE.sim.launch(tank, weapon, Math.floor(Math.random() * 4294967296)).forEach(function (p) {
            game.projectiles.push(p);
        });
        if (weapon.old) SE.audio.playLaunch(weapon.old);
        else SE.audio.playFire();
        if (weapon.old === 'cannon') SE.fx.gunsmoke(tank.muzzle(), tank.angle);
        game.phase = 'fire';
    }

    function resolveExplosion(x, y, weapon, shell) {
        var shooter = shell.shooter;
        // a fire bomb brings its own fireball
        if (weapon.type === 'stone') {
            SE.fx.rubble(x, y, 46, 290);
            SE.fx.dust(x, y, 22, 130);
            SE.fx.shake(7);
            SE.spectacle.ring(x, y, 10, 0.6);
        } else if (weapon.type !== 'fire' || !SE.fireGl.ok) {
            game.explosions.push({
                x: x, y: y,
                maxR: Math.max(14, weapon.radius),
                t: 0, dur: 0.45,
                dirt: weapon.type === 'dirt'
            });
        }
        if (weapon.type === 'keg') {
            SE.fx.rubble(x, y, 40, 300);
            SE.fx.dust(x, y, 20, 140);
            SE.fx.shake(7);
        }
        if (weapon.type === 'hazard') SE.audio.playExplosion(22, true);
        else if (weapon.type === 'stone') SE.audio.playThud(420);
        else SE.audio.playExplosion(weapon.type === 'fire' ? 75 : weapon.radius, weapon.type === 'dirt');
        game.shotExplosions.push(x);
        var lasting = weapon.type === 'fire' || weapon.type === 'hazard';
        game.tanks.forEach(function (t) {
            var near = lasting ? 140 : weapon.radius + 30;
            if (t !== shooter && Math.abs(t.x - x) < near) t.threatX = x;
        });
        var out = SE.sim.impact(x, y, weapon, shell, world(), Math.floor(Math.random() * 4294967296));
        if (out.fire) {
            game.fires.push(out.fire);
            SE.fireGl.ignite(x, y, W, H, weapon.volume ? 0.6 : 1);
        }
        if (out.hazard) {
            game.hazards.push(out.hazard);
            SE.audio.playHazard(out.hazard.kind);
        }
        if (!lasting) freshGround(x, weapon.radius);
        out.hits.forEach(function (h) { addFloat(h.tank, h.dmg, h.fall ? 'fall' : ''); });
        announceDeaths();
    }

    // Craters and dirt piles are not scorched.
    function freshGround(x, radius) {
        for (var c = Math.max(0, Math.ceil(x - radius)); c <= Math.min(W - 1, x + radius); c++) game.scorch[c] = game.frost[c] = 0;
    }

    function world() {
        return { hm: game.hm, tanks: game.tanks, wind: game.wind, W: W, H: H };
    }

    // A number above a tank, higher up if another one is still there.
    function addFloat(tank, dmg, why) {
        var y = tank.y - 30;
        game.floats.forEach(function (f) {
            if (f.t < 0.7 && Math.abs(f.x - tank.x) < 70 && Math.abs(f.y - y) < 14) y = f.y - 15;
        });
        game.floats.push({ x: tank.x, y: y, text: '-' + dmg + (why ? ' (' + why + ')' : ''), t: 0 });
    }

    var HAZARD_DT = 1 / 120;

    function updateHazards(dt) {
        var w = world();
        game.hazardAcc += dt;
        while (game.hazardAcc >= HAZARD_DT) {
            game.hazardAcc -= HAZARD_DT;
            game.hazards.forEach(function (hz) { SE.hazards.step(hz, HAZARD_DT, w).forEach(hazardEvent); });
        }
        game.hazards.forEach(function (hz) { SE.audio.playHazardOn(hz, dt); });
        game.hazards = game.hazards.filter(function (hz) { return !hz.done; });
        announceDeaths();
    }

    function hazardEvent(ev) {
        if (ev.type === 'hit') {
            addFloat(ev.tank, ev.dmg, ev.why);
            if (ev.x !== undefined && ev.tank !== currentTank()) ev.tank.threatX = ev.x;
        } else if (ev.type === 'thud') {
            SE.audio.playThud(ev.power);
            SE.fx.dust(ev.x, ev.y, Math.min(12, 2 + Math.round(ev.power / 35)), 20 + ev.power * 0.25);
            SE.fx.rubble(ev.x, ev.y, Math.min(18, 1 + Math.round(ev.power / 22)), 50 + ev.power * 0.5);
            if (ev.power > 150) SE.fx.shake(Math.min(4, ev.power / 110));
            game.shotExplosions.push(ev.x);
        } else if (ev.type === 'stick') {
            SE.audio.playThud(12);
            game.shotExplosions.push(ev.x);
            game.stuck.push({ x: ev.x, y: ev.y, a: ev.a, kind: ev.kind, ground: game.hm[Math.max(0, Math.min(W - 1, Math.round(ev.x)))] });
            if (game.stuck.length > 140) game.stuck.shift();
        } else if (ev.type === 'bolt') {
            SE.audio.playThunder();
            SE.fx.sparks(ev.x, ev.y, 22, 260);
            SE.fx.rubble(ev.x, ev.y, ev.tank ? 3 : 10, 170);
            SE.fx.shake(4);
            SE.spectacle.ring(ev.x, ev.y, 5, 0.4);
            for (var c = Math.max(0, Math.round(ev.x) - 12); c <= Math.min(W - 1, ev.x + 12); c++) {
                game.scorch[c] = Math.max(game.scorch[c], 1 - Math.abs(c - ev.x) / 13);
            }
        } else if (ev.type === 'blast') {
            game.explosions.push({ x: ev.x, y: ev.y, maxR: ev.radius, t: 0, dur: 0.5, dirt: false });
            SE.audio.playExplosion(ev.radius, false);
            SE.fx.rubble(ev.x, ev.y, Math.round(ev.radius * 0.9), 130 + ev.radius * 3);
            SE.fx.dust(ev.x, ev.y, Math.round(ev.radius * 0.35), 50 + ev.radius * 1.5);
            SE.fx.shake(ev.radius * 0.14);
            SE.spectacle.ring(ev.x, ev.y, ev.radius * 0.4, 0.4 + ev.radius * 0.01);
            freshGround(ev.x, ev.radius);
        } else if (ev.type === 'freeze') {
            SE.audio.playFreeze();
        } else if (ev.type === 'fire') {
            game.fires.push(ev.fire);
            SE.fireGl.ignite(ev.fire.x, game.hm[ev.fire.x], W, H, 0.35);
        } else if (ev.type === 'erupt') {
            SE.audio.playErupt();
            SE.fireGl.ignite(ev.x, ev.y - 10, W, H, 0.4);
        } else if (ev.type === 'pop') {
            SE.audio.playPop();
            SE.fx.sparks(ev.x, ev.y, ev.dud ? 4 : 12, ev.dud ? 70 : 170);
            if (!ev.dud) game.explosions.push({ x: ev.x, y: ev.y, maxR: 10, t: 0, dur: 0.25, dirt: false });
        } else if (ev.type === 'land') {
            SE.audio.playExplosion(22, true);
            SE.fx.dust(ev.tank.x, ev.tank.y + 6, 12, 60);
            SE.fx.rubble(ev.tank.x, ev.tank.y + 6, 10, 130);
            SE.fx.shake(3);
        }
    }

    function announceDeaths() {
        game.tanks.forEach(function (t) {
            if (!t.alive && !t.deathAnnounced) {
                t.deathAnnounced = true;
                game.explosions.push({ x: t.x, y: t.y, maxR: 30, t: 0, dur: 0.5, dirt: false });
                SE.audio.playDeath();
                banner(t.name + ' destroyed!', 1500);
            }
        });
    }

    // ---- moving: spends the turn, instead of firing

    function enterMove() {
        var tank = currentTank();
        game.move = {
            left: SE.drive.plan(tank, -1, game.hm, game.tanks),
            right: SE.drive.plan(tank, 1, game.hm, game.tanks),
            offset: 0 // px from the tank, fractional while a key is held
        };
    }

    function leaveMove() {
        game.move = null;
    }

    function shiftMove(px) {
        var mv = game.move;
        mv.offset = Math.max(-mv.left.steps.length,
            Math.min(mv.right.steps.length, mv.offset + px));
    }

    // The part of the plan that leads to the chosen spot.
    function moveSteps() {
        var off = Math.round(game.move.offset);
        return SE.drive.take(off < 0 ? game.move.left : game.move.right, Math.abs(off));
    }

    function startDrive() {
        var steps = moveSteps();
        if (steps.length === 0) {
            banner('Pick a spot with ◀ ▶ first', 1200);
            return;
        }
        game.move = null;
        driveAlong(steps);
    }

    function driveAlong(steps) {
        var tank = currentTank();
        tank.movesInRow++;
        tank.thawed = false;
        tank.lastMiss = null; // it aims from somewhere else now
        game.drive = { steps: steps, i: 0, part: 0, fromX: tank.x, fromY: tank.y, soundT: 0 };
        game.phase = 'drive';
        // what the AI learned about hitting this tank no longer holds
        game.tanks.forEach(function (t) {
            if (t.lastMiss && t.lastMiss.targetName === tank.name) t.lastMiss = null;
        });
    }

    function updateDrive(dt) {
        var d = game.drive, tank = currentTank();
        d.soundT -= dt;
        if (d.soundT <= 0) { SE.audio.playDrive(); d.soundT = 0.11; }
        d.part += DRIVE_SPEED * dt;
        while (d.i < d.steps.length && d.part >= d.steps[d.i].cost) {
            var s = d.steps[d.i++];
            d.part -= s.cost;
            d.fromX = s.x;
            d.fromY = s.y - SE.Tank.BODY_H / 2;
            if (s.dmg > 0) {
                tank.hp = Math.max(0, tank.hp - s.dmg);
                addFloat({ x: s.x, y: d.fromY }, s.dmg, 'fall');
                SE.audio.playExplosion(22, true); // the thud of landing
                if (tank.hp === 0) { tank.alive = false; d.i = d.steps.length; }
            }
        }
        tank.x = d.fromX;
        tank.y = d.fromY;
        if (d.i < d.steps.length) {
            var next = d.steps[d.i], f = d.part / next.cost;
            tank.x += (next.x - d.fromX) * f;
            tank.y += (next.y - SE.Tank.BODY_H / 2 - d.fromY) * f;
            return;
        }
        game.drive = null;
        announceDeaths();
        game.phase = 'post';
        game.postTimer = 0.6;
    }

    // Space / the red button: drive when a spot is being picked, else fire.
    function commitTurn() {
        if (game.move) startDrive();
        else fire();
    }

    function toggleMove() {
        if (game.move) leaveMove();
        else enterMove();
    }

    function endOfShot() {
        // remember signed miss for AI walking fire
        var shooter = currentTank();
        if (shooter.control === 'ai' && game.currentTarget && game.shotExplosions.length) {
            var tx = game.currentTarget.x;
            var bestDx = null;
            game.shotExplosions.forEach(function (ex) {
                var dx = ex - tx;
                if (bestDx === null || Math.abs(dx) < Math.abs(bestDx)) bestDx = dx;
            });
            shooter.lastMiss = { targetName: game.currentTarget.name, dx: bestDx };
        }
        game.phase = 'post';
        game.postTimer = 0.9;
    }

    function checkRoundEnd() {
        var living = livingTanks();
        if (living.length > 1) return false;
        if (living.length === 1) {
            match.scores[living[0].matchIdx]++;
            showRoundEnd(living[0].name + ' wins round ' + match.round + '!');
        } else {
            showRoundEnd('Round ' + match.round + ' is a draw — mutual destruction');
        }
        return true;
    }

    function scoreRows() {
        return match.slots.map(function (slot, i) {
            var tank = game ? game.tanks[i] : null;
            return {
                name: slot.name,
                control: slot.control === 'human' ? 'Human' : 'AI ' + slot.difficulty,
                score: match.scores[i],
                alive: tank ? tank.alive : true,
                country: slot.country
            };
        }).sort(function (a, b) { return b.score - a.score; });
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function fillTable(tableId) {
        var rows = scoreRows();
        var html = '<tr><th></th><th>Tank</th><th>Player</th><th>Score</th></tr>';
        rows.forEach(function (r) {
            html += '<tr class="' + (r.alive ? '' : 'dead') + '">' +
                '<td><span class="flagchip">' + flagChipInner(r.country) + '</span></td>' +
                '<td>' + escapeHtml(r.name) + '</td>' +
                '<td>' + r.control + '</td>' +
                '<td class="score">' + r.score + '</td></tr>';
        });
        document.getElementById(tableId).innerHTML = html;
    }

    function showRoundEnd(msg) {
        if (match.round >= match.totalRounds) {
            showMatchEnd();
            return;
        }
        state = 'roundEnd';
        document.getElementById('roundEndTitle').textContent = msg;
        fillTable('scoreTable');
        showScreen('roundEnd');
        if (allAi()) {
            autoAdvanceTimer = setTimeout(startRound, 4000);
        }
    }

    function showMatchEnd() {
        state = 'matchEnd';
        resetEffects(); // the battlefield is not drawn any more
        var best = Math.max.apply(null, match.scores);
        var winners = match.slots.filter(function (s, i) {
            return match.scores[i] === best;
        }).map(function (s) { return s.name; });
        var title = best === 0 ? 'Nobody wins…'
            : winners.length > 1 ? 'Draw: ' + winners.join(' & ')
            : winners[0] + ' wins the war!';
        document.getElementById('matchEndTitle').textContent = title;
        fillTable('finalTable');
        showScreen('matchEnd');
    }

    function allAi() {
        return match.slots.every(function (s) { return s.control === 'ai'; });
    }

    function quitToTitle() {
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        state = 'title';
        resetEffects();
        game = null;
        match = null;
        showScreen('title');
    }

    // ---------------------------------------------------------------- input

    function isHumanAiming() {
        return state === 'playing' && game && game.phase === 'aim' &&
            currentTank().control === 'human';
    }

    function onKeyDown(e) {
        if (state !== 'playing') return;
        if (e.key === 'Escape') {
            if (pickerOpen()) { closePicker(); e.stopImmediatePropagation(); return; }
            // leaving fullscreen comes first; press Escape again to quit
            if (document.fullscreenElement) document.exitFullscreen();
            else if (window.confirm('Quit to menu?')) quitToTitle();
            return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Tab'].indexOf(e.key) >= 0) {
            e.preventDefault();
        }
        if (!isHumanAiming()) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts
        var key = keyName(e);
        keys[key] = true;
        var tank = currentTank();
        if (key === 'w') {
            if (!e.repeat) togglePicker();
            return;
        }
        closePicker();
        if (key === ' ') {
            commitTurn();
        } else if (key === 'v') {
            if (!e.repeat) toggleMove();
        } else if (key === 'a' || key === 'd') {
            if (e.repeat) return;
            if (!game.move) enterMove();
            shiftMove(key === 'a' ? -1 : 1);
        } else if (game.move) {
            if (!e.repeat && key === 'ArrowLeft') shiftMove(-1);
            if (!e.repeat && key === 'ArrowRight') shiftMove(1);
        } else if (key === 'Tab') {
            tank.cycleWeapon(e.shiftKey ? -1 : 1);
        } else if (!e.repeat) {
            // immediate nudge so a quick tap registers even though held keys
            // are processed per-frame
            var fine = e.shiftKey ? 0.2 : 1;
            if (e.key === 'ArrowLeft') tank.angle = Math.min(180, tank.angle + fine);
            if (e.key === 'ArrowRight') tank.angle = Math.max(0, tank.angle - fine);
            if (e.key === 'ArrowUp') tank.power = Math.min(100, tank.power + fine);
            if (e.key === 'ArrowDown') tank.power = Math.max(5, tank.power - fine);
        }
    }

    function onKeyUp(e) {
        keys[keyName(e)] = false;
    }

    // Letters without their Shift state, so a key cannot stick down.
    function keyName(e) {
        return e.key.length === 1 ? e.key.toLowerCase() : e.key;
    }

    // held-key aiming, called each frame
    function processAimKeys(dt) {
        if (!isHumanAiming()) return;
        var tank = currentTank();
        var fine = keys.Shift ? 0.22 : 1;
        if (game.move) {
            var moveRate = 70 * fine;
            if (keys.ArrowLeft || keys.a) shiftMove(-moveRate * dt);
            if (keys.ArrowRight || keys.d) shiftMove(moveRate * dt);
            return;
        }
        var angleRate = 42 * fine, powerRate = 34 * fine;
        if (keys.ArrowLeft) tank.angle = Math.min(180, tank.angle + angleRate * dt);
        if (keys.ArrowRight) tank.angle = Math.max(0, tank.angle - angleRate * dt);
        if (keys.ArrowUp) tank.power = Math.min(100, tank.power + powerRate * dt);
        if (keys.ArrowDown) tank.power = Math.max(5, tank.power - powerRate * dt);
    }

    // ---- the list of weapons, opened from the HUD

    function pickerOpen() {
        return !document.getElementById('picker').classList.contains('hidden');
    }

    function closePicker() {
        document.getElementById('picker').classList.add('hidden');
    }

    function togglePicker() {
        if (pickerOpen()) { closePicker(); return; }
        if (!isHumanAiming() || game.move) return;
        var tank = currentTank();
        var host = document.getElementById('picker');
        host.innerHTML = '';
        [['Modern', false], ['Old', true]].forEach(function (group) {
            var box = document.createElement('div');
            box.className = 'pickgroup';
            box.innerHTML = '<h3>' + group[0] + '</h3>';
            SE.WEAPONS.forEach(function (w, i) {
                if (!!w.old !== group[1]) return;
                var left = tank.ammo[w.id];
                var b = document.createElement('button');
                b.innerHTML = '<span>' + w.name + '</span><i>' + (left === Infinity ? '∞' : '×' + left) + '</i>';
                b.disabled = !(left > 0);
                b.classList.toggle('picked', i === tank.weaponIdx);
                b.addEventListener('click', function () {
                    if (isHumanAiming()) currentTank().weaponIdx = i;
                    closePicker();
                });
                box.appendChild(b);
            });
            host.appendChild(box);
        });
        host.classList.remove('hidden');
    }

    // Where a pointer is on an element, as fractions of its own width and
    // height, also when the landscape box is turned a quarter.
    function localFrac(el, e) {
        var r = el.getBoundingClientRect();
        var fx = (e.clientX - r.left) / r.width;
        var fy = (e.clientY - r.top) / r.height;
        return rotated ? { x: fy, y: 1 - fx } : { x: fx, y: fy };
    }

    function toggleSound() {
        var off = SE.audio.toggleMute();
        saveSettings({ soundOff: off });
        banner(off ? 'Sound off' : 'Sound on', 900);
    }

    // ---- touch: the pads beside the stage (a phone has no keyboard)

    function bindTouchUi() {
        var tap = function (id, fn) {
            document.getElementById(id).addEventListener('click', fn);
        };
        tap('tQuit', function () {
            if (window.confirm('Quit to menu?')) quitToTitle();
        });
        tap('tMute', toggleSound);
        tap('tWeapon', togglePicker);
        tap('tMove', function () {
            closePicker();
            if (isHumanAiming()) toggleMove();
        });
        tap('tFire', function () {
            closePicker();
            if (isHumanAiming()) commitTurn();
        });

        // a tap is one step; held, the button acts as its arrow key
        var hold = function (id, key, step) {
            var el = document.getElementById(id);
            var timer = null;
            var release = function () {
                if (timer) clearTimeout(timer);
                timer = null;
                keys[key] = false;
                el.classList.remove('held');
            };
            el.addEventListener('pointerdown', function (e) {
                e.preventDefault();
                if (!isHumanAiming()) return;
                closePicker();
                step(currentTank());
                el.classList.add('held');
                try { el.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
                timer = setTimeout(function () { keys[key] = true; }, 350);
            });
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
                el.addEventListener(n, release);
            });
            el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        };
        hold('tLeft', 'ArrowLeft', function (t) {
            if (game.move) shiftMove(-1); else t.angle = Math.min(180, Math.round(t.angle) + 1);
        });
        hold('tRight', 'ArrowRight', function (t) {
            if (game.move) shiftMove(1); else t.angle = Math.max(0, Math.round(t.angle) - 1);
        });
        hold('tPowUp', 'ArrowUp', function (t) {
            if (!game.move) t.power = Math.min(100, Math.round(t.power) + 1);
        });
        hold('tPowDown', 'ArrowDown', function (t) {
            if (!game.move) t.power = Math.max(5, Math.round(t.power) - 1);
        });

        // the upright power slider: tap or drag, strong at the top
        var track = document.getElementById('tPowTrack');
        var setPower = function (e) {
            if (!isHumanAiming() || game.move) return false;
            var f = 1 - localFrac(track, e).y;
            currentTank().power = Math.min(100, Math.max(5, Math.round(f * 100)));
            return true;
        };
        track.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            closePicker();
            if (setPower(e)) track.setPointerCapture(e.pointerId);
        });
        track.addEventListener('pointermove', function (e) {
            if (track.hasPointerCapture(e.pointerId)) setPower(e);
        });

        if (!touchUi) return;
        // the weapon list is too small to tap inside the scaled stage
        document.getElementById('app').appendChild(document.getElementById('picker'));
        document.getElementById('picker').addEventListener('click', function (e) {
            if (e.target === this) closePicker(); // a tap beside the buttons
        });
        // pinch and double-tap zoom would leave the page stuck half off screen
        document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
        document.addEventListener('focusout', function () { setTimeout(fitToViewport, 50); });

        // Android and iPad can go full screen and hold landscape; an iPhone
        // cannot, there the page gets the whole screen from the home screen
        var root = document.documentElement;
        var standalone = navigator.standalone === true ||
            (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
        if (document.fullscreenEnabled && root.requestFullscreen) {
            var btn = document.getElementById('btnFull');
            btn.classList.remove('hidden');
            btn.addEventListener('click', function () {
                if (document.fullscreenElement) { document.exitFullscreen(); return; }
                root.requestFullscreen().then(function () {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(function () {});
                    }
                }).catch(function () {});
            });
        } else if (!standalone) {
            document.getElementById('hintHome').classList.remove('hidden');
        }
    }

    function bindUi() {
        document.getElementById('btnToSetup').addEventListener('click', function () {
            state = 'setup';
            showScreen('setup');
        });
        document.getElementById('btnBackTitle').addEventListener('click', quitToTitle);
        document.getElementById('btnStart').addEventListener('click', startMatch);
        document.getElementById('btnNextRound').addEventListener('click', startRound);
        document.getElementById('btnPlayAgain').addEventListener('click', function () {
            state = 'setup';
            showScreen('setup');
        });
        document.getElementById('selRounds').addEventListener('change', saveSetup);
        document.querySelectorAll('.presets button').forEach(function (b) {
            b.addEventListener('click', function () { applyPreset(b.dataset.preset); });
        });

        // drag on the map to aim: the cannon points from the tank at the
        // pointer (0..180, below the barrel clamps to flat); in move mode the
        // drag picks the spot to drive to instead
        var dragAim = function (e) {
            if (!isHumanAiming()) return false;
            var f = localFrac(canvas, e);
            var px = f.x * W;
            var py = f.y * H;
            var tank = currentTank();
            if (game.move) {
                shiftMove(Math.round(px - tank.x) - game.move.offset);
                return true;
            }
            var a = Math.atan2(tank.y - 4 - py, px - tank.x) * 180 / Math.PI;
            if (a < 0) a = a < -90 ? 180 : 0;
            tank.angle = Math.round(a);
            return true;
        };
        canvas.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            closePicker();
            if (dragAim(e)) {
                e.preventDefault();
                canvas.setPointerCapture(e.pointerId);
            }
        });
        canvas.addEventListener('pointermove', function (e) {
            if (canvas.hasPointerCapture(e.pointerId)) dragAim(e);
        });
        // the power bar: tap or drag along it to set the power (5..100)
        var powerTrack = document.getElementById('powerTrack');
        var powerFromPointer = function (e) {
            if (!isHumanAiming() || game.move) return false;
            var f = localFrac(powerTrack, e).x;
            currentTank().power = Math.min(100, Math.max(5, Math.round(f * 100)));
            return true;
        };
        powerTrack.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            if (powerFromPointer(e)) powerTrack.setPointerCapture(e.pointerId);
        });
        powerTrack.addEventListener('pointermove', function (e) {
            if (powerTrack.hasPointerCapture(e.pointerId)) powerFromPointer(e);
        });
        document.getElementById('btnWeaponPrev').addEventListener('click', function () {
            if (isHumanAiming()) currentTank().cycleWeapon(-1);
        });
        document.getElementById('btnWeaponNext').addEventListener('click', function () {
            if (isHumanAiming()) currentTank().cycleWeapon(1);
        });
        document.getElementById('hudWeapon').addEventListener('click', togglePicker);
        document.getElementById('btnFire').addEventListener('click', function () {
            closePicker();
            if (isHumanAiming()) commitTurn();
        });
        document.getElementById('btnMove').addEventListener('click', function () {
            this.blur(); // Space must reach the game, not press this again
            closePicker();
            if (isHumanAiming()) toggleMove();
        });

        bindTouchUi();

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);

        // audio needs a user gesture before it may start
        window.addEventListener('mousedown', SE.audio.unlock);
        window.addEventListener('touchend', SE.audio.unlock);
        window.addEventListener('click', SE.audio.unlock);
        window.addEventListener('keydown', function (e) {
            SE.audio.unlock();
            // letters typed into a name box are not shortcuts
            if (e.target && e.target.tagName === 'INPUT') return;
            if (e.key === 'm' || e.key === 'M') toggleSound();
            // F toggles fullscreen on every screen; Escape (or the browser's
            // native handling) leaves. fitToViewport refits on resize.
            if ((e.key === 'f' || e.key === 'F') && !e.repeat) {
                if (document.fullscreenElement) document.exitFullscreen();
                else document.documentElement.requestFullscreen().catch(function () {});
            }
            if (e.key === 'Escape' && document.fullscreenElement) {
                document.exitFullscreen();
            }
        });
    }

    // ---------------------------------------------------------------- update

    function update(dt) {
        updateClouds(dt);
        // also behind the score table, so a last fire burns out
        if (game) {
            SE.fireGl.update(dt, game.hm, game.fires, game.wind, H);
            SE.spectacle.update(dt);
            SE.fx.update(dt, game);
        }
        if (state !== 'playing' || !game) return;
        processAimKeys(dt);
        if (game.phase === 'aim' || game.phase === 'aiThink') gustWind(dt);

        if (game.phase === 'aiThink') {
            game.aiTimer -= dt;
            if (game.aiTimer <= 0) {
                game.phase = 'aiFiring';
                aiTakeTurn();
            }
        } else if (game.phase === 'fire') {
            // 1.5x playback keeps long lobs snappy; AI planning is unaffected
            // because simulateShot integrates with its own clock.
            var steps = Math.max(1, Math.round(dt * 1.5 / SIM_DT));
            for (var s = 0; s < steps && game.projectiles.length; s++) {
                stepProjectiles(SIM_DT);
            }
            announceDeaths();
            if (game.projectiles.some(function (p) { return p.drilling; })) {
                game.drillSoundT = (game.drillSoundT || 0) - dt;
                if (game.drillSoundT <= 0) { SE.audio.playDrill(); game.drillSoundT = 0.07; }
            }
            // the fire itself burns in real time
            if (game.fires.length) updateFires(Math.max(1, Math.round(dt / SIM_DT)), dt);
            if (game.hazards.length) updateHazards(dt);
            if (!game.projectiles.length && !game.fires.length && !game.hazards.length) endOfShot();
        } else if (game.phase === 'drive') {
            updateDrive(dt);
        } else if (game.phase === 'post') {
            game.postTimer -= dt;
            if (game.postTimer <= 0) {
                if (!checkRoundEnd()) beginTurn();
            }
        }

        game.tanks.forEach(function (t) { t.kick = Math.max(0, t.kick - dt / 1.1); });
        game.explosions = game.explosions.filter(function (ex) {
            ex.t += dt;
            return ex.t < ex.dur;
        });
        game.floats = game.floats.filter(function (f) {
            f.t += dt;
            return f.t < 1.1;
        });
    }

    function updateFires(steps, dt) {
        game.fireSoundT = (game.fireSoundT || 0) - dt;
        if (game.fireSoundT <= 0) { SE.audio.playBurn(); game.fireSoundT = 0.12; }
        game.fires.forEach(function (f) {
            for (var s = 0; s < steps && !f.done; s++) SE.fire.step(f, SIM_DT, game.hm, game.tanks);
            for (var x = f.lo; x <= f.hi; x++) {
                if (f.fuel[x] <= SE.fire.LIT) continue;
                game.scorch[x] = Math.min(1, game.scorch[x] + dt * 1.5);
                game.frost[x] = Math.max(0, game.frost[x] - dt * 3);
            }
            f.burned.forEach(function (dmg, tank) {
                if (!f.done && tank.alive) return; // one number, when it is final
                f.burned.delete(tank);
                addFloat(tank, dmg, 'fire');
            });
        });
        announceDeaths();
        game.fires = game.fires.filter(function (f) { return !f.done; });
    }

    function stepProjectiles(dt) {
        var survivors = [];
        game.projectiles.forEach(function (p) {
            var events = p.update(dt, game.wind, game.hm, W, H, game.tanks);
            if (p.notes.length) p.notes.splice(0).forEach(hazardEvent);
            if (!events) { survivors.push(p); return; }
            events.forEach(function (ev) {
                if (ev.type === 'explode') {
                    resolveExplosion(ev.x, ev.y, p.weapon, p);
                } else if (ev.type === 'split') {
                    SE.audio.playSplit();
                    ev.children.forEach(function (c) { survivors.push(c); });
                }
                // fizzle: projectile just disappears
            });
        });
        game.projectiles = survivors;
    }

    // ---------------------------------------------------------------- render

    var SKY_STOPS = [
        { at: 0,    c: [11, 16, 38] },    // #0b1026
        { at: 0.55, c: [51, 37, 74] },    // #33254a
        { at: 0.8,  c: [122, 59, 77] },   // #7a3b4d
        { at: 1,    c: [201, 111, 58] }   // #c96f3a
    ];

    function drawSky() {
        var grad = ctx.createLinearGradient(0, 0, 0, H);
        SKY_STOPS.forEach(function (s) {
            grad.addColorStop(s.at, 'rgb(' + s.c.join(',') + ')');
        });
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
    }

    // ---------------------------------------------------------------- clouds
    // Dusk clouds drifting with the wind, so the wind can be seen and not
    // only read: three depth layers, the far ones smaller, fainter and
    // slower (parallax). The drift eases towards the wind of the turn, so a
    // change of wind shows as the clouds speeding up, slowing or turning.

    var CLOUD_LAYERS = [
        { count: 4, depth: 0.45, scale: 0.55, alpha: 0.34, yMin: 50,  yMax: 120 },
        { count: 3, depth: 0.7,  scale: 0.8,  alpha: 0.48, yMin: 70,  yMax: 170 },
        { count: 3, depth: 1.0,  scale: 1.1,  alpha: 0.6,  yMin: 100, yMax: 220 }
    ];
    var CLOUD_PX_PER_WIND = 7;   // px/s of the nearest layer per unit of wind
    var MENU_WIND = 1.5;         // a breeze behind the title and setup screens
    var clouds = [];
    var cloudDrift = MENU_WIND;  // the wind the clouds move with now (eased)

    // One soft cloud as an offscreen sprite (drawn at 2x, so it stays smooth
    // on a retina screen): overlapping round puffs, a flattened bottom, blue
    // grey on top and lit warm from below by the low sun.
    function makeCloudSprite(rand) {
        var S = 2, w = 240, h = 100;
        var c = document.createElement('canvas');
        c.width = w * S; c.height = h * S;
        var g = c.getContext('2d');
        g.scale(S, S);
        var puffs = 6 + Math.floor(rand() * 5);
        for (var i = 0; i < puffs; i++) {
            var t = (i + 0.5) / puffs;
            var px = 30 + t * (w - 60) + (rand() - 0.5) * 14;
            var r = 16 + Math.sin(t * Math.PI) * 22 + rand() * 12;
            var py = h * 0.62 - Math.sin(t * Math.PI) * 16 - rand() * 10;
            var rg = g.createRadialGradient(px, py, 0, px, py, r);
            rg.addColorStop(0, 'rgba(255,255,255,1)');
            rg.addColorStop(0.6, 'rgba(255,255,255,0.85)');
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rg;
            g.beginPath();
            g.arc(px, py, r, 0, Math.PI * 2);
            g.fill();
        }
        // flat, soft underside
        g.globalCompositeOperation = 'destination-in';
        var cut = g.createLinearGradient(0, 0, 0, h);
        cut.addColorStop(0, 'rgba(0,0,0,1)');
        cut.addColorStop(0.66, 'rgba(0,0,0,1)');
        cut.addColorStop(0.8, 'rgba(0,0,0,0)');
        g.fillStyle = cut;
        g.fillRect(0, 0, w, h);
        // colour: cool on top, warm where the sunset lights it from below
        g.globalCompositeOperation = 'source-in';
        var col = g.createLinearGradient(0, h * 0.2, 0, h * 0.75);
        col.addColorStop(0, 'rgb(128,124,168)');
        col.addColorStop(0.6, 'rgb(170,128,150)');
        col.addColorStop(1, 'rgb(226,140,112)');
        g.fillStyle = col;
        g.fillRect(0, 0, w, h);
        return { img: c, w: w, h: h };
    }

    function initClouds() {
        var rand = Math.random;
        clouds = [];
        CLOUD_LAYERS.forEach(function (L) {
            for (var i = 0; i < L.count; i++) {
                var spr = makeCloudSprite(rand);
                var w = spr.w * L.scale * (0.8 + rand() * 0.4);
                clouds.push({
                    sprite: spr,
                    layer: L,
                    w: w,
                    h: spr.h * w / spr.w,
                    // spread along the layer, with some jitter, so they do not bunch
                    x: (i + rand() * 0.8) / L.count * (W + w) - w,
                    y: L.yMin + rand() * (L.yMax - L.yMin)
                });
            }
        });
    }

    function updateClouds(dt) {
        var wind = (game && (state === 'playing' || state === 'roundEnd')) ? game.wind : MENU_WIND;
        // ease over ~1.5 s, so a new turn's wind shows as a change of speed
        cloudDrift += (wind - cloudDrift) * Math.min(1, dt * 2);
        clouds.forEach(function (c) {
            c.x += cloudDrift * CLOUD_PX_PER_WIND * c.layer.depth * dt;
            // wrap around, with the cloud wholly off screen first
            if (c.x > W) c.x -= W + c.w;
            else if (c.x < -c.w) c.x += W + c.w;
        });
    }

    function drawClouds() {
        clouds.forEach(function (c) {
            ctx.globalAlpha = c.layer.alpha;
            ctx.drawImage(c.sprite.img, c.x, c.y, c.w, c.h);
        });
        ctx.globalAlpha = 1;
    }

    function skyLuminanceAt(frac) {
        frac = Math.max(0, Math.min(1, frac));
        var c = SKY_STOPS[SKY_STOPS.length - 1].c;
        for (var i = 1; i < SKY_STOPS.length; i++) {
            if (frac <= SKY_STOPS[i].at) {
                var a = SKY_STOPS[i - 1], b = SKY_STOPS[i];
                var t = (frac - a.at) / (b.at - a.at);
                c = [0, 1, 2].map(function (k) {
                    return a.c[k] + (b.c[k] - a.c[k]) * t;
                });
                break;
            }
        }
        return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
    }

    // Cannon is black by default; against a dark sky (high-altitude tanks)
    // black disappears, so switch to light steel. Sampled at barrel height.
    function barrelColorAt(y) {
        return skyLuminanceAt((y - 16) / H) < 0.3 ? '#cfd8e4' : '#000000';
    }

    // A dashed line out of the muzzle along the aim, the way the shot leaves
    // (shots launch from tank.muzzle() at tank.angle); it fades out and stops
    // at the ground, so young players can see where the cannon points.
    function drawAimLine(tank) {
        if (!tank || !tank.alive) return;
        var LEN = 120;
        var m = tank.muzzle();
        var a = tank.angle * Math.PI / 180;
        var dx = Math.cos(a), dy = -Math.sin(a);
        var len = LEN;
        for (var d = 0; d < LEN; d += 2) {
            var px = Math.round(m.x + dx * d);
            if (px < 0 || px >= W) { len = d; break; }
            if (m.y + dy * d >= game.hm[px]) { len = d; break; }
        }
        if (len < 6) return;
        var ex = m.x + dx * len, ey = m.y + dy * len;
        var fade = function (rgb, alpha) {
            var g = ctx.createLinearGradient(m.x, m.y, ex, ey);
            g.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
            g.addColorStop(len < LEN ? 0.8 : 0.5, 'rgba(' + rgb + ',' + alpha + ')');
            g.addColorStop(1, 'rgba(' + rgb + ',0)');
            return g;
        };
        ctx.save();
        ctx.lineCap = 'round';
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = fade('0,0,0', 0.55);   // dark edge, for a pale sky
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = fade('255,238,102', 0.95);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }

    // ground colours: top soil, the darker middle layer, magma
    var SOIL = '#5a3e1e', SOIL_CRUST = '#8a6a35';
    var MIDDLE = '#36230f', MIDDLE_CRUST = '#5a4126';
    var MAGMA_CRUST = '#ffc451';

    // The ground from `top[x]` (the higher of the surface and a layer's
    // boundary) down past the bottom of the screen.
    function groundPath(hm, layer) {
        var y = function (x) { return layer ? Math.max(hm[x], layer[x]) : hm[x]; };
        ctx.beginPath();
        // a little over the sides and the bottom, for when the picture shakes
        ctx.moveTo(-12, H + 12);
        ctx.lineTo(-12, y(0));
        for (var x = 0; x < W; x++) ctx.lineTo(x, y(x));
        ctx.lineTo(W + 12, y(W - 1));
        ctx.lineTo(W + 12, H + 12);
        ctx.closePath();
    }

    function drawTerrain(hm, scorch, strata) {
        ctx.fillStyle = SOIL;
        groundPath(hm);
        ctx.fill();
        if (strata) {
            ctx.fillStyle = MIDDLE;
            groundPath(hm, strata.mid);
            ctx.fill();
            // magma: dark and crusted where it meets the rock, glowing deeper
            var g = ctx.createLinearGradient(0, H * 0.72, 0, H);
            g.addColorStop(0, '#6e1206');
            g.addColorStop(0.35, '#b52a0a');
            g.addColorStop(0.7, '#e8580f');
            g.addColorStop(1, '#ffa62b');
            ctx.fillStyle = g;
            groundPath(hm, strata.deep);
            ctx.fill();
            // its heat on the rock just above: two soft strokes along the edge
            ctx.save();
            ctx.beginPath();
            var down = false;
            for (var xe = 0; xe < W; xe++) {
                if (strata.deep[xe] > hm[xe]) {
                    if (!down) ctx.moveTo(xe, strata.deep[xe]); else ctx.lineTo(xe, strata.deep[xe]);
                    down = true;
                } else down = false;
            }
            ctx.strokeStyle = 'rgba(255, 110, 30, 0.16)';
            ctx.lineWidth = 12;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 150, 50, 0.45)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
        }
        // sunlit crust, in the colour of whatever the surface is made of
        for (var x2 = 0; x2 < W; x2++) {
            ctx.fillStyle = !strata || hm[x2] < strata.mid[x2] ? SOIL_CRUST
                : hm[x2] < strata.deep[x2] ? MIDDLE_CRUST : MAGMA_CRUST;
            ctx.fillRect(x2, hm[x2], 1, 3);
        }
        if (!scorch) return;
        ctx.fillStyle = '#140d08';
        for (var x3 = 0; x3 < W; x3++) {
            if (scorch[x3] === 0) continue;
            ctx.globalAlpha = scorch[x3] * 0.85;
            ctx.fillRect(x3, hm[x3], 1, 4);
        }
        ctx.globalAlpha = 1;
    }

    function drawWindsock() {
        if (!game) return;
        var el = document.getElementById('hudWind');
        // arrows and number both from the shown (rounded) wind, so a gusting
        // wind does not flicker between two arrow counts at one number
        var w = Math.round(game.wind);
        var mag = Math.min(4, Math.ceil(Math.abs(w) / 2.5));
        var arrows = w < 0 ? '◀'.repeat(mag) : w > 0 ? '▶'.repeat(mag) : '·';
        el.textContent = 'Wind ' + arrows + ' ' + Math.abs(w);
    }

    function updateHud() {
        if (!game) return;
        var tank = currentTank();
        document.getElementById('hudName').textContent =
            tank.name + (tank.control === 'human' ? '' : ' (AI)');
        paintFlagChip(document.getElementById('hudFlag'), tank.country);
        document.getElementById('hudHp').textContent = 'HP ' + Math.max(0, tank.hp);
        var moving = !!game.move;
        var aiming = isHumanAiming();
        document.getElementById('powerFill').style.width = tank.power + '%';
        document.getElementById('powerBar').classList.toggle('usable', aiming && !moving);
        canvas.classList.toggle('aimable', aiming);
        var weapon = tank.weapon();
        var ammo = tank.ammo[weapon.id];
        document.getElementById('hudWeapon').textContent =
            weapon.name + (ammo === Infinity ? '' : ' ×' + ammo);
        document.getElementById('hudRound').textContent =
            'Round ' + match.round + '/' + match.totalRounds;
        ['btnWeaponPrev', 'btnWeaponNext'].forEach(function (id) {
            document.getElementById(id).disabled = moving;
        });
        document.getElementById('btnFire').textContent = moving ? 'DRIVE' : 'FIRE';
        document.getElementById('btnFire').disabled =
            !aiming || (moving && Math.round(game.move.offset) === 0);
        document.getElementById('btnMove').textContent = moving ? 'CANCEL' : 'MOVE';
        document.getElementById('btnMove').disabled = !aiming;
        document.getElementById('hudWeapon').classList.toggle('usable', aiming && !moving);
        if (touchUi) {
            document.getElementById('tWeaponName').textContent =
                weapon.name + (ammo === Infinity ? '' : ' ×' + ammo);
            document.getElementById('tWeapon').disabled = !aiming || moving;
            document.getElementById('tMove').textContent = moving ? 'CANCEL' : 'MOVE';
            document.getElementById('tMove').disabled = !aiming;
            document.getElementById('tFire').textContent = moving ? 'DRIVE' : 'FIRE';
            document.getElementById('tFire').disabled = document.getElementById('btnFire').disabled;
            document.getElementById('tAngle').innerHTML = moving ? 'drive' :
                'angle <b>' + Math.round(tank.angle) + '°</b>';
            document.getElementById('tPower').innerHTML = 'power <b>' + Math.round(tank.power) + '</b>';
            document.getElementById('tPowFill').style.clipPath = 'inset(' + (100 - tank.power) + '% 0 0 0)';
            ['tLeft', 'tRight'].forEach(function (id) {
                document.getElementById(id).disabled = !aiming;
            });
            ['tPowUp', 'tPowDown'].forEach(function (id) {
                document.getElementById(id).disabled = !aiming || moving;
            });
        }
        if (!aiming) closePicker();
        drawWindsock();
    }

    function render() {
        // renderScale maps the fixed 960×600 logical space onto the
        // (viewport-fitted, dpr-aware) canvas backing store
        ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
        drawSky();
        drawClouds();
        if (state === 'playing' || state === 'roundEnd') {
            var shake = SE.fx.shakeOffset();
            ctx.translate(shake.x, shake.y);
            drawTerrain(game.hm, game.scorch, game.strata);
            SE.fx.drawFrost(ctx, game.hm, game.frost);
            SE.machines.drawStuck(ctx, game.stuck, game.hm);
            SE.fx.drawBack(ctx, game);
            var active = currentTank();
            game.tanks.forEach(function (t) {
                t.draw(ctx, state === 'playing' && t === active &&
                    (game.phase === 'aim' || game.phase === 'aiThink'),
                    barrelColorAt(t.y));
            });
            if (state === 'playing' && !game.move &&
                (game.phase === 'aim' || game.phase === 'aiThink')) drawAimLine(active);
            if (state === 'playing' && game.move) drawMove();
            game.projectiles.forEach(function (p) { p.draw(ctx); });
            SE.fx.drawFront(ctx, game);
            if (!SE.fireGl.ok) game.fires.forEach(drawFire);
            game.explosions.forEach(drawExplosion);
            game.floats.forEach(drawFloat);
            updateHud();
            SE.spectacle.render(canvas, game.hazards, game.wind, game.hm);
            SE.fireGl.render(canvas);
        } else if (menuTerrain) {
            drawTerrain(menuTerrain, null, menuStrata);
        }
    }

    // How far the tank can go both ways, and a ghost of it at the chosen spot.
    function drawMove() {
        var mv = game.move, tank = currentTank();
        var off = Math.round(mv.offset);
        ctx.fillStyle = '#ffee66';
        [mv.left, mv.right].forEach(function (p) {
            for (var i = 3; i < p.steps.length; i += 6) {
                ctx.fillRect(p.steps[i].x - 1, p.steps[i].y - 3, 2, 2);
            }
            var end = p.steps[p.steps.length - 1];
            if (end) ctx.fillRect(end.x - 1, end.y - 12, 2, 12);
        });
        var steps = moveSteps();
        var x = tank.x, dmg = 0;
        steps.forEach(function (s) { dmg += s.dmg; });
        if (steps.length) {
            x = steps[steps.length - 1].x;
            var y = steps[steps.length - 1].y - SE.Tank.BODY_H / 2;
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#ffee66';
            ctx.fillRect(x - SE.Tank.BODY_W / 2, y - SE.Tank.BODY_H / 2,
                SE.Tank.BODY_W, SE.Tank.BODY_H);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#ffee66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x - SE.Tank.BODY_W / 2, y - SE.Tank.BODY_H / 2,
                SE.Tank.BODY_W, SE.Tank.BODY_H);
        }
        var text = moveNote(off, dmg);
        // underground along its whole width, clear of every tank and its label
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        var half = ctx.measureText(text).width / 2 + 8;
        var tx = Math.max(half, Math.min(W - half, x));
        var low = 0, high = H;
        for (var c = Math.max(0, Math.round(tx - half)); c < Math.min(W, tx + half); c++) {
            low = Math.max(low, game.hm[c]);
            high = Math.min(high, game.hm[c]);
        }
        var ty = low + 24 < H - 8 ? low + 24 : high - 62;
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1a1208';
        ctx.strokeText(text, tx, ty);
        ctx.fillStyle = dmg > 0 ? '#ff8080' : '#ffee66';
        ctx.fillText(text, tx, ty);
    }

    var STOP_NOTES = { fuel: 'out of fuel', edge: 'edge of the map', steep: 'too steep' };

    function moveNote(off, dmg) {
        if (off === 0) return '◀ drive ▶';
        var p = off < 0 ? game.move.left : game.move.right;
        var notes = [];
        if (Math.abs(off) === p.steps.length) {
            notes.push(p.stop === 'tank' ? p.other.name + ' in the way' : STOP_NOTES[p.stop]);
        }
        if (dmg > 0) notes.push('fall -' + dmg);
        return notes.length ? notes.join(', ') : 'Space to drive';
    }

    // Stand-in for SE.fireGl where there is no WebGL2.
    // Tongues of flame every few columns, in three layers from red to pale
    // yellow. Two beats of a sine each make the flicker.
    var FLAME_LAYERS = [
        { color: 'rgba(224, 62, 16, 0.75)', w: 5.5, h: 1 },
        { color: 'rgba(255, 150, 30, 0.8)', w: 3.8, h: 0.68 },
        { color: 'rgba(255, 238, 160, 0.9)', w: 2.2, h: 0.38 }
    ];
    function drawFire(f) {
        FLAME_LAYERS.forEach(function (layer) {
            ctx.fillStyle = layer.color;
            for (var x = f.lo - f.lo % 4 + 2; x <= f.hi; x += 4) {
                var fuel = f.fuel[x];
                if (fuel <= SE.fire.LIT) continue;
                var flick = 0.72 + 0.18 * Math.sin(f.t * 17 + x * 1.7) + 0.16 * Math.sin(f.t * 29 + x * 3.1);
                var h = (7 * Math.min(1, fuel / 0.25) + 13 * Math.min(1, fuel / 1.2)) * flick * layer.h;
                var w = layer.w * Math.min(1, 0.45 + fuel);
                var base = game.hm[x] - fuel + 1.5;
                var lean = Math.sin(f.t * 11 + x * 0.9) * 1.6 + game.wind * 0.35;
                ctx.beginPath();
                ctx.moveTo(x - w, base);
                ctx.quadraticCurveTo(x - w, base - h * 0.55, x + lean * layer.h, base - h);
                ctx.quadraticCurveTo(x + w, base - h * 0.55, x + w, base);
                ctx.quadraticCurveTo(x, base + 2.5, x - w, base);
                ctx.fill();
            }
        });
    }

    function drawExplosion(ex) {
        var f = ex.t / ex.dur;
        var r = ex.maxR * (0.3 + 0.7 * f);
        ctx.globalAlpha = 1 - f;
        ctx.fillStyle = ex.dirt ? '#c99b4a' : '#ffb347';
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
        ctx.fill();
        if (!ex.dirt) {
            ctx.fillStyle = '#fff3c4';
            ctx.beginPath();
            ctx.arc(ex.x, ex.y, r * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function drawFloat(f) {
        ctx.globalAlpha = Math.max(0, 1 - f.t);
        ctx.fillStyle = '#ff8080';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y - f.t * 22);
        ctx.globalAlpha = 1;
    }

    // ---------------------------------------------------------------- main loop

    // Scale the stage to fill the viewport (preserving 960×600 aspect) and
    // raise the canvas backing resolution to match, so the upscale is crisp.
    // On a touch screen the pads take a strip on each side, the notch and
    // home bar are kept clear, and an upright phone gets the landscape box
    // turned a quarter, so the game is played with the phone on its side
    // whether or not the screen rotation is locked.
    var renderScale = 1;
    var PAD_W = 92;
    var touchUi = false;
    function detectTouch() {
        return /[?&]touch\b/.test(location.search) ||
            !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
            (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/.test(navigator.userAgent));
    }
    var rotated = false;
    function fitToViewport() {
        // the on-screen keyboard shrinks the viewport; refit when it is gone
        var focus = document.activeElement;
        if (touchUi && focus && focus.tagName === 'INPUT') return;
        var vw = window.innerWidth, vh = window.innerHeight;
        var ins = { t: 0, r: 0, b: 0, l: 0 };
        if (touchUi) {
            var cs = getComputedStyle(document.getElementById('safeProbe'));
            ins = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0,
                b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
            // nothing is tapped along the bottom of the landscape game
            if (vw > vh) ins.b = 0;
        }
        var aw = vw - ins.l - ins.r, ah = vh - ins.t - ins.b;
        rotated = touchUi && ah > aw;
        var lw = rotated ? ah : aw, lh = rotated ? aw : ah;
        var s = Math.max(0.1, Math.min((lw - (touchUi ? 2 * PAD_W : 0)) / W, lh / H));
        var app = document.getElementById('app');
        app.style.width = lw + 'px';
        app.style.height = lh + 'px';
        app.style.left = (ins.l + (aw - lw) / 2) + 'px';
        app.style.top = (ins.t + (ah - lh) / 2) + 'px';
        app.style.transform = rotated ? 'rotate(90deg)' : '';
        var wrap = document.getElementById('stageWrap');
        wrap.style.width = (W * s) + 'px';
        wrap.style.height = (H * s) + 'px';
        document.getElementById('stage').style.transform = 'scale(' + s + ')';
        var dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(W * s * dpr);
        canvas.height = Math.round(H * s * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        renderScale = s * dpr;
    }

    var lastTs = 0;
    function frame(ts) {
        var dt = Math.min(0.05, (ts - lastTs) / 1000) || 0.016;
        lastTs = ts;
        update(dt);
        render();
        requestAnimationFrame(frame);
    }

    function init() {
        canvas = document.getElementById('canvas');
        touchUi = detectTouch();
        if (touchUi) document.body.classList.add('touch');
        ctx = canvas.getContext('2d');
        menuTerrain = SE.terrain.generate(W, H, Math.random);
        menuStrata = menuTerrain.strata = SE.terrain.strata(menuTerrain, H, Math.random);
        fitToViewport();
        window.addEventListener('resize', fitToViewport);
        window.addEventListener('orientationchange', function () { setTimeout(fitToViewport, 250); });
        if (window.visualViewport) window.visualViewport.addEventListener('resize', fitToViewport);
        initClouds();
        // (guarded: a cached older audio.js has no setMuted)
        if (loadSettings().soundOff === true && SE.audio.setMuted) SE.audio.setMuted(true);
        buildSlots();
        bindUi();
        showScreen('title');
        requestAnimationFrame(frame);
    }

    // state() hands the running round to the console and to test scripts
    // (screenshots of situations that are rare in play, such as a pool of magma)
    SE.game = { init: init, barrelColorAt: barrelColorAt, state: function () { return game; } };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
})(window.SE);
