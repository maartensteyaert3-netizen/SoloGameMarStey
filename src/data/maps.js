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
//   regrow   : (home) seconds before a cut tree / mined rock / picked bush grows back.
//              Counts real time, also while the game is closed. Other maps refill on every visit.

export const MAPS = {
  home: {
    name: 'Homestead', tier: 0, safe: true, regrow: 24 * 60 * 60, size: [52, 44], ground: 'grass', seed: 11,
    desc: 'Your base. Safe. Build, craft and store your loot here.',
    buildArea: { x: 7, y: 6, w: 28, h: 22 }, // grew from 14x12 at x13,y10: old bases stay inside
    roads: 0, houses: [],
    scatter: [ { node: 'tree', count: 50 }, { node: 'rock', count: 18 }, { node: 'bush', count: 16 }, { node: 'shrub', count: 18 }, { node: 'mushrooms', count: 8 }, { node: 'pine', count: 12 } ],
    enemies: [],
  },
  woods: {
    name: 'Pine Hollow', tier: 1, size: [60, 60], ground: 'grass', seed: 2024,
    desc: 'Quiet forest with an old cabin. Wood, stone, iron ore, food and wild boars. A few shamblers.',
    roads: 0,
    houses: [ { count: 2, w: [5, 7], h: [4, 6], style: 'cabin' } ],
    scatter: [ { node: 'tree', count: 90 }, { node: 'deadtree', count: 10 }, { node: 'rock', count: 35 }, { node: 'bush', count: 30 },
               { node: 'shrub', count: 30 }, { node: 'mushrooms', count: 28 }, { node: 'crate', count: 5 }, { node: 'ore', count: 16 },
               { node: 'hardwood', count: 14 }, { node: 'coal', count: 10 }, { node: 'pine', count: 16 } ],
    enemies: [ { type: 'zombie', count: 9 }, { type: 'boar', count: 5 } ],
    respawn: 60,
  },
  street: {
    name: 'Ashgrove Street', tier: 2, size: [70, 56], ground: 'city', seed: 777,
    desc: 'A ruined town street. Scrap, cloth, cogs and a crashed drone. Dangerous.',
    roads: 2,
    houses: [ { count: 5, w: [6, 9], h: [5, 7], style: 'concrete' }, { count: 3, w: [5, 7], h: [5, 6], style: 'brick' } ],
    scatter: [ { node: 'car', count: 16 }, { node: 'barrel', count: 14 }, { node: 'crate', count: 14 }, { node: 'drone', count: 2 },
               { node: 'rock', count: 12 }, { node: 'deadtree', count: 14 }, { node: 'shrub', count: 20 }, { node: 'tree', count: 10 }, { node: 'coal', count: 4 } ],
    enemies: [ { type: 'zombie', count: 14 }, { type: 'runner', count: 5 }, { type: 'brute', count: 1 } ],
    respawn: 45,
  },
  railyard: {
    name: 'Rail Yard', tier: 3, size: [72, 60], ground: 'dry', seed: 4417,
    desc: 'An overgrown freight yard. Ironwood, titanium rock, coal and freight containers. Armored zombies.',
    roads: 0, rails: 3,
    houses: [ { count: 3, w: [7, 10], h: [5, 7], style: 'concrete' }, { count: 2, w: [5, 7], h: [5, 6], style: 'brick' } ],
    scatter: [ { node: 'container', count: 14 }, { node: 'ironwood', count: 16 }, { node: 'titanium', count: 16 }, { node: 'coal', count: 10 },
               { node: 'pine', count: 14 }, { node: 'hardwood', count: 6 }, { node: 'barrel', count: 14 }, { node: 'car', count: 6 }, { node: 'crate', count: 8 },
               { node: 'rock', count: 14 }, { node: 'deadtree', count: 16 }, { node: 'shrub', count: 18 }, { node: 'mushrooms', count: 8 } ],
    enemies: [ { type: 'zombie', count: 10 }, { type: 'runner', count: 6 }, { type: 'brute', count: 3 }, { type: 'armored', count: 7 } ],
    respawn: 45,
  },
};

export const MAP_ORDER = ['home', 'woods', 'street', 'railyard'];
