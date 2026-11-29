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
require('./js/fire.js');
require('./js/firegl.js'); // must load without a DOM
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
check('7 weapons, baby missile unlimited',
    SE.WEAPONS.length === 7 && SE.WEAPONS[0].ammo === Infinity);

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

console.log(failures === 0 ? '\nAll checks passed.' : '\n' + failures + ' check(s) FAILED');
process.exit(failures === 0 ? 0 : 1);
