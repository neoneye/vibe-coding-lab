// The rules of the battlefield that can be set before a battle: gravity, air,
// wind, walls, ground, liquid, arsenal, the AI's temper and so on. SE.env is
// the set in force; every default leaves the game as its tables say. Pure data
// and functions, so check.js can go through all of them.
//
// SE.look holds what only changes the picture (paint.js reads it).
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // kind 'num': [min, max, step]; kind 'pick': [[value, label], ...]
    var RULES = {
        gravity:   { name: 'Gravity', def: 1, num: [0.15, 2.5, 0.05], show: function (v) {
            return v.toFixed(2).replace(/0$/, '') + ' g' + (v === 1 ? '' : v <= 0.2 ? ' (Moon)' : Math.abs(v - 0.4) < 0.03 ? ' (Mars)' : Math.abs(v - 0.9) < 0.03 ? ' (Venus)' : v === 2.5 ? ' (Jupiter)' : ''); } },
        air:       { name: 'Air', def: 1, num: [0, 3, 0.1], show: function (v) { return v === 0 ? 'vacuum' : v === 1 ? 'normal' : v < 1 ? 'thin ×' + v.toFixed(1) : (v >= 2.5 ? 'soup ×' : 'thick ×') + v.toFixed(1); } },
        windMax:   { name: 'Strongest wind', def: 10, num: [0, 30, 1], show: function (v) { return v === 0 ? 'none' : String(v); } },
        windMode:  { name: 'Wind', def: 'gusty', pick: [['steady', 'Steady'], ['gusty', 'Gusty'], ['wild', 'Wild'], ['swing', 'Turns every turn']] },
        land:      { name: 'Land', def: 'hills', pick: [['hills', 'Hills'], ['peaks', 'Peaks'], ['mesas', 'Mesas'], ['canyon', 'Canyon'], ['islands', 'Islands'], ['bowl', 'Bowl'],
                     ['moon', 'Craters'], ['towers', 'Towers'], ['random', 'Random']] },
        relief:    { name: 'Height of the land', def: 1, num: [0.2, 1.6, 0.05], show: times },
        rough:     { name: 'Roughness', def: 1, num: [0, 2, 0.05], show: function (v) { return v === 0 ? 'polished' : times(v); } },
        loose:     { name: 'Loose ground', def: 0, num: [0, 1, 0.05], show: function (v) { return v === 0 ? 'stands firm' : v > 0.8 ? 'runs like sand' : Math.round(v * 100) + ' %'; } },
        sea:       { name: 'Liquid', def: 'none', pick: [['none', 'None'], ['water', 'Water'], ['acid', 'Acid'], ['lava', 'Lava']] },
        seaLevel:  { name: 'Level', def: 35, num: [0, 100, 1], show: function (v) { return v + ' %'; } },
        walls:     { name: 'Edges of the map', def: 'open', pick: [['open', 'Open'], ['bounce', 'Shots bounce'], ['wrap', 'Shots wrap round']] },
        blast:     { name: 'Explosions', def: 1, num: [0.5, 2.5, 0.05], show: times },
        hp:        { name: 'Hit points', def: 100, num: [25, 400, 25], show: String },
        fuel:      { name: 'Fuel per move', def: 120, num: [0, 400, 20], show: function (v) { return v === 0 ? 'none' : String(v); } },
        arsenal:   { name: 'Arsenal', def: 'all', pick: [['all', 'Everything'], ['modern', 'Modern'], ['odd', 'Unreasonable'], ['old', 'Old'], ['plain', 'Missiles only'], ['lottery', 'Lottery: 6 each']] },
        stock:     { name: 'Ammunition', def: 'normal', pick: [['few', 'Half'], ['normal', 'Normal'], ['many', 'Triple'], ['endless', 'Endless']] },
        temper:    { name: 'AI temper', def: 'balanced', pick: [['balanced', 'Balanced'], ['reckless', 'Reckless'], ['cautious', 'Cautious'], ['spiteful', 'Spiteful'],
                     ['kingslayer', 'Hunts the leader'], ['erratic', 'Erratic'], ['mixed', 'One of each']] },
        pace:      { name: 'Speed of shots', def: 1.5, num: [0.5, 4, 0.25], show: times },
        seed:      { name: 'Seed of the land', def: 0, num: [0, 9999, 1], show: function (v) { return v === 0 ? 'random' : String(v); } }
    };

    var LOOKS = {
        paint:     { name: 'Picture', def: 'painted', pick: [['painted', 'Painted'], ['plain', 'Plain']] },
        sky:       { name: 'Sky', def: 'random', pick: [['dusk', 'Burning dusk'], ['noon', 'Noon'], ['dawn', 'Dawn'], ['night', 'Night'], ['doom', 'Doomsday'], ['toxic', 'Toxic'], ['alien', 'Two suns'],
                     ['eclipse', 'Total eclipse'], ['earthrise', 'No air, Earth overhead'], ['bloodmoon', 'Blood moon'], ['random', 'Random each round']] },
        weather:   { name: 'Weather', def: 'random', pick: [['clear', 'Clear'], ['rain', 'Rain'], ['thunder', 'Thunderstorm'], ['snow', 'Snow'], ['sand', 'Sandstorm'], ['ash', 'Ash and embers'], ['aurora', 'Aurora'],
                     ['fog', 'Ground fog'], ['petals', 'Blossom'], ['frogs', 'Frogs'], ['random', 'Random each round']] },
        ground:    { name: 'Ground', def: 'random', pick: [['grass', 'Grassland'], ['desert', 'Desert'], ['arctic', 'Arctic'], ['ash', 'Volcanic ash'], ['alien', 'Fungus world'], ['flesh', 'It is alive'], ['cake', 'Layer cake'],
                     ['geode', 'Inside a geode'], ['circuit', 'Circuit board'], ['random', 'Random each round']] },
        day:       { name: 'Time of day', def: 'still', pick: [['still', 'Stands still'], ['turns', 'Three hours a turn'], ['runs', 'A day in four minutes']] },
        clouds:    { name: 'Clouds', def: 0.55, num: [0, 1, 0.05], show: percent },
        haze:      { name: 'Haze', def: 0.4, num: [0, 1, 0.05], show: percent },
        sunSide:   { name: 'Sun, from left to right', def: 0.74, num: [0, 1, 0.02], show: percent },
        relics:    { name: 'Things buried in the ground', def: 0.6, num: [0, 1, 0.1], show: percent },
        scenery:   { name: 'Trees, ruins and sheep', def: 0.6, num: [0, 1, 0.1], show: percent },
        crows:     { name: 'Crows', def: 0.5, num: [0, 1, 0.1], show: percent },
        wrecks:    { name: 'Wrecks and graves stay', def: true, bool: true },
        faces:     { name: 'Tanks with eyes', def: 'eyes', pick: [['eyes', 'Eyes'], ['teeth', 'Eyes and teeth'], ['none', 'None']] },
        tankSize:  { name: 'Tanks drawn larger', def: 1.35, num: [1, 2, 0.05], show: times },
        wildfire:  { name: 'Grass fires', def: 0.5, num: [0, 1, 0.05], show: percent },
        cinders:   { name: 'Craters glow for', def: 1.5, num: [0, 6, 0.25], show: times },
        fire:      { name: 'Colour of fire', def: 'natural', pick: [['natural', 'As fire is'], ['copper', 'Green (copper)'], ['blue', 'Blue (copper chloride)'], ['violet', 'Violet (potassium)'], ['white', 'White (magnesium)'], ['mixed', 'Each blast its own']] },
        trails:    { name: 'Behind a shot', def: 'smoke', pick: [['smoke', 'Smoke'], ['light', 'A ribbon of light'], ['rainbow', 'A rainbow'], ['chalk', 'Its path, until the next one'], ['none', 'Nothing']] },
        debris:    { name: 'Flying dirt and smoke', def: 1, num: [0, 2, 0.1], show: times },
        glow:      { name: 'Glow', def: 1, num: [0, 2, 0.1], show: times },
        shake:     { name: 'Shaking', def: 1, num: [0, 2, 0.1], show: times },
        film:      { name: 'Film', def: 'none', pick: [['none', 'None'], ['newsreel', 'Newsreel'], ['comic', 'Comic'], ['woodcut', 'Woodcut'], ['night', 'Night vision'], ['heat', 'Heat camera'], ['tape', 'Worn video tape']] },
        camera:    { name: 'Camera', def: 'whole', pick: [['whole', 'Shows the whole field'], ['follow', 'Goes with the shot']] },
        closeness: { name: 'How close it comes', def: 2, num: [1.2, 3.5, 0.1], show: times },
        replay:    { name: 'Replay by itself', def: 'final', pick: [['off', 'Never (R does it)'], ['final', 'The last shot of a round'], ['kills', 'Every shot that kills']] },
        replayCam: { name: 'Replay seen', def: 'shell', pick: [['shell', 'From beside the shell'], ['victim', 'From beside the target'], ['whole', 'From afar']] },
        replaySpeed: { name: 'Speed near the hit', def: 0.5, num: [0.1, 1, 0.05], show: times },
        killcam:   { name: 'Slow motion', def: 'kills', pick: [['off', 'Never'], ['kills', 'When it kills'], ['always', 'Every hit']] },
        words:     { name: 'Last words', def: true, bool: true },
        detail:    { name: 'Sharpness', def: 'auto', pick: [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']] }
    };

    function times(v) { return '×' + v.toFixed(2).replace(/0$/, '').replace(/\.0$/, ''); }
    function percent(v) { return Math.round(v * 100) + ' %'; }

    function defaults(spec) {
        var o = {};
        Object.keys(spec).forEach(function (k) { o[k] = spec[k].def; });
        return o;
    }

    // Any object in, a full and valid set out: what is missing or does not fit gets its default.
    function clean(spec, from) {
        var o = {};
        from = from && typeof from === 'object' ? from : {};
        Object.keys(spec).forEach(function (k) {
            var s = spec[k], v = from[k];
            if (s.num) {
                v = typeof v === 'string' && v !== '' ? Number(v) : v;
                if (typeof v !== 'number' || !isFinite(v)) { o[k] = s.def; return; }
                v = Math.min(s.num[1], Math.max(s.num[0], v));
                o[k] = Number((Math.round((v - s.num[0]) / s.num[2]) * s.num[2] + s.num[0]).toFixed(4));
            } else if (s.bool) {
                o[k] = v === true || v === 'true' ? true : v === false || v === 'false' ? false : s.def;
            } else {
                o[k] = s.pick.some(function (p) { return p[0] === v; }) ? v : s.def;
            }
        });
        return o;
    }

    // Whole wars in one press. What is not named is at its default.
    var WARS = [
        { id: 'classic',  name: 'Classic', rules: {}, look: { sky: 'random', weather: 'random', ground: 'random' } },
        { id: 'moon',     name: 'Moon base', rules: { gravity: 0.2, air: 0, land: 'moon', windMax: 0, hp: 150 }, look: { sky: 'night', weather: 'clear', ground: 'ash', clouds: 0 } },
        { id: 'pinball',  name: 'Pinball', rules: { walls: 'bounce', land: 'bowl', arsenal: 'odd', stock: 'many', gravity: 0.6, pace: 2 }, look: { sky: 'alien', weather: 'clear', ground: 'cake' } },
        { id: 'atlantis', name: 'Low tide', rules: { land: 'islands', sea: 'water', seaLevel: 45 }, look: { sky: 'dawn', weather: 'rain', ground: 'grass' } },
        { id: 'doomsday', name: 'Doomsday', rules: { blast: 1.8, stock: 'many', temper: 'reckless', hp: 200, land: 'peaks', loose: 0.4 }, look: { sky: 'doom', weather: 'ash', ground: 'ash' } },
        { id: 'sandpit',  name: 'Sandpit', rules: { loose: 0.9, land: 'mesas', windMax: 18, windMode: 'wild' }, look: { sky: 'dusk', weather: 'sand', ground: 'desert' } },
        { id: 'floor',    name: 'The floor is lava', rules: { land: 'towers', sea: 'lava', seaLevel: 25, fuel: 200 }, look: { sky: 'doom', weather: 'clear', ground: 'ash' } },
        { id: 'antiques', name: 'Antiques', rules: { arsenal: 'old', land: 'mesas', windMode: 'steady', gravity: 0.8 }, look: { sky: 'dawn', weather: 'clear', ground: 'grass' } },
        { id: 'jupiter',  name: 'Heavy weather', rules: { gravity: 2, air: 2.2, windMax: 26, windMode: 'swing' }, look: { sky: 'toxic', weather: 'thunder', ground: 'alien' } },
        { id: 'body',     name: 'Inside the patient', rules: { land: 'canyon', sea: 'acid', seaLevel: 30, rough: 0.4, loose: 0.25 }, look: { sky: 'toxic', weather: 'clear', ground: 'flesh' } },
        { id: 'eclipse',  name: 'Total eclipse', rules: { land: 'peaks', relief: 1.2, temper: 'mixed' }, look: { sky: 'eclipse', weather: 'fog', ground: 'grass', clouds: 0.1 } },
        { id: 'geode',    name: 'Inside a geode', rules: { land: 'bowl', walls: 'bounce', arsenal: 'modern', gravity: 0.7 }, look: { sky: 'night', weather: 'fog', ground: 'geode', fire: 'blue', trails: 'light' } },
        { id: 'board',    name: 'Short circuit', rules: { land: 'towers', rough: 0, arsenal: 'odd', windMax: 4 }, look: { sky: 'earthrise', weather: 'clear', ground: 'circuit', fire: 'copper', clouds: 0 } },
        { id: 'plague',   name: 'Plague of frogs', rules: { land: 'islands', sea: 'water', seaLevel: 30, stock: 'many' }, look: { sky: 'bloodmoon', weather: 'frogs', ground: 'grass' } },
        { id: 'newsreel', name: 'Newsreel', rules: { arsenal: 'old', windMode: 'steady' }, look: { sky: 'dawn', weather: 'ash', ground: 'grass', film: 'newsreel' } },
        { id: 'patrol',   name: 'Night patrol', rules: { land: 'hills', arsenal: 'modern', temper: 'cautious' }, look: { sky: 'night', weather: 'clear', ground: 'desert', film: 'night' } },
        { id: 'longday',  name: 'The longest day', rules: { land: 'mesas', hp: 200 }, look: { sky: 'dawn', weather: 'clear', ground: 'desert', day: 'runs', clouds: 0.7 } }
    ];
    // What a war brings back to its default when it does not name it.
    var SCENE = ['clouds', 'haze', 'sunSide', 'day', 'fire', 'trails', 'film'];
    // The look in four pages.
    var LOOK_PAGES = [
        { name: 'Place', keys: ['paint', 'sky', 'weather', 'ground', 'day', 'clouds', 'haze', 'sunSide', 'relics', 'scenery'] },
        { name: 'Tanks', keys: ['faces', 'tankSize', 'crows', 'wrecks', 'words'] },
        { name: 'Fire', keys: ['fire', 'trails', 'wildfire', 'cinders', 'debris', 'glow', 'shake'] },
        { name: 'Camera', keys: ['film', 'camera', 'closeness', 'killcam', 'replay', 'replayCam', 'replaySpeed', 'detail'] }
    ];

    // Everything drawn by lot, but a battle that can still be played.
    function surprise(rng) {
        function of(list) { return list[Math.floor(rng() * list.length)]; }
        function some(chance, value, otherwise) { return rng() < chance ? value : otherwise; }
        function val(s) { return of(s.pick)[0]; }
        var r = defaults(RULES), l = {};
        r.gravity = some(0.6, 0.2 + rng() * rng() * 2.3, 1);
        r.air = some(0.4, rng() * 3, 1);
        r.windMax = Math.round(4 + rng() * 22);
        r.windMode = val(RULES.windMode);
        r.land = of(['hills', 'peaks', 'mesas', 'canyon', 'islands', 'bowl', 'moon', 'towers']);
        r.relief = 0.6 + rng() * 0.8;
        r.rough = rng() * 2;
        r.loose = some(0.4, rng(), 0);
        r.sea = some(0.45, of(['water', 'acid', 'lava']), 'none');
        r.seaLevel = 15 + rng() * 35;
        r.walls = val(RULES.walls);
        r.blast = 0.7 + rng() * rng() * 1.8;
        r.hp = of([50, 100, 100, 150, 200]);
        r.fuel = of([60, 120, 120, 200, 300]);
        r.arsenal = val(RULES.arsenal);
        r.stock = val(RULES.stock);
        r.temper = val(RULES.temper);
        l.sky = of(LOOKS.sky.pick.slice(0, -1))[0];
        l.weather = of(LOOKS.weather.pick.slice(0, -1))[0];
        l.ground = of(LOOKS.ground.pick.slice(0, -1))[0];
        l.clouds = rng();
        l.haze = 0.15 + rng() * 0.6;
        l.sunSide = rng();
        l.day = some(0.25, 'runs', 'still');
        l.fire = some(0.35, val(LOOKS.fire), 'natural');
        l.trails = some(0.4, val(LOOKS.trails), 'smoke');
        l.film = some(0.2, val(LOOKS.film), 'none');
        l.wildfire = Math.round(rng() * 20) / 20;
        l.faces = some(0.3, 'teeth', 'eyes');
        return { rules: clean(RULES, r), look: l };
    }

    // A set as an address, only what differs from the defaults, and back.
    function toQuery(rules, look) {
        var out = [];
        [[RULES, rules], [LOOKS, look]].forEach(function (pair) {
            Object.keys(pair[0]).forEach(function (k) {
                if (k === 'detail' || !pair[1] || pair[1][k] === undefined || pair[1][k] === pair[0][k].def) return;
                out.push(k + '=' + encodeURIComponent(String(pair[1][k])));
            });
        });
        return out.join('&');
    }

    function fromQuery(text) {
        var rules = {}, look = {}, found = false;
        String(text || '').replace(/^[?#]/, '').split('&').forEach(function (part) {
            var i = part.indexOf('=');
            if (i < 1) return;
            var k = part.slice(0, i), v;
            try { v = decodeURIComponent(part.slice(i + 1)); } catch (e) { return; }
            var into = RULES[k] ? rules : LOOKS[k] ? look : null;
            if (!into) return;
            into[k] = v;
            found = true;
        });
        return found ? { rules: rules, look: look } : null;
    }

    // ------------------------------------------------------------- what the rules mean

    var AI_STYLE = {
        balanced:   {},
        reckless:   { dodge: 0, self: 0.5, thrift: 0.2 },
        cautious:   { dodge: 2, self: 3 },
        spiteful:   { target: 'grudge' },
        kingslayer: { target: 'strongest' },
        erratic:    { target: 'any', whim: 3 }
    };

    function styleOf(index) {
        var t = SE.env.temper;
        if (t === 'mixed') t = ['spiteful', 'reckless', 'kingslayer', 'cautious'][index % 4];
        return t;
    }

    // The rounds of ammunition of one tank: {weaponId: count}.
    function ammunition(rng) {
        var env = SE.env, ammo = {}, i;
        var mult = { few: 0.5, normal: 1, many: 3, endless: Infinity }[env.stock];
        var lot = null;
        if (env.arsenal === 'lottery') {
            var ids = SE.WEAPONS.slice(1).map(function (w) { return w.id; });
            lot = {};
            for (i = 0; i < 6; i++) lot[ids.splice(Math.floor(rng() * ids.length), 1)[0]] = true;
        }
        SE.WEAPONS.forEach(function (w) {
            var on = env.arsenal === 'all' || (env.arsenal === 'modern' && !w.old && !w.odd) || (env.arsenal === 'odd' && w.odd) ||
                (env.arsenal === 'old' && w.old) || (env.arsenal === 'plain' && w.type === 'missile' && !w.odd) || (lot && lot[w.id]);
            ammo[w.id] = w.ammo === Infinity ? Infinity : on ? Math.max(1, Math.round(w.ammo * mult)) : 0;
        });
        return ammo;
    }

    // The wind of a new turn; the first one when was is null.
    function nextWind(was, rng) {
        var env = SE.env, m = env.windMax;
        if (was === null) return Math.round((rng() * 2 - 1) * 0.6 * m);
        if (env.windMode === 'swing') return (was > 0 ? -1 : 1) * m * (0.25 + 0.75 * rng());
        var by = env.windMode === 'wild' ? 1 : 0.3;
        return Math.max(-m, Math.min(m, was + (rng() * 2 - 1) * by * m));
    }

    function gustRange() {
        return { steady: 0, gusty: 0.3, wild: 0.7, swing: 0.15 }[SE.env.windMode] * SE.env.windMax;
    }

    SE.rules = {
        RULES: RULES, LOOKS: LOOKS, WARS: WARS, SCENE: SCENE, LOOK_PAGES: LOOK_PAGES, AI_STYLE: AI_STYLE,
        defaults: defaults, clean: clean, surprise: surprise, toQuery: toQuery, fromQuery: fromQuery,
        styleOf: styleOf, ammunition: ammunition, nextWind: nextWind, gustRange: gustRange,
        set: function (rules) { SE.env = clean(RULES, rules); }
    };
    SE.env = defaults(RULES);
    SE.look = defaults(LOOKS);
})(window.SE);
