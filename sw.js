// 疯狂农场主 Service Worker（18-01）
// 装上时就存一份页面（第一次打开时页面不经过它），断网第二次打开也能进
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fetch('./', { cache: 'no-store' }).then((r) => r.ok && caches.open('nc-page').then((x) => x.put('index', r))).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open('nc-page').then((x) => x.put('index', c)); } return r; })
      .catch(() => caches.open('nc-page').then((x) => x.match('index')).then((r) => r || Response.error())));
    return;
  }
  const p = new URL(req.url).pathname;
  if (/\/(res|v\d+)\//.test(p)) e.respondWith(caches.match(req.url, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
