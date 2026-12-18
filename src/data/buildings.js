// BUILDINGS you can place at home.
//   w,h      : size in tiles
//   cost     : materials taken when you place it
//   time     : real seconds to finish construction (or rush with cogs)
//   solid    : blocks walking
//   station  : this building unlocks recipes with the same station id
//   storage  : number of extra storage slots
//   garden   : planting info (seed item, grow time in seconds, harvest)
//   floor    : drawn flat on the ground, can be walked on
//   wall     : connects to neighbouring walls and doors
//   door     : sits in a wall line, opens when you are close
//   max      : how many you may build (omit = unlimited)
//   light    : glow colour (lamps, torches); flame: show a flickering flame
//   rain     : { every: seconds per water, cap: max stored }  (rain collector)
//   bed      : heal 3x faster at home
//   well     : drink from it (fills your water bar), and it fills water bottles like the rain collector
//   hp       : walls, doors and fences: how much a zombie horde must hit it before it breaks (repair it after)
//   tex      : texture for floor-type items (default plank floor)
//   also     : extra station ids this building counts as (an upgraded station still does the old recipes)
//   upgrade  : what it can be upgraded into, in place. A string = the next building, costing half its
//              cost and half its time (walls, doors). Or { to, cost, time } for a set price (stations).
//   from     : (upgrade-only buildings) the building it is upgraded from; hidden from the Build menu
//   door     : true, or a door style: 'wood' (default) | 'reinforced' | 'alloy'

export const BUILDINGS = {
  workbench: { name: 'Workbench',   w: 2, h: 1, cost: { wood: 20, stone: 8 },            time: 45,  solid: true, station: 'workbench', max: 1,
               upgrade: { to: 'workbench2', cost: { steel: 10, beam: 10, titanium_ore: 6 }, time: 900 },
               desc: 'Unlocks tools, weapons and planks.' },
  workbench2:{ name: 'Workbench II', w: 2, h: 1, cost: { wood: 20, stone: 8, steel: 10, beam: 10, titanium_ore: 6 }, time: 900, solid: true, station: 'workbench2', also: ['workbench'], from: 'workbench', max: 1,
               desc: 'Everything the workbench does, plus alloy tools and weapons.' },
  campfire:  { name: 'Campfire',    w: 1, h: 1, cost: { wood: 10, stone: 6 },            time: 20,  solid: true, station: 'campfire', max: 1,
               desc: 'Cook food.' },
  furnace:   { name: 'Furnace',     w: 1, h: 1, cost: { stone: 30, wood: 10, scrap: 5 }, time: 120, solid: true, station: 'furnace', max: 1,
               upgrade: { to: 'blast_furnace', cost: { stone: 40, metal: 8, coal: 10 }, time: 600 },
               desc: 'Smelt scrap into metal bars.' },
  blast_furnace: { name: 'Blast furnace', w: 1, h: 1, cost: { stone: 70, wood: 10, scrap: 5, metal: 8, coal: 10 }, time: 600, solid: true, station: 'blast', also: ['furnace'], from: 'furnace', max: 1,
               desc: 'Everything the furnace does, plus steel and alloy.' },
  kiln:      { name: 'Charcoal kiln', w: 1, h: 1, cost: { stone: 25, wood: 10 },         time: 90,  solid: true, station: 'kiln', max: 1,
               desc: 'Burns wood into charcoal for the blast furnace.' },
  loom:      { name: 'Loom',        w: 2, h: 1, cost: { wood: 15, plank: 6, rope: 4 },     time: 90,  solid: true, station: 'loom', max: 1,
               upgrade: { to: 'loom2', cost: { beam: 6, steel: 2, rope: 6 }, time: 300 },
               desc: 'Weaves plant fiber into cloth.' },
  loom2:     { name: 'Loom II',     w: 2, h: 1, cost: { wood: 15, plank: 6, rope: 10, beam: 6, steel: 2 }, time: 300, solid: true, station: 'loom2', also: ['loom'], from: 'loom', max: 1,
               desc: 'Weaves cloth, and synthetic fiber into ballistic weave.' },
  tanning_rack: { name: 'Tanning rack', w: 2, h: 1, cost: { wood: 12, rope: 4, leather: 2 }, time: 90, solid: true, station: 'tanning', max: 1,
               desc: 'Tans leather with bark and water.' },
  sawmill:   { name: 'Sawmill',     w: 2, h: 1, cost: { wood: 30, stone: 10, metal: 2 },   time: 120, solid: true, station: 'sawmill', max: 1,
               desc: 'Cuts planks faster and cheaper.' },
  tailor:    { name: 'Tailor table',w: 2, h: 1, cost: { wood: 20, cloth: 6, rope: 2 },     time: 90,  solid: true, station: 'tailor', max: 1,
               desc: 'Sew clothing and leather gear.' },
  anvil:     { name: 'Anvil',       w: 1, h: 1, cost: { stone: 20, metal: 4 },             time: 150, solid: true, station: 'anvil', max: 1,
               desc: 'Forge metal armor and tech gear.' },
  rain_collector: { name: 'Rain collector', w: 1, h: 1, cost: { wood: 15, cloth: 4, rope: 2 }, time: 60, solid: true, rain: { every: 180, cap: 10 },
               desc: 'Collects 1 water every 3 minutes (up to 10), also while the game is closed.' },
  well:      { name: 'Well',        w: 1, h: 1, cost: { stone: 20, wood: 10, rope: 3 },    time: 90,  solid: true, well: true, rain: { every: 60, cap: 20 }, max: 1,
               desc: 'Drink clean water any time (fills your water bar). Also fills 1 water bottle a minute, up to 20.' },
  bed:       { name: 'Bed',         w: 1, h: 2, cost: { plank: 8, cloth: 6 },              time: 90,  solid: true, bed: true, max: 1,
               desc: 'Heal 3x faster while at home.' },
  chest:     { name: 'Storage chest', w: 1, h: 1, cost: { wood: 20, rope: 2 },           time: 40,  solid: true, storage: 24,
               desc: '24 extra storage slots.' },
  big_chest: { name: 'Hardwood chest', w: 1, h: 1, cost: { beam: 10, steel: 2 },           time: 120, solid: true, storage: 36,
               desc: '36 extra storage slots.' },
  vault:     { name: 'Vault',       w: 1, h: 1, cost: { alloy: 6, laminate: 6 },            time: 300, solid: true, storage: 60,
               desc: '60 extra storage slots.' },
  garden:    { name: 'Garden bed',  w: 2, h: 2, cost: { wood: 12, fiber: 10 },           time: 60,  solid: false,
               garden: { seed: 'berry_seeds', grow: 600, harvest: { berries: [6, 10], berry_seeds: [1, 3], fiber: [2, 4] } },
               desc: 'Plant berry seeds. Grows in 10 minutes, even while the game is closed.' },
  wood_wall: { name: 'Wooden wall', w: 1, h: 1, cost: { wood: 5 },                       time: 8,   solid: true, hp: 300, wall: 'wall_wood', upgrade: 'stone_wall',
               desc: 'Decorate and fence your base.' },
  stone_wall:{ name: 'Stone wall',  w: 1, h: 1, cost: { stone: 6, wood: 1 },             time: 15,  solid: true, hp: 600, wall: 'wall_stone', upgrade: 'hardwood_wall',
               desc: 'A sturdy wall.' },
  hardwood_wall: { name: 'Hardwood wall', w: 1, h: 1, cost: { beam: 3, stone: 2 },        time: 30,  solid: true, hp: 1200, wall: 'wall_hardwood', upgrade: 'alloy_wall',
               desc: 'Heavy timber on a stone footing. Tier 2.' },
  alloy_wall:{ name: 'Alloy wall',  w: 1, h: 1, cost: { alloy: 2, laminate: 1 },           time: 45,  solid: true, hp: 2400, wall: 'wall_alloy',
               desc: 'Riveted alloy panels. Tier 3.' },
  wood_door: { name: 'Wooden door', w: 1, h: 1, cost: { plank: 4, rope: 1 },            time: 20,  solid: true, hp: 350, door: 'wood', upgrade: 'reinforced_door',
               desc: 'Fits in a wall line. Opens by itself when you walk up to it and closes behind you.' },
  reinforced_door: { name: 'Reinforced door', w: 1, h: 1, cost: { beam: 4, steel: 1 },  time: 40,  solid: true, hp: 900, door: 'reinforced', upgrade: 'alloy_gate',
               desc: 'Hardwood door with steel bands. Opens by itself like the wooden door. Tier 2.' },
  alloy_gate:{ name: 'Alloy gate',  w: 1, h: 1, cost: { alloy: 3, weave: 1 },              time: 60,  solid: true, hp: 2000, door: 'alloy',
               desc: 'A sliding alloy gate. Opens by itself like the wooden door. Tier 3.' },
  fence:     { name: 'Fence',       w: 1, h: 1, cost: { wood: 3 },                         time: 6,   solid: true, hp: 150, wall: 'wall_fence',
               desc: 'A low wooden fence. Connects like walls.' },
  wood_floor:{ name: 'Wooden floor',w: 1, h: 1, cost: { plank: 2 },                      time: 5,   solid: false, floor: true,
               desc: 'Plank flooring.' },
  rug:       { name: 'Rug',         w: 2, h: 2, cost: { cloth: 4, fiber: 4 },              time: 20,  solid: false, floor: true, tex: 'b_rug', desc: 'Cosy.' },
  table:     { name: 'Table',       w: 2, h: 1, cost: { plank: 6 },                        time: 30,  solid: true, desc: 'A sturdy table.' },
  chair:     { name: 'Chair',       w: 1, h: 1, cost: { plank: 3 },                        time: 15,  solid: false, facing: true, desc: 'Take a seat.' },
  shelf:     { name: 'Shelf',       w: 1, h: 1, cost: { plank: 5 },                        time: 20,  solid: true, desc: 'For show.' },
  planter:   { name: 'Planter',     w: 1, h: 1, cost: { wood: 4, fiber: 4 },               time: 15,  solid: true, desc: 'A pot of greenery.' },
  lamp:      { name: 'Lamp',        w: 1, h: 1, cost: { metal: 1, scrap: 2, cloth: 1 },    time: 30,  solid: true, light: 0xffd080, desc: 'A warm light.' },
  torch:     { name: 'Torch',       w: 1, h: 1, cost: { wood: 2, cloth: 1 },               time: 5,   solid: false, light: 0xff9040, flame: true, desc: 'A burning torch.' },
};
