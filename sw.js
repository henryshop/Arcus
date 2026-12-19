/* Arcus service worker v4 (2026-12-17): versao nova sempre chega,
   erro de rede/HTTP nunca entra no cache */
const CACHE = "arcus-v64";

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
  const ehGestao = urlNav.origin === escopoUrl.origin
    && urlNav.pathname === escopoUrl.pathname + "gestao.html";
  /* navegacao: sempre index novo da rede, sem cache HTTP;
     so guarda no cache se a resposta for OK (erro 404/500 nao
     vira a pagina offline); offline usa o ultimo index bom */
  e.respondWith(
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
      .then(r => {
        const tipoNav = r.headers.get("content-type") || "";
        if (r.ok && (ehShell || ehGestao)
            && tipoNav.indexOf("text/html") >= 0) {
          /* cada app guarda o proprio shell: Gestao offline
             nunca cai no index do app, e vice-versa */
          const chave = ehGestao ? "gestao.html" : "index.html";
          e.waitUntil(caches.open(CACHE)
            .then(c => c.put(chave, r.clone())).catch(() => {}));
        }
        return r;
      })
      .catch(() => caches.match(ehGestao ? "gestao.html" : "index.html")
        .then(m => m || new Response(
        "<!doctype html><meta charset=utf-8><title>Arcus</title>"
        + "<p style='font-family:sans-serif;padding:24px'>Você está offline e esta página ainda não foi guardada neste aparelho. Conecte-se e abra de novo.</p>",
        { headers: { "Content-Type": "text/html; charset=utf-8" } })))
  );
});

/* ===== push da Gestão (FCM) com o site fechado =====
   Mesmo SW do app de propósito: outro SW no escopo /Arcus/
   substituiria este e quebraria o offline. O remetente manda
   mensagem só de dados {tipo,titulo,corpo}; quem mostra a
   notificação é daqui, e o clique cai na aba certa. */
try{
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
  firebase.initializeApp({
    apiKey:"AIzaSyDCWx72kTS70LkC23t7qCSQtuZmO9wE5pk",
    authDomain:"arcus-a8967.firebaseapp.com",
    projectId:"arcus-a8967",
    storageBucket:"arcus-a8967.firebasestorage.app",
    messagingSenderId:"347206849774",
    appId:"1:347206849774:web:b19b125abde5e7eaa0cfff"});
  firebase.messaging().onBackgroundMessage(payload=>{
    const d=(payload&&payload.data)||{};
    const tipo=d.tipo||"";
    self.registration.showNotification(d.titulo||"Arcus Gestão",{
      body:d.corpo||"Tem pendência nova na Gestão",
      icon:"gestao-192.png",badge:"gestao-192.png",
      tag:"arcus-gestao-"+(tipo||"pendencia"),
      renotify:true,
      data:{tipo:tipo,url:"gestao.html?aba="+encodeURIComponent(tipo)}});
  });
}catch(e){/* sem FCM o SW do app continua igual */}
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const dados=e.notification.data||{};
  const destino=new URL(dados.url||"gestao.html",self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true})
    .then(janelas=>{
      for(const j of janelas){
        if(j.url.indexOf("/gestao.html")>=0&&"focus" in j){
          j.postMessage({tipo:"abrir-aba-gestao",aba:dados.tipo||""});
          return j.focus();
        }
      }
      return clients.openWindow(destino);
    }));
});
