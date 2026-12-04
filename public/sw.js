/*
 * Cosmara service worker.
 *
 * Caches only what is safe to reuse offline:
 *   - the offline page and app icons (precached on install)
 *   - hashed build files under /_next/static (cache first; a new deploy gets new names)
 *   - page navigations, which fall back to the offline page when the network is down
 *
 * Never cached: other origins (Supabase, Paystack, analytics), /api/, sign-in
 * pages, and the dashboards. Those hold live account and payment data.
 */
const VERSION = "v1";
const SHELL_CACHE = `cosmara-shell-${VERSION}`;
const ASSET_CACHE = `cosmara-assets-${VERSION}`;
const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];
const NEVER_CACHE_PREFIXES = ["/api/", "/auth/", "/dashboard"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("cosmara-") && !key.endsWith(VERSION))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline", { cacheName: SHELL_CACHE })),
    );
    return;
  }

  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          });
        }),
      ),
    );
  }
});
