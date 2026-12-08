// Service worker: app shell em cache (funciona offline) e fontes com stale-while-revalidate.
const VERSION = 'foco-v1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/game.js', 'js/ui.js', 'js/core.js',
  'js/routine.js', 'js/presets.js', 'js/study.js', 'js/health.js', 'js/food-picker.js', 'js/home-workouts.js', 'data/foods.json',
  'js/views/today.js', 'js/views/tasks.js', 'js/views/habits.js', 'js/views/goals.js',
  'js/views/library.js', 'js/views/training.js', 'js/views/notes.js', 'js/views/profile.js',
  'js/views/study.js', 'js/views/body.js', 'js/views/home-workout.js',
  'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin.includes('fonts.g')) {
    event.respondWith(caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request).then((res) => { cache.put(request, res.clone()); return res; }).catch(() => cached);
      return cached || network;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Rede primeiro (pega atualizações), cache como fallback offline.
  event.respondWith(fetch(request)
    .then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(request, copy));
      return res;
    })
    .catch(() => caches.match(request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});
