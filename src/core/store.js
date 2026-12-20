// 仓库：store = { lv, cap, items: { id: 数量 } }。容量按东西总个数算。
import { ally } from './allybonus.js';
import { bus } from './events.js';
import { cfg } from './config.js';
import { itemInfo } from './items.js';
import { addGold, spendGold } from './level.js';
import { stationBonus } from './station.js';

export const storeUsed = (s) => Object.values(s.store.items).reduce((a, b) => a + b, 0);
export const storeFree = (s) => Math.max(0, s.store.cap - storeUsed(s));
export const itemCount = (s, id) => s.store.items[id] || 0;

/** 放进仓库：放不下就一个也不放，返回 false，发事件 storeFull */
export function addItem(s, id, n = 1) {
  if (storeFree(s) < n) { bus.emit('storeFull', { id, n }); return false; }
  s.store.items[id] = itemCount(s, id) + n;
  bus.emit('store', { id, n });
  return true;
}
/** 拿出：不够返回 false 不拿 */
export function takeItem(s, id, n = 1) {
  if (itemCount(s, id) < n) return false;
  s.store.items[id] -= n;
  if (!s.store.items[id]) delete s.store.items[id];
  bus.emit('store', { id, n: -n });
  return true;
}

// ---------- 1-03：卖出、升级 ----------

/** 卖出 n 个 → 金币；返回 { ok, gold } */
export function sell(s, id, n) {
  n = Math.floor(n);
  const it = itemInfo(id);
  if (!it || !(n > 0)) return { ok: false, reason: 'bad' };
  if (!takeItem(s, id, n)) return { ok: false, reason: 'notEnough' };
  const gold = Math.round(it.sell * n * (1 + stationBonus(s, 'store', 'sellBonus') + ally(s, 'sell'))); // 机械牛仔 / N、R 效率
  addGold(s, gold, 'sell');
  bus.emit('sold', { id, n, gold });
  return { ok: true, gold };
}
/** 卖出能拿多少钱（−/+ 时显示） */
export const sellValue = (id, n, s = null) => Math.round((itemInfo(id)?.sell || 0) * n * (1 + (s ? stationBonus(s, 'store', 'sellBonus') : 0)));
/** 仓库升级信息：{ lv, cap, nextCap, price, can, reason } ；满级 nextCap = null */
export function storeUpgradeInfo(s) {
  const lv = s.store.lv || 0, C = cfg.store;
  if (lv >= C.caps.length - 1) return { lv, cap: s.store.cap, nextCap: null, price: 0, can: false, reason: 'max' };
  const price = C.upgradePrice[lv];
  return { lv, cap: s.store.cap, nextCap: C.caps[lv + 1], price, can: s.gold >= price, reason: s.gold >= price ? null : 'gold' };
}
/** 马上升一级。12-09 起玩家走 construct.startUp，到点了用 { paid: true } 调这里 */
export function upgradeStore(s, o = {}) {
  const u = storeUpgradeInfo(s);
  if (!u.can && !(o.paid && u.reason === 'gold')) return { ok: false, reason: u.reason };
  if (!o.paid) spendGold(s, u.price, 'storeUp');
  s.store.lv = u.lv + 1; s.store.cap = u.nextCap;
  bus.emit('storeUp', { lv: s.store.lv, cap: s.store.cap });
  return { ok: true, cap: s.store.cap };
}
