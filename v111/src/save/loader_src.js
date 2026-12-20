// 17-01 打包后 index.html 里那段很小的启动代码（tools/build.mjs 把 ncLoad 的源码原样嵌进 index.html）。
// fetch('version.json', no-store) → { v, dir } → 把 <base> 换成 dir/ → 加载 <dir>/src/boot.js；
// 拿不到（断网、超时 3 秒、格式不对）就用打包时写进去的那个版本，离线也能进。
// 注意：这个函数会被 toString() 嵌进页面，里面不能引用外面的变量、不能 import。
export function ncLoad(builtin, w, d) {
  w = w || window; d = d || document;
  var done = false;
  function go(dir) {
    if (done) return; done = true;
    var b = d.getElementById('nc-base');
    if (b && dir !== builtin) {
      b.setAttribute('href', dir + '/');
      var sl = d.getElementById('screen-loading');
      if (sl) sl.style.backgroundImage = 'url(' + dir + '/assets/bg/load.webp)';
    }
    var s = d.createElement('script');
    s.type = 'module';
    s.src = new w.URL(dir + '/src/boot.js', w.location.href).href;
    d.body.appendChild(s);
    w.NC_DIR = dir;
  }
  var t = w.setTimeout(function () { go(builtin); }, 3000);
  try {
    w.fetch(new w.URL('version.json', w.location.href).href + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { w.clearTimeout(t); go(j && typeof j.dir === 'string' && /^v\d+$/.test(j.dir) ? j.dir : builtin); })
      .catch(function () { w.clearTimeout(t); go(builtin); });
  } catch (e) { w.clearTimeout(t); go(builtin); }
}

// 17-01 ③ 发布仓库根目录留的 src/boot.js：还停在 V1.2 缓存（老 index.html 直接加载根目录 src/boot.js）的人，
// 读到 version.json 比 110 新就跳到新版（换地址刷新，避开缓存的老 index.html）；一个标签页只跳一次，不会转圈。
export const OLD_BOOT_STUB = `// 17-01：V1.2 的老入口。发现新版本就刷新到新版（代码已挪进版本文件夹）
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
`;
