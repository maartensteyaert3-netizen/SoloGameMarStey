// Offline cache. Bump VERSION whenever files change so phones pick up the update.
const VERSION = 'scrapstead-v6';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'lib/phaser.min.js',
  'src/main.js', 'src/world.js', 'src/ui.js', 'src/art.js', 'src/atmos.js', 'src/state.js',
  'src/data/items.js', 'src/data/recipes.js', 'src/data/buildings.js', 'src/data/nodes.js', 'src/data/enemies.js', 'src/data/maps.js',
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
