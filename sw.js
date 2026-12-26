// Service Worker（18-01）
// 装上时就存一份页面（第一次打开时页面不经过它），断网第二次打开也能进
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fetch('./', { cache: 'no-store' }).then((r) => r.ok && caches.open('nc-page').then((x) => x.put('index', r))).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// 手机通知：收到就弹（苹果规定每条都要弹），点了打开游戏
self.addEventListener('push', (e) => { let d = {}; try { d = e.data.json(); } catch (x) { /* */ } e.waitUntil(self.registration.showNotification(d.title || '疯了水中岛', { body: d.body || '', tag: 'war', icon: 'assets/icon/icon-192.png' })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open('nc-page').then((x) => x.put('index', c)); } return r; })
      .catch(() => caches.open('nc-page').then((x) => x.match('index')).then((r) => r || Response.error())));
    return;
  }
  const p = new URL(req.url).pathname;
  if (/\/(res|v\d+)\//.test(p)) e.respondWith(caches.match(req.url, { ignoreSearch: true }).then((r) => r || fetch(req).then((x) => {
    // res/ 名字带哈希、内容永远不变：游戏自己先要的图（第二批还没下到的）也存进缓存，下次不再下
    if (x.ok && /\/res\//.test(p)) { const c = x.clone(); caches.open('nc-res').then((k) => k.put(req.url, c)); }
    return x;
  })));
});
