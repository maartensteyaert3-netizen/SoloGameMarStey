// RECIPES
// station: null = craft anywhere (by hand). Otherwise the id of a building
// from buildings.js that you must have built at home (and be at home to start).
// time is in real seconds. Unfinished jobs keep running while the game is closed.

export const RECIPES = [
  // by hand
  { out: 'rope',       count: 1, needs: { fiber: 4 },                     time: 4,   station: null },
  { out: 'club',       count: 1, needs: { wood: 6 },                      time: 10,  station: null },
  { out: 'stone_axe',  count: 1, needs: { wood: 4, stone: 3, rope: 1 },   time: 15,  station: null },
  { out: 'stone_pick', count: 1, needs: { wood: 4, stone: 4, rope: 1 },   time: 15,  station: null },
  { out: 'bandage',    count: 1, needs: { cloth: 2, fiber: 2 },           time: 8,   station: null },

  // workbench
  { out: 'plank',       count: 2, needs: { wood: 3 },                              time: 10,  station: 'workbench' },
  { out: 'spiked_club', count: 1, needs: { wood: 8, scrap: 4, rope: 1 },           time: 45,  station: 'workbench' },
  { out: 'machete',     count: 1, needs: { metal: 3, plank: 2, cloth: 1 },         time: 120, station: 'workbench' },
  { out: 'metal_axe',   count: 1, needs: { metal: 3, plank: 2, rope: 2 },          time: 120, station: 'workbench' },
  { out: 'metal_pick',  count: 1, needs: { metal: 4, plank: 2, rope: 2 },          time: 120, station: 'workbench' },
  { out: 'shock_baton', count: 1, needs: { metal: 4, parts: 6, cloth: 2 },         time: 300, station: 'workbench' },

  // campfire
  { out: 'grilled_mushroom', count: 1, needs: { mushroom: 2, wood: 1 },     time: 12, station: 'campfire' },
  { out: 'stew',             count: 1, needs: { berries: 4, mushroom: 3, wood: 2 }, time: 40, station: 'campfire' },

  // furnace
  { out: 'metal', count: 1, needs: { scrap: 4, wood: 2 },  time: 30, station: 'furnace' },
];
