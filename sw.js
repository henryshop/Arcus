/* Arcus service worker v4 (2026-12-17): versao nova sempre chega,
   erro de rede/HTTP nunca entra no cache */
const CACHE = "arcus-v36";

self.addEventListener("install", e => { self.skipWaiting(); });

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.indexOf("arcus-") === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const escopoUrl = new URL(self.registration.scope);
function ehShellUrl(u) {
  return u.origin === escopoUrl.origin
    && (u.pathname === escopoUrl.pathname
        || u.pathname === escopoUrl.pathname + "index.html");
}

self.addEventListener("message", e => {
  /* so o proprio shell do Arcus (mesma origem, caminho exato)
     pede troca; outra pagina do escopo nao manda no SW */
  let origemOk = false;
  try {
    origemOk = e.origin === self.location.origin
      && e.source && ehShellUrl(new URL(e.source.url));
  } catch (err) {}
  if (origemOk && e.data && e.data.tipo === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  const urlNav = new URL(e.request.url);
  /* shell e so a raiz do escopo ou index.html dela: subpasta
     qualquer terminada em / nao sobrescreve o offline */
  const ehShell = ehShellUrl(urlNav);
  /* navegacao: sempre index novo da rede, sem cache HTTP;
     so guarda no cache se a resposta for OK (erro 404/500 nao
     vira a pagina offline); offline usa o ultimo index bom */
  e.respondWith(
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
      .then(r => {
        const tipoNav = r.headers.get("content-type") || "";
        if (r.ok && ehShell && ehShellUrl(new URL(r.url))
            && tipoNav.indexOf("text/html") >= 0) {
          /* waitUntil via await: a copia entra no cache antes do
             SW poder ser encerrado (sem mistura de versoes) */
          e.waitUntil(caches.open(CACHE)
            .then(c => c.put("index.html", r.clone())).catch(() => {}));
        }
        return r;
      })
      .catch(() => caches.match("index.html").then(m => m || new Response(
        "<!doctype html><meta charset=utf-8><title>Arcus</title>"
        + "<p style='font-family:sans-serif;padding:24px'>Você está offline e o Arcus ainda não foi guardado neste aparelho. Conecte-se e abra de novo.</p>",
        { headers: { "Content-Type": "text/html; charset=utf-8" } })))
  );
});
