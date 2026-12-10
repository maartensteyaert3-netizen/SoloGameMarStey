// ENEMIES
//   hp, speed (world units/sec), dmg per hit, rate = seconds between hits,
//   aggro = how close you must be before it chases you,
//   drops: [item, min, max, chance]
//   passive: true = minds its own business until you hit it
//   direct : true = drops go straight into your backpack (animals); otherwise a loot pile
//   texture: base texture key from art.js ('zombie' or 'robot' later), tint optional, scale optional

export const ENEMIES = {
  zombie: { name: 'Shambler', texture: 'zombie', hp: 40, speed: 70, dmg: 7, rate: 1.3, aggro: 330,
            drops: [['cloth', 1, 2, 0.5], ['cogs', 1, 3, 0.6], ['scrap', 1, 1, 0.2]] },
  runner: { name: 'Runner', texture: 'zombie2', hp: 28, speed: 150, dmg: 5, rate: 1.0, aggro: 420,
            drops: [['cloth', 1, 1, 0.4], ['cogs', 1, 4, 0.7]] },
  brute:  { name: 'Brute', texture: 'zombie3', hp: 140, speed: 55, dmg: 16, rate: 1.8, aggro: 300, scale: 1.25,
            drops: [['cloth', 2, 4], ['cogs', 6, 12], ['parts', 1, 2, 0.4], ['canned_food', 1, 1, 0.5]] },
  armored:{ name: 'Armored shambler', texture: 'zombie4', hp: 120, speed: 80, dmg: 13, rate: 1.3, aggro: 360, scale: 1.1,
            drops: [['cogs', 4, 9], ['synth_fiber', 1, 2, 0.45], ['scrap', 1, 3, 0.5], ['metal', 1, 1, 0.25], ['cloth', 1, 2, 0.4]] },
  boar:   { name: 'Wild boar', texture: 'boar', hp: 50, speed: 140, dmg: 8, rate: 1.2, aggro: 0, passive: true, direct: true,
            drops: [['raw_meat', 2, 3], ['leather', 1, 2]] },
};
