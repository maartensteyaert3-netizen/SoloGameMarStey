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

  // --- crafted materials ---
  rope:      { name: 'Rope',          stack: 30, color: '#b09a6a', desc: 'Twisted plant fiber.' },
  metal:     { name: 'Metal bar',     stack: 30, color: '#a8b0b8', desc: 'Smelted scrap.' },
  plank:     { name: 'Plank',         stack: 40, color: '#a07a4a', desc: 'Sawn wood for sturdier builds.' },

  // --- food & healing ---
  berries:   { name: 'Berries',       stack: 30, color: '#a03040', food: 6,  desc: 'Eat for +6 health.' },
  mushroom:  { name: 'Mushroom',      stack: 30, color: '#b89a7a', food: 3,  desc: 'Better cooked.' },
  grilled_mushroom: { name: 'Grilled mushroom', stack: 20, color: '#8a5a30', food: 20, desc: 'Eat for +20 health.' },
  stew:      { name: 'Forest stew',   stack: 10, color: '#7a4a2a', food: 45, desc: 'Eat for +45 health.' },
  canned_food:{ name: 'Canned food',  stack: 10, color: '#9aa0a8', food: 30, desc: 'Eat for +30 health.' },
  bandage:   { name: 'Bandage',       stack: 10, color: '#e8e0d0', heal: 40, desc: 'Use for +40 health.' },
  berry_seeds:{ name: 'Berry seeds',  stack: 30, color: '#5a3a2a', desc: 'Plant in a garden bed at home.' },

  // --- tools (durability is generous) ---
  stone_axe:  { name: 'Stone axe',    stack: 1, color: '#8c8a84', tool: 'axe',  power: 2, weapon: 9,  durability: 500,  desc: 'Chops trees twice as fast.' },
  stone_pick: { name: 'Stone pickaxe',stack: 1, color: '#8c8a84', tool: 'pick', power: 2, weapon: 9,  durability: 500,  desc: 'Mines rocks and wrecks twice as fast.' },
  metal_axe:  { name: 'Metal axe',    stack: 1, color: '#a8b0b8', tool: 'axe',  power: 4, weapon: 16, durability: 1500, desc: 'Chops trees four times as fast.' },
  metal_pick: { name: 'Metal pickaxe',stack: 1, color: '#a8b0b8', tool: 'pick', power: 4, weapon: 16, durability: 1500, desc: 'Mines four times as fast.' },

  // --- weapons ---
  club:        { name: 'Wooden club',  stack: 1, color: '#8a6a44', weapon: 14, durability: 600,  desc: 'A solid bat of wood.' },
  spiked_club: { name: 'Spiked club',  stack: 1, color: '#7a6a5a', weapon: 22, durability: 900,  desc: 'Nails make everything better.' },
  machete:     { name: 'Machete',      stack: 1, color: '#c0c8d0', weapon: 32, durability: 1400, desc: 'Sharp, light, deadly.' },
  shock_baton: { name: 'Shock baton',  stack: 1, color: '#3cc8c8', weapon: 45, durability: 2000, desc: 'Salvaged tech. Crackles with power.' },
};

// Damage with bare hands
export const HAND = { power: 1, weapon: 5 };
