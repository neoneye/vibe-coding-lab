// Node sanity checks for the pure game core. Run: node check.js
'use strict';

global.window = {};
require('./js/env.js');
require('./js/countries.js');
require('./js/weapons.js');
require('./js/terrain.js');
require('./js/physics.js');
require('./js/ai.js');
require('./js/tank.js');
require('./js/projectile.js');
require('./js/drive.js');
require('./js/fire.js');
require('./js/firegl.js'); // must load without a DOM
require('./js/audio.js'); // must load without an AudioContext
require('./js/hazards.js');
require('./js/spectacle.js'); // must load without a DOM
require('./js/fx.js');
require('./js/elements-fx.js');
require('./js/machines.js');
require('./js/elements.js');
require('./js/arsenal.js');
require('./js/oddities.js');
require('./js/sim.js');
require('./js/game.js');  // must load without touching the DOM

const SE = global.window.SE;
let failures = 0;

function check(name, cond) {
    console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name);
    if (!cond) failures++;
}

// --- data ---
check('12+ countries incl. Iran/Ukraine/Russia',
    SE.COUNTRIES.length >= 12 &&
    ['iran', 'ukraine', 'russia'].every(id => SE.COUNTRIES.some(c => c.id === id)));
check('USA flag: 7 alternating stripes + starred canton',
    (() => {
        const usa = SE.COUNTRIES.find(c => c.id === 'usa');
        return usa && usa.stripes && usa.stripes.length === 7 &&
            usa.stripes[0] === usa.stripes[2] && usa.stripes[1] === '#ffffff' &&
            usa.canton && !!usa.canton.color && !!usa.canton.stars;
    })());
check('barrel contrast: light steel high up (dark sky), black low down',
    SE.game.barrelColorAt(60) === '#cfd8e4' &&
    SE.game.barrelColorAt(580) === '#000000');
check('32 weapons, baby missile unlimited',
    SE.WEAPONS.length === 32 && SE.WEAPONS[0].ammo === Infinity);

// --- terrain ---
const rng = SE.mulberry32(1234);
const hm = SE.terrain.generate(960, 600, rng);
check('heightmap length/bounds',
    hm.length === 960 && Math.min(...hm) >= 150 && Math.max(...hm) <= 540);
const before400 = hm[400];
SE.terrain.carve(hm, 400, hm[400], 40, 600);
check('carve lowers surface ~radius', hm[400] - before400 > 35);
const afterCarve = hm[400];
SE.terrain.addDirt(hm, 400, 40);
check('dirt raises surface', afterCarve - hm[400] > 35);

// --- strata ---
{
    let ok = true;
    for (let s = 1; s <= 20; s++) {
        const g = SE.terrain.generate(960, 600, SE.mulberry32(s));
        const st = SE.terrain.strata(g, 600, SE.mulberry32(s + 100));
        for (let x = 0; x < 960; x++) {
            if (!(st.mid[x] > g[x] && st.deep[x] > st.mid[x] && st.deep[x] <= 600)) ok = false;
        }
    }
    check('strata: top soil, then the middle layer, then magma, under every column', ok);
}
{
    // flat ground at 300, the middle layer from 320, magma from 450
    const layered = () => {
        const g = new Float64Array(200).fill(300);
        g.strata = { mid: new Float64Array(200).fill(320), deep: new Float64Array(200).fill(450) };
        return g;
    };
    const plain = new Float64Array(200).fill(300);
    SE.terrain.carve(plain, 100, 300, 40, 600);
    const hard = layered();
    SE.terrain.carve(hard, 100, 300, 40, 600);
    // 40 px of digging: 20 of soil at full rate, 20 of the middle layer at half
    check('soil digs fully: a plain crater is 40 deep', Math.abs(plain[100] - 340) < 1e-9);
    check('the middle layer digs at half rate (crater 30 deep, not 40)', Math.abs(hard[100] - 330) < 1e-9);
    const deep = layered();
    SE.terrain.carve(deep, 100, 500, 200, 600);
    check('magma does not dig: a crater stops on it', deep[100] === 450 && SE.terrain.inMagma(deep, 100));
    check('soil above the magma is not in it', !SE.terrain.inMagma(layered(), 100));
    const tw = layered();
    for (let i = 0; i < 1000; i++) SE.terrain.dig(tw, 50, 5, 600);
    check('a digger (twister, black hole, sunbeam) stops on the magma too', tw[50] === 450);
    const sunk = layered();
    sunk[60] = 480; // already deeper than the magma: it stays
    SE.terrain.dig(sunk, 60, 5, 600);
    check('a column already deeper than the floor is not raised', sunk[60] === 480);
}

// --- physics ---
const flat = new Float64Array(960).fill(550);
const hitR = SE.physics.simulateShot(100, 500, 45, 80, 0, flat, 960, 600);
const hitL = SE.physics.simulateShot(860, 500, 135, 80, 0, flat, 960, 600);
check('45° lands right of launch', hitR && hitR.hitX > 200);
check('mirror symmetry ±3px',
    hitR && hitL && Math.abs((hitR.hitX - 100) - (860 - hitL.hitX)) < 3);
const noWind = SE.physics.simulateShot(100, 500, 60, 70, 0, flat, 960, 600);
const tailWind = SE.physics.simulateShot(100, 500, 60, 70, 8, flat, 960, 600);
check('tailwind carries further',
    noWind && tailWind && tailWind.hitX > noWind.hitX + 20);

// --- AI ---
const zeroNoise = () => 0.5; // noise term (rng()+rng()-1) becomes 0
const plan = SE.ai.planShot(
    { x: 100, y: 540, ammo: { missile: 10 } },
    { x: 600, y: 540, hp: 100 },
    3, flat, 960, 600, 'hard', null, zeroNoise);
const replay = SE.physics.simulateShot(100, 530, plan.angle, plan.power, 3, flat, 960, 600);
check('noiseless hard AI lands within 20px of target',
    replay && Math.abs(replay.hitX - 600) < 20);
const corrected = SE.ai.planShot(
    { x: 100, y: 540, ammo: {} },
    { x: 600, y: 540, hp: 100 },
    3, flat, 960, 600, 'hard', { dx: 30 }, zeroNoise);
check('miss correction shifts aim + falls back to baby missile',
    corrected.weaponId === 'babyMissile');

// --- explosion damage ---
const tanks = [
    Object.assign(Object.create(SE.Tank.prototype),
        { x: 500, y: flat[500] - 6, hp: 100, alive: true, name: 'A' }),
    Object.assign(Object.create(SE.Tank.prototype),
        { x: 700, y: flat[700] - 6, hp: 100, alive: true, name: 'B' })
];
const nuke = SE.WEAPONS.find(w => w.id === 'bigNuke');
const flatCopy = Float64Array.from(flat);
const hits = SE.applyExplosion(505, flatCopy[505], nuke, flatCopy, tanks, 600);
check('near tank damaged, far tank spared',
    tanks[0].hp < 100 && hits.some(h => h.tank === tanks[0]));
check('blast craters terrain', flatCopy[505] > 560);

// --- driving ---
const mkTank = (x, name) => Object.assign(Object.create(SE.Tank.prototype),
    { x, y: 0, hp: 100, alive: true, name });
const driver = mkTank(480, 'D');
const plain = new Float64Array(960).fill(400);
const reach = SE.drive.plan(driver, 1, plain, [driver]);
check('flat ground: a full tank of fuel is the reach, both ways',
    reach.steps.length === SE.drive.FUEL && reach.stop === 'fuel' &&
    SE.drive.plan(driver, -1, plain, [driver]).steps[SE.drive.FUEL - 1].x === 480 - SE.drive.FUEL);
check('planning does not move the tank', driver.x === 480);
const hill = Float64Array.from(plain, (y, x) => x > 480 ? y - (x - 480) : y);
check('climbing uses more fuel than flat ground',
    SE.drive.plan(driver, 1, hill, [driver]).steps.length < SE.drive.FUEL * 0.8);
const wall = Float64Array.from(plain, (y, x) => x >= 520 ? y - 60 : y);
const atWall = SE.drive.plan(driver, 1, wall, [driver]);
check('a wall stops the tank', atWall.stop === 'steep' &&
    atWall.steps[atWall.steps.length - 1].x < 520);
const blocker = mkTank(560, 'B');
const atTank = SE.drive.plan(driver, 1, plain, [driver, blocker]);
check('another tank is in the way', atTank.stop === 'tank' && atTank.other === blocker &&
    480 + atTank.steps.length === 560 - SE.drive.TANK_GAP);
blocker.alive = false;
check('a wreck is not in the way',
    SE.drive.plan(driver, 1, plain, [driver, blocker]).stop === 'fuel');
blocker.alive = true; blocker.x = 490;
check('tanks that stand too close can still part',
    SE.drive.plan(driver, 1, plain, [driver, blocker]).steps.length === 0 &&
    SE.drive.plan(driver, -1, plain, [driver, blocker]).steps.length === SE.drive.FUEL);
const atEdge = SE.drive.plan(mkTank(40, 'E'), -1, plain, []);
check('the tank stays on the map', atEdge.stop === 'edge' &&
    atEdge.steps[atEdge.steps.length - 1].x === SE.drive.EDGE);
const cliff = Float64Array.from(plain, (y, x) => x >= 500 ? y + 100 : y);
const over = SE.drive.plan(driver, 1, cliff, [driver]);
check('driving off a cliff is fall damage, once, at the landing',
    SE.drive.take(over, 60).reduce((n, st) => n + st.dmg, 0) === driver.fallDamage(100) &&
    SE.drive.take(over, 19).every(st => st.dmg === 0) &&
    SE.drive.take(over, 20)[19].dmg === driver.fallDamage(100));
const slope = Float64Array.from(plain, (y, x) => x > 480 ? y + 2 * (x - 480) : y);
check('rolling down a long slope is not a fall',
    SE.drive.take(SE.drive.plan(driver, 1, slope, [driver]), 50).every(st => st.dmg === 0));
for (const [r, out] of [[22, true], [38, true], [75, false]]) {
    const pit = Float64Array.from(plain);
    SE.terrain.carve(pit, 480, 400, r, 600);
    const p = SE.drive.plan(driver, 1, pit, [driver]);
    check('crater of radius ' + r + (out ? ' can be left' : ' holds the tank'),
        (480 + p.steps.length > 480 + r) === out);
}

// --- fire ---
const burn = (x, ground, tanks) => {
    const f = SE.fire.start(x, ground);
    let t = 0;
    const seen = new Set();
    while (!f.done && t < 20) {
        SE.fire.step(f, 1 / 240, ground, tanks);
        t += 1 / 240;
        for (let c = 0; c < f.fuel.length; c++) if (f.fuel[c] > SE.fire.LIT) seen.add(c);
    }
    return { t, f, lo: Math.min(...seen), hi: Math.max(...seen) };
};
const firePlain = new Float64Array(960).fill(400);
const onPlain = burn(480, firePlain, []);
check('fire on flat ground spreads the same both ways',
    onPlain.hi - 480 > 110 && onPlain.hi - 480 < 180 && Math.abs((onPlain.hi - 480) - (480 - onPlain.lo)) <= 1);
check('fire burns out by itself', onPlain.f.done && onPlain.t < 8 && onPlain.t > 3);
check('fire leaves the ground as it was', firePlain.every(y => y === 400));
const tilt = Float64Array.from(firePlain, (y, x) => 300 + x * 0.3);
const onTilt = burn(480, tilt, []);
check('fire runs downhill', onTilt.hi - 480 > 1.2 * (480 - onTilt.lo));
const firePit = Float64Array.from(firePlain);
SE.terrain.carve(firePit, 480, 400, 38, 600);
const at = (x, ground) => { const t = mkTank(x, 'F'); t.settle(ground); return t; };
const flatVictim = at(480, firePlain), pitVictim = at(480, firePit), farVictim = at(700, firePlain);
burn(480, firePlain, [flatVictim, farVictim]);
burn(480, firePit, [pitVictim]);
check('fire burns the tank in it and spares the one far away',
    flatVictim.hp < 35 && flatVictim.hp > 5 && farVictim.hp === 100);
check('a tank in a pit burns worse, up to the cap',
    pitVictim.hp < flatVictim.hp && pitVictim.hp >= 100 - SE.fire.MAX_DAMAGE);
check('burning keeps hit points whole', Number.isInteger(flatVictim.hp) && Number.isInteger(pitVictim.hp));
const ledge = Float64Array.from(firePlain, (y, x) => x > 486 ? y - 60 : y);
const above = at(500, ledge);
burn(470, ledge, [above]);
check('fire does not climb a wall', above.hp === 100);
const weak = at(480, firePlain); weak.hp = 3;
const f3 = burn(480, firePlain, [weak]).f;
check('fire kills, and reports what it did',
    !weak.alive && weak.hp === 0 && f3.burned.get(weak) === 3);
const fireEdge = burn(3, tilt, []);
check('fire at the edge of the map runs off it', fireEdge.f.done);

// --- AI weapon choice ---
const fireBombShot = (ground) => SE.ai.planShot(
    { x: 100, y: ground[100] - 6, ammo: { missile: 10, fireBomb: 3 } },
    at(480, ground), 0, ground, 960, 600, 'hard', null, zeroNoise).weaponId;
check('AI burns a target in a pit', fireBombShot(firePit) === 'fireBomb');

// --- AI moves ---
const aiTank = (x, ground, opts) => Object.assign(at(x, ground), { movesInRow: 0, threatX: null }, opts);
const yes = () => 0, no = () => 0.999;
const moveOf = (me, target, err, ground, rng, level = 'normal') =>
    SE.ai.planMove(me, target, err, 0, ground, 960, 600, [me, target], level, rng);
const calm = aiTank(200, firePlain), foe = at(700, firePlain);
check('AI stays and fires when all is well', moveOf(calm, foe, 2, firePlain, yes) === null);
const hunted = aiTank(200, firePlain, { threatX: 215 });
const dodge = moveOf(hunted, foe, 2, firePlain, yes);
check('AI under fire dodges away from where the shell landed',
    dodge && dodge.why === 'dodge' && dodge.steps[dodge.steps.length - 1].x < 200);
check('AI under fire may stand its ground', moveOf(hunted, foe, 2, firePlain, no) === null);
check('AI does not dodge twice in a row',
    moveOf(aiTank(200, firePlain, { threatX: 215, movesInRow: 1 }), foe, 2, firePlain, yes) === null);
foe.hp = 10;
check('AI finishes off a weak target rather than dodge', moveOf(hunted, foe, 2, firePlain, yes) === null);
foe.hp = 100;
// right behind a tower that a shell only clears from further back
const tower = Float64Array.from(firePlain, (y, x) => x >= 215 && x <= 245 ? 220 : y);
const boxed = aiTank(200, tower);
const boxedErr = SE.ai.planShot(boxed, foe, 0, tower, 960, 600, 'hard', null, zeroNoise).predictedErr;
const unbox = moveOf(boxed, foe, boxedErr, tower, no);
check('AI with no shot drives to where it has one',
    boxedErr > 30 && unbox && unbox.why === 'shot' && unbox.steps[unbox.steps.length - 1].x < 200);
check('AI with no shot gives up moving in the end',
    moveOf(Object.assign(boxed, { movesInRow: 2 }), foe, boxedErr, tower, no) === null);
const cliffTop = Float64Array.from(firePlain, (y, x) => x < 180 ? y + 180 : y);
const onTop = aiTank(200, cliffTop, { threatX: 215, hp: 20 });
const jump = moveOf(onTop, foe, 2, cliffTop, yes);
check('AI does not drive off a cliff', jump === null || jump.steps.every(st => st.dmg === 0));

// --- hazards ---
const weaponOf = id => SE.WEAPONS.find(w => w.id === id);
const worldOf = (ground, tanks, wind = 0) =>
    ({ hm: Float64Array.from(ground), tanks, wind, W: 960, H: 600 });
const runHazard = (kind, x, w, opts = {}) => {
    const hz = SE.hazards.start(kind, x, w.hm[x], w.hm, Object.assign({ wind: w.wind, dir: 1, seed: 5 }, opts));
    const events = [];
    let t = 0;
    while (!hz.done && t < 30) { events.push(...SE.hazards.step(hz, 1 / 240, w)); t += 1 / 240; }
    return { hz, events, t };
};
const lost = t => 100 - t.hp;

// storm
const peaks = Float64Array.from(firePlain, (y, x) => y - 150 * Math.exp(-(((x - 420) / 25) ** 2)));
const high = at(420, peaks), low = at(540, peaks);
const stormRun = runHazard('storm', 480, worldOf(peaks, [high, low]));
check('lightning prefers the tank on the hilltop',
    lost(high) >= 20 && lost(high) > lost(low) && high.alive);
check('a storm throws all its bolts and passes',
    stormRun.events.filter(e => e.type === 'bolt').length === SE.hazards.STORM.strikes && stormRun.t < 8);
const drifted = runHazard('storm', 300, worldOf(firePlain, [], 8));
check('the cloud drifts with the wind', drifted.hz.x > 400);

// quake
const rough = SE.terrain.generate(960, 600, SE.mulberry32(8));
const qw = worldOf(rough, []);
runHazard('quake', 480, qw);
const bumps = (hm, a, b) => { let s = 0; for (let x = a; x < b; x++) s += Math.abs(hm[x + 1] - hm[x]); return s; };
check('a quake evens out the ground near it', bumps(qw.hm, 380, 580) < 0.6 * bumps(rough, 380, 580));
check('a quake leaves far ground alone', [20, 60, 100, 860, 900].every(x => qw.hm[x] === rough[x]));
const sumOf = hm => hm.reduce((a, b) => a + b, 0);
check('a quake moves earth rather than removing it', Math.abs(sumOf(qw.hm) - sumOf(rough)) / 960 < 4);
const nearQ = at(500, firePlain), midQ = at(660, firePlain), farQ = at(860, firePlain);
runHazard('quake', 480, worldOf(firePlain, [nearQ, midQ, farQ]));
check('a quake hurts less with distance', lost(nearQ) > lost(midQ) && lost(midQ) > 0 && lost(farQ) === 0);
const topQ = at(420, peaks), plainQ = at(540, peaks);
runHazard('quake', 480, worldOf(peaks, [topQ, plainQ]));
check('a quake shakes a hilltop harder', lost(topQ) > lost(plainQ));

// twister
const tossed = at(400, firePlain), apart = at(800, firePlain);
const tw = runHazard('twister', 380, worldOf(firePlain, [tossed, apart], 3));
check('a twister travels with the wind', tw.hz.x > 440);
check('a twister against the shell direction still follows the wind',
    runHazard('twister', 480, worldOf(firePlain, [], -5), { dir: 1 }).hz.x < 480);
check('a twister throws a tank, which lands hurt and on the ground',
    tw.events.some(e => e.type === 'lift') && tw.events.some(e => e.type === 'land') &&
    tossed.air === null && tossed.tilt === 0 && lost(tossed) > 25 && tossed.alive &&
    Math.abs(tossed.x - 400) > 10 && lost(apart) === 0);
const pairA = at(400, firePlain), pairB = at(470, firePlain);
runHazard('twister', 380, worldOf(firePlain, [pairA, pairB], 6));
check('thrown tanks do not land on top of each other', Math.abs(pairA.x - pairB.x) >= SE.drive.TANK_GAP);

// black hole
const inside = at(500, firePlain), drawn = at(620, firePlain), out = at(860, firePlain);
const holeWorld = worldOf(firePlain, [inside, drawn, out]);
const hole = runHazard('hole', 480, holeWorld);
check('a black hole drags tanks in', drawn.x < 600 && out.x === 860);
check('a black hole hurts what it reaches', lost(inside) > 40 && lost(inside) > lost(drawn) && lost(out) === 0);
check('a black hole leaves a pit', holeWorld.hm[480] > 460 && holeWorld.hm[700] === 400);
check('dragged tanks end on whole columns, apart',
    [inside, drawn].every(t => Number.isInteger(t.x)) && Math.abs(inside.x - drawn.x) >= SE.drive.TANK_GAP - 1);
const cliffy = Float64Array.from(firePlain, (y, x) => x >= 540 && x < 560 ? 250 : y);
const held = at(600, cliffy);
runHazard('hole', 480, worldOf(cliffy, [held]));
check('a wall holds a tank against the pull', held.x >= 540);

// mole
const ridge = Float64Array.from(firePlain, (y, x) => y - 170 * Math.exp(-(((x - 480) / 60) ** 2)));
const behind = at(640, ridge);
const flyMole = (x, y, vx, vy, ground, tanks, shooter) => {
    const p = new SE.Projectile({ x, y, vx, vy, weapon: weaponOf('mole'), shooter });
    const hm = Float64Array.from(ground);
    for (let i = 0; i < 240 * 20; i++) {
        const ev = p.update(1 / 240, 0, hm, 960, 600, tanks);
        if (ev) return { p, ev: ev[0] };
    }
    return { p, ev: null };
};
const dug = flyMole(380, 330, 200, 60, ridge, [behind], null);
check('a mole drills through a ridge to the tank behind it',
    dug.p.drilling && dug.ev && Math.hypot(dug.ev.x - behind.x, dug.ev.y - behind.y) < 30);
const gunner = at(200, firePlain);
const lonely = flyMole(260, 380, -150, 100, firePlain, [gunner], gunner);
check('a mole does not seek the tank that fired it', lonely.ev && lonely.p.drilling);
const spent = flyMole(100, 380, 200, 200, new Float64Array(960).fill(300), [], null);
check('a mole goes off when its range is used up', spent.ev && spent.ev.type === 'explode' && spent.ev.y < 600);

// frost
const onIce = at(560, tilt), beyond = at(800, tilt), chilly = worldOf(tilt, [onIce, beyond]);
const fr = runHazard('frost', 500, chilly);
check('frost freezes the tank it reaches and no other',
    onIce.frozen === 1 && fr.events.some(e => e.type === 'freeze') && !beyond.frozen && lost(onIce) > 0);
check('a tank slides downhill on ice and stops on a whole column',
    onIce.x > 580 && Number.isInteger(onIce.x) && fr.t < 7);
const again = Object.assign(at(480, firePlain), { thawed: true });
runHazard('frost', 480, worldOf(firePlain, [again]));
check('a tank that just missed a turn is not frozen again', !again.frozen && lost(again) > 0);

// flood
const valley = Float64Array.from(firePlain, (y, x) => 330 + 120 * Math.exp(-(((x - 480) / 70) ** 2)));
const bottom = at(480, valley), above2 = at(800, valley), bank = at(400, valley);
const fl = runHazard('flood', 440, worldOf(valley, [bottom, above2]));
check('a flood drowns the tank in the valley and spares the one above',
    lost(bottom) > 25 && bottom.alive && lost(above2) === 0);
runHazard('flood', 385, worldOf(valley, [bank]));
check('a flood carries a tank downhill', bank.x > 410);
check('the water goes away', fl.t < 9.5);
const tank0 = SE.hazards.start('flood', 480, 400, valley, { wind: 0, seed: 1 });
const still = worldOf(valley, []);
while (tank0.t < 3.5) SE.hazards.step(tank0, 1 / 120, still);
const wetX = [...tank0.depth.keys()].filter(x => tank0.depth[x] > 4);
const levels = wetX.map(x => valley[x] - tank0.depth[x]);
check('water finds its level', wetX.length > 60 && Math.max(...levels) - Math.min(...levels) < 14);
const held2 = sumOf(tank0.depth);
check('water is neither made nor lost while it stays', Math.abs(held2 - SE.hazards.FLOOD.volume) < 0.06 * SE.hazards.FLOOD.volume);

// volcano
const vw = worldOf(firePlain, [at(530, firePlain), at(860, firePlain)]);
const vo = runHazard('volcano', 480, vw);
check('a volcano raises a cone with a crater', vw.hm[455] < 345 && vw.hm[480] > vw.hm[462] && vw.hm[800] > 390);
check('a volcano throws its bombs and spills lava',
    vo.events.filter(e => e.type === 'erupt').length === SE.hazards.VOLCANO.bombs &&
    vo.events.some(e => e.type === 'blast') && vo.events.filter(e => e.type === 'fire').length === 2);
check('lava is worst close by', lost(vw.tanks[0]) > lost(vw.tanks[1]));

// swarm
const hunter = at(300, firePlain), prey = at(560, firePlain), remote = at(920, firePlain);
runHazard('swarm', 420, worldOf(firePlain, [hunter, prey, remote]), { owner: hunter });
check('drones go for the tank in reach, not for the one that sent them',
    lost(prey) > 30 && lost(hunter) === 0 && lost(remote) === 0);
const overHill = at(610, ridge);
runHazard('swarm', 370, worldOf(ridge, [overHill]));
check('drones get over a hill', lost(overHill) > 15);

// sunbeam
const lit1 = at(500, firePlain), dark = at(640, firePlain), bw = worldOf(firePlain, [lit1, dark]);
runHazard('beam', 480, bw);
check('the beam burns what it sweeps over', lost(lit1) > 25 && lost(dark) === 0);
check('the beam cuts a trench as long as its sweep', bw.hm[480] > 425 && bw.hm[420] > 425 && bw.hm[620] === 400);
const under = at(480, peaks), bw2 = worldOf(peaks, [under]);
runHazard('beam', 480, bw2);
check('hills are no cover from the beam', lost(under) > 25);

// all of them, on anything
let sane = true, same = true, longest = 0;
for (let s = 1; s <= 40; s++) {
    const g = SE.terrain.generate(960, 600, SE.mulberry32(s));
    const r = SE.mulberry32(s + 1000);
    for (const kind of ['storm', 'quake', 'twister', 'hole', 'frost', 'flood', 'volcano', 'swarm', 'beam', 'piano', 'meteors', 'swap']) {
        const make = () => worldOf(g, [120, 340, 560, 800].map(x => at(x, g)), (s % 21) - 10);
        const x = Math.floor(r() * 960);
        const a = make(), b = make();
        const ra = runHazard(kind, x, a);
        runHazard(kind, x, b);
        longest = Math.max(longest, ra.t);
        for (const y of a.hm) if (!(y >= 0 && y <= 600)) sane = false;
        for (const t of a.tanks) {
            if (!Number.isInteger(t.hp) || t.hp < 0 || t.alive !== (t.hp > 0)) sane = false;
            if (t.alive && (t.air || !(t.x >= 20 && t.x <= 939) ||
                Math.abs(t.y - (a.hm[Math.round(t.x)] - 6)) > 1e-6)) sane = false;
        }
        if (a.tanks.some((t, i) => t.hp !== b.tanks[i].hp || t.x !== b.tanks[i].x)) same = false;
        const told = ra.events.filter(e => e.type === 'hit').reduce((n, e) => n + e.dmg, 0);
        if (told < a.tanks.reduce((n, t) => n + lost(t), 0)) sane = false;
    }
}
check('hazards leave a sane battlefield on any terrain', sane);
check('hazards repeat with the same seed', same);
check('no hazard outstays its welcome (' + longest.toFixed(1) + ' s)', longest < 9.5);

// --- old weapons ---
const shoot = (id, angle, power, ground, tanks, wind = 0) => {
    const hm = Float64Array.from(ground);
    const me = Object.assign(tanks[0], { angle, power });
    let flying = SE.sim.launch(me, weaponOf(id), 3);
    const notes = [], ends = [];
    const n0 = flying.length;
    let t = 0;
    while (flying.length && t < 40) {
        flying = flying.filter(p => {
            const ev = p.update(1 / 240, wind, hm, 960, 600, tanks);
            notes.push(...p.notes.splice(0));
            if (ev) ends.push(...ev);
            return !ev;
        });
        t += 1 / 240;
    }
    return { notes, ends, t, hm, n0 };
};
const pair = (bx, ground = firePlain) => [at(100, ground), at(bx, ground)];
let two = pair(330);
let sh = shoot('cannonball', 8, 70, firePlain, two);
check('a cannonball skips along the ground into a tank',
    sh.notes.filter(n => n.type === 'thud').length >= 1 && lost(two[1]) > 15 && lost(two[0]) === 0 && sh.t < 20);
const row = [at(100, firePlain), at(240, firePlain), at(310, firePlain)];
shoot('cannonball', 3, 100, firePlain, row);
check('a cannonball goes through one tank into the next', lost(row[1]) > 0 && lost(row[2]) > 0 && lost(row[1]) > lost(row[2]));
const down = Float64Array.from(firePlain, (y, x) => 300 + Math.max(0, x - 250) * 0.35);
two = pair(640, down);
sh = shoot('catapult', 45, 46, down, two);
check('a boulder rolls on downhill and crushes a tank', lost(two[1]) > 20 && sh.t < 14);
const close = pair(190), wide = pair(640);
sh = shoot('grapeshot', 2, 60, firePlain, close);
const farBest = Math.max(...[30, 36, 42, 48].map(a => { const q = pair(640); shoot('grapeshot', a, 75, firePlain, q); return lost(q[1]); }));
check('grapeshot is a spread, and worst close up', sh.n0 === 16 && lost(close[1]) > 40 && lost(close[1]) > 2 * farBest);
const thin = Float64Array.from(firePlain, (y, x) => x >= 250 && x < 285 ? 340 : y);
const thick = Float64Array.from(firePlain, (y, x) => x >= 250 && x < 345 ? 340 : y);
const t1 = pair(420, thin), t2 = pair(420, thick);
shoot('ballista', 1.5, 100, thin, t1);
shoot('ballista', 1.5, 100, thick, t2);
check('a ballista bolt goes through a thin wall, not a thick one', lost(t1[1]) > 30 && lost(t2[1]) === 0);
const calmT = SE.physics.simulateShot(100, 380, 45, 80, 0, firePlain, 960, 600, weaponOf('trebuchet').flight);
const windT = SE.physics.simulateShot(100, 380, 45, 80, 8, firePlain, 960, 600, weaponOf('trebuchet').flight);
const windP = SE.physics.simulateShot(100, 380, 45, 80, 8, firePlain, 960, 600);
check('the wind hardly moves a trebuchet stone',
    Math.abs(windT.hitX - calmT.hitX) < 0.4 * Math.abs(windP.hitX - SE.physics.simulateShot(100, 380, 45, 80, 0, firePlain, 960, 600).hitX));
two = pair(500);
const arrowsAt = p => { const q = pair(500); const r = shoot('arrows', 60, p, firePlain, q); return { q, r }; };
const bestArrows = [70, 72, 74, 76, 78].map(arrowsAt).sort((a, b) => lost(b.q[1]) - lost(a.q[1]))[0];
check('arrows rain down: some hit, the rest stick in the ground',
    bestArrows.r.n0 === 24 && lost(bestArrows.q[1]) >= 15 && bestArrows.q[1].alive &&
    bestArrows.r.notes.filter(n => n.type === 'stick').length > 5);
sh = shoot('powderKeg', 45, 50, firePlain, pair(800));
check('a powder keg bounces first and blows up when its fuse is done',
    sh.notes.some(n => n.type === 'thud') && sh.ends.some(e => e.type === 'explode') && sh.t > 3.5 && sh.t < 8);
const small = SE.fire.start(480, firePlain, weaponOf('greekFire').volume, weaponOf('greekFire').splash);
check('greek fire is a smaller fire', small.to - small.from < 140);
let oldSane = true, oldLong = 0;
for (let s = 1; s <= 25; s++) {
    const g = SE.terrain.generate(960, 600, SE.mulberry32(s));
    const r = SE.mulberry32(s + 50);
    for (const w of SE.WEAPONS.filter(w => w.old && SE.Projectile.KINDS[w.type])) {
        const ts = [120, 420, 780].map(x => at(x, g));
        const res = shoot(w.id, 10 + r() * 160, 20 + r() * 80, g, ts, r() * 20 - 10);
        oldLong = Math.max(oldLong, res.t);
        for (const y of res.hm) if (!(y >= 0 && y <= 600)) oldSane = false;
        for (const t of ts) if (!Number.isInteger(t.hp) || t.hp < 0 || t.alive !== t.hp > 0) oldSane = false;
    }
}
check('old shots end and leave a sane battlefield (' + oldLong.toFixed(1) + ' s)', oldSane && oldLong < 20);
check('AI aims a ballista by its own flight', (() => {
    const g = new Float64Array(960).fill(400);
    const me = Object.assign(at(120, g), { ammo: { ballista: 5 } }), foe3 = at(700, g);
    const plan = SE.ai.planShot(me, foe3, 6, g, 960, 600, 'hard', null, zeroNoise);
    const res = SE.physics.simulateShot(120, 384, plan.angle, plan.power, 6, g, 960, 600, weaponOf('ballista').flight);
    return plan.weaponId === 'ballista' && Math.abs(res.hitX - 700) < 25;
})());

// --- trials ---
const trialTanks = [at(150, firePlain), at(700, firePlain)];
const trialGround = Float64Array.from(firePlain);
for (const w of SE.WEAPONS) SE.sim.trial(trialTanks, 0, 45, 82, w, 0, trialGround, 960, 600);
check('a trial changes nothing for real', trialTanks.every(t => t.hp === 100 && t.alive) &&
    trialGround.every(y => y === 400) && trialTanks[0].angle === undefined);
check('a trial of every damaging weapon ends and can hurt', SE.WEAPONS.filter(w => w.type !== 'dirt' && w.id !== 'swap').every(w => {
    for (let p = 60; p < 100; p += 0.5) {
        if ([45, 12, 1, 0].some(a => SE.sim.trial(trialTanks, 0, a, p, w, 0, trialGround, 960, 600)[1] > 10)) return true;
    }
    console.log('     never hurt: ' + w.id);
    return false;
}));
const picks = new Set();
for (let s = 1; s <= 30; s++) {
    const g = SE.terrain.generate(960, 600, SE.mulberry32(s));
    const r = SE.mulberry32(s);
    const ammo = Object.fromEntries(SE.WEAPONS.map(w => [w.id, w.ammo]));
    const me = Object.assign(at(120, g), { ammo }), foe2 = at(420 + s * 12, g);
    picks.add(SE.ai.planShot(me, foe2, (s % 13) - 6, g, 960, 600, 'normal', null, r).weaponId);
}
check('AI has a use for many weapons (' + [...picks].join(' ') + ')', picks.size >= 6);

// --- the rules that can be set ---
const under_ = (rules, f) => { SE.rules.set(rules); try { return f(); } finally { SE.rules.set({}); } };
const D = SE.rules.defaults(SE.rules.RULES);
check('rules: nonsense in, defaults out', JSON.stringify(SE.rules.clean(SE.rules.RULES, { gravity: 'x', land: 7, hp: null, walls: 'moat' })) === JSON.stringify(D) &&
    JSON.stringify(SE.rules.clean(SE.rules.RULES, null)) === JSON.stringify(D));
check('rules: numbers are held to their range and step', (() => {
    const c = SE.rules.clean(SE.rules.RULES, { gravity: 99, hp: 110, seaLevel: '40' });
    return c.gravity === 2.5 && c.hp === 100 && c.seaLevel === 40;
})());
check('rules: every war is made of valid settings', SE.rules.WARS.every(w =>
    Object.keys(w.rules).every(k => SE.rules.clean(SE.rules.RULES, w.rules)[k] === w.rules[k]) &&
    Object.keys(w.look).every(k => SE.rules.clean(SE.rules.LOOKS, w.look)[k] === w.look[k])));
{
    let ok = true;
    for (let s = 1; s <= 200; s++) {
        const { rules, look } = SE.rules.surprise(SE.mulberry32(s));
        const l = SE.rules.clean(SE.rules.LOOKS, look);
        const back = SE.rules.fromQuery('#' + SE.rules.toQuery(rules, l)) || { rules: {}, look: {} };
        if (JSON.stringify(SE.rules.clean(SE.rules.RULES, back.rules)) !== JSON.stringify(rules)) ok = false;
        if (JSON.stringify(SE.rules.clean(SE.rules.LOOKS, back.look)) !== JSON.stringify(l)) ok = false;
    }
    check('rules: 200 surprises survive the trip through a link', ok);
}
check('an address without settings is not a set of rules', SE.rules.fromQuery('?touch') === null && SE.rules.fromQuery('') === null);

const shotX = (w = 0) => SE.physics.simulateShot(100, 500, 50, 55, w, flat, 960, 600).hitX - 100;
const usual = shotX(), windy = shotX(6);
check('less gravity carries further, more carries less far',
    under_({ gravity: 0.6 }, () => shotX()) > usual * 1.4 && under_({ gravity: 2 }, () => shotX()) < usual * 0.95);
check('in a vacuum the wind does nothing', Math.abs(under_({ air: 0 }, () => shotX(6)) - usual) < 1 && windy > usual + 10);
check('thick air slows a shot down and gives the wind more hold', under_({ air: 3 }, () => shotX()) < usual * 0.9);
const over_ = () => SE.physics.simulateShot(800, 500, 45, 80, 0, flat, 960, 600);
check('open edges lose a shot; the walls send it back; round the world it comes in from the left',
    over_() === null && under_({ walls: 'bounce' }, () => over_().hitX) > 400 && under_({ walls: 'wrap' }, () => over_().hitX) < 700);
check('explosions grow with their rule', (() => {
    const deep = b => under_({ blast: b }, () => { const g = Float64Array.from(firePlain); SE.applyExplosion(480, 400, weaponOf('missile'), g, [], 600); return g[480] - 400; });
    return Math.abs(deep(2) / deep(1) - 2) < 1e-6 && Math.abs(deep(0.5) / deep(1) - 0.5) < 1e-6;
})());
check('fuel sets how far a tank drives', under_({ fuel: 200 }, () => SE.drive.plan(driver, 1, plain, [driver]).steps.length) === 200 &&
    under_({ fuel: 0 }, () => SE.drive.plan(driver, 1, plain, [driver]).steps.length) === 0);
{
    const kinds = SE.rules.RULES.land.pick.map(p => p[0]);
    let ok = true, dry = true, holds = true, kept = true;
    for (const land of kinds) for (let s = 1; s <= 12; s++) for (const extra of [{}, { relief: 1.6, rough: 2 }, { relief: 0.2, rough: 0 }]) {
        const g = SE.terrain.generate(960, 600, SE.mulberry32(s), Object.assign({ land }, extra));
        if (g.length !== 960 || g.some(y => !(y >= 150 && y <= 540))) ok = false;
        const sum = sumOf(g), st = SE.terrain.repose(0.7);
        SE.terrain.settle(g, 0.7);
        if (Math.abs(sumOf(g) - sum) > 0.01) kept = false;
        for (let x = 1; x < 960; x++) if (Math.abs(g[x] - g[x - 1]) > st + 0.3) holds = false;
        g.sea = SE.terrain.sea('water', 100, 600);
        for (const x of [90, 400, 700]) {
            const at_ = SE.terrain.dryLand(g, x, 60);
            if (SE.terrain.peril(g, at_)) dry = false;
        }
    }
    check('every land, rough or smooth, fits the map', ok);
    check('loose ground slides until it holds', holds);
    check('sliding ground is neither made nor lost', kept);
    check('a tank never starts under water', dry);
}
{
    const g = Float64Array.from(firePlain, (y, x) => x > 400 ? 500 : 300);
    g.sea = { kind: 'water', y: 450 };
    check('deep water, acid and lava hurt; dry land does not', SE.terrain.peril(g, 700).why === 'drowning' && !SE.terrain.peril(g, 100) &&
        SE.terrain.peril(Object.assign(Float64Array.from(g), { sea: { kind: 'lava', y: 498 } }), 700) === null &&
        SE.terrain.peril(Object.assign(Float64Array.from(g), { sea: { kind: 'lava', y: 490 } }), 700).why === 'lava');
    const shallow = Object.assign(Float64Array.from(g), { sea: { kind: 'water', y: 492 } });
    check('a tank can stand in shallow water', SE.terrain.peril(shallow, 700) === null);
    const f = SE.fire.start(420, g);
    for (let i = 0; i < 240; i++) SE.fire.step(f, 1 / 240, g, []);
    check('fire goes out under water', f.fuel.slice(410, 600).every(v => v <= 0.01) && f.done === true || f.fuel.slice(410, 600).every(v => v <= 0.01));
}
{
    const count = rules => under_(rules, () => { const a = SE.rules.ammunition(SE.mulberry32(3)); return Object.keys(a).filter(k => a[k] > 0); });
    check('arsenals: all, modern, unreasonable, old, missiles, a lottery of six', count({}).length === 32 && count({ arsenal: 'modern' }).length === 17 &&
        count({ arsenal: 'odd' }).length === 8 && count({ arsenal: 'old' }).length === 9 && count({ arsenal: 'plain' }).length === 3 && count({ arsenal: 'lottery' }).length === 7);
    check('stock: half, triple, endless', under_({ stock: 'few' }, () => SE.rules.ammunition().missile) === 5 && under_({ stock: 'many' }, () => SE.rules.ammunition().missile) === 30 &&
        under_({ stock: 'endless' }, () => SE.rules.ammunition().bigNuke) === Infinity);
    let ok = true;
    for (const mode of ['steady', 'gusty', 'wild', 'swing']) under_({ windMode: mode, windMax: 20 }, () => {
        const r = SE.mulberry32(9);
        let w = SE.rules.nextWind(null, r), was;
        for (let i = 0; i < 200; i++) { was = w; w = SE.rules.nextWind(w, r); if (!(Math.abs(w) <= 20) || (mode === 'swing' && w * was > 0)) ok = false; }
    });
    check('the wind keeps to its limit, and turns when it should', ok);
}

// --- AI tempers ---
const [weakNear, strongFar] = [Object.assign(at(300, firePlain), { hp: 20 }), at(800, firePlain)];
const angry = Object.assign(at(100, firePlain), { grudge: strongFar });
check('an AI goes for the nearest, the strongest or the one that hurt it',
    SE.ai.pickTarget(angry, [weakNear, strongFar], 'balanced', yes) === weakNear && SE.ai.pickTarget(angry, [weakNear, strongFar], 'kingslayer', yes) === strongFar &&
    SE.ai.pickTarget(angry, [weakNear, strongFar], 'spiteful', yes) === strongFar);
check('a reckless AI does not take cover', SE.ai.planMove(Object.assign(aiTank(200, firePlain, { threatX: 215 }), { style: 'reckless' }), foe, 2, 0, firePlain, 960, 600, [hunted, foe], 'normal', yes) === null);

// --- the unreasonable weapons ---
const hit1 = at(480, firePlain), near1 = at(560, firePlain);
const pw = worldOf(firePlain, [hit1, near1]);
const pr = runHazard('piano', 480, pw);
check('a piano falls on the mark and on nobody else', lost(hit1) > 80 && lost(near1) === 0 && pr.events.some(e => e.type === 'crash') && pw.hm[480] > 410);
let roo = shoot('kangaroo', 45, 40, firePlain, pair(900));
check('a kangaroo hops on after it goes off, and goes off at every hop',
    roo.notes.filter(n => n.type === 'blast').length === 4 && roo.ends.some(e => e.type === 'explode') &&
    roo.notes.filter(n => n.type === 'blast').every((n, i, a) => !i || n.x > a[i - 1].x + 10));
let duck = shoot('duck', 45, 45, firePlain, pair(420));
check('a rubber duck bounces along, squeaks and bursts', duck.notes.filter(n => n.type === 'squeak').length === 7 && duck.ends.some(e => e.type === 'explode') && duck.t < 10);
const duckHits = Math.max(...[38, 40, 42, 44, 46, 48, 50].map(p => { const q = pair(420); shoot('duck', 45, p, firePlain, q); return lost(q[1]); }));
check('the duck hurts whoever it lands on', duckHits >= 20);
const wallR = Float64Array.from(firePlain, (y, x) => x >= 250 && x < 345 ? 340 : y), rp = pair(420, wallR);
const rail = shoot('railgun', 1, 60, wallR, rp);
check('a rail gun shoots straight through a hill, which sinks a little', lost(rp[1]) === 45 && rail.hm[300] > 345 && rail.hm[300] < 360 && rail.t < 1);
const mt = worldOf(firePlain, [at(480, firePlain), at(500 + 330, firePlain)]);
const mr = runHazard('meteors', 480, mt);
check('meteors: eleven craters round the mark', mr.events.filter(e => e.type === 'blast').length === 11 && lost(mt.tanks[1]) === 0);
const sa = at(100, firePlain), sb = at(500, tilt), sc = at(800, tilt);
runHazard('swap', 520, worldOf(tilt, [sa, sb, sc]), { owner: sa });
check('swap: the shooter and the nearest tank change places', sa.x === 500 && sb.x === 100 && sc.x === 800 && lost(sa) === 0 && Math.abs(sa.y - (tilt[500] - 6)) < 1e-6);

// everything at once, under strange rules
{
    let ok = true, slow = 0;
    for (let s = 1; s <= 60; s++) {
        const r = SE.mulberry32(s * 7), set = SE.rules.surprise(r).rules;
        under_(set, () => {
            const g = SE.terrain.generate(960, 600, r, set);
            g.sea = SE.terrain.sea(set.sea, set.seaLevel, 600);
            g.strata = SE.terrain.strata(g, 600, r);
            const w = SE.WEAPONS[s % SE.WEAPONS.length];
            const mk = () => [120, 420, 780].map(x => Object.assign(at(x, g), { hp: set.hp }));
            const ts = mk(), t0 = Date.now();
            const a = SE.sim.trial(ts, 0, 20 + r() * 140, 20 + r() * 80, w, set.windMax * (r() * 2 - 1), g, 960, 600);
            slow = Math.max(slow, Date.now() - t0);
            if (a.some(v => !Number.isFinite(v) || v < 0 || v > set.hp)) ok = false;
        });
    }
    check('any weapon under any rules ends in whole numbers (slowest trial ' + slow + ' ms)', ok && slow < 1500);
}
{
    const plan3 = under_({ gravity: 0.4, walls: 'wrap', windMax: 20 }, () => {
        const p = SE.ai.planShot({ x: 100, y: 540, ammo: {} }, { x: 700, y: 540, hp: 100 }, 9, flat, 960, 600, 'hard', null, zeroNoise);
        return SE.physics.simulateShot(100, 530, p.angle, p.power, 9, flat, 960, 600);
    });
    check('the AI still hits under other rules', plan3 && Math.abs(plan3.hitX - 700) < 25);
}

// --- the look ---
require('./js/paint-themes.js');
require('./js/paint-props.js');
{
    const T = SE.paintThemes, L = SE.rules.LOOKS, names = k => L[k].pick.map(p => p[0]).filter(n => n !== 'random');
    check('every sky, weather and ground of the list can be painted', names('sky').every(n => T.SKIES[n] && T.START[n] !== undefined) &&
        names('weather').every(n => T.WEATHERS[n]) && names('ground').every(n => T.GROUNDS[n] && T.BURNS[n] !== undefined && SE.paintProps.STANDS[n].length > 5));
    check('drawn and opening places exist', T.TRIOS.concat(T.MORE, T.FIRST).every(t => T.SKIES[t[0]] && T.WEATHERS[t[1]] && T.GROUNDS[t[2]]));
    const paged = SE.rules.LOOK_PAGES.flatMap(p => p.keys);
    check('every look control is on exactly one page', paged.length === new Set(paged).size && paged.length === Object.keys(L).length && paged.every(k => L[k]));
    check('the ready-made wars name only what exists', SE.rules.WARS.every(w =>
        Object.keys(w.look).every(k => SE.rules.clean(L, w.look)[k] === w.look[k]) && Object.keys(w.rules).every(k => SE.rules.clean(SE.rules.RULES, w.rules)[k] === w.rules[k])));
    const all = Object.assign({}, SE.rules.defaults(L), { sky: 'eclipse', film: 'comic', faces: 'teeth', tankSize: 1.9, replaySpeed: 0.2, wrecks: false });
    const back = SE.rules.fromQuery('#' + SE.rules.toQuery(SE.rules.defaults(SE.rules.RULES), all));
    check('the look travels in a link', ['sky', 'film', 'faces', 'tankSize', 'replaySpeed', 'wrecks'].every(k => SE.rules.clean(L, back.look)[k] === all[k]));
    let smooth = true, last = T.skyAt(0);
    for (let h = 0.002; h <= 2; h += 0.002) {
        const s = T.skyAt(h);
        ['zen', 'hor', 'amb', 'haze'].forEach(k => s[k].forEach((v, i) => { if (!(v >= 0) || Math.abs(v - last[k][i]) > 0.06) smooth = false; }));
        last = s;
    }
    check('a day passes without a jump in its colours', smooth && T.skyAt(0.25).amb[1] > T.skyAt(0.75).amb[1]);
}

console.log(failures === 0 ? '\nAll checks passed.' : '\n' + failures + ' check(s) FAILED');
process.exit(failures === 0 ? 0 : 1);
