/* Service worker: deixa o app abrir sem internet depois do primeiro acesso.
   Páginas: rede primeiro (para pegar versões novas), cache como reserva.
   version.json: sempre da rede. Fontes do Google: cache depois do primeiro uso. */
const BUILD = '/*BUILD*/';
const CACHE = 'rota-' + BUILD;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'/*VENDOR*/];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (u.origin !== location.origin || u.pathname.endsWith('/version.json')) return;
  if (r.mode === 'navigate') {
    const raiz = new URL('./', self.location).pathname;
    const ehApp = u.pathname === raiz || u.pathname === raiz + 'index.html';
    e.respondWith(fetch(r.url, { cache: 'no-cache' })
      .then(res => {
        if (!ehApp) return res;
        if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); return res; }
        return caches.match('index.html').then(m => m || res); // site com erro: abre a cópia guardada
      })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r)));
});
