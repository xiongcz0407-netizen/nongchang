// 离线补算（所有系统）：最多算 8 小时（levels.json offlineMaxH），多出的时间不算。读档后调一次。
// 1-08：顺便记下「你不在的时候」（设计05 第二节 6）→ s.offline，给离线回来弹窗用；一键全收 claimOffline。
import { cfg } from './config.js';
import { now } from './clock.js';
import { bus } from './events.js';
import { settlePlot, isMature, harvestAll } from './farm.js';
import { kitchenShift, collect } from './kitchen.js';

export const OFFLINE_MIN_MS = 2 * 60e3; // 离开不到 2 分钟不报

export function settleOfflineAll(s, t) {
  const last = s.t || t;
  const capT = Math.min(t, last + cfg.levels.offlineMaxH * 3600e3);
  const lost = t - capT;
  const wasMature = new Set(s.plots.filter((p) => isMature(p)).map((p) => p.id));
  const wasReady = s.kitchen.queue.filter((q) => q.end <= last).length;
  for (const p of s.plots) { settlePlot(p, capT); if (p.crop) p.at = Math.max(p.at, t); }
  kitchenShift(s, capT, lost);
  s.t = t;
  const away = t - last;
  if (away >= OFFLINE_MIN_MS) {
    const plots = {}, newPlots = {};
    for (const p of s.plots) if (isMature(p)) { plots[p.crop] = (plots[p.crop] || 0) + 1; if (!wasMature.has(p.id)) newPlots[p.crop] = (newPlots[p.crop] || 0) + 1; }
    const dishes = {};
    for (const q of s.kitchen.queue) if (q.end <= t) dishes[q.id] = (dishes[q.id] || 0) + 1;
    const orders = s.orders.filter((o) => o.wait !== undefined && o.wait <= t).length;
    s.offline = { away, counted: capT - last, at: t, plots, newPlots, dishes, newDishes: Math.max(0, Object.values(dishes).reduce((a, b) => a + b, 0) - wasReady), orders };
    bus.emit('offline', offlineReport(s));
  }
  return { away, counted: capT - last };
}

/** 离线回来弹窗用：{ away(毫秒), counted(算了多久，最多 8 小时), plots:{作物: 熟了几块}, dishes:{菜: 几份}, orders(补了几张单) }；
 *  离开不到 2 分钟、已经收过、或者什么都没有 → null */
export function offlineReport(s) {
  const o = s.offline;
  if (!o) return null;
  const n = (m) => Object.values(m || {}).reduce((a, b) => a + b, 0);
  if (!n(o.plots) && !n(o.dishes) && !o.orders) return null;
  return { away: o.away, counted: o.counted, plots: { ...o.plots }, dishes: { ...o.dishes }, orders: o.orders };
}

/** 一键全收：熟的地全收、做好的菜全领（仓库满了停）。返回 { plots:{作物:n}, dishes:{菜:n}, exp, full } ；之后不再报 */
export function claimOffline(s, t = now()) {
  const h = harvestAll(s, t);
  const c = s.kitchen.built ? collect(s, t) : { items: {}, exp: 0, full: false, n: 0 };
  s.offline = null;
  const r = { ok: h.n + c.n > 0, plots: h.items, dishes: c.items, exp: h.exp + c.exp, full: h.full || c.full };
  bus.emit('offlineClaim', r);
  return r;
}
/** 不收、关掉弹窗 */
export function dismissOffline(s) { s.offline = null; }
