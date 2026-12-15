/* Arcus service worker v3 (2026-12-15): versao nova sempre chega */
const CACHE = "arcus-v3";

self.addEventListener("install", e => { self.skipWaiting(); });

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", e => {
  if (e.data && e.data.tipo === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  /* navegacao: sempre index novo da rede, sem cache HTTP;
     cache so se a rede falhar de verdade (offline) */
  e.respondWith(
    fetch(e.request.url, { cache: "no-store", credentials: "same-origin" })
      .then(r => {
        const copia = r.clone();
        caches.open(CACHE).then(c => c.put("index.html", copia)).catch(() => {});
        return r;
      })
      .catch(() => caches.match("index.html"))
  );
});
