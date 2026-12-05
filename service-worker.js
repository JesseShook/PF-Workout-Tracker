// Service worker for GitHub Pages.
// - The app page is network-first, so new versions show up as soon as you're online.
// - Everything else is stale-while-revalidate: instant from cache, refreshed in the background.
// - Works fully offline after the first visit.
// Your workout data lives in localStorage, NOT in this cache, so changing CACHE never touches it.
const CACHE = "pfwt-v33";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.5/dist/index.global.js",
  "https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("pfwt-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(res) { return res && (res.ok || res.type === "opaque"); }

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  // App page: network first, fall back to cache when offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); }
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // Everything else: stale-while-revalidate
  e.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req).then(cached => {
        const network = fetch(req).then(res => {
          if (cacheable(res)) cache.put(req, res.clone());
          return res;
        }).catch(() => cached);
        if (cached) { e.waitUntil(network.catch(() => {})); return cached; }
        return network;
      })
    )
  );
});
