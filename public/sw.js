// Service worker: makes the site work (partially) offline.
// Strategy: pre-cache the core files, then NETWORK FIRST for everything —
//   - pages: try the network, fall back to the offline page
//   - CSS/JS/images: try the network (and refresh the cache), fall back to cache
// Network-first means visitors always get the newest files when online.

const CACHE_NAME = 'clinic-blog-v4'; // bump this to make browsers drop old caches

// Core files to cache when the service worker installs
const CORE_ASSETS = [
  '/offline.html',
  '/css/styles.css',
  '/js/main.js',
  '/vendor/bootstrap/css/bootstrap.min.css',
  '/vendor/bootstrap/js/bootstrap.bundle.min.js',
  '/vendor/jquery/jquery.min.js',
  '/images/logo.svg',
  '/images/logo-mark.svg',
  '/favicon.svg',
  '/images/icons/icon-192.png',
  '/images/icons/icon-512.png'
];

// Install: download and cache the core files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

// Activate: delete caches left over from older versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: decide where each request is served from
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return; // never cache POSTs (login, new post, ...)

  // Page navigations: network first, offline page if the network fails
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline.html'))
    );
    return;
  }

  // Everything else (CSS, JS, images): network first, cache as the fallback.
  // On a successful fetch we also refresh the cached copy for offline use.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
