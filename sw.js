// FrostGuard service worker: caches the app so it opens instantly and offline.
// Live data still needs internet (MQTT over WebSocket isn't cached).
const CACHE = "frostguard-v11";
const ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "store.html",
  "store.webmanifest",
  "store-192.png",
  "store-512.png",
  "store-maskable-512.png",
  "https://unpkg.com/mqtt@5/dist/mqtt.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && /^(fridge-os|frostguard)-/.test(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// stale-while-revalidate: show cached copy now, refresh it in the background
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || e.request.url.endsWith(".apk")) return;   // always download the newest app
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(e.request);
      const network = fetch(e.request)
        .then(res => { if (res && (res.ok || res.type === "opaque")) cache.put(e.request, res.clone()); return res; })
        .catch(() => cached);
      return cached || network;
    })
  );
});

// tapping an alarm notification opens the app it came from
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then(list => {
      const page = e.notification.data && e.notification.data.page || "index.html";
      const open = list.find(c => new URL(c.url).pathname.endsWith("/" + page));
      return open ? open.focus() : self.clients.openWindow(page);
    })
  );
});
