/*
  SERVICE WORKER (sw.js)
  ----------------------
  A Service Worker is a small background script that helps turn a website
  into an installable app (a Progressive Web App / PWA) on Android phones.
  It saves ("caches") our main files so the app loads fast and even works offline.
*/

const CACHE_NAME = "redemption-v1";
const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icon.svg"
];

// 1. Install event: save the core app files into the browser cache
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

// 2. Activate event: remove old caches when we update CACHE_NAME
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

// 3. Fetch event: serve cached files first, falling back to the network
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request);
    })
  );
});
