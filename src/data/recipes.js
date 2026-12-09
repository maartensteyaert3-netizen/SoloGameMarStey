// RECIPES
// station: null = craft anywhere (by hand). Otherwise the id of a building
// from buildings.js that you must have built at home (and be at home to start).
// time is in real seconds.
// Station names shown in menus:
export const STATIONS = { hand: 'By hand', workbench: 'Workbench', campfire: 'Campfire', furnace: 'Furnace', sawmill: 'Sawmill', tailor: 'Tailor table', anvil: 'Anvil' };
// Unfinished jobs keep running while the game is closed.

export const RECIPES = [
  // by hand
  { out: 'rope',       count: 1, needs: { fiber: 4 },                     time: 4,   station: null },
  { out: 'club',       count: 1, needs: { wood: 6 },                      time: 10,  station: null },
  { out: 'stone_axe',  count: 1, needs: { wood: 4, stone: 3, rope: 1 },   time: 15,  station: null },
  { out: 'stone_pick', count: 1, needs: { wood: 4, stone: 4, rope: 1 },   time: 15,  station: null },
  { out: 'bandage',    count: 1, needs: { cloth: 2, fiber: 2 },           time: 8,   station: null },
  { out: 'spear',      count: 1, needs: { wood: 5, stone: 2, rope: 1 },   time: 15,  station: null },
  { out: 'arrow',      count: 5, needs: { wood: 1, stone: 1, fiber: 2 },  time: 8,   station: null },
  { out: 'cloth_hood', count: 1, needs: { cloth: 3, fiber: 2 },           time: 20,  station: null },

  // workbench
  { out: 'plank',       count: 2, needs: { wood: 3 },                              time: 10,  station: 'workbench' },
  { out: 'spiked_club', count: 1, needs: { wood: 8, scrap: 4, rope: 1 },           time: 45,  station: 'workbench' },
  { out: 'machete',     count: 1, needs: { metal: 3, plank: 2, cloth: 1 },         time: 120, station: 'workbench' },
  { out: 'metal_axe',   count: 1, needs: { metal: 3, plank: 2, rope: 2 },          time: 120, station: 'workbench' },
  { out: 'metal_pick',  count: 1, needs: { metal: 4, plank: 2, rope: 2 },          time: 120, station: 'workbench' },
  { out: 'bow',         count: 1, needs: { wood: 4, rope: 2 },                     time: 40,  station: 'workbench' },
  { out: 'crowbar',     count: 1, needs: { metal: 2, scrap: 3 },                   time: 60,  station: 'workbench' },
  { out: 'power_cell',  count: 1, needs: { parts: 3, metal: 1, scrap: 2 },         time: 90,  station: 'workbench' },
  { out: 'shock_baton', count: 1, needs: { metal: 4, parts: 6, cloth: 2 },         time: 300, station: 'workbench' },

  // campfire
  { out: 'grilled_mushroom', count: 1, needs: { mushroom: 2, wood: 1 },     time: 12, station: 'campfire' },
  { out: 'stew',             count: 1, needs: { berries: 4, mushroom: 3, wood: 2 }, time: 40, station: 'campfire' },

  { out: 'grilled_meat',     count: 1, needs: { raw_meat: 1, wood: 1 },   time: 10, station: 'campfire' },
  { out: 'meat_stew',        count: 1, needs: { raw_meat: 2, mushroom: 2, water: 1 }, time: 40, station: 'campfire' },
  { out: 'berry_jam',        count: 1, needs: { berries: 6, water: 1 },   time: 30, station: 'campfire' },
  { out: 'herbal_tea',       count: 1, needs: { herbs: 3, water: 1 },     time: 15, station: 'campfire' },

  // furnace
  { out: 'metal', count: 1, needs: { scrap: 4, wood: 2 },     time: 30, station: 'furnace' },
  { out: 'metal', count: 1, needs: { iron_ore: 3, wood: 1 },  time: 30, station: 'furnace' },

  // sawmill
  { out: 'plank', count: 3, needs: { wood: 2 },               time: 6,  station: 'sawmill' },

  // tailor table
  { out: 'padded_jacket', count: 1, needs: { cloth: 6, rope: 2 },             time: 60,  station: 'tailor' },
  { out: 'leather_boots', count: 1, needs: { leather: 3, cloth: 1, rope: 1 }, time: 60,  station: 'tailor' },

  // anvil
  { out: 'scrap_helmet', count: 1, needs: { scrap: 6, metal: 1, cloth: 1 },      time: 90,  station: 'anvil' },
  { out: 'scrap_vest',   count: 1, needs: { scrap: 10, metal: 2, leather: 2 },   time: 150, station: 'anvil' },
  { out: 'tech_visor',   count: 1, needs: { metal: 2, parts: 4, power_cell: 1 }, time: 240, station: 'anvil' },
];
