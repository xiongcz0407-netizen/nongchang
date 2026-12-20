// 浏览器通知（开发2，8-01，设计08 第一节）：切到后台时按现在的存档算好几个时间点，到点提醒一次——
// 作物全熟、挂机篮满、远征回来（7-02 有了 `expeditionDoneAt` 就算上）。回到前台全部取消。
// 开关在头像小菜单里（存本机 nc_notify）；开的时候要浏览器同意。
import * as F from '../core/farm.js';
import * as W from '../core/wild.js';
import { cfg } from '../core/config.js';

const KEY = 'nc_notify';
let timers = [];
const can = () => typeof window !== 'undefined' && 'Notification' in window;
export function notifyOn() { try { return can() && Notification.permission === 'granted' && localStorage.getItem(KEY) === '1'; } catch { return false; } }
/** 开 / 关 → 开成了 true */
export async function setNotify(on) {
  try {
    if (!on) { localStorage.setItem(KEY, '0'); cancelNotifs(); return false; }
    if (!can()) return false;
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    localStorage.setItem(KEY, p === 'granted' ? '1' : '0'); return p === 'granted';
  } catch { return false; }
}
/** 算出要提醒的：[{ at, title, body }]（纯算，测试用） */
export function notifPlan(s, t) {
  const out = [];
  const grow = (s.plots || []).filter((p) => p.crop);
  if (grow.length) { let last = 0, stuck = false; for (const p of grow) { const ms = F.msLeft(p, t); if (ms === null || ms === undefined) stuck = true; else last = Math.max(last, ms); } if (!stuck && last > 60e3) out.push({ at: t + last, title: '菜全熟了', body: '回农场收菜' }); }
  try { const ib = W.idleBox(s, t); if (s.wild && s.wild.idleAt && !ib.full) { const leftH = (cfg.stages.idleMaxH || 8) - (s.wild.bankH || 0) - (ib.hours || 0); if (leftH > 0) out.push({ at: t + leftH * 3600e3, title: '挂机篮满了', body: '去荒野收' }); } } catch { /* 没开荒野 */ }
  for (const e of s.expeditions || []) if (e && e.end && e.end > t) out.push({ at: e.end, title: '远征回来了', body: '英雄带东西回来了' });
  return out;
}
export function scheduleNotifs(s, t) {
  cancelNotifs(); if (!notifyOn()) return;
  for (const n of notifPlan(s, t)) timers.push(setTimeout(() => { try { new Notification(n.title, { body: n.body, tag: n.title }); } catch { /* 不让 */ } }, n.at - t));
}
export function cancelNotifs() { timers.forEach(clearTimeout); timers = []; }
/** main 里接一次：切后台排、回前台取消 */
export function attachNotify(getState, now) {
  if (typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { const s = getState(); if (s) scheduleNotifs(s, now()); } else cancelNotifs(); });
}
