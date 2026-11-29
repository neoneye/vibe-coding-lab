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
    { id: 'sunbeam',     name: 'Sunbeam',      radius: 16, maxDamage: 0,   ammo: 2,        type: 'hazard',  price: 14, hazard: 'beam' }
];
