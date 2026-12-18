// Offline cache. Bump VERSION whenever files change so phones pick up the update.
const VERSION = 'scrapstead-v11';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'lib/phaser.min.js',
  'src/main.js', 'src/world.js', 'src/ui.js', 'src/art.js', 'src/atmos.js', 'src/state.js',
  'src/data/items.js', 'src/data/recipes.js', 'src/data/buildings.js', 'src/data/nodes.js', 'src/data/enemies.js', 'src/data/maps.js',
  'src/view3d.js', 'lib/three/three.module.min.js', 'lib/three/addons/loaders/GLTFLoader.js', 'lib/three/addons/libs/meshopt_decoder.module.js', 'lib/three/addons/utils/SkeletonUtils.js', 'lib/three/addons/utils/BufferGeometryUtils.js',
  'assets/models/adventurer.glb', 'assets/models/axe.glb', 'assets/models/barrel.glb', 'assets/models/bush.glb', 'assets/models/bush_large.glb', 'assets/models/campfire.glb', 'assets/models/chest.glb', 'assets/models/crate.glb', 'assets/models/hatchback_sports.glb', 'assets/models/log.glb', 'assets/models/mushroom_red.glb', 'assets/models/rock_large.glb', 'assets/models/rock_small.glb', 'assets/models/rock_tall.glb', 'assets/models/sedan.glb', 'assets/models/stump.glb', 'assets/models/suv.glb', 'assets/models/sword.glb', 'assets/models/tree_dark.glb', 'assets/models/tree_fat.glb', 'assets/models/tree_oak.glb', 'assets/models/tree_pine.glb', 'assets/models/tree_pine_tall.glb', 'assets/models/wolf.glb', 'assets/models/worker.glb',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first (so updates arrive when online), cache as fallback (offline play).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // cache: 'no-cache' makes the browser check with the server instead of reusing its own 10-minute HTTP cache.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
