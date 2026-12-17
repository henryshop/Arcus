/* Arcus service worker v4 (2026-12-17): versao nova sempre chega,
   erro de rede/HTTP nunca entra no cache */
const CACHE = "arcus-v4";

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
     so guarda no cache se a resposta for OK (erro 404/500 nao
     vira a pagina offline); offline usa o ultimo index bom */
  e.respondWith(
    fetch(e.request.url, { cache: "no-store", credentials: "same-origin" })
      .then(r => {
        if (r.ok) {
          const copia = r.clone();
          caches.open(CACHE).then(c => c.put("index.html", copia)).catch(() => {});
        }
        return r;
      })
      .catch(() => caches.match("index.html").then(m => m || new Response(
        "<!doctype html><meta charset=utf-8><title>Arcus</title>"
        + "<p style='font-family:sans-serif;padding:24px'>Você está offline e o Arcus ainda não foi guardado neste aparelho. Conecte-se e abra de novo.</p>",
        { headers: { "Content-Type": "text/html; charset=utf-8" } })))
  );
});
