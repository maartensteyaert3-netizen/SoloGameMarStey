# Scrapstead

A personal, ad-free survival crafting game for the phone: gather, craft, build a base,
and venture into zombie-filled zones. No energy limits, no paywalls, every resource can be farmed.

Runs in the browser (Phaser 3) and installs as a fullscreen offline app (PWA).

## Play on your phone

1. Open the game's GitHub Pages link: `https://maartensteyaert3-netizen.github.io/SoloGameMarStey/`
2. **iPhone:** in Safari tap Share → **Add to Home Screen**. **Android:** in Chrome tap ⋮ → **Install app**.
3. Start it from the home screen icon. It runs fullscreen and works offline. Hold the phone sideways (on iPhone, switch off Portrait Orientation Lock in Control Center).

Progress saves automatically on the device. To move to another phone: Menu (☰) → **Export save**,
send the code or file to yourself, then **Import** on the new phone.
(Note: Safari and the home-screen app keep separate saves on iPhone, so play from the icon.)

## How the game works

- **Homestead** (safe): build a workbench, campfire, furnace, sawmill, tailor table, anvil, chests,
  garden beds, a rain collector, a bed (heal 3x faster), walls, fences, doors and decorations.
- **Pine Hollow** (tier 1): wood, stone, iron ore, herbs, berries, mushrooms, boars (leave you alone
  unless you hit them; drop meat and leather) and a few shamblers.
- **Ashgrove Street** (tier 2): wrecked cars, ruined houses, crates, a crashed drone; runners and a brute.
- Crafting and building run on real-time timers (they keep going while the game is closed).
  **Cogs** finish any timer instantly; they drop from crates, wrecks and zombies.
- If you die, everything you carried drops in a bag where you fell. Nothing can take it.
- Tools and weapons are picked automatically (best axe for trees, best pickaxe for rocks/wrecks,
  strongest weapon for zombies) and last hundreds to thousands of uses.
- **Armor** (head, body, feet) and the **bow** are equipped from the backpack. Armor cuts damage
  (up to 75%) and drops in your death bag with everything else. The bow auto-aims at the nearest
  enemy in range and uses arrows; ranged weapons are defined by `ranged: { dmg, range, rate, ammo, speed, proj }`
  in `items.js`, so firearms can be added later as data.

## Adding content

All game content lives in simple data files in `src/data/`:

| File | What's in it |
|---|---|
| `items.js` | every item: stack size, food value, tool power, weapon damage, durability, armor, ranged |
| `recipes.js` | crafting recipes, which station they need, and their time |
| `buildings.js` | base buildings: cost, build time, size, storage, garden |
| `nodes.js` | trees, rocks, crates, cars, drones: hits needed and drops |
| `enemies.js` | zombies and animals: health, speed, damage, drops, passive |
| `maps.js` | maps: size, houses, roads, what spawns and how many enemies |

To add a new map, add an entry in `maps.js` and its id to `MAP_ORDER`. New items without custom art
get an automatic coloured icon; custom icons and world art are drawn in `src/art.js`.

After changing files, bump nothing by hand: the deploy workflow stamps a new cache version so phones update
the next time they open the game online.

## Run locally

Any static web server works, e.g. `python3 -m http.server` in this folder, then open http://localhost:8000.

## Licenses

- Game code and all art: original, drawn in code in `src/art.js`. No third-party images, sounds or fonts.
- [Phaser 3.90](https://phaser.io) game engine: MIT license, see `lib/PHASER-LICENSE.md`.
