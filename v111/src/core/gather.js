// 采集设施（12-09，设计12A 第五节 7）：满了就停、离线也产（按时间现算）。
// 鱼塘（14 级）：每 30 分钟 1 条鱼，塘里最多存 6 条；收进仓库（仓库满了收不下的留在塘里）。s.pond = { at（从这个时间开始数）, fish }
// 拾荒车（17 级）：派一趟 1 小时，回来带木头 / 铁矿、10% 蓝图；次数最多存 3，每 2 小时回 1 次。s.cart = { n, at（上次回次数的时间）, trip: { end } | null }
import { addRelic, randomRelic, relicOpen } from './growth.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { addItem, storeFree } from './store.js';
import { addRes } from './herogrow.js';

const P = () => cfg.home.pond, C = () => cfg.home.cart, MIN = 60e3;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// ---------- 鱼塘 ----------
export const pondOpen = (s) => hasFeature(s, P().feature);
function pondSettle(s, t) {
  if (!s.pond) s.pond = { at: t, fish: 0 };
  const p = s.pond, step = P().everyMin * MIN;
  if (p.fish >= P().cap) { p.at = t; return; }
  const k = Math.floor((t - p.at) / step);
  if (k > 0) { p.fish = Math.min(P().cap, p.fish + k); p.at = p.fish >= P().cap ? t : p.at + k * step; }
}
/** { open, fish, cap, full, next（下一条还要多少毫秒，满了 null） } */
export function pondView(s, t) {
  if (!pondOpen(s)) return { open: false };
  pondSettle(s, t);
  const full = s.pond.fish >= P().cap;
  return { open: true, fish: s.pond.fish, cap: P().cap, full, next: full ? null : s.pond.at + P().everyMin * MIN - t };
}
/** 收鱼进仓库 → { ok, n } ；reason：locked / empty / store */
export function collectPond(s, t) {
  if (!pondOpen(s)) return { ok: false, reason: 'locked' };
  pondSettle(s, t);
  const n = Math.min(s.pond.fish, storeFree(s));
  if (!s.pond.fish) return { ok: false, reason: 'empty' };
  if (n <= 0) return { ok: false, reason: 'store' };
  const wasFull = s.pond.fish >= P().cap;
  addItem(s, P().item, n); s.pond.fish -= n; if (wasFull) s.pond.at = t;
  bus.emit('pondCollect', { n });
  return { ok: true, n };
}

// ---------- 拾荒车 ----------
export const cartOpen = (s) => hasFeature(s, C().feature);
function cartSettle(s, t) {
  if (!s.cart) s.cart = { n: C().maxCharges, at: t, trip: null };
  const c = s.cart, step = C().chargeEveryMin * MIN;
  if (c.n >= C().maxCharges) { c.at = t; return; }
  const k = Math.floor((t - c.at) / step);
  if (k > 0) { c.n = Math.min(C().maxCharges, c.n + k); c.at = c.n >= C().maxCharges ? t : c.at + k * step; }
}
/** { open, n, max, nextCharge, trip: { end, left, back } | null, can } */
export function cartView(s, t) {
  if (!cartOpen(s)) return { open: false };
  cartSettle(s, t);
  const c = s.cart, trip = c.trip ? { end: c.trip.end, left: Math.max(0, c.trip.end - t), back: t >= c.trip.end } : null;
  return { open: true, n: c.n, max: C().maxCharges, nextCharge: c.n >= C().maxCharges ? null : c.at + C().chargeEveryMin * MIN - t, trip, can: !c.trip && c.n > 0 };
}
/** 派车 → { ok, end } ；reason：locked / busy / none */
export function sendCart(s, t) {
  const v = cartView(s, t); if (!v.open) return { ok: false, reason: 'locked' };
  if (v.trip) return { ok: false, reason: 'busy' };
  if (v.n <= 0) return { ok: false, reason: 'none' };
  const wasFull = s.cart.n >= C().maxCharges;
  s.cart.n -= 1; if (wasFull) s.cart.at = t;
  s.cart.trip = { end: t + C().tripMin * MIN };
  bus.emit('cartSend', { end: s.cart.trip.end });
  return { ok: true, end: s.cart.trip.end };
}
/** 车回来了领东西 → { ok, items: { wood, iron, blueprint? } } ；reason：none / later */
export function collectCart(s, t) {
  const v = cartView(s, t); if (!v.open || !v.trip) return { ok: false, reason: 'none' };
  if (!v.trip.back) return { ok: false, reason: 'later' };
  const L = C().loot, items = { wood: rnd(...L.wood), iron: rnd(...L.iron) };
  if (Math.random() < C().blueprintP) items.blueprint = 1;
  if (relicOpen(s) && Math.random() < cfg.growth.relic.cartP) items.relic = addRelic(s, randomRelic())?.id; // 12-11 藏品 5%
  addItem(s, 'wood', items.wood) || (s.store.items.wood = (s.store.items.wood || 0) + items.wood); // 仓库满了也放进去，不丢（同荒野的肉蛋）
  addRes(s, 'iron', items.iron, 'cart'); if (items.blueprint) addRes(s, 'blueprint', 1, 'cart');
  s.cart.trip = null;
  bus.emit('cartBack', { items });
  return { ok: true, items };
}
