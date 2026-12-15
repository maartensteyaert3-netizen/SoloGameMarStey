// GATHERABLE THINGS in the world (trees, rocks, wrecks, crates...).
//   hp     : hits needed with bare hands (power 1). Tools with power 2 need half.
//   tool   : which tool speeds it up ('axe' or 'pick'); null = hands are fine
//   handsOk: false = you need the right tool
//   hit    : drops on every hit  [item, min, max, chance(0-1, optional)]
//   done   : extra drops when it breaks
//   solid  : blocks walking; body = [width, height] of the blocker in world units
//   textures: one is picked at random
//   container: true = you open it and pick what you want from 'done' (like a crate)
//   lootPile : true = 'done' drops land in a loot pile you open and pick from (for valuable loot).
//              Without it, everything goes straight into your backpack (normal gathering).
//   minPower : the tool must have at least this power (4 = metal, 6 = steel). Tiered materials use it.
//   drink    : true = you drink from it (it never runs out)
//   'cogs' in a drop list always goes straight to your wallet. Zombie drops are a loot pile.

export const NODES = {
  tree:     { name: 'Tree', textures: ['tree_oak', 'tree_oak2'], hp: 8, tool: 'axe',
              hit: [['wood', 1, 2]], done: [['wood', 2, 3]], solid: true, body: [28, 18] },
  deadtree: { name: 'Dead tree', textures: ['tree_dead'], hp: 5, tool: 'axe',
              hit: [['wood', 1, 1]], done: [['wood', 2, 3]], solid: true, body: [24, 16] },
  rock:     { name: 'Rock', textures: ['rock', 'rock2'], hp: 10, tool: 'pick',
              hit: [['stone', 1, 2]], done: [['stone', 2, 3], ['scrap', 1, 1, 0.15]], solid: true, body: [64, 30] },
  ore:      { name: 'Iron ore rock', textures: ['ore'], hp: 12, tool: 'pick',
              hit: [['iron_ore', 1, 1], ['stone', 0, 1]], done: [['iron_ore', 1, 2]], solid: true, body: [64, 30] },
  bush:     { name: 'Berry bush', textures: ['bush'], hp: 3, tool: null,
              hit: [['fiber', 1, 2], ['berries', 0, 1]], done: [['berries', 1, 3], ['berry_seeds', 1, 1, 0.5]], solid: false },
  shrub:    { name: 'Shrub', textures: ['shrub'], hp: 2, tool: null,
              hit: [['fiber', 1, 2], ['herbs', 1, 1, 0.35]], done: [['fiber', 1, 2]], solid: false },
  mushrooms:{ name: 'Mushrooms', textures: ['mushrooms'], hp: 1, tool: null,
              hit: [], done: [['mushroom', 1, 3]], solid: false },
  crate:    { name: 'Supply crate', textures: ['crate'], hp: 3, tool: null, container: true,
              hit: [], done: [['cloth', 1, 3, 0.8], ['canned_food', 1, 1, 0.35], ['rope', 1, 2, 0.3], ['scrap', 1, 3, 0.4], ['cogs', 2, 6, 0.7], ['bandage', 1, 1, 0.15]], solid: true, body: [56, 34] },
  barrel:   { name: 'Rusty barrel', textures: ['barrel'], hp: 4, tool: 'pick',
              hit: [['scrap', 1, 1]], done: [['scrap', 1, 2], ['cogs', 1, 4, 0.6], ['sulfur', 1, 2, 0.25]], solid: true, body: [38, 24] },
  car:      { name: 'Wrecked car', textures: ['car_blue', 'car_red', 'car_white'], hp: 24, tool: 'pick',
              hit: [['scrap', 1, 2], ['cloth', 1, 1, 0.1]], done: [['scrap', 4, 7], ['cogs', 3, 8], ['parts', 1, 1, 0.2]], solid: true, body: [190, 56] },
  drone:    { name: 'Crashed drone', textures: ['drone'], hp: 20, tool: 'pick', handsOk: false,
              hit: [['scrap', 1, 1], ['parts', 0, 1]], done: [['parts', 2, 4], ['cogs', 5, 12], ['metal', 1, 2, 0.4]], solid: true, body: [110, 40] },
  pine:     { name: 'Pine', textures: ['tree_pine'], hp: 8, tool: 'axe',
              hit: [['wood', 1, 2], ['resin', 1, 1, 0.12]], done: [['wood', 2, 3], ['resin', 1, 2, 0.5]], solid: true, body: [26, 16] },

  // --- tier 2 ---
  hardwood: { name: 'Old oak', textures: ['tree_bigoak'], hp: 16, tool: 'axe', handsOk: false, minPower: 4,
              hit: [['hardwood', 1, 1], ['bark', 1, 1, 0.4]], done: [['hardwood', 2, 3], ['bark', 1, 2]], solid: true, body: [36, 20] },
  coal:     { name: 'Coal seam', textures: ['coal'], hp: 12, tool: 'pick', handsOk: false,
              hit: [['coal', 1, 1], ['stone', 0, 1], ['sulfur', 1, 1, 0.3]], done: [['coal', 1, 3], ['sulfur', 1, 2, 0.6]], solid: true, body: [64, 30] },

  // --- tier 3 ---
  ironwood: { name: 'Ironwood tree', textures: ['tree_ironwood'], hp: 24, tool: 'axe', handsOk: false, minPower: 6,
              hit: [['ironwood', 1, 1], ['resin', 1, 1, 0.2]], done: [['ironwood', 2, 3], ['resin', 1, 2, 0.5]], solid: true, body: [34, 20] },
  titanium: { name: 'Titanium rock cut', textures: ['rock_ti'], hp: 24, tool: 'pick', handsOk: false, minPower: 6,
              hit: [['titanium_ore', 1, 1], ['stone', 0, 1]], done: [['titanium_ore', 1, 3]], solid: true, body: [64, 30] },
  container:{ name: 'Freight container', textures: ['container', 'container2', 'container3'], hp: 3, tool: null, container: true,
              hit: [], done: [['synth_fiber', 2, 4], ['cloth', 1, 3, 0.6], ['scrap', 2, 4, 0.5], ['cogs', 4, 10, 0.8], ['metal', 1, 2, 0.3], ['parts', 1, 1, 0.15], ['canned_food', 1, 2, 0.3]],
              solid: true, body: [170, 52] },

  // --- water and event loot ---
  pond:     { name: 'Pond', textures: ['pond'], hp: 1, tool: null, drink: true, hit: [], done: [], solid: false, tw: 2 },
  mil_crate:{ name: 'Military crate', textures: ['mil_crate'], hp: 3, tool: null, container: true,
              hit: [], done: [['pistol_ammo', 4, 12, 0.5], ['gunpowder', 2, 5, 0.5], ['sulfur', 2, 4, 0.5], ['mre', 1, 2, 0.6], ['bandage', 1, 2, 0.5],
                              ['metal', 1, 3, 0.4], ['steel', 1, 2, 0.25], ['parts', 1, 2, 0.4], ['cogs', 8, 20], ['shells', 2, 6, 0.2], ['pistol', 1, 1, 0.04]],
              solid: true, body: [64, 34] },
  airdrop:  { name: 'Supply drop', textures: ['airdrop'], hp: 3, tool: null, container: true,
              hit: [], done: [['pistol_ammo', 8, 20, 0.6], ['shells', 3, 8, 0.35], ['gunpowder', 3, 8, 0.6], ['mre', 2, 3], ['bandage', 2, 3, 0.7], ['water', 2, 4, 0.7],
                              ['steel', 2, 4, 0.4], ['parts', 2, 4, 0.5], ['power_cell', 1, 1, 0.25], ['cogs', 25, 50], ['pistol', 1, 1, 0.08], ['tech_visor', 1, 1, 0.03]],
              solid: true, body: [70, 36] },
  fuselage: { name: 'Plane wreckage', textures: ['fuselage'], hp: 30, tool: 'pick', handsOk: false,
              hit: [['scrap', 1, 2], ['metal', 0, 1, 0.4]], done: [['metal', 2, 4], ['parts', 1, 3], ['cogs', 6, 14], ['synth_fiber', 1, 2, 0.4]], solid: true, body: [200, 50] },
};
