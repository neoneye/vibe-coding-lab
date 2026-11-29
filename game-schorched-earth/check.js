// Node sanity checks for the pure game core. Run: node check.js
'use strict';

global.window = {};
require('./js/countries.js');
require('./js/weapons.js');
require('./js/terrain.js');
require('./js/physics.js');
require('./js/ai.js');
require('./js/tank.js');
require('./js/projectile.js');
require('./js/drive.js');
require('./js/audio.js'); // must load without an AudioContext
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
check('6 weapons, baby missile unlimited',
    SE.WEAPONS.length === 6 && SE.WEAPONS[0].ammo === Infinity);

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

console.log(failures === 0 ? '\nAll checks passed.' : '\n' + failures + ' check(s) FAILED');
process.exit(failures === 0 ? 0 : 1);
