// ITEMS
// Every item in the game. To add a new item, copy an entry and change it.
//
//   name     : shown in the menus
//   stack    : how many fit in one bag slot
//   color    : used for the fallback icon if no custom icon is drawn in art.js
//   food     : (optional) health restored when eaten
//   heal     : (optional) same as food, for medical items
//   tool     : (optional) 'axe' (trees) or 'pick' (rocks, wrecks); power = damage to that node type
//   weapon   : (optional) damage dealt to enemies
//   durability: (optional) number of uses before it breaks. Kept LONG on purpose.
//   armor    : (optional) { slot: 'head' | 'body' | 'feet', reduce: 0.1 } = takes 10% less damage
//   ranged   : (optional) { dmg, range, rate (seconds between shots), ammo: item id, speed, proj: texture }
//              Goes in the ranged slot; the Shoot button aims at the nearest enemy automatically.
//              Firearms later: same thing with ammo: 'bullets', a faster speed and their own projectile.
//
// 'cogs' is the free currency used to rush timers. It is not a bag item;
// it goes straight into your wallet and you never lose it.

export const ITEMS = {
  // --- basic resources ---
  wood:      { name: 'Wood',          stack: 50, color: '#8a6a44', desc: 'Chopped from trees.' },
  stone:     { name: 'Stone',         stack: 50, color: '#8c8a84', desc: 'Mined from rocks.' },
  fiber:     { name: 'Plant fiber',   stack: 50, color: '#7c9a4a', desc: 'Pulled from bushes.' },
  scrap:     { name: 'Scrap metal',   stack: 50, color: '#8a5a3a', desc: 'Salvaged from wrecks.' },
  cloth:     { name: 'Cloth',         stack: 40, color: '#9a8f78', desc: 'Found in crates and on zombies.' },
  parts:     { name: 'Circuit parts', stack: 30, color: '#3cc8c8', desc: 'From crashed machines. High-tech stuff.' },
  iron_ore:  { name: 'Iron ore',      stack: 50, color: '#8a6a5a', desc: 'Mined from ore rocks in Pine Hollow. Smelt into metal bars.' },
  leather:   { name: 'Leather',       stack: 40, color: '#8a5a3a', desc: 'From wild boars.' },
  herbs:     { name: 'Herbs',         stack: 40, color: '#6a9a5a', desc: 'Found in shrubs. Brew into tea.' },
  water:     { name: 'Water',         stack: 20, color: '#5a8ab8', desc: 'Collected by the rain collector at home.' },
  power_cell:{ name: 'Power cell',    stack: 10, color: '#44e0e0', desc: 'Stored energy for tech gear.' },
  arrow:     { name: 'Arrow',         stack: 60, color: '#b09a6a', desc: 'Ammo for the bow.' },

  // --- crafted materials ---
  rope:      { name: 'Rope',          stack: 30, color: '#b09a6a', desc: 'Twisted plant fiber.' },
  metal:     { name: 'Metal bar',     stack: 30, color: '#a8b0b8', desc: 'Smelted scrap.' },
  plank:     { name: 'Plank',         stack: 40, color: '#a07a4a', desc: 'Sawn wood for sturdier builds.' },

  // --- food & healing ---
  berries:   { name: 'Berries',       stack: 30, color: '#a03040', food: 6,  desc: 'Eat for +6 health.' },
  mushroom:  { name: 'Mushroom',      stack: 30, color: '#b89a7a', food: 3,  desc: 'Better cooked.' },
  grilled_mushroom: { name: 'Grilled mushroom', stack: 20, color: '#8a5a30', food: 20, desc: 'Eat for +20 health.' },
  stew:      { name: 'Forest stew',   stack: 10, color: '#7a4a2a', food: 45, desc: 'Eat for +45 health.' },
  raw_meat:  { name: 'Raw meat',      stack: 20, color: '#b04a4a', food: 2,  desc: 'Cook it at the campfire.' },
  grilled_meat: { name: 'Grilled meat', stack: 20, color: '#7a3a1a', food: 25, desc: 'Eat for +25 health.' },
  meat_stew: { name: 'Meat stew',     stack: 10, color: '#6a3a1a', food: 60, desc: 'Eat for +60 health.' },
  berry_jam: { name: 'Berry jam',     stack: 10, color: '#a02a4a', food: 35, desc: 'Eat for +35 health.' },
  herbal_tea:{ name: 'Herbal tea',    stack: 10, color: '#7a9a4a', food: 20, desc: 'Drink for +20 health.' },
  canned_food:{ name: 'Canned food',  stack: 10, color: '#9aa0a8', food: 30, desc: 'Eat for +30 health.' },
  bandage:   { name: 'Bandage',       stack: 10, color: '#e8e0d0', heal: 40, desc: 'Use for +40 health.' },
  berry_seeds:{ name: 'Berry seeds',  stack: 30, color: '#5a3a2a', desc: 'Plant in a garden bed at home.' },

  // --- tools (durability is generous) ---
  stone_axe:  { name: 'Stone axe',    stack: 1, color: '#8c8a84', tool: 'axe',  power: 2, weapon: 9,  durability: 500,  desc: 'Chops trees twice as fast.' },
  stone_pick: { name: 'Stone pickaxe',stack: 1, color: '#8c8a84', tool: 'pick', power: 2, weapon: 9,  durability: 500,  desc: 'Mines rocks and wrecks twice as fast.' },
  metal_axe:  { name: 'Metal axe',    stack: 1, color: '#a8b0b8', tool: 'axe',  power: 4, weapon: 16, durability: 1500, desc: 'Chops trees four times as fast.' },
  metal_pick: { name: 'Metal pickaxe',stack: 1, color: '#a8b0b8', tool: 'pick', power: 4, weapon: 16, durability: 1500, desc: 'Mines four times as fast.' },

  crowbar:    { name: 'Crowbar',      stack: 1, color: '#a03a2a', tool: 'pick', power: 3, weapon: 24, durability: 1200, desc: 'Pries wrecks apart and cracks skulls.' },

  // --- weapons ---
  spear:       { name: 'Spear',        stack: 1, color: '#8a6a44', weapon: 18, durability: 700,  desc: 'Longer reach than a club... in spirit.' },
  bow:         { name: 'Bow',          stack: 1, color: '#8a6a44', durability: 800, ranged: { dmg: 16, range: 430, rate: 0.8, ammo: 'arrow', speed: 700, proj: 'proj_arrow' },
                 desc: 'Equip it, then use the Shoot button. Aims at the nearest enemy. Uses arrows.' },
  club:        { name: 'Wooden club',  stack: 1, color: '#8a6a44', weapon: 14, durability: 600,  desc: 'A solid bat of wood.' },
  spiked_club: { name: 'Spiked club',  stack: 1, color: '#7a6a5a', weapon: 22, durability: 900,  desc: 'Nails make everything better.' },
  machete:     { name: 'Machete',      stack: 1, color: '#c0c8d0', weapon: 32, durability: 1400, desc: 'Sharp, light, deadly.' },
  shock_baton: { name: 'Shock baton',  stack: 1, color: '#3cc8c8', weapon: 45, durability: 2000, desc: 'Salvaged tech. Crackles with power.' },

  // --- armor (equip from the backpack; drops in your death bag like everything else) ---
  cloth_hood:    { name: 'Cloth hood',    stack: 1, color: '#9a8f78', durability: 600,  armor: { slot: 'head', reduce: 0.05 }, desc: '5% less damage.' },
  padded_jacket: { name: 'Padded jacket', stack: 1, color: '#7a7058', durability: 800,  armor: { slot: 'body', reduce: 0.12 }, desc: '12% less damage.' },
  leather_boots: { name: 'Leather boots', stack: 1, color: '#6a4a2a', durability: 900,  armor: { slot: 'feet', reduce: 0.06 }, desc: '6% less damage.' },
  scrap_helmet:  { name: 'Scrap helmet',  stack: 1, color: '#8a8a84', durability: 1200, armor: { slot: 'head', reduce: 0.12 }, desc: '12% less damage.' },
  scrap_vest:    { name: 'Scrap vest',    stack: 1, color: '#7a7a74', durability: 1500, armor: { slot: 'body', reduce: 0.25 }, desc: '25% less damage.' },
  tech_visor:    { name: 'Tech visor',    stack: 1, color: '#44e0e0', durability: 2000, armor: { slot: 'head', reduce: 0.18 }, desc: '18% less damage. Glows a little.' },
};

// Damage with bare hands
export const HAND = { power: 1, weapon: 5 };
