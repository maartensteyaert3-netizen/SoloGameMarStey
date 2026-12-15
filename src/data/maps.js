// MAPS
// Each map is generated from a seed, so it looks the same every visit, but
// resources and enemies come back every time you enter it.
//
//   size     : [width, height] in tiles (1 tile = 64 world units)
//   ground   : 'grass' | 'dry' | 'city'
//   safe     : no enemies, you can build here (only 'home')
//   roads    : number of roads crossing the map
//   rails    : number of railway tracks crossing the map (Rail Yard)
//   houses   : ruined houses [{ count, w:[min,max], h:[min,max], style:'concrete'|'brick'|'cabin' }]
//   scatter  : nodes from nodes.js [{ node, count }]
//   enemies  : [{ type (from enemies.js), count }]
//   respawn  : seconds between enemy respawns while you stay on the map
//   pos      : where it sits on the world map (0-1 across, 0-1 down)
//   regrow   : (home) seconds before a cut tree / mined rock / picked bush grows back.
//              Counts real time, also while the game is closed. Other maps refill on every visit.

export const MAPS = {
  home: {
    pos: [0.16, 0.64], name: 'Homestead', tier: 0, safe: true, regrow: 24 * 60 * 60, size: [40, 34], ground: 'grass', seed: 11,
    desc: 'Your base. Safe. Build, craft and store your loot here.',
    buildArea: { x: 13, y: 10, w: 14, h: 12 },
    roads: 0, houses: [],
    scatter: [ { node: 'tree', count: 40 }, { node: 'rock', count: 14 }, { node: 'bush', count: 12 }, { node: 'shrub', count: 14 }, { node: 'mushrooms', count: 6 }, { node: 'pine', count: 8 } ],
    enemies: [],
  },
  woods: {
    pos: [0.36, 0.34], name: 'Pine Hollow', tier: 1, size: [60, 60], ground: 'grass', seed: 2024,
    desc: 'Quiet forest with an old cabin. Wood, stone, iron ore, food and wild boars. A few shamblers.',
    roads: 0,
    houses: [ { count: 2, w: [5, 7], h: [4, 6], style: 'cabin' } ],
    scatter: [ { node: 'tree', count: 90 }, { node: 'deadtree', count: 10 }, { node: 'rock', count: 35 }, { node: 'bush', count: 30 },
               { node: 'shrub', count: 30 }, { node: 'mushrooms', count: 28 }, { node: 'crate', count: 5 }, { node: 'ore', count: 16 },
               { node: 'hardwood', count: 14 }, { node: 'coal', count: 10 }, { node: 'pine', count: 16 }, { node: 'pond', count: 3 } ],
    enemies: [ { type: 'zombie', count: 9 }, { type: 'boar', count: 5 } ],
    respawn: 60,
  },
  street: {
    pos: [0.6, 0.62], name: 'Ashgrove Street', tier: 2, size: [70, 56], ground: 'city', seed: 777,
    desc: 'A ruined town street. Scrap, cloth, cogs and a crashed drone. Dangerous.',
    roads: 2,
    houses: [ { count: 5, w: [6, 9], h: [5, 7], style: 'concrete' }, { count: 3, w: [5, 7], h: [5, 6], style: 'brick' } ],
    scatter: [ { node: 'car', count: 16 }, { node: 'barrel', count: 14 }, { node: 'crate', count: 14 }, { node: 'drone', count: 2 },
               { node: 'rock', count: 12 }, { node: 'deadtree', count: 14 }, { node: 'shrub', count: 20 }, { node: 'tree', count: 10 }, { node: 'coal', count: 4 } ],
    enemies: [ { type: 'zombie', count: 14 }, { type: 'runner', count: 5 }, { type: 'brute', count: 1 } ],
    respawn: 45,
  },
  railyard: {
    pos: [0.84, 0.3], name: 'Rail Yard', tier: 3, size: [72, 60], ground: 'dry', seed: 4417,
    desc: 'An overgrown freight yard. Ironwood, titanium rock, coal and freight containers. Armored zombies.',
    roads: 0, rails: 3,
    houses: [ { count: 3, w: [7, 10], h: [5, 7], style: 'concrete' }, { count: 2, w: [5, 7], h: [5, 6], style: 'brick' } ],
    scatter: [ { node: 'container', count: 14 }, { node: 'ironwood', count: 16 }, { node: 'titanium', count: 16 }, { node: 'coal', count: 10 },
               { node: 'pine', count: 14 }, { node: 'hardwood', count: 6 }, { node: 'barrel', count: 14 }, { node: 'car', count: 6 }, { node: 'crate', count: 8 },
               { node: 'rock', count: 14 }, { node: 'deadtree', count: 16 }, { node: 'shrub', count: 18 }, { node: 'mushrooms', count: 8 }, { node: 'pond', count: 2 } ],
    enemies: [ { type: 'zombie', count: 10 }, { type: 'runner', count: 6 }, { type: 'brute', count: 3 }, { type: 'armored', count: 7 } ],
    respawn: 45,
  },
};

export const MAP_ORDER = ['home', 'woods', 'street', 'railyard'];

// TEMPORARY ZONES
// They pop up on the world map for a few hours with a random layout, then make room for new ones.
// What you take or chop there stays gone until the zone disappears. Same fields as MAPS, plus:
//   hours : [min, max] how long it stays on the map
export const EVENT_ZONES = {
  camp: {
    name: 'Abandoned camp', tier: 1, hours: [2, 4], size: [42, 36], ground: 'grass',
    desc: 'Someone left in a hurry. Supplies, a military crate and a few shamblers.',
    roads: 0, houses: [ { count: 2, w: [4, 5], h: [4, 5], style: 'cabin' } ],
    scatter: [ { node: 'tree', count: 26 }, { node: 'pine', count: 12 }, { node: 'bush', count: 12 }, { node: 'shrub', count: 12 }, { node: 'crate', count: 9 },
               { node: 'mil_crate', count: 2 }, { node: 'mushrooms', count: 8 }, { node: 'barrel', count: 5 }, { node: 'pond', count: 1 } ],
    enemies: [ { type: 'zombie', count: 8 } ],
  },
  farm: {
    name: 'Overgrown farm', tier: 1, hours: [3, 5], size: [48, 40], ground: 'grass',
    desc: 'Wild berry fields, mushrooms and boars. Good for food.',
    roads: 0, houses: [ { count: 1, w: [6, 8], h: [5, 6], style: 'brick' }, { count: 1, w: [4, 6], h: [4, 5], style: 'cabin' } ],
    scatter: [ { node: 'bush', count: 34 }, { node: 'mushrooms', count: 22 }, { node: 'shrub', count: 24 }, { node: 'tree', count: 20 }, { node: 'crate', count: 4 }, { node: 'pond', count: 2 }, { node: 'rock', count: 6 } ],
    enemies: [ { type: 'boar', count: 7 }, { type: 'zombie', count: 5 } ],
  },
  crash: {
    name: 'Crashed cargo plane', tier: 2, hours: [2, 4], size: [52, 44], ground: 'dry',
    desc: 'A cargo plane came down hard. Wreckage full of metal and parts, military crates, and the dead.',
    roads: 0, houses: [],
    scatter: [ { node: 'fuselage', count: 3 }, { node: 'mil_crate', count: 4 }, { node: 'crate', count: 8 }, { node: 'container', count: 2 }, { node: 'barrel', count: 8 },
               { node: 'rock', count: 10 }, { node: 'deadtree', count: 14 }, { node: 'shrub', count: 14 }, { node: 'drone', count: 1 } ],
    enemies: [ { type: 'zombie', count: 10 }, { type: 'runner', count: 4 }, { type: 'brute', count: 1 } ],
  },
  checkpoint: {
    name: 'Overrun checkpoint', tier: 2, hours: [2, 3], size: [58, 44], ground: 'city',
    desc: 'An army roadblock that fell. Cars, barrels and military crates. Many zombies.',
    roads: 1, houses: [ { count: 2, w: [5, 7], h: [4, 6], style: 'concrete' } ],
    scatter: [ { node: 'car', count: 12 }, { node: 'barrel', count: 10 }, { node: 'mil_crate', count: 4 }, { node: 'crate', count: 8 }, { node: 'deadtree', count: 8 }, { node: 'shrub', count: 10 } ],
    enemies: [ { type: 'zombie', count: 12 }, { type: 'runner', count: 5 }, { type: 'brute', count: 2 } ],
  },
  quarry: {
    name: 'Flooded quarry', tier: 3, hours: [2, 4], size: [54, 46], ground: 'dry',
    desc: 'Rich rock: titanium, iron and coal around the water. Armored zombies.',
    roads: 0, rails: 1, houses: [ { count: 1, w: [5, 6], h: [4, 5], style: 'concrete' } ],
    scatter: [ { node: 'titanium', count: 14 }, { node: 'ore', count: 12 }, { node: 'coal', count: 12 }, { node: 'rock', count: 18 }, { node: 'pond', count: 3 },
               { node: 'mil_crate', count: 2 }, { node: 'container', count: 3 }, { node: 'deadtree', count: 10 }, { node: 'pine', count: 8 } ],
    enemies: [ { type: 'zombie', count: 8 }, { type: 'runner', count: 4 }, { type: 'armored', count: 5 }, { type: 'brute', count: 1 } ],
  },
};

// Look up a map by id: a fixed map, or a temporary zone ('ev:<id>') from the save.
export function getMap(id, events) {
  if (MAPS[id]) return MAPS[id];
  const ev = id && id.startsWith('ev:') && (events || []).find(e => 'ev:' + e.id === id);
  if (!ev) return null;
  const t = EVENT_ZONES[ev.kind];
  return { ...t, seed: ev.seed, pos: ev.pos, event: ev, regrow: 1e9 };
}
