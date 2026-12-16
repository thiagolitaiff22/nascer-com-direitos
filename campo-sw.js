// Deixa o aplicativo (página de cadastro) abrir mesmo sem internet; o envio espera o sinal voltar
var CACHE = 'nascer-campo-v140', ARQS = ['campo.html', 'config.js', 'vendor/jspdf.umd.min.js', 'campo.webmanifest', 'img/logo-nascer.png', 'img/logo-nascer-t.png', 'img/marca-branca.png', 'img/marca-suave.png', 'img/icone-180.png', 'img/icone-192.png', 'img/icone-512.png'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(ARQS); })); self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n !== CACHE; }).map(function(n){ return caches.delete(n); })); })); self.clients.claim(); });
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // rede primeiro (pega versão nova); sem internet, usa a cópia guardada
  // sinal fraco: espera a rede até 4 s; depois usa a cópia guardada (se houver) e a rede segue atualizando a cópia
  // a página do app sempre confere com o site (sem a cópia de 10 min do navegador): versão nova aparece ao abrir
  var pagina = e.request.mode === 'navigate' || /\.html$/.test(u.pathname);
  var rede = (pagina ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request)).then(function(r){ if (r && r.ok){ var c = r.clone(); caches.open(CACHE).then(function(x){ x.put(e.request, c); }); } return r; });
  e.respondWith(new Promise(function(ok, falha){
    var feito = false, fim = function(r){ if (!feito && r){ feito = true; ok(r); } };
    var t = setTimeout(function(){ caches.match(e.request, { ignoreSearch: true }).then(fim); }, 4000);
    rede.then(function(r){ clearTimeout(t); fim(r); }, function(){ clearTimeout(t); caches.match(e.request, { ignoreSearch: true }).then(function(c){ if (c) fim(c); else if (!feito) falha(new Error('sem rede')); }); });
  }));
});

// avisos no celular (Web Push)
self.addEventListener('push', function(e){
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch(x){ d = { titulo: 'Nascer com Direitos', corpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Nascer com Direitos', { body: d.corpo || '', icon: 'img/icone-192.png', badge: 'img/icone-192.png', data: { aba: d.aba || 'painel' } }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var aba = (e.notification.data && e.notification.data.aba) || 'painel';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(l){
    for (var i = 0; i < l.length; i++){ if ('focus' in l[i]){ l[i].postMessage({ tipo: 'abrir', aba: aba }); return l[i].focus(); } }
    return clients.openWindow('campo.html#aba=' + aba);
  }));
});
