// ITEMS
// Every item in the game. To add a new item, copy an entry and change it.
//
//   name     : shown in the menus
//   stack    : how many fit in one bag slot
//   color    : used for the fallback icon if no custom icon is drawn in art.js
//   food     : (optional) health restored when eaten
//   heal     : (optional) same as food, for medical items
//   hunger   : (optional) how much it fills your food bar (0-100)
//   thirst   : (optional) how much it fills your water bar (0-100)
//   tool     : (optional) 'axe' (trees) or 'pick' (rocks, wrecks); power = damage to that node type
//   weapon   : (optional) damage dealt to enemies
//   durability: (optional) number of uses before it breaks. Kept LONG on purpose.
//   armor    : (optional) { slot: 'head' | 'body' | 'feet', reduce: 0.1 } = takes 10% less damage
//   ranged   : (optional) { dmg, range, rate (seconds between shots), ammo: item id, speed, proj: texture }
//              Goes in the ranged slot; the Shoot button aims at the nearest enemy automatically.
//              noise : (optional) firearms are loud: zombies this close (world units) hear it and come for you
//              spread: (optional) shotgun: enemies this close to the target also take half damage
//   bag      : (optional) using it grows your backpack to this many slots (one-time upgrade)
//   tier     : (optional) material tier, shown in menus (1 = basic, 2 = hardwood/steel/tanned, 3 = ironwood/alloy/weave)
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
  water:     { name: 'Water',         stack: 20, color: '#5a8ab8', thirst: 40, desc: 'Drink for +40 water. From the rain collector or the well at home.' },
  sulfur:    { name: 'Sulfur',        stack: 50, color: '#d8c040', desc: 'Yellow crystals from coal seams, barrels and military crates. For gunpowder.' },
  gunpowder: { name: 'Gunpowder',     stack: 60, color: '#3a3a36', desc: 'Charcoal and sulfur, ground fine. Used to make ammo.' },
  power_cell:{ name: 'Power cell',    stack: 10, color: '#44e0e0', desc: 'Stored energy for tech gear.' },
  arrow:     { name: 'Arrow',         stack: 60, color: '#b09a6a', desc: 'Ammo for the bow.' },

  // --- tier 2 raw materials ---
  hardwood:  { name: 'Hardwood',      stack: 50, color: '#6a4a2e', tier: 2, desc: 'From old oaks in Pine Hollow. Needs a metal axe or better.' },
  bark:      { name: 'Oak bark',      stack: 50, color: '#5a4430', tier: 2, desc: 'Peeled off old oaks. Used for tanning leather.' },
  coal:      { name: 'Charcoal',      stack: 50, color: '#2a2a2a', tier: 2, desc: 'Burn wood in the charcoal kiln, or mine coal seams.' },
  // --- tier 3 raw materials ---
  ironwood:  { name: 'Ironwood',      stack: 40, color: '#3a2a22', tier: 3, desc: 'Dense dark wood from the Rail Yard. Needs a steel axe or better.' },
  resin:     { name: 'Pine resin',    stack: 40, color: '#c8902a', tier: 3, desc: 'Sticky sap from pine trees. Glues laminated boards.' },
  titanium_ore: { name: 'Titanium ore', stack: 40, color: '#8a98a8', tier: 3, desc: 'From rock cuts in the Rail Yard. Needs a steel pickaxe or better.' },
  synth_fiber:  { name: 'Synthetic fiber', stack: 40, color: '#4a6a7a', tier: 3, desc: 'Nylon and kevlar scraps from freight containers and armored zombies.' },

  // --- crafted materials ---
  rope:      { name: 'Rope',          stack: 30, color: '#b09a6a', desc: 'Twisted plant fiber.' },
  metal:     { name: 'Metal bar',     stack: 30, color: '#a8b0b8', desc: 'Smelted scrap.' },
  plank:     { name: 'Plank',         stack: 40, color: '#a07a4a', desc: 'Sawn wood for sturdier builds.' },
  beam:      { name: 'Hardwood beam', stack: 30, color: '#6a4a2e', tier: 2, desc: 'Sawn hardwood. Tier 2 building material.' },
  steel:     { name: 'Steel bar',     stack: 30, color: '#7a8a9a', tier: 2, desc: 'Metal bars refined with charcoal in the blast furnace.' },
  tanned_leather: { name: 'Tanned leather', stack: 30, color: '#7a4a28', tier: 2, desc: 'Leather tanned with bark. Tough and supple.' },
  laminate:  { name: 'Laminated board', stack: 30, color: '#4a3226', tier: 3, desc: 'Ironwood glued in layers with resin. Tier 3 building material.' },
  alloy:     { name: 'Alloy plate',   stack: 30, color: '#a8b8c8', tier: 3, desc: 'Steel and titanium. Light and very strong.' },
  weave:     { name: 'Ballistic weave', stack: 30, color: '#3a4a3a', tier: 3, desc: 'Synthetic fiber woven tight on the loom II.' },

  // --- food & healing ---
  berries:   { name: 'Berries',       stack: 30, color: '#a03040', food: 6, hunger: 6, thirst: 4,  desc: 'Eat for +6 health.' },
  mushroom:  { name: 'Mushroom',      stack: 30, color: '#b89a7a', food: 3, hunger: 4,  desc: 'Better cooked.' },
  grilled_mushroom: { name: 'Grilled mushroom', stack: 20, color: '#8a5a30', food: 20, hunger: 18, desc: 'Eat for +20 health.' },
  stew:      { name: 'Forest stew',   stack: 10, color: '#7a4a2a', food: 45, hunger: 40, thirst: 15, desc: 'Eat for +45 health.' },
  raw_meat:  { name: 'Raw meat',      stack: 20, color: '#b04a4a', food: 2, hunger: 6,  desc: 'Cook it at the campfire.' },
  grilled_meat: { name: 'Grilled meat', stack: 20, color: '#7a3a1a', food: 25, hunger: 30, desc: 'Eat for +25 health.' },
  meat_stew: { name: 'Meat stew',     stack: 10, color: '#6a3a1a', food: 60, hunger: 50, thirst: 20, desc: 'Eat for +60 health.' },
  berry_jam: { name: 'Berry jam',     stack: 10, color: '#a02a4a', food: 35, hunger: 25, thirst: 5, desc: 'Eat for +35 health.' },
  herbal_tea:{ name: 'Herbal tea',    stack: 10, color: '#7a9a4a', food: 20, thirst: 35, desc: 'Drink for +20 health.' },
  canned_food:{ name: 'Canned food',  stack: 10, color: '#9aa0a8', food: 30, hunger: 35, thirst: 5, desc: 'Eat for +30 health.' },
  mre:       { name: 'Field ration',  stack: 10, color: '#6a6a3a', food: 20, hunger: 50, thirst: 20, desc: 'Sealed military meal. Fills you right up.' },
  bandage:   { name: 'Bandage',       stack: 10, color: '#e8e0d0', heal: 40, desc: 'Use for +40 health.' },
  berry_seeds:{ name: 'Berry seeds',  stack: 30, color: '#5a3a2a', desc: 'Plant in a garden bed at home.' },

  // --- tools (durability is generous) ---
  stone_axe:  { name: 'Stone axe',    stack: 1, color: '#8c8a84', tool: 'axe',  power: 2, weapon: 9,  durability: 500,  desc: 'Chops trees twice as fast.' },
  stone_pick: { name: 'Stone pickaxe',stack: 1, color: '#8c8a84', tool: 'pick', power: 2, weapon: 9,  durability: 500,  desc: 'Mines rocks and wrecks twice as fast.' },
  metal_axe:  { name: 'Metal axe',    stack: 1, color: '#a8b0b8', tool: 'axe',  power: 4, weapon: 16, durability: 1500, desc: 'Chops trees four times as fast.' },
  metal_pick: { name: 'Metal pickaxe',stack: 1, color: '#a8b0b8', tool: 'pick', power: 4, weapon: 16, durability: 1500, desc: 'Mines four times as fast.' },

  steel_axe:  { name: 'Steel axe',    stack: 1, color: '#7a8a9a', tool: 'axe',  power: 6, weapon: 24, durability: 3000, tier: 2, desc: 'Chops six times as fast. Cuts ironwood.' },
  steel_pick: { name: 'Steel pickaxe',stack: 1, color: '#7a8a9a', tool: 'pick', power: 6, weapon: 24, durability: 3000, tier: 2, desc: 'Mines six times as fast. Breaks titanium rock.' },
  alloy_axe:  { name: 'Alloy axe',    stack: 1, color: '#a8b8c8', tool: 'axe',  power: 8, weapon: 32, durability: 6000, tier: 3, desc: 'Chops eight times as fast.' },
  alloy_pick: { name: 'Alloy pickaxe',stack: 1, color: '#a8b8c8', tool: 'pick', power: 8, weapon: 32, durability: 6000, tier: 3, desc: 'Mines eight times as fast.' },

  crowbar:    { name: 'Crowbar',      stack: 1, color: '#a03a2a', tool: 'pick', power: 3, weapon: 24, durability: 1200, desc: 'Pries wrecks apart and cracks skulls.' },

  // --- weapons ---
  spear:       { name: 'Spear',        stack: 1, color: '#8a6a44', weapon: 18, durability: 700,  desc: 'Longer reach than a club... in spirit.' },
  bow:         { name: 'Bow',          stack: 1, color: '#8a6a44', durability: 800, ranged: { dmg: 16, range: 430, rate: 0.8, ammo: 'arrow', speed: 700, proj: 'proj_arrow' },
                 desc: 'Equip it, then use the Shoot button. Aims at the nearest enemy. Uses arrows.' },
  club:        { name: 'Wooden club',  stack: 1, color: '#8a6a44', weapon: 14, durability: 600,  desc: 'A solid bat of wood.' },
  spiked_club: { name: 'Spiked club',  stack: 1, color: '#7a6a5a', weapon: 22, durability: 900,  desc: 'Nails make everything better.' },
  machete:     { name: 'Machete',      stack: 1, color: '#c0c8d0', weapon: 32, durability: 1400, desc: 'Sharp, light, deadly.' },
  steel_cleaver: { name: 'Steel cleaver', stack: 1, color: '#7a8a9a', weapon: 40, durability: 2500, tier: 2, desc: 'Heavy, sharp and built to last.' },
  alloy_sabre:   { name: 'Alloy sabre',   stack: 1, color: '#a8b8c8', weapon: 58, durability: 5000, tier: 3, desc: 'Light as a feather, cuts like a razor.' },
  crossbow:    { name: 'Crossbow',     stack: 1, color: '#6a4a2e', durability: 2000, tier: 2, ranged: { dmg: 32, range: 500, rate: 1.1, ammo: 'bolt', speed: 900, proj: 'proj_arrow' },
                 desc: 'Equip it, then use the Shoot button. Hits much harder than the bow. Uses bolts.' },
  bolt:        { name: 'Crossbow bolt', stack: 60, color: '#7a8a9a', tier: 2, desc: 'Ammo for the crossbow.' },
  // firearms: loud (zombies nearby hear the shot), ammo crafted at the workbench
  pistol:      { name: 'Pistol',       stack: 1, color: '#3a3e42', durability: 2500, tier: 1, ranged: { dmg: 24, range: 480, rate: 0.45, ammo: 'pistol_ammo', speed: 1700, proj: 'proj_bullet', noise: 650 },
                 desc: 'Equip it, then use the Shoot button. Fast and handy. Loud: nearby zombies come running.' },
  shotgun:     { name: 'Shotgun',      stack: 1, color: '#5a4a3a', durability: 2500, tier: 2, ranged: { dmg: 46, range: 300, rate: 1.0, ammo: 'shells', speed: 1400, proj: 'proj_bullet', noise: 850, spread: 75 },
                 desc: 'Short range, huge damage, and it hits zombies standing close to your target too. Very loud.' },
  rifle:       { name: 'Hunting rifle', stack: 1, color: '#4a3a2a', durability: 5000, tier: 3, ranged: { dmg: 85, range: 700, rate: 1.4, ammo: 'rifle_ammo', speed: 2200, proj: 'proj_bullet', noise: 950 },
                 desc: 'Long range and hits like a truck. Slow to reload. Very loud.' },
  pistol_ammo: { name: 'Pistol rounds', stack: 90, color: '#c8a84a', desc: 'Ammo for the pistol.' },
  shells:      { name: 'Shotgun shells', stack: 60, color: '#a03a2a', tier: 2, desc: 'Ammo for the shotgun.' },
  rifle_ammo:  { name: 'Rifle rounds',  stack: 60, color: '#b09040', tier: 3, desc: 'Ammo for the hunting rifle.' },
  shock_baton: { name: 'Shock baton',  stack: 1, color: '#3cc8c8', weapon: 45, durability: 2000, desc: 'Salvaged tech. Crackles with power.' },

  // --- armor (equip from the backpack; drops in your death bag like everything else) ---
  cloth_hood:    { name: 'Cloth hood',    stack: 1, color: '#9a8f78', durability: 600,  armor: { slot: 'head', reduce: 0.05 }, desc: '5% less damage.' },
  padded_jacket: { name: 'Padded jacket', stack: 1, color: '#7a7058', durability: 800,  armor: { slot: 'body', reduce: 0.12 }, desc: '12% less damage.' },
  leather_boots: { name: 'Leather boots', stack: 1, color: '#6a4a2a', durability: 900,  armor: { slot: 'feet', reduce: 0.06 }, desc: '6% less damage.' },
  scrap_helmet:  { name: 'Scrap helmet',  stack: 1, color: '#8a8a84', durability: 1200, armor: { slot: 'head', reduce: 0.12 }, desc: '12% less damage.' },
  scrap_vest:    { name: 'Scrap vest',    stack: 1, color: '#7a7a74', durability: 1500, armor: { slot: 'body', reduce: 0.25 }, desc: '25% less damage.' },
  leather_cap:   { name: 'Leather cap',   stack: 1, color: '#7a4a28', durability: 2000, tier: 2, armor: { slot: 'head', reduce: 0.10 }, desc: '10% less damage.' },
  leather_jacket:{ name: 'Leather jacket',stack: 1, color: '#7a4a28', durability: 2500, tier: 2, armor: { slot: 'body', reduce: 0.20 }, desc: '20% less damage.' },
  tanned_boots:  { name: 'Tanned boots',  stack: 1, color: '#5a3a20', durability: 2500, tier: 2, armor: { slot: 'feet', reduce: 0.10 }, desc: '10% less damage.' },
  plated_vest:   { name: 'Steel-plated vest', stack: 1, color: '#6a7a8a', durability: 3000, tier: 2, armor: { slot: 'body', reduce: 0.30 }, desc: '30% less damage.' },
  tactical_helmet: { name: 'Tactical helmet', stack: 1, color: '#4a5a4a', durability: 5000, tier: 3, armor: { slot: 'head', reduce: 0.22 }, desc: '22% less damage.' },
  tactical_vest:   { name: 'Tactical vest',   stack: 1, color: '#3a4a3a', durability: 6000, tier: 3, armor: { slot: 'body', reduce: 0.38 }, desc: '38% less damage.' },
  tactical_boots:  { name: 'Tactical boots',  stack: 1, color: '#2a3a2a', durability: 5000, tier: 3, armor: { slot: 'feet', reduce: 0.14 }, desc: '14% less damage.' },
  tech_visor:    { name: 'Tech visor',    stack: 1, color: '#44e0e0', durability: 2000, armor: { slot: 'head', reduce: 0.18 }, desc: '18% less damage. Glows a little.' },

  // --- backpack upgrades (use once from the backpack) ---
  leather_pack:  { name: 'Leather backpack',  stack: 1, color: '#7a4a28', bag: 32, tier: 2, desc: 'Use it to grow your backpack to 32 slots. Permanent.' },
  tactical_pack: { name: 'Tactical backpack', stack: 1, color: '#3a4a3a', bag: 40, tier: 3, desc: 'Use it to grow your backpack to 40 slots. Permanent.' },
};

// Damage with bare hands
export const HAND = { power: 1, weapon: 5 };
