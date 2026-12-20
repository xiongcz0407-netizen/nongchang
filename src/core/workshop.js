// 加工坊 4 栋（7-05，设计08 第六节）：18 级开。照厨房：要工人（空闲人口）、排队、自动；5 级（排队格 +、时间 −、还人）。
// s.ws[id] = { lv, queue: [{ r(配方 id), end }], auto: 配方 id | null }
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, spendGold } from './level.js';
import { itemCount, takeItem, addItem, storeFree } from './store.js';
import { freeWorkers } from './buildings.js';
import { addItemSource } from './items.js';

const W = () => cfg.workshops;
const L = () => cfg.workshops.levels;
export const workshopOpen = (s) => hasFeature(s, 'workshop');
export const WORKSHOPS = () => Object.keys(W().workshops);
const recipeOf = (r) => { for (const w of Object.values(W().workshops)) { const x = w.recipes.find((y) => y.id === r); if (x) return x; } return null; };
export const goodsInfo = (id) => W().goods?.[id] || null;

// 加工品进物品表（订单、仓库、卖都按 id 查）；unlock = 加工坊开放等级，订单另外要那栋建好了才出（orders.js）
addItemSource(() => Object.entries(cfg.workshops?.goods || {}).map(([id, g]) => ({ id, kind: 'goods', name: g.name, art: g.art, sell: g.sell, exp: 0, orderExp: g.exp, unlock: (cfg.levels.features && Object.entries(cfg.levels.features).find(([, l]) => l.some((f) => f.id === 'workshop'))?.[0] | 0) || 18 })));
/** 订单能不能要这样加工品：做它的那栋建好了 */
export const goodsMakeable = (s, id) => Object.entries(W().workshops).some(([wid, w]) => s.ws[wid] && w.recipes.some((r) => r.out === id));

/** o.paid：construct 到点了建（金币和工人开工时已经扣 / 占了） */
export function buildWorkshop(s, id, o = {}) {
  const w = W().workshops[id]; if (!w) return { ok: false, reason: 'bad' };
  if (!workshopOpen(s)) return { ok: false, reason: 'locked' };
  if (s.ws[id]) return { ok: false, reason: 'built' };
  if (!o.paid && freeWorkers(s) < w.workers) return { ok: false, reason: 'workers', lack: w.workers - freeWorkers(s) };
  if (!o.paid && !spendGold(s, w.price, 'build')) return { ok: false, reason: 'gold' };
  s.ws[id] = { lv: 0, queue: [], auto: null }; if (!o.paid) s.pop.used += w.workers;
  bus.emit('built', { id }); return { ok: true };
}
export const wsSlots = (s, id) => L().queue[s.ws[id]?.lv || 0];
export const wsTimeMs = (s, id, r) => Math.round(recipeOf(r).time * 1000 * L().timeMul[s.ws[id]?.lv || 0]);
/** 面板：{ built, lv, slots, queue:[{ r, out, end, left, ready }], recipes:[{ id, out, n, need, time, can }], up: { price, can, reason } } */
export function workshopView(s, id, t) {
  const w = W().workshops[id], x = s.ws[id];
  if (!x) return { built: false, name: w.name, price: w.price, workers: w.workers };
  const lv = x.lv, up = lv >= L().queue.length - 1 ? { max: true } : { price: L().upgradePrice[lv], can: s.gold >= L().upgradePrice[lv] };
  return {
    built: true, name: w.name, lv, slots: wsSlots(s, id), auto: x.auto,
    queue: x.queue.map((q) => ({ r: q.r, out: recipeOf(q.r).out, end: q.end, left: Math.max(0, q.end - t), ready: t >= q.end })),
    recipes: w.recipes.map((r) => ({ ...r, timeMs: wsTimeMs(s, id, r.id), can: Object.entries(r.need).every(([k, n]) => itemCount(s, k) >= n) })), up,
  };
}
/** 排一份 → { ok, end } ；reason：notBuilt / full / need / bad */
export function wsProduce(s, id, r, t) {
  const x = s.ws[id]; if (!x) return { ok: false, reason: 'notBuilt' };
  const rec = W().workshops[id].recipes.find((y) => y.id === r); if (!rec) return { ok: false, reason: 'bad' };
  if (x.queue.length >= wsSlots(s, id)) return { ok: false, reason: 'full' };
  if (!Object.entries(rec.need).every(([k, n]) => itemCount(s, k) >= n)) return { ok: false, reason: 'need' };
  for (const [k, n] of Object.entries(rec.need)) takeItem(s, k, n);
  const last = x.queue[x.queue.length - 1], start = Math.max(t, last ? last.end : t), end = start + wsTimeMs(s, id, r);
  x.queue.push({ r, end }); bus.emit('wsStart', { id, r, end }); return { ok: true, end };
}
/** 收做好的（仓库满了留着）→ { n, items } */
export function wsCollect(s, id, t) {
  const x = s.ws[id]; if (!x) return { n: 0, items: {} };
  const keep = [], items = {}; let n = 0;
  for (const q of x.queue) {
    const rec = recipeOf(q.r);
    if (q.end > t || storeFree(s) < rec.n || !addItem(s, rec.out, rec.n)) { keep.push(q); continue; }
    items[rec.out] = (items[rec.out] || 0) + rec.n; n += rec.n;
  }
  x.queue = keep; if (n) bus.emit('wsDone', { id, items });
  return { n, items };
}
export function wsUpgrade(s, id, o = {}) {
  const x = s.ws[id]; if (!x) return { ok: false, reason: 'notBuilt' };
  if (x.lv >= L().queue.length - 1) return { ok: false, reason: 'max' };
  if (!o.paid && !spendGold(s, L().upgradePrice[x.lv], 'wsUp')) return { ok: false, reason: 'gold' };
  x.lv += 1; const back = L().workersBack[x.lv] - L().workersBack[x.lv - 1]; if (back > 0) s.pop.used -= back;
  bus.emit('wsUp', { id, lv: x.lv }); return { ok: true, lv: x.lv, workersBack: back };
}
/** 自动：设一个配方，空了就自动排（原料够才排）；null 关掉 */
export function wsSetAuto(s, id, r) { const x = s.ws[id]; if (!x) return { ok: false }; x.auto = r || null; return { ok: true }; }
/** 每秒调：收做好的、按自动配方补满 → 有变化返回 true */
export function wsTick(s, t) {
  let ch = false;
  for (const id of Object.keys(s.ws || {})) {
    const x = s.ws[id];
    if (!x.auto) continue;
    if (wsCollect(s, id, t).n) ch = true;
    while (x.queue.length < wsSlots(s, id) && wsProduce(s, id, x.auto, t).ok) ch = true;
  }
  return ch;
}
