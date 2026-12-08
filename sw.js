const CACHE_NAME = "square-cache-2026-12-08-three-squared-ios";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./privacy.html",
  "./support.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./assets/logo-three-squared.png",
  "./assets/icon-three-squared-192.png",
  "./assets/icon-three-squared-512.png",
  "./assets/apple-touch-icon-three-squared.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(
        keys
          .filter((key) => key.startsWith("square-cache-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const cloned = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned)).catch(() => {})
          );
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);

        if (cached) {
          return cached;
        }

        if (request.mode === "navigate") {
          return caches.match("./index.html");
        }

        throw new Error("Network unavailable and asset not cached.");
      })
  );
});

