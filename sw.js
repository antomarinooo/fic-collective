/* Fic Collective service worker: offline app shell.
 * Network-first for same-origin requests, falling back to the cache, so a
 * fresh deploy is always picked up when online and the app still opens offline. */
const CACHE = "fic-collective-shell-v1";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "css/base.css",
  "css/app.css",
  "css/reader.css",
  "css/components.css",
  "css/responsive.css",
  "css/collections.css",
  "js/config.js",
  "js/storage.js",
  "js/metadata.js",
  "js/extension-bridge.js",
  "js/filtering.js",
  "js/builder.js",
  "js/library-data.js",
  "js/views.js",
  "js/suggestions.js",
  "js/import.js",
  "js/details.js",
  "js/reader.js",
  "js/backup.js",
  "js/dropdown.js",
  "js/events.js",
  "js/reader-extras.js",
  "js/collections.js",
  "js/main.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("index.html"))),
  );
});
