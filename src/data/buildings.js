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

export const BUILDINGS = {
  workbench: { name: 'Workbench',   w: 2, h: 1, cost: { wood: 20, stone: 8 },            time: 45,  solid: true, station: 'workbench', max: 1,
               desc: 'Unlocks tools, weapons and planks.' },
  campfire:  { name: 'Campfire',    w: 1, h: 1, cost: { wood: 10, stone: 6 },            time: 20,  solid: true, station: 'campfire', max: 1,
               desc: 'Cook food.' },
  furnace:   { name: 'Furnace',     w: 1, h: 1, cost: { stone: 30, wood: 10, scrap: 5 }, time: 120, solid: true, station: 'furnace', max: 1,
               desc: 'Smelt scrap into metal bars.' },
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
  wood_floor:{ name: 'Wooden floor',w: 1, h: 1, cost: { plank: 2 },                      time: 5,   solid: false, floor: true,
               desc: 'Plank flooring.' },
};
