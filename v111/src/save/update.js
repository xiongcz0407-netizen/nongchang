// 17-01 自动更新（开发1）：每 10 分钟、以及从后台切回来时，no-store 读一次根目录的 version.json；
// 比 APP_V 新 → 先存档（本机 + 云端）→ 弹「有新版本，点一下更新」（不点也能玩，下次打开自动是新的）→ 点了 location.reload()。
// version.json 永远在根目录：用页面地址算（不用 document.baseURI，打包后 <base> 指向版本文件夹）。
import { APP_V } from '../version.js';

export const CHECK_MS = 10 * 60 * 1000;
export const rootUrl = (name, href = (typeof location !== 'undefined' ? location.href : 'http://x/')) => new URL(name, href).href;

/** 读 version.json → 新版本号（比 appV 新才返回，否则 0；断网 / 读不到也是 0） */
export async function fetchNewer(f = (u, o) => fetch(u, o), appV = APP_V, href) {
  try {
    const r = await f(rootUrl('version.json', href) + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r || !r.ok) return 0;
    const j = await r.json();
    const v = Number(j && j.v) || 0;
    return v > appV ? v : 0;
  } catch (e) { return 0; }
}

/**
 * 装上检查。io：{ fetch, save()（本机 + 云端，可返回 Promise）, show(v, onTap), reload(), setInterval, addVis(fn), hidden() }
 * 返回 { check }（测试用：手动跑一次）
 */
export function startUpdateCheck(io, appV = APP_V) {
  let shown = 0, busy = false;
  async function check() {
    if (busy || shown) return shown;
    busy = true;
    try {
      const v = await fetchNewer(io.fetch, appV, io.href);
      if (!v) return 0;
      try { await io.save(); } catch (e) { /* 存档出错也照样提示，玩家自己点 */ }
      shown = v;
      io.show(v, async () => { try { await io.save(); } catch (e) { /* */ } io.reload(); });
      return v;
    } finally { busy = false; }
  }
  io.setInterval(check, CHECK_MS);
  io.addVis(() => { if (!io.hidden()) check(); });
  return { check };
}

/** 浏览器里用：存档 = game.save() + 云端马上传；弹条 = 顶上一条可点的提示 */
export function installUpdateCheck(game, cloud) {
  if (typeof document === 'undefined') return null;
  return startUpdateCheck({
    fetch: (u, o) => fetch(u, o),
    save: async () => { game.save(); if (cloud && cloud.onCloud()) await cloud.push(true); },
    show: (v, onTap) => {
      let el = document.getElementById('nc-update');
      if (!el) { el = document.createElement('div'); el.id = 'nc-update'; (document.getElementById('phone') || document.body).appendChild(el); }
      el.textContent = '有新版本，点一下更新';
      el.onclick = () => { el.textContent = '正在更新…'; onTap(); };
    },
    reload: () => location.reload(),
    setInterval: (fn, ms) => setInterval(fn, ms),
    addVis: (fn) => document.addEventListener('visibilitychange', fn),
    hidden: () => document.hidden,
  });
}
