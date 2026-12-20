// 17-01：V1.2 的老入口。发现新版本就刷新到新版（代码已挪进版本文件夹）
(async () => {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    if (j && j.v > 110 && sessionStorage.getItem('nc_jump') !== String(j.v)) {
      sessionStorage.setItem('nc_jump', String(j.v));
      location.replace(location.pathname + '?u=' + j.v);
      return;
    }
  } catch (e) { /* 断网 */ }
  const t = document.querySelector('.bt-txt');
  if (t) { t.textContent = '有新版本，点这里更新'; t.onclick = () => location.replace(location.pathname + '?u=' + Date.now()); }
})();
