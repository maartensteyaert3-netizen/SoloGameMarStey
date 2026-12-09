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
//   tex      : texture for floor-type items (default plank floor)

export const BUILDINGS = {
  workbench: { name: 'Workbench',   w: 2, h: 1, cost: { wood: 20, stone: 8 },            time: 45,  solid: true, station: 'workbench', max: 1,
               desc: 'Unlocks tools, weapons and planks.' },
  campfire:  { name: 'Campfire',    w: 1, h: 1, cost: { wood: 10, stone: 6 },            time: 20,  solid: true, station: 'campfire', max: 1,
               desc: 'Cook food.' },
  furnace:   { name: 'Furnace',     w: 1, h: 1, cost: { stone: 30, wood: 10, scrap: 5 }, time: 120, solid: true, station: 'furnace', max: 1,
               desc: 'Smelt scrap into metal bars.' },
  sawmill:   { name: 'Sawmill',     w: 2, h: 1, cost: { wood: 30, stone: 10, metal: 2 },   time: 120, solid: true, station: 'sawmill', max: 1,
               desc: 'Cuts planks faster and cheaper.' },
  tailor:    { name: 'Tailor table',w: 2, h: 1, cost: { wood: 20, cloth: 6, rope: 2 },     time: 90,  solid: true, station: 'tailor', max: 1,
               desc: 'Sew clothing and leather gear.' },
  anvil:     { name: 'Anvil',       w: 1, h: 1, cost: { stone: 20, metal: 4 },             time: 150, solid: true, station: 'anvil', max: 1,
               desc: 'Forge metal armor and tech gear.' },
  rain_collector: { name: 'Rain collector', w: 1, h: 1, cost: { wood: 15, cloth: 4, rope: 2 }, time: 60, solid: true, rain: { every: 180, cap: 10 },
               desc: 'Collects 1 water every 3 minutes (up to 10), also while the game is closed.' },
  bed:       { name: 'Bed',         w: 1, h: 2, cost: { plank: 8, cloth: 6 },              time: 90,  solid: true, bed: true, max: 1,
               desc: 'Heal 3x faster while at home.' },
  chest:     { name: 'Storage chest', w: 1, h: 1, cost: { wood: 20, rope: 2 },           time: 40,  solid: true, storage: 24,
               desc: '24 extra storage slots.' },
  garden:    { name: 'Garden bed',  w: 2, h: 2, cost: { wood: 12, fiber: 10 },           time: 60,  solid: false,
               garden: { seed: 'berry_seeds', grow: 600, harvest: { berries: [6, 10], berry_seeds: [1, 3], fiber: [2, 4] } },
               desc: 'Plant berry seeds. Grows in 10 minutes, even while the game is closed.' },
  wood_wall: { name: 'Wooden wall', w: 1, h: 1, cost: { wood: 5 },                       time: 8,   solid: true, wall: 'wall_wood',
               desc: 'Decorate and fence your base.' },
  stone_wall:{ name: 'Stone wall',  w: 1, h: 1, cost: { stone: 6, wood: 1 },             time: 15,  solid: true, wall: 'wall_stone',
               desc: 'A sturdy wall.' },
  wood_door: { name: 'Wooden door', w: 1, h: 1, cost: { plank: 4, rope: 1 },            time: 20,  solid: true, door: true,
               desc: 'Fits in a wall line. Opens by itself when you walk up to it and closes behind you.' },
  fence:     { name: 'Fence',       w: 1, h: 1, cost: { wood: 3 },                         time: 6,   solid: true, wall: 'wall_fence',
               desc: 'A low wooden fence. Connects like walls.' },
  wood_floor:{ name: 'Wooden floor',w: 1, h: 1, cost: { plank: 2 },                      time: 5,   solid: false, floor: true,
               desc: 'Plank flooring.' },
  rug:       { name: 'Rug',         w: 2, h: 2, cost: { cloth: 4, fiber: 4 },              time: 20,  solid: false, floor: true, tex: 'b_rug', desc: 'Cosy.' },
  table:     { name: 'Table',       w: 2, h: 1, cost: { plank: 6 },                        time: 30,  solid: true, desc: 'A sturdy table.' },
  chair:     { name: 'Chair',       w: 1, h: 1, cost: { plank: 3 },                        time: 15,  solid: false, desc: 'Take a seat.' },
  shelf:     { name: 'Shelf',       w: 1, h: 1, cost: { plank: 5 },                        time: 20,  solid: true, desc: 'For show.' },
  planter:   { name: 'Planter',     w: 1, h: 1, cost: { wood: 4, fiber: 4 },               time: 15,  solid: true, desc: 'A pot of greenery.' },
  lamp:      { name: 'Lamp',        w: 1, h: 1, cost: { metal: 1, scrap: 2, cloth: 1 },    time: 30,  solid: true, light: 0xffd080, desc: 'A warm light.' },
  torch:     { name: 'Torch',       w: 1, h: 1, cost: { wood: 2, cloth: 1 },               time: 5,   solid: false, light: 0xff9040, flame: true, desc: 'A burning torch.' },
};
