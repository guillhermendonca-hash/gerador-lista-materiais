/* Service worker do app instalável: guarda a página no computador para funcionar sem internet.
   Online, busca sempre a versão mais nova (e atualiza a cópia guardada); offline, usa a cópia.
   VERSAO é trocada pelo empacotar.py a cada publicação. */
var VERSAO = 'c9232a7a906b';
var CACHE = 'gerador-lista-' + VERSAO, CACHE_FONTES = 'gerador-lista-fontes';
var ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n.indexOf('gerador-lista-') === 0 && n !== CACHE && n !== CACHE_FONTES; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function comPrazo(promessa, ms) {
  return new Promise(function (ok, falha) {
    var t = setTimeout(function () { falha(new Error('tempo esgotado')); }, ms);
    promessa.then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); falha(err); });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Fontes do Google: usa a guardada e atualiza em segundo plano
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE_FONTES).then(function (c) {
      return c.match(req).then(function (guardada) {
        var rede = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(function () { return guardada; });
        return guardada || rede;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Página: rede primeiro (versão nova), com prazo; sem internet, a cópia guardada
  if (req.mode === 'navigate' || url.pathname.slice(-1) === '/' || /index\.html$/.test(url.pathname)) {
    e.respondWith(comPrazo(fetch(req), 4000).then(function (r) {
      if (r && r.ok) { var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put('./index.html', copia); }); }
      return r;
    }).catch(function () {
      return caches.match('./index.html', { ignoreSearch: true });
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (r) { return r || fetch(req); }));
});
