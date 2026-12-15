// RECIPES
// station: null = craft anywhere (by hand). Otherwise the id of a building
// from buildings.js that you must have built at home (and be at home to start).
// time is in real seconds.
// Station names shown in menus:
export const STATIONS = { hand: 'By hand', workbench: 'Workbench', workbench2: 'Workbench II', campfire: 'Campfire', furnace: 'Furnace', blast: 'Blast furnace',
  kiln: 'Charcoal kiln', sawmill: 'Sawmill', loom: 'Loom', loom2: 'Loom II', tanning: 'Tanning rack', tailor: 'Tailor table', anvil: 'Anvil' };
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
  // firearms and ammo
  { out: 'gunpowder',   count: 3, needs: { coal: 1, sulfur: 1 },                   time: 20,  station: 'workbench' },
  { out: 'pistol',      count: 1, needs: { metal: 6, plank: 2, parts: 1, rope: 1 }, time: 300, station: 'workbench' },
  { out: 'pistol_ammo', count: 10, needs: { metal: 1, gunpowder: 2 },              time: 30,  station: 'workbench' },
  { out: 'shock_baton', count: 1, needs: { metal: 4, parts: 6, cloth: 2 },         time: 300, station: 'workbench' },
  // workbench, tier 2
  { out: 'steel_axe',     count: 1,  needs: { steel: 3, beam: 2, tanned_leather: 1 }, time: 240, station: 'workbench' },
  { out: 'steel_pick',    count: 1,  needs: { steel: 4, beam: 2, tanned_leather: 1 }, time: 240, station: 'workbench' },
  { out: 'steel_cleaver', count: 1,  needs: { steel: 4, beam: 1, tanned_leather: 1 }, time: 240, station: 'workbench' },
  { out: 'crossbow',      count: 1,  needs: { beam: 3, steel: 2, rope: 3 },           time: 180, station: 'workbench' },
  { out: 'shotgun',       count: 1,  needs: { steel: 5, beam: 3, parts: 2 },           time: 480, station: 'workbench' },
  { out: 'shells',        count: 6,  needs: { scrap: 2, gunpowder: 2, cloth: 1 },      time: 30,  station: 'workbench' },
  { out: 'bolt',          count: 10, needs: { beam: 1, steel: 1 },                    time: 30,  station: 'workbench' },

  // workbench II (upgrade the workbench), tier 3
  { out: 'alloy_axe',   count: 1, needs: { alloy: 3, laminate: 2, weave: 1 }, time: 480, station: 'workbench2' },
  { out: 'alloy_pick',  count: 1, needs: { alloy: 4, laminate: 2, weave: 1 }, time: 480, station: 'workbench2' },
  { out: 'rifle',       count: 1, needs: { alloy: 4, laminate: 2, steel: 2, parts: 3 }, time: 600, station: 'workbench2' },
  { out: 'rifle_ammo',  count: 8, needs: { steel: 1, gunpowder: 3 },                time: 40,  station: 'workbench2' },
  { out: 'alloy_sabre', count: 1, needs: { alloy: 5, laminate: 1, weave: 1 }, time: 480, station: 'workbench2' },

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

  // blast furnace (upgrade the furnace)
  { out: 'steel', count: 1, needs: { metal: 2, coal: 2 },                  time: 60,  station: 'blast' },
  { out: 'alloy', count: 1, needs: { steel: 1, titanium_ore: 3, coal: 2 }, time: 120, station: 'blast' },

  // charcoal kiln
  { out: 'coal', count: 2, needs: { wood: 5 }, time: 40, station: 'kiln' },

  // sawmill
  { out: 'plank',    count: 3, needs: { wood: 2 },               time: 6,  station: 'sawmill' },
  { out: 'beam',     count: 1, needs: { hardwood: 3 },           time: 20, station: 'sawmill' },
  { out: 'laminate', count: 1, needs: { ironwood: 2, resin: 2 }, time: 60, station: 'sawmill' },

  // loom
  { out: 'cloth', count: 1, needs: { fiber: 6 },               time: 30, station: 'loom' },
  { out: 'weave', count: 1, needs: { synth_fiber: 4, rope: 1 }, time: 90, station: 'loom2' },

  // tanning rack
  { out: 'tanned_leather', count: 1, needs: { leather: 2, bark: 2, water: 1 }, time: 90, station: 'tanning' },

  // tailor table
  { out: 'padded_jacket', count: 1, needs: { cloth: 6, rope: 2 },             time: 60,  station: 'tailor' },
  { out: 'leather_boots', count: 1, needs: { leather: 3, cloth: 1, rope: 1 }, time: 60,  station: 'tailor' },
  { out: 'leather_cap',    count: 1, needs: { tanned_leather: 2, cloth: 1 },          time: 120, station: 'tailor' },
  { out: 'leather_jacket', count: 1, needs: { tanned_leather: 4, cloth: 2, rope: 2 }, time: 180, station: 'tailor' },
  { out: 'tanned_boots',   count: 1, needs: { tanned_leather: 3, rope: 1 },           time: 150, station: 'tailor' },
  { out: 'leather_pack',   count: 1, needs: { tanned_leather: 6, rope: 4, beam: 1 },  time: 300, station: 'tailor' },
  { out: 'tactical_boots', count: 1, needs: { weave: 3, tanned_leather: 2, alloy: 1 }, time: 300, station: 'tailor' },
  { out: 'tactical_pack',  count: 1, needs: { weave: 6, tanned_leather: 4, alloy: 2 }, time: 600, station: 'tailor' },

  // anvil
  { out: 'scrap_helmet', count: 1, needs: { scrap: 6, metal: 1, cloth: 1 },      time: 90,  station: 'anvil' },
  { out: 'scrap_vest',   count: 1, needs: { scrap: 10, metal: 2, leather: 2 },   time: 150, station: 'anvil' },
  { out: 'plated_vest',     count: 1, needs: { steel: 4, tanned_leather: 3, scrap: 6 }, time: 240, station: 'anvil' },
  { out: 'tactical_helmet', count: 1, needs: { alloy: 3, weave: 2 },                    time: 360, station: 'anvil' },
  { out: 'tactical_vest',   count: 1, needs: { alloy: 5, weave: 4, tanned_leather: 2 }, time: 480, station: 'anvil' },
  { out: 'tech_visor',   count: 1, needs: { metal: 2, parts: 4, power_cell: 1 }, time: 240, station: 'anvil' },
];
