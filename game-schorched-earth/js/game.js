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
    var ROUNDS = [1, 3, 5, 7, 9, 15];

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

    // ---------------------------------------------------------------- rules and look

    var rules = null;      // the chosen rules; SE.rules.set puts them in force
    var lookSaved = null;  // the chosen look, SE.look holds the same

    // From a link first (#gravity=0.2&sky=night), else what was chosen last time.
    function loadRules() {
        var R = SE.rules, saved = loadSettings();
        var link = R.fromQuery(location.hash) || R.fromQuery(location.search);
        rules = R.clean(R.RULES, link ? link.rules : saved.rules);
        SE.look = R.clean(R.LOOKS, link ? Object.assign({ paint: (saved.look || {}).paint, detail: (saved.look || {}).detail }, link.look) : saved.look);
        R.set(rules);
    }
    function keep() { saveSettings({ rules: rules, look: SE.look }); }

    // The ground behind the menus shows the chosen land, liquid and look.
    var menuSeed = 1 + Math.floor(Math.random() * 1e6), menuT = 2;
    function menuGround(again) {
        if (again !== true) menuSeed = 1 + Math.floor(Math.random() * 1e6);
        SE.rules.set(rules);
        var seed = SE.env.seed ? SE.env.seed * 100 + 1 : menuSeed;
        menuTerrain = makeLand(SE.mulberry32(seed), []).hm;
        menuT = 2;
        camera.x = W / 2; camera.y = H / 2; camera.zoom = 1; camera.slow = 1;
        SE.paint.ground({ hm: menuTerrain, tanks: [], seed: seed });
    }
    var previewTimer = null;
    function previewSoon() {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(function () { if (state !== 'playing' && state !== 'roundEnd') menuGround(true); }, 140);
    }

    function calm() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    // Behind the title four tanks fight it out, under the chosen rules and by
    // the same code as a battle, but without a word or a sound.
    function demo() { return !!(match && match.demo); }
    function startDemo() {
        if (!painted() || calm()) { menuGround(); return; }
        match = { demo: true, slots: ['iran', 'usa', 'ukraine', 'russia'].map(function (id, i) {
            return { control: 'ai', country: countryById(id), name: 'Tank ' + (i + 1), difficulty: i % 2 ? 'hard' : 'normal', slotIdx: i };
        }), totalRounds: 1, round: 0, fallen: [], scores: [0, 0, 0, 0] };
        SE.audio.hush(true);
        layRound();
        beginTurn();
    }
    function endDemo() {
        if (!demo()) return;
        match = null;
        game = null;
        SE.audio.hush(false);
        resetEffects();
    }

    // A war far too close, behind the last table: nobody is in it.
    function menuWar(dt) {
        if (!painted() || calm()) return;
        menuT -= dt;
        if (menuT > 0) return;
        menuT = 2.2 + Math.random() * 4;
        var big = Math.random() < 0.22, r = big ? 72 + Math.random() * 16 : 20 + Math.random() * 24, x = 40 + Math.random() * (W - 80), y = menuTerrain[Math.round(x)];
        if (y > H - 90) return;
        SE.terrain.carve(menuTerrain, x, y, r * 0.8, H);
        SE.paint.blast(x, y, r, 'fire');
    }

    var LAND = ['land', 'relief', 'rough', 'loose', 'sea', 'seaLevel', 'seed'];
    var PLAY = ['gravity', 'air', 'windMax', 'windMode', 'walls', 'blast', 'hp', 'fuel', 'arsenal', 'stock', 'temper', 'pace'];
    var PLAIN_TOO = ['paint', 'shake', 'words'];       // what the plain picture also knows
    var BAKED = ['ground', 'relics', 'scenery', 'haze', 'sky', 'weather', 'sunSide', 'wrecks'];

    function setRules(patch) {
        rules = SE.rules.clean(SE.rules.RULES, Object.assign({}, rules, patch));
        keep();
        refreshControls();
        if (Object.keys(patch).some(function (k) { return LAND.indexOf(k) >= 0; })) previewSoon();
    }
    function setLook(patch) {
        var was = painted();
        SE.look = SE.rules.clean(SE.rules.LOOKS, Object.assign({}, SE.look, patch));
        keep();
        refreshControls();
        if (was !== painted()) { ['spectacleCanvas', 'fireCanvas'].forEach(function (id) { var c = document.getElementById(id); if (c) c.style.display = 'none'; }); if (replay) endReplay(); if (state === 'title') { endDemo(); startDemo(); } }
        if (!Object.keys(patch).some(function (k) { return BAKED.indexOf(k) >= 0; })) return;
        if (state === 'playing' || state === 'roundEnd') {
            clearTimeout(previewTimer);
            previewTimer = setTimeout(function () { if (game && !replay) SE.paint.ground({ hm: game.hm, tanks: game.tanks, seed: game.seed, fallen: match.fallen }); }, 140);
        } else previewSoon();
    }

    // A control for every entry of a spec: a slider, a list or a box to tick.
    var controls = []; // {key, look, row, input, out}
    // On a stage turned a quarter, browsers take a drag along a slider for a scroll.
    function slideTurned(input) {
        function move(e) {
            if (!rotated || input.disabled || e.pointerType === 'mouse' || !input.hasPointerCapture(e.pointerId)) return;
            var f = Math.max(0, Math.min(1, localFrac(input, e).x)), lo = Number(input.min), hi = Number(input.max), v = String(lo + (hi - lo) * f);
            if (input.value === v) return;
            input.value = v;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        input.addEventListener('pointerdown', function (e) { if (rotated && e.pointerType !== 'mouse') input.setPointerCapture(e.pointerId); });
        input.addEventListener('pointermove', move);
    }
    function buildControls(host, keys, look) {
        var spec = look ? SE.rules.LOOKS : SE.rules.RULES, set = look ? setLook : setRules;
        keys.forEach(function (key) {
            var s = spec[key], row = document.createElement('label'), input, out = document.createElement('output');
            row.className = 'ctl';
            row.innerHTML = '<span>' + s.name + '</span>';
            if (s.pick) {
                input = document.createElement('select');
                s.pick.forEach(function (p) { input.add(new Option(p[1], p[0])); });
            } else {
                input = document.createElement('input');
                input.type = s.bool ? 'checkbox' : 'range';
                if (s.num) { input.min = s.num[0]; input.max = s.num[1]; input.step = s.num[2]; }
            }
            input.dataset.key = key;
            input.addEventListener(s.num ? 'input' : 'change', function () {
                var patch = {};
                patch[key] = s.num ? Number(input.value) : s.bool ? input.checked : input.value;
                set(patch);
            });
            if (s.num) slideTurned(input);
            // the arrow keys belong to the cannon again
            ['change', 'pointerup'].forEach(function (n) { input.addEventListener(n, function () { if (state === 'playing' && !s.pick) input.blur(); }); });
            row.appendChild(input);
            if (s.num) row.appendChild(out); else row.classList.add('noout');
            host.appendChild(row);
            controls.push({ key: key, look: look, row: row, input: input, out: out, spec: s });
        });
    }
    // The look has many controls, so they come in pages.
    function buildLook(host) {
        var nav = document.createElement('div');
        nav.className = 'lookpages';
        host.appendChild(nav);
        SE.rules.LOOK_PAGES.forEach(function (p, i) {
            var b = document.createElement('button'), box = document.createElement('div');
            b.textContent = p.name;
            b.dataset.page = i;
            b.addEventListener('click', function () { this.blur(); showLookPage(i); });
            nav.appendChild(b);
            box.className = 'controls lookpage';
            box.dataset.page = i;
            host.appendChild(box);
            buildControls(box, p.keys, true);
        });
    }
    function showLookPage(i) {
        document.querySelectorAll('.lookpages button').forEach(function (b) { b.classList.toggle('picked', b.dataset.page === String(i)); });
        document.querySelectorAll('.lookpage').forEach(function (b) { b.classList.toggle('hidden', b.dataset.page !== String(i)); });
    }
    // The picture as it is, without the bars and buttons over it.
    function savePicture() {
        render();
        var c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = canvas.width;
        c.height = canvas.height;
        var layers = painted() ? ['paintCanvas', 'canvas'] : ['canvas', 'spectacleCanvas', 'fireCanvas'];
        layers.forEach(function (id) { var l = document.getElementById(id); if (l && l.style.display !== 'none' && l.width) g.drawImage(l, 0, 0, c.width, c.height); });
        c.toBlob(function (blob) {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'scorched-earth.png';
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        });
    }

    function refreshControls() {
        controls.forEach(function (c) {
            var v = (c.look ? SE.look : rules)[c.key];
            if (c.spec.bool) c.input.checked = v; else c.input.value = String(v);
            if (c.spec.num) c.out.textContent = c.spec.show(v);
            // what would do nothing is not offered
            var idle = (c.look && !painted() && PLAIN_TOO.indexOf(c.key) < 0) || (c.key === 'paint' && !SE.paint.ok) ||
                (c.key === 'seaLevel' && rules.sea === 'none') || (c.key === 'windMode' && rules.windMax === 0) || (c.key === 'sunSide' && SE.look.day !== 'still') ||
                (c.key === 'closeness' && SE.look.killcam === 'off' && SE.look.camera === 'whole' && SE.look.replayCam === 'whole');
            c.row.classList.toggle('idle', idle);
            c.input.disabled = idle;
        });
        document.querySelectorAll('#wars button').forEach(function (b) {
            var war = SE.rules.WARS.filter(function (w) { return w.id === b.dataset.war; })[0];
            if (war) b.classList.toggle('picked', JSON.stringify(SE.rules.clean(SE.rules.RULES, war.rules)) === JSON.stringify(rules));
        });
        document.getElementById('noPaint').classList.toggle('hidden', SE.paint.ok);
    }
    // Everything at once; the picture's sharpness and plainness stay as they are.
    function goToWar(r, l) {
        var scene = {};
        SE.rules.SCENE.forEach(function (k) { scene[k] = SE.rules.LOOKS[k].def; });
        rules = SE.rules.clean(SE.rules.RULES, r);
        SE.look = SE.rules.clean(SE.rules.LOOKS, Object.assign({}, SE.look, scene, l));
        keep();
        refreshControls();
        menuGround();
    }
    function showTab(id) {
        document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('picked', b.dataset.tab === id); });
        document.querySelectorAll('.tabpage').forEach(function (p) { p.classList.toggle('hidden', p.id !== id); });
    }
    function link() { return location.href.replace(/[?#].*$/, '') + '#' + SE.rules.toQuery(rules, SE.look); }
    function copyLink() {
        var b = document.getElementById('btnLink'), url = link();
        var done = function (ok) { b.textContent = ok ? 'Link copied' : 'Link is in the address bar'; if (!ok) location.hash = url.split('#')[1]; setTimeout(function () { b.textContent = 'Copy link'; }, 1800); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
        else done(false);
    }
    function lookPanelOpen() { return !document.getElementById('lookPanel').classList.contains('hidden'); }
    function toggleLookPanel() {
        if (state !== 'playing') { if (lookPanelOpen()) document.getElementById('lookPanel').classList.add('hidden'); return; }
        closePicker();
        document.getElementById('lookPanel').classList.toggle('hidden');
    }
    function bindRules() {
        buildControls(document.getElementById('landControls'), LAND, false);
        buildControls(document.getElementById('playControls'), PLAY, false);
        buildLook(document.getElementById('lookControls'));
        buildLook(document.getElementById('lookPanelControls'));
        showLookPage(0);
        document.getElementById('btnPicture').addEventListener('click', function () { this.blur(); savePicture(); });
        document.getElementById('btnLookDice').addEventListener('click', function () { this.blur(); setLook(SE.rules.surprise(Math.random).look); });
        var wars = document.getElementById('wars');
        SE.rules.WARS.forEach(function (w) {
            var b = document.createElement('button');
            b.textContent = w.name;
            b.dataset.war = w.id;
            b.addEventListener('click', function () { goToWar(w.rules, w.look); });
            wars.appendChild(b);
        });
        document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });
        document.getElementById('btnSurprise').addEventListener('click', function () { var s = SE.rules.surprise(Math.random); goToWar(s.rules, s.look); showTab('tabWar'); });
        document.getElementById('btnLink').addEventListener('click', copyLink);
        document.getElementById('btnLook').addEventListener('click', function () { this.blur(); toggleLookPanel(); });
        document.getElementById('btnLookClose').addEventListener('click', toggleLookPanel);
        showTab('tabTanks');
        refreshControls();
    }

    // ---------------------------------------------------------------- screens

    function showScreen(id) {
        ['title', 'setup', 'roundEnd', 'matchEnd'].forEach(function (s) {
            document.getElementById(s).classList.toggle('hidden', s !== id);
        });
        document.getElementById('lookPanel').classList.add('hidden');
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
    // always: also over the battle behind the title
    function banner(msg, ms, always) {
        if ((demo() || replay) && !always) return;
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
            fallen: [], // who was destroyed where, in the rounds before
            scores: cfg.slots.map(function () { return 0; })
        };
        SE.audio.hush(false);
        startRound();
    }

    function startRound() {
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        layRound();
        state = 'playing';
        showHud();
        banner('Round ' + match.round + ' of ' + match.totalRounds, 1600);
        beginTurn();
    }

    // The land and the tanks of the next round.
    function layRound() {
        if (match.round && game) game.tanks.forEach(function (t) { if (!t.alive) match.fallen.push({ name: t.name, country: t.country, x: t.x, round: match.round }); });
        match.round++;
        tape = null;
        SE.rules.set(rules);
        var n = match.slots.length;
        // a seed gives the same land again; without one it is drawn
        var seed = SE.env.seed ? SE.env.seed * 100 + match.round : 1 + Math.floor(Math.random() * 1e6);
        var rng, land;
        // behind the title a land is drawn again until the tanks stand clear of the letters above and below them
        for (var go = 0; go < (demo() && !SE.env.seed ? 12 : 1); go++) {
            if (go) seed = 1 + Math.floor(Math.random() * 1e6);
            rng = SE.mulberry32(seed);
            land = lay();
            if (land.places.every(function (x) { return land.hm[x] > 290 && land.hm[x] < 500; })) break;
        }
        function lay() { return makeLand(rng, match.slots.map(function (slot, i) {
            var margin = 90;
            var x = margin + (W - 2 * margin) * (n === 1 ? 0.5 : i / (n - 1));
            x += (rng() * 2 - 1) * 25;
            return Math.min(W - 40, Math.max(40, Math.round(x)));
        })); }
        var hm = land.hm, strata = hm.strata;
        var tanks = match.slots.map(function (slot, i) {
            var x = land.places[i];
            var tank = new SE.Tank({
                x: x,
                country: slot.country,
                control: slot.control,
                difficulty: slot.difficulty,
                name: slot.name,
                facingLeft: x > W / 2,
                style: SE.rules.styleOf(i),
                rng: rng
            });
            tank.matchIdx = i;
            tank.settle(hm);
            return tank;
        });
        game = {
            hm: hm,
            strata: strata,
            tanks: tanks,
            seed: seed,
            wind: SE.rules.nextWind(null, Math.random),
            turnPtr: (match.round - 1) % n - 1, // beginTurn advances first
            phase: 'idle',
            projectiles: [],
            fires: [],                       // see SE.fire
            hazards: [],                     // see SE.hazards
            hazardAcc: 0,                    // s not yet stepped
            scorch: new Float32Array(W),     // 0..1, how burnt each column looks
            frost: new Float32Array(W),      // 0..1, and how icy
            stuck: [],                       // arrows in the ground, see SE.machines
            shotAcc: 0,                      // s of flight not yet stepped
            words: [],                       // what the fallen say: {x, y, lines, t}
            explosions: [],
            floats: [],
            aiTimer: 0,
            postTimer: 0,
            shotExplosions: [],
            currentTarget: null,
            move: null,  // while a human picks where to drive, see enterMove
            drive: null  // while a tank drives, see startDrive
        };
        resetEffects();
        camera.x = W / 2; camera.y = H / 2; camera.zoom = 1; camera.slow = 1; camera.hold = 0;
        SE.paint.ground({ hm: hm, tanks: tanks, seed: seed, fallen: match.fallen, first: match.demo });
    }

    // The ground of a round by the rules in force, dry where the tanks go.
    function makeLand(rng, wanted) {
        var hm = SE.terrain.generate(W, H, rng, SE.env);
        hm.sea = SE.terrain.sea(SE.env.sea, SE.env.seaLevel, H);
        var places = wanted.map(function (x) { return SE.terrain.dryLand(hm, x, 45); });
        if (SE.env.loose > 0) SE.terrain.settle(hm, SE.env.loose);
        hm.strata = SE.terrain.strata(hm, H, rng); // what digs, digs through the layers
        return { hm: hm, places: places };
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
    // s it heads for a new value up to SE.rules.gustRange() away and eases there. It
    // holds still from the moment of firing, so a shot flies in the wind that
    // was shown when it left (and the AI, which plans and fires at once,
    // plans in the wind it gets).
    function gustWind(dt) {
        var g = game.gust;
        if (!g) return;
        g.timer -= dt;
        if (g.timer <= 0) {
            g.target = Math.max(-SE.env.windMax, Math.min(SE.env.windMax, g.base + (Math.random() * 2 - 1) * SE.rules.gustRange()));
            g.timer = 1.5 + Math.random() * 2.5;
        }
        game.wind += (g.target - game.wind) * Math.min(1, dt * 0.9);
    }

    // what a tank stands in, in words, by the cause SE.terrain.peril gives
    var PERIL_IN = { magma: 'in the magma', drowning: 'under water', acid: 'in the acid', lava: 'in the lava' };

    // The drive out of the magma or the liquid, the shorter way; null when
    // there is none (stuck by a wall, a tank or the fuel).
    function escapeFrom(tank) {
        var best = null;
        [-1, 1].forEach(function (dir) {
            var p = SE.drive.plan(tank, dir, game.hm, game.tanks);
            for (var i = 0; i < p.steps.length; i++) {
                if (!SE.terrain.peril(game.hm, p.steps[i].x)) {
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
        SE.paint.turn();
        if (tape) tape.fresh = false;
        game.wind = SE.rules.nextWind(game.wind, Math.random);
        game.gust = { base: game.wind, target: game.wind, timer: 1 + Math.random() * 1.5 };
        game.shotExplosions = [];
        game.currentTarget = null;
        game.move = null;
        var tank = currentTank();
        // magma, acid, lava and deep water hurt a tank standing in it, at the
        // start of each of its turns, which gives it the turn to drive out
        var peril = SE.terrain.peril(game.hm, tank.x);
        if (peril) {
            var dmg = Math.min(tank.hp, peril.dmg);
            tank.hp -= dmg;
            addFloat(tank, dmg, peril.why);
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
            banner(tank.name + (peril ? ' — ' + PERIL_IN[peril.why] + '! Drive out (MOVE)' : ' — your turn'), 1800);
        }
    }

    function aiTakeTurn() {
        var me = currentTank();
        var enemies = livingTanks().filter(function (t) { return t !== me; });
        if (enemies.length === 0) return;
        var target = SE.ai.pickTarget(me, enemies, me.style, Math.random);
        // out of the magma or the liquid first, if it can
        var peril = SE.terrain.peril(game.hm, me.x);
        if (peril) {
            var escape = escapeFrom(me);
            if (escape) {
                banner(me.name + ' gets out: it was ' + PERIL_IN[peril.why], 1300);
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
        if (!(tank.ammo[weapon.id] > 0)) return;
        if (!replay && painted() && !demo()) record();
        foresee(tank, weapon);
        tank.ammo[weapon.id]--;
        tank.movesInRow = 0;
        tank.thawed = false;
        tank.kick = 1;
        SE.sim.launch(tank, weapon, luck()).forEach(function (p) {
            game.projectiles.push(p);
        });
        if (weapon.old) SE.audio.playLaunch(weapon.old);
        else if (weapon.type === 'rail') SE.audio.playZap();
        else SE.audio.playFire();
        SE.paint.event('shot', { tank: tank });
        if (weapon.old === 'cannon') SE.fx.gunsmoke(tank.muzzle(), tank.angle);
        game.phase = 'fire';
    }

    // ---- the tape: how the field stood before the last shot, and the luck it
    // had, so that it can be shown again. Nothing a replay does reaches the game.

    var tape = null;   // {game, paint, luck, fresh}
    var replay = null; // {game, paint: as it really stands, luck, words, then, t, near}

    function luck() {
        if (replay) return replay.luck.length ? replay.luck.shift() : 1;
        var n = Math.floor(Math.random() * 4294967296);
        if (tape && tape.fresh) tape.luck.push(n);
        return n;
    }
    function copyOf(g) {
        var hm = Float64Array.from(g.hm);
        hm.sea = g.hm.sea;
        hm.strata = { mid: Float64Array.from(g.hm.strata.mid), deep: Float64Array.from(g.hm.strata.deep) };
        return Object.assign({}, g, {
            hm: hm, strata: hm.strata, scorch: g.scorch.slice(), frost: g.frost.slice(),
            stuck: g.stuck.map(function (s) { return Object.assign({}, s); }),
            tanks: g.tanks.map(function (t) { return Object.assign(Object.create(SE.Tank.prototype), t, { ammo: Object.assign({}, t.ammo) }); }),
            projectiles: [], fires: [], hazards: [], words: [], explosions: [], floats: [], shotExplosions: [], currentTarget: null, move: null, drive: null, gust: null
        });
    }
    function record() {
        tape = { game: copyOf(game), paint: SE.paint.save(game.tanks), luck: [], fresh: true };
    }
    function canReplay() {
        return !!(tape && !replay && painted() && game && !game.drive && (state === 'roundEnd' || (state === 'playing' && (game.phase === 'aim' || game.phase === 'aiThink'))));
    }
    // then: what to do when it is over
    function startReplay(then) {
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        closePicker();
        document.getElementById('lookPanel').classList.add('hidden');
        document.getElementById('banner').style.opacity = 0;
        var real = game, was = tape.game;
        // who came off worst is who it is about
        var worst = 0, victim = -1;
        was.tanks.forEach(function (t, i) { var lost = t.hp - real.tanks[i].hp + (t.alive && !real.tanks[i].alive ? 1000 : 0); if (lost > worst) { worst = lost; victim = i; } });
        replay = { game: real, state: state, paint: SE.paint.save(real.tanks), luck: tape.luck.slice(), words: real.tanks.map(function (t) { return t.words; }), victim: victim, then: then, t: 0, near: 0 };
        game = copyOf(was);
        game.phase = 'fire';
        camera.x = W / 2; camera.y = H / 2; camera.zoom = 1; camera.hold = 0; camera.lens = null;
        SE.fx.reset();
        SE.paint.load(tape.paint, game.hm, game.tanks);
        state = 'playing';
        showHud();
        document.body.classList.add('replaying');
        fire();
    }
    function endReplay() {
        var r = replay;
        if (!r) return;
        replay = null;
        game = r.game;
        state = r.state;
        SE.fx.reset();
        SE.paint.load(r.paint, game.hm, game.tanks);
        camera.hold = 0; camera.lens = null;
        document.body.classList.remove('replaying');
        if (r.then) r.then();
    }
    function watchAgain() {
        if (!canReplay()) return;
        var table = state === 'roundEnd';
        startReplay(table ? function () { showScreen('roundEnd'); if (allAi()) autoAdvanceTimer = setTimeout(startRound, 4000); } : null);
    }
    // The end of a turn; first the shot again, if that is wanted.
    function afterPost() {
        if (replay) { endReplay(); return; }
        if (demo()) { if (livingTanks().length > 1) beginTurn(); else startDemo(); return; }
        var go = function () { if (!checkRoundEnd()) beginTurn(); }, how = SE.look.replay;
        var killed = tape && tape.fresh && tape.game.tanks.some(function (t, i) { return t.alive && !game.tanks[i].alive; });
        if (killed && painted() && !calm() && (how === 'kills' || (how === 'final' && livingTanks().length < 2))) startReplay(go);
        else go();
    }

    // A flash for either picture. id: the weapon, when it has a look of its own
    function boom(x, y, r, dur, kind, id) {
        game.explosions.push({ x: x, y: y, maxR: r, t: 0, dur: dur, dirt: kind === 'dirt' });
        SE.paint.blast(x, y, r, kind, id);
    }

    function painted() { return SE.look.paint === 'painted' && SE.paint.ok; }

    function ignite(x, y, k) {
        SE.paint.ignite(x, y, k);
        if (!painted()) SE.fireGl.ignite(x, y, W, H, k);
    }

    function resolveExplosion(x, y, weapon, shell) {
        var shooter = shell.shooter, radius = weapon.radius * SE.env.blast;
        // a fire bomb brings its own fireball
        if (weapon.type === 'stone') {
            SE.fx.rubble(x, y, 46, 290);
            SE.fx.dust(x, y, 22, 130);
            SE.fx.shake(7);
            SE.spectacle.ring(x, y, 10, 0.6);
            SE.paint.blast(x, y, radius, 'stone', weapon.id);
        } else if (weapon.type !== 'fire' || !(painted() || SE.fireGl.ok)) {
            boom(x, y, Math.max(14, radius), radius > 90 ? 0.9 : 0.45, weapon.type === 'dirt' ? 'dirt' : 'fire', shell.isWarhead ? null : weapon.id);
            if (radius > 50 && weapon.type !== 'dirt') SE.fx.shake(Math.min(16, radius * 0.11));
        }
        if (weapon.type === 'keg') {
            SE.fx.rubble(x, y, 40, 300);
            SE.fx.dust(x, y, 20, 140);
            SE.fx.shake(7);
        }
        if (weapon.type === 'hazard') SE.audio.playExplosion(22, true);
        else if (weapon.type === 'stone') SE.audio.playThud(420);
        else SE.audio.playExplosion(weapon.type === 'fire' ? 75 : radius, weapon.type === 'dirt');
        game.shotExplosions.push(x);
        var lasting = weapon.type === 'fire' || weapon.type === 'hazard';
        game.tanks.forEach(function (t) {
            var near = lasting ? 140 : radius + 30;
            if (t !== shooter && Math.abs(t.x - x) < near) t.threatX = x;
        });
        var out = SE.sim.impact(x, y, weapon, shell, world(), luck());
        if (out.fire) {
            game.fires.push(out.fire);
            ignite(x, y, weapon.volume ? 0.6 : 1);
        }
        if (out.hazard) {
            game.hazards.push(out.hazard);
            SE.audio.playHazard(out.hazard.kind);
        }
        if (!lasting) freshGround(x, radius);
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
        if (tank.hp !== undefined) { // a tank, not only a place
            tank.lastWhy = why || '';
            var by = currentTank();
            tank.byItself = by === tank && game.phase !== 'aim' && !SE.terrain.peril(game.hm, tank.x);
            if (by !== tank && game.phase === 'fire') tank.grudge = by; // the spiteful remember
            SE.paint.event('hit', { tank: tank, dmg: dmg });
        }
        var y = tank.y - (painted() ? 64 + 15 * (SE.look.tankSize - 1.2) : 30); // clear of the name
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
        } else if (ev.type === 'crash') {
            SE.audio.playPiano();
            SE.paint.event('crash', ev);
            SE.fx.rubble(ev.x, ev.y, 26, 260);
            SE.fx.dust(ev.x, ev.y, 16, 120);
            SE.fx.shake(8);
            SE.spectacle.ring(ev.x, ev.y, 8, 0.5);
            freshGround(ev.x, 20);
        } else if (ev.type === 'squeak') {
            SE.audio.playSqueak();
            SE.fx.dust(ev.x, ev.y, 3, 40);
            game.shotExplosions.push(ev.x);
        } else if (ev.type === 'swap') {
            SE.audio.playSplit();
            SE.paint.event('swap', ev);
            [ev.a, ev.b].forEach(function (t) { SE.fx.sparks(t.x, t.y, 20, 200); });
            banner(ev.a.name + ' and ' + ev.b.name + ' change places', 1500);
        } else if (ev.type === 'bolt') {
            SE.audio.playThunder();
            SE.paint.event('bolt', ev);
            SE.fx.sparks(ev.x, ev.y, 22, 260);
            SE.fx.rubble(ev.x, ev.y, ev.tank ? 3 : 10, 170);
            SE.fx.shake(4);
            SE.spectacle.ring(ev.x, ev.y, 5, 0.4);
            for (var c = Math.max(0, Math.round(ev.x) - 12); c <= Math.min(W - 1, ev.x + 12); c++) {
                game.scorch[c] = Math.max(game.scorch[c], 1 - Math.abs(c - ev.x) / 13);
            }
        } else if (ev.type === 'blast') {
            boom(ev.x, ev.y, ev.radius, 0.5, 'fire');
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
            ignite(ev.fire.x, game.hm[ev.fire.x], 0.35);
        } else if (ev.type === 'erupt') {
            SE.audio.playErupt();
            ignite(ev.x, ev.y - 10, 0.4);
        } else if (ev.type === 'pop') {
            SE.audio.playPop();
            SE.fx.sparks(ev.x, ev.y, ev.dud ? 4 : 12, ev.dud ? 70 : 170);
            if (!ev.dud) boom(ev.x, ev.y, 10, 0.25, 'fire');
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
                boom(t.x, t.y, 30, 0.5, 'fire');
                SE.audio.playDeath();
                if (SE.look.words) speak(t);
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
        game.postTimer = game.words.length ? 2.3 : 0.9;
    }

    // Loose ground slides after a shot until it holds; tanks ride along.
    // Returns whether it still moves.
    function slide(dt) {
        if (!(SE.env.loose > 0)) return false;
        var steep = SE.terrain.repose(SE.env.loose), before = null, moved = 0, i;
        game.slideT = (game.slideT || 0) + dt;
        if (game.slideT > 5) return false;
        before = Float64Array.from(game.hm);
        for (i = 0; i < 24; i++) { moved = SE.terrain.slump(game.hm, steep); if (moved < 0.05) break; }
        game.tanks.forEach(function (t) { if (t.alive && !t.air) t.settle(game.hm); });
        for (i = 0; i < 10; i++) {
            var x = Math.floor(Math.random() * W);
            if (Math.abs(game.hm[x] - before[x]) > 0.4) SE.fx.dust(x, game.hm[x], 1, 26);
        }
        if (moved > 0.4) {
            game.slideSoundT = (game.slideSoundT || 0) - dt;
            if (game.slideSoundT <= 0) { SE.audio.playSlide(); game.slideSoundT = 0.12; }
        }
        return moved >= 0.05;
    }

    // ---- last words

    function speak(tank) {
        var text = (replay && replay.words[game.tanks.indexOf(tank)]) || SE.words.last(tank.lastWhy, tank.byItself), lines = [''];
        text.split(' ').forEach(function (w) {
            if ((lines[lines.length - 1] + ' ' + w).length > 27) lines.push(w);
            else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
        });
        tank.words = text;
        game.words.push({ x: tank.x, y: tank.y, lines: lines, t: 0, life: 3.6 });
        game.postTimer = Math.max(game.postTimer, 2.3);
    }

    // ---- slow motion: a shot that will kill is known when it leaves, since
    // the trial of the AI flies it first

    var camera = { x: W / 2, y: H / 2, zoom: 1, slow: 1, hold: 0 };

    function foresee(tank, weapon) {
        game.doomed = [];
        var how = SE.look.killcam;
        if (how === 'off' || !painted() || demo() || replay || weapon.type === 'hazard' || weapon.type === 'dirt') return;
        var lost = SE.sim.trial(game.tanks, game.turnPtr, tank.angle, tank.power, weapon, game.wind, game.hm, W, H);
        game.doomed = game.tanks.filter(function (t, i) { return t.alive && (how === 'always' ? lost[i] > 4 : lost[i] >= t.hp); });
    }

    // What the camera follows: the shell that is furthest on its way, or what it left behind.
    function subject() {
        var best = null;
        game.projectiles.forEach(function (p) { if (!(p.wait > 0) && (!best || p.y > best.y)) best = p; });
        if (best) {
            var near = null, d0 = 170;
            game.tanks.forEach(function (t) { var d = Math.hypot(t.x - best.x, t.y - best.y); if (t.alive && t !== best.shooter && d < d0) { d0 = d; near = t; } });
            // looks ahead, and leans to whoever it is about to meet
            var v = Math.hypot(best.vx, best.vy) || 1, ahead = Math.min(60, v * 0.16), x = best.x + best.vx / v * ahead, y = best.y + best.vy / v * ahead;
            if (near) { var k = 0.6 * (1 - d0 / 170); x += (near.x - x) * k; y += (near.y - 14 - y) * k; }
            return { x: x, y: y, d: d0 };
        }
        var h = game.hazards[0];
        if (h && isFinite(h.x)) return { x: h.x, y: game.hm[Math.max(0, Math.min(W - 1, Math.round(h.x)))] - 60, d: 170 };
        return null;
    }
    function directReplay(dt) {
        var r = replay, how = SE.look.replayCam, s = subject(), t = game.tanks[r.victim], to = null, zoom = SE.look.closeness;
        r.t += dt;
        if (r.t > 18) { endReplay(); return 1; }
        if (s && s.d < 150) r.near = 1.3;
        else if (game.explosions.length) r.near = Math.max(r.near, 0.9);
        else r.near = Math.max(0, r.near - dt);
        if (how === 'shell') { if (s) camera.lens = s; to = camera.lens; }
        else if (how === 'victim') to = t ? { x: t.x + (s ? (s.x - t.x) * 0.12 : 0), y: t.y - 34 } : s || camera.lens;
        if (!to) zoom = 1;
        else if (how === 'shell' && s && s.d >= 170) zoom = 1 + (zoom - 1) * 0.55; // further off while there is only sky about it
        aimCamera(to, zoom, dt, how === 'shell' ? 7 : 3.5);
        var slow = r.near > 0 ? SE.look.replaySpeed : 1;
        camera.slow += (slow - camera.slow) * Math.min(1, dt * 12);
        return camera.slow > 0.99 ? 1 : camera.slow;
    }
    function aimCamera(to, zoom, dt, quick) {
        var k = Math.min(1, dt * (to ? quick : 3.4));
        camera.zoom += ((to ? zoom : 1) - camera.zoom) * k;
        if (camera.zoom < 1.004 && !to) camera.zoom = 1;
        camera.x += ((to ? to.x : W / 2) - camera.x) * k;
        camera.y += ((to ? to.y : H / 2) - camera.y) * k;
        var hw = W / 2 / camera.zoom, hh = H / 2 / camera.zoom;
        camera.x = Math.min(W - hw, Math.max(hw, camera.x));
        camera.y = Math.min(H - hh, Math.max(hh, camera.y));
    }

    // Moves the camera, in real time; returns how fast the game runs.
    function direct(dt) {
        if (replay) return directReplay(dt);
        var to = null, slow = 1, zoom = SE.look.closeness, quick = 6;
        if (state === 'playing' && game && game.phase === 'fire' && game.doomed && game.doomed.length) {
            game.projectiles.forEach(function (p) {
                if (p.wait > 0) return;
                game.doomed.forEach(function (t) {
                    var d = Math.hypot(t.x - p.x, t.y - p.y), reach = 70 + Math.hypot(p.vx, p.vy) * 0.2;
                    if (d < reach && (!to || d < to.d)) to = { d: d, x: t.x + (p.x - t.x) * 0.35, y: t.y - 14 + (p.y - t.y) * 0.35 };
                });
            });
            if (to) { camera.hold = 1.5; camera.at = to; slow = 0.2; }
        }
        if (!to && camera.hold > 0) {
            camera.hold -= dt;
            to = camera.at;
            slow = 0.34;
        }
        if (!to && SE.look.camera === 'follow' && state === 'playing' && game) {
            var s = game.phase === 'fire' ? subject() : null;
            if (s) { camera.lens = s; camera.rest = 0.9; } else camera.rest = Math.max(0, (camera.rest || 0) - dt);
            if (camera.rest > 0 && camera.lens) { to = camera.lens; zoom = 1 + (zoom - 1) * 0.7; quick = 4.5; }
        }
        if (state !== 'playing' || !painted()) { to = null; slow = 1; camera.hold = 0; }
        aimCamera(to, zoom, dt, quick);
        camera.slow += (slow - camera.slow) * Math.min(1, dt * 12);
        return camera.slow > 0.99 ? 1 : camera.slow;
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
                words: tank && !tank.alive ? tank.words : '',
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
        var talk = rows.some(function (r) { return r.words; });
        var html = '<tr><th></th><th>Tank</th><th>Player</th>' + (talk ? '<th>Last words</th>' : '') + '<th>Score</th></tr>';
        rows.forEach(function (r) {
            html += '<tr class="' + (r.alive ? '' : 'dead') + '">' +
                '<td><span class="flagchip">' + flagChipInner(r.country) + '</span></td>' +
                '<td>' + escapeHtml(r.name) + '</td>' +
                '<td>' + r.control + '</td>' +
                (talk ? '<td class="quote">' + (r.words ? '“' + escapeHtml(r.words) + '”' : '') + '</td>' : '') +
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
        document.getElementById('btnAgain').classList.toggle('hidden', !canReplay());
        if (allAi()) {
            autoAdvanceTimer = setTimeout(startRound, 4000);
        }
    }

    function showMatchEnd() {
        state = 'matchEnd';
        resetEffects(); // the battlefield is not drawn any more
        menuGround();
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
        if (replay) { replay.then = null; endReplay(); }
        state = 'title';
        resetEffects();
        game = null;
        match = null;
        tape = null;
        startDemo();
        showScreen('title');
    }

    // ---------------------------------------------------------------- input

    function isHumanAiming() {
        return state === 'playing' && game && game.phase === 'aim' &&
            currentTank().control === 'human';
    }

    function onKeyDown(e) {
        if (replay && !/^[mpfMPF]$|^(Shift|Control|Alt|Meta)$/.test(e.key)) { // these still do what they always do
            e.preventDefault();
            e.stopImmediatePropagation();
            endReplay();
            return;
        }
        if ((e.key === 'r' || e.key === 'R') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { watchAgain(); return; }
        if (state !== 'playing') return;
        if (e.key === 'Escape') {
            if (pickerOpen()) { closePicker(); e.stopImmediatePropagation(); return; }
            if (lookPanelOpen()) { toggleLookPanel(); e.stopImmediatePropagation(); return; }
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
        [['Modern', function (w) { return !w.old && !w.odd; }], ['Unreasonable', function (w) { return w.odd; }], ['Old', function (w) { return w.old; }]].forEach(function (group) {
            var box = document.createElement('div');
            box.className = 'pickgroup';
            box.innerHTML = '<h3>' + group[0] + '</h3>';
            SE.WEAPONS.forEach(function (w, i) {
                if (!group[1](w)) return;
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
        banner(off ? 'Sound off' : 'Sound on', 900, true);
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
        tap('tLook', toggleLookPanel);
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
        document.getElementById('btnNow').addEventListener('click', function () { endDemo(); startMatch(); if (state === 'title') { state = 'setup'; menuGround(); showScreen('setup'); banner('Need at least 2 tanks', 1800); } });
        document.getElementById('btnAgain').addEventListener('click', watchAgain);
        document.getElementById('btnReplay').addEventListener('click', function () { this.blur(); watchAgain(); });
        document.getElementById('btnToSetup').addEventListener('click', function () {
            endDemo();
            menuGround();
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
        bindRules();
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
            if (replay) { endReplay(); return; }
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
            if (e.repeat) return;
            if (e.key === 'p' || e.key === 'P') { setLook({ paint: SE.look.paint === 'painted' ? 'plain' : 'painted' }); banner(painted() ? 'Painted picture' : 'Plain picture', 900, true); }
            if (e.key === 'l' || e.key === 'L') toggleLookPanel();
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
        if (!painted()) updateClouds(dt);
        SE.paint.update(dt, game && state !== 'matchEnd' ? game : null, game && state !== 'matchEnd' ? game.wind : MENU_WIND * 2);
        if (state === 'matchEnd') menuWar(dt);
        // also behind the score table, so a last fire burns out
        if (game) {
            if (!painted()) SE.fireGl.update(dt, game.hm, game.fires, game.wind, H);
            SE.spectacle.update(dt);
            SE.fx.update(dt, game);
        }
        if ((state !== 'playing' && !demo()) || !game) return;
        processAimKeys(dt);
        if (game.phase === 'aim' || game.phase === 'aiThink') gustWind(dt);

        if (game.phase === 'aiThink') {
            game.aiTimer -= dt;
            if (game.aiTimer <= 0) {
                game.phase = 'aiFiring';
                aiTakeTurn();
            }
        } else if (game.phase === 'fire') {
            // faster than life keeps long lobs snappy; AI planning is unaffected
            // because simulateShot integrates with its own clock.
            game.shotAcc += dt * SE.env.pace;
            for (; game.shotAcc >= SIM_DT && game.projectiles.length; game.shotAcc -= SIM_DT) {
                stepProjectiles(SIM_DT);
            }
            if (!game.projectiles.length) game.shotAcc = 0;
            announceDeaths();
            if (game.projectiles.some(function (p) { return p.drilling; })) {
                game.drillSoundT = (game.drillSoundT || 0) - dt;
                if (game.drillSoundT <= 0) { SE.audio.playDrill(); game.drillSoundT = 0.07; }
            }
            // the fire itself burns in real time
            if (game.fires.length) updateFires(Math.max(1, Math.round(dt / SIM_DT)), dt);
            if (game.hazards.length) updateHazards(dt);
            if (!game.projectiles.length && !game.fires.length && !game.hazards.length && !slide(dt)) { game.slideT = 0; endOfShot(); }
        } else if (game.phase === 'drive') {
            updateDrive(dt);
        } else if (game.phase === 'post') {
            game.postTimer -= dt;
            if (game.postTimer <= 0) {
                afterPost();
                if (!game) return;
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
        game.words = game.words.filter(function (w) {
            w.t += dt;
            return w.t < w.life;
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
                } else if (ev.type === 'rest') {
                    SE.paint.ray(p);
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
    // from: px along the aim where it starts, beyond a barrel that is drawn longer
    function drawAimLine(tank, from) {
        if (!tank || !tank.alive) return;
        var LEN = 120;
        var m = tank.muzzle();
        var a = tank.angle * Math.PI / 180;
        var dx = Math.cos(a), dy = -Math.sin(a);
        if (from) { m.x += dx * from; m.y += dy * from; }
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
        if (painted()) { // a needle that leans, on a scale to the strongest wind of these rules
            var part = Math.max(-1, Math.min(1, game.wind / Math.max(0.5, SE.env.windMax))), now = Math.round(game.wind);
            if (!el.querySelector('.gauge')) el.innerHTML = 'Wind <i class="gauge"><b></b></i> <u></u>';
            var b = el.querySelector('b'), u = el.querySelector('u'), num = (now < 0 ? '\u25C0 ' : now > 0 ? '' : '') + Math.abs(now) + (now > 0 ? ' \u25B6' : '');
            b.style.left = (part < 0 ? 50 + part * 50 : 50) + '%';
            b.style.width = Math.abs(part) * 50 + '%';
            if (u.textContent !== num) u.textContent = num;
            return;
        }
        // arrows and number both from the shown (rounded) wind, so a gusting
        // wind does not flicker between two arrow counts at one number
        var w = Math.round(game.wind);
        var mag = Math.min(4, Math.ceil(Math.abs(w) / Math.max(0.5, SE.env.windMax / 4)));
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
        document.getElementById('btnReplay').disabled = !canReplay();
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

    // The round, or the ground behind the menus, in the painted picture; the
    // game's own canvas then only carries names, numbers and the aim.
    function renderPainted() {
        var inRound = state === 'playing' || state === 'roundEnd' || demo(), shake = SE.fx.shakeOffset(), k = SE.look.shake;
        var cam = { x: camera.x - shake.x * k, y: camera.y - shake.y * k, zoom: camera.zoom };
        SE.paint.render({ game: inRound ? game : null, cam: cam, px: renderScale, slow: 1 - camera.slow });
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!inRound || demo()) return;
        var z = renderScale * camera.zoom;
        ctx.setTransform(z, 0, 0, z, (W / 2 - cam.x * camera.zoom) * renderScale, (H / 2 - cam.y * camera.zoom) * renderScale);
        var active = currentTank(), aiming = state === 'playing' && (game.phase === 'aim' || game.phase === 'aiThink');
        game.tanks.forEach(function (t) { if (t.alive) t.drawLabel(ctx, aiming && t === active, true); });
        if (aiming && !game.move) drawAimLine(active, 26.8 * SE.look.tankSize - 8);
        if (state === 'playing' && game.move) drawMove();
        game.floats.forEach(drawFloat);
        if (state === 'playing') game.words.forEach(drawWords); // the round table quotes them
        updateHud();
    }

    function render() {
        document.body.classList.toggle('painted', painted());
        SE.paint.show(painted());
        if (painted()) { renderPainted(); return; }
        if (game && !SE.fireGl.ok) { SE.fireGl.init(canvas); SE.spectacle.init(canvas); } // does nothing the second time
        // renderScale maps the fixed 960×600 logical space onto the
        // (viewport-fitted, dpr-aware) canvas backing store
        ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
        drawSky();
        drawClouds();
        if (state === 'playing' || state === 'roundEnd') {
            var shake = SE.fx.shakeOffset();
            ctx.translate(shake.x * SE.look.shake, shake.y * SE.look.shake);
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
            drawSea(game.hm);
            game.explosions.forEach(drawExplosion);
            game.floats.forEach(drawFloat);
            game.words.forEach(drawWords);
            updateHud();
            SE.spectacle.render(canvas, game.hazards, game.wind, game.hm);
            SE.fireGl.render(canvas);
        } else if (menuTerrain) {
            drawTerrain(menuTerrain, null, menuTerrain.strata);
            drawSea(menuTerrain);
        }
    }

    // The liquid in the plain picture.
    var SEA_PLAIN = { water: ['rgba(50, 120, 175, 0.6)', '#bfe3f5'], acid: ['rgba(110, 190, 30, 0.6)', '#dcff7a'], lava: ['rgba(230, 80, 15, 0.92)', '#ffd27a'] };
    function drawSea(hm) {
        if (!hm.sea) return;
        var look = SEA_PLAIN[hm.sea.kind], wet = false;
        ctx.fillStyle = look[0];
        ctx.beginPath();
        for (var x = 0; x <= W; x++) {
            var deep = x < W && hm[x] > hm.sea.y;
            if (deep && !wet) ctx.moveTo(x, hm.sea.y);
            if (deep) ctx.lineTo(x, hm[x]);
            else if (wet) ctx.lineTo(x, hm.sea.y);
            wet = deep;
        }
        ctx.fill();
        ctx.fillStyle = look[1];
        for (x = 0; x < W; x++) if (hm[x] > hm.sea.y) ctx.fillRect(x, hm.sea.y - 0.75, 1, 1.5);
    }

    // A speech bubble over a wreck, kept inside the picture.
    function drawWords(w) {
        var a = Math.min(1, w.t * 5) * Math.min(1, (w.life - w.t) * 2.5);
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.font = 'italic 14px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        var wide = 0;
        w.lines.forEach(function (l) { wide = Math.max(wide, ctx.measureText(l).width); });
        var bw = wide + 24, bh = w.lines.length * 18 + 13;
        // within what the camera shows
        var hw = W / 2 / camera.zoom, hh = H / 2 / camera.zoom;
        var x = Math.max(camera.x - hw + bw / 2 + 8, Math.min(camera.x + hw - bw / 2 - 8, w.x));
        var y = Math.max(camera.y - hh + 60 / camera.zoom + bh, w.y - 52);
        ctx.fillStyle = 'rgba(247, 238, 214, 0.96)';
        ctx.strokeStyle = 'rgba(40, 24, 12, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        var l = x - bw / 2, t = y - bh, r = 8, tip = Math.max(l + 16, Math.min(l + bw - 16, w.x));
        ctx.moveTo(l + r, t);
        ctx.arcTo(l + bw, t, l + bw, y, r);
        ctx.arcTo(l + bw, y, l, y, r);
        ctx.lineTo(tip + 7, y);
        ctx.lineTo(tip, y + 13);
        ctx.lineTo(tip - 7, y);
        ctx.arcTo(l, y, l, t, r);
        ctx.arcTo(l, t, l + bw, t, r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2a1a10';
        w.lines.forEach(function (s, i) { ctx.fillText(s, x, t + 20 + i * 18); });
        ctx.restore();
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
        if (painted()) {
            // the worse, the larger
            ctx.font = SE.LETTERS(Math.round(16 + Math.min(16, (parseInt(f.text.slice(1), 10) || 0) / 5)));
            ctx.fillStyle = '#ffd0a8';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(60, 4, 0, 0.85)';
            ctx.strokeText(f.text, f.x, f.y - f.t * 22);
        }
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
        requestAnimationFrame(frame);
        // the menus are fine with half the frames
        if (state !== 'playing' && !demo() && ts - lastTs < 30) return;
        var ms = ts - lastTs, dt = Math.min(0.05, ms / 1000) || 0.016;
        lastTs = ts;
        if ((state === 'playing' || demo()) && painted()) SE.paint.pace(ms, renderScale);
        update(dt * direct(dt));
        render();
    }

    function init() {
        canvas = document.getElementById('canvas');
        touchUi = detectTouch();
        if (touchUi) document.body.classList.add('touch');
        ctx = canvas.getContext('2d');
        loadRules();
        SE.paint.lost = function () { game && SE.fx.reset(); refreshControls(); };
        SE.paint.init(canvas);
        startDemo();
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
    SE.game = {
        init: init, barrelColorAt: barrelColorAt, state: function () { return game; },
        // step(s) and draw() move the page without its own clock
        step: function (dt) { update(dt * direct(dt)); }, draw: render, screen: function () { return state; }, start: startMatch, camera: camera, fire: fire,
        explode: function (x, y, id) { var w = SE.WEAPONS.filter(function (v) { return v.id === id; })[0]; game.phase = 'fire'; resolveExplosion(x, y, w, { shooter: currentTank(), vx: 1 }); },
        rules: function () { return rules; }, setRules: setRules, setLook: setLook, menu: menuGround,
        replay: watchAgain, tape: function () { return { tape: tape, now: replay }; }, demo: demo, picture: savePicture
    };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
})(window.SE);
