// 17-01：V1.2 的老入口。发现新版本就刷新到新版（代码已挪进版本文件夹）
fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (!(j && j.v > 110)) throw 0; var q = new URLSearchParams(location.search), t = Date.now(), n = t - Number(q.get('t')) < 10000 ? Number(q.get('n')) || 0 : 0, here = location.href.split(/[?#]/)[0], ok = 0;
  var go = function () { if (ok) return; ok = 1; location.replace(here + '?u=' + j.v + '&t=' + Date.now() + '&n=' + (n + 1)); };
  if (n >= 3) { var e = document.querySelector('.bt-txt'); if (e) { e.textContent = '有新版本，点这里更新'; e.onclick = function () { n = 0; go(); }; } }
  else if (self.caches && navigator.onLine !== false) { setTimeout(go, 4000); fetch(here + '?f=' + t, { cache: 'no-store' }).then(function (r) { return r.ok ? caches.open('nc-page').then(function (c) { return c.put(new URL('index', here), r); }) : null; }).then(go, go); }
  else go(); }).catch(() => {
  const e = document.querySelector('.bt-txt'); if (e) { e.textContent = '有新版本，点这里更新'; e.onclick = () => location.replace(location.pathname + '?u=' + Date.now()); }
});
