/**
 * Service worker: keeps the app and the posters already seen, so it opens offline too.
 * Increase CACHE_VERSION whenever the file list or the way files are kept changes.
 */

const CACHE_VERSION = 'v5';
const APP_CACHE = `bir-bolum-daha-${CACHE_VERSION}`;
const POSTER_CACHE = 'bir-bolum-daha-posters';
const POSTER_HOST = 'image.tmdb.org';

const APP_FILES = [
  './',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/figtree-latin.woff2',
  'fonts/figtree-latin-ext.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'js/app.js',
  'js/backup.js',
  'js/config.js',
  'js/database.js',
  'js/form.js',
  'js/i18n.js',
  'js/i18n/en.js',
  'js/i18n/tr.js',
  'js/model.js',
  'js/posters.js',
  'js/store.js',
  'js/tmdb.js',
  'js/toast.js',
  'js/utils.js',
  'js/views/details.js',
  'js/views/home.js',
  'js/views/library.js',
  'js/views/parts.js',
  'js/views/stats.js',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Skips the browser's own short-term cache, so old and new files never mix.
  const files = APP_FILES.map((path) => new Request(path, { cache: 'reload' }));
  event.waitUntil(caches.open(APP_CACHE).then((cache) => cache.addAll(files)));
});

self.addEventListener('activate', (event) => {
  const removeOldCaches = async () => {
    const names = await caches.keys();
    const old = names.filter(
      (name) => name.startsWith('bir-bolum-daha-') && name !== APP_CACHE && name !== POSTER_CACHE,
    );
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(removeOldCaches());
});

/** Posters never change: downloaded once, then always shown from the device. */
const cacheFirst = async (request) => {
  const cache = await caches.open(POSTER_CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
};

/** App files: the newest version when online, the saved copy when not. */
const networkFirst = async (request) => {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const saved = await cache.match(request, { ignoreSearch: true });
    return saved ?? (request.mode === 'navigate' ? cache.match('./') : Response.error());
  }
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.hostname === POSTER_HOST) event.respondWith(cacheFirst(request));
  else if (url.origin === self.location.origin) event.respondWith(networkFirst(request));
});
