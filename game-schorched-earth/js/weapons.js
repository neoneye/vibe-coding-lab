// Weapon definitions. `ammo` is the per-round allotment per tank.
// type: 'missile' explodes on impact, 'dirt' adds a mound, 'roller' rolls
// downhill before exploding, 'mirv' splits into 5 warheads at apex,
// 'fire' spills burning fuel that runs downhill (fire.js) and digs no crater,
// 'mole' drills through the ground towards a tank, 'hazard' starts one of the
// hazards of hazards.js and elements.js. `price` is what the AI thinks a shot of it is worth.
window.SE = window.SE || {};

window.SE.WEAPONS = [
    { id: 'babyMissile', name: 'Baby Missile', radius: 22, maxDamage: 26,  ammo: Infinity, type: 'missile', price: 0 },
    { id: 'missile',     name: 'Missile',      radius: 38, maxDamage: 46,  ammo: 10,       type: 'missile', price: 3 },
    { id: 'bigNuke',     name: 'Big Nuke',     radius: 75, maxDamage: 100, ammo: 2,        type: 'missile', price: 40 },
    { id: 'dirtBomb',    name: 'Dirt Bomb',    radius: 55, maxDamage: 0,   ammo: 3,        type: 'dirt',    price: 0 },
    { id: 'roller',      name: 'Roller',       radius: 42, maxDamage: 55,  ammo: 5,        type: 'roller',  price: 6 },
    { id: 'mirv',        name: 'MIRV',         radius: 30, maxDamage: 36,  ammo: 2,        type: 'mirv',    price: 10 },
    { id: 'fireBomb',    name: 'Fire Bomb',    radius: 46, maxDamage: 25,  ammo: 3,        type: 'fire',    price: 30 },
    { id: 'mole',        name: 'Mole',         radius: 50, maxDamage: 70,  ammo: 3,        type: 'mole',    price: 8 },
    { id: 'storm',       name: 'Storm',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 6, hazard: 'storm' },
    { id: 'quake',       name: 'Quake',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 4, hazard: 'quake' },
    { id: 'twister',     name: 'Twister',      radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 20, hazard: 'twister' },
    { id: 'blackHole',   name: 'Black Hole',   radius: 16, maxDamage: 0,   ammo: 1,        type: 'hazard',  price: 26, hazard: 'hole' },
    { id: 'frost',       name: 'Frost',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 4,  hazard: 'frost' },
    { id: 'flood',       name: 'Flood',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 20, hazard: 'flood' },
    { id: 'volcano',     name: 'Volcano',      radius: 16, maxDamage: 0,   ammo: 1,        type: 'hazard',  price: 18, hazard: 'volcano' },
    { id: 'swarm',       name: 'Swarm',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 24, hazard: 'swarm' },
    { id: 'sunbeam',     name: 'Sunbeam',      radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 14, hazard: 'beam' },
    // the unreasonable ones, see oddities.js
    { id: 'tsar',        name: 'Tsar',         radius: 125, maxDamage: 150, ammo: 1,       type: 'missile', price: 70, odd: true },
    { id: 'piano',       name: 'Piano',        radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 14, hazard: 'piano', odd: true },
    { id: 'kangaroo',    name: 'Kangaroo',     radius: 34, maxDamage: 40,  ammo: 3,        type: 'hopper',  price: 9,  odd: true },
    { id: 'duck',        name: 'Rubber Duck',  radius: 40, maxDamage: 30,  ammo: 2,        type: 'duck',    price: 9,  odd: true, flight: { w: 1.6 } },
    { id: 'railgun',     name: 'Rail Gun',     radius: 10, maxDamage: 45,  ammo: 3,        type: 'rail',    price: 9,  odd: true, flight: { speed: 5, g: 0, w: 0 } },
    { id: 'meteors',     name: 'Meteors',      radius: 16, maxDamage: 0,   ammo: 1,        type: 'hazard',  price: 20, hazard: 'meteors', odd: true },
    { id: 'swap',        name: 'Swap Places',  radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 5,  hazard: 'swap', odd: true },
    // the old ones; their shots are in arsenal.js, their machines in machines.js
    { id: 'cannonball',  name: 'Cannonball',   radius: 8,  maxDamage: 50,  ammo: 8,        type: 'ball',    price: 4,  old: 'cannon',   flight: { speed: 1.15, w: 0.3 } },
    { id: 'grapeshot',   name: 'Grapeshot',    radius: 4,  maxDamage: 6,   ammo: 4,        type: 'pellet',  price: 7,  old: 'cannon',   flight: { speed: 1.2, w: 0.5 }, volley: { count: 16, spread: 6, speed: 0.1, time: 0.02 } },
    { id: 'catapult',    name: 'Catapult',     radius: 11, maxDamage: 46,  ammo: 5,        type: 'boulder', price: 6,  old: 'catapult', flight: { w: 0.4 } },
    { id: 'trebuchet',   name: 'Trebuchet',    radius: 50, maxDamage: 74,  ammo: 2,        type: 'stone',   price: 18, old: 'trebuchet', flight: { speed: 1.12, w: 0.15 } },
    { id: 'ballista',    name: 'Ballista',     radius: 6,  maxDamage: 42,  ammo: 5,        type: 'bolt',    price: 6,  old: 'ballista', flight: { speed: 1.4, g: 0.45, w: 0.15 }, pierce: 48 },
    { id: 'arrows',      name: 'Arrows',       radius: 4,  maxDamage: 5,   ammo: 4,        type: 'arrow',   price: 18,  old: 'bow',      flight: { w: 1.2 }, volley: { count: 24, spread: 2.6, speed: 0.05, time: 0.9 } },
    { id: 'greekFire',   name: 'Greek Fire',   radius: 24, maxDamage: 10,  ammo: 3,        type: 'fire',    price: 12, old: 'catapult', flight: { w: 0.6 }, volume: 380, splash: 62 },
    { id: 'powderKeg',   name: 'Powder Keg',   radius: 56, maxDamage: 76,  ammo: 3,        type: 'keg',     price: 10, old: 'catapult', flight: { w: 0.5 }, fuse: 2.2 }
];
