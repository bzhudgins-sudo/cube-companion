/* Cube Companion service worker: cache everything for offline use. */
const VERSION = 'cc-ed935d94';
const ASSETS = [
  './', 'index.html', 'speedcubing.html', 'algorithms.html', 'notation.html', 'timer.html', 'solver.html', 'faq.html', 'about.html',
  'puzzles.html', '2x2.html', '4x4.html', '5x5.html', 'pyraminx.html', 'square-1.html', 'megaminx.html',
  'css/app.css', 'js/cube-core.js', 'js/cube-svg.js', 'js/cube3d.js', 'js/app.js', 'js/algdata.js', 'js/algorithms.js',
  'js/notation.js', 'js/timer.js', 'js/solver.js', 'js/worker-client.js', 'js/cube-worker.js',
  'js/gates.js', 'js/puzzle-ui.js', 'js/puzzle-worker.js', 'js/puzzles/geo.js', 'js/puzzles/defs.js', 'js/puzzles/sq1.js', 'js/puzzles/scramble.js',
  'vendor/cubejs/cube.js', 'vendor/cubejs/solve.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Cache-first, ignoring ?v= version query strings; fall back to network and cache the result.
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => (req.mode === 'navigate' ? cache.match('index.html') : undefined));
      })
    )
  );
});
