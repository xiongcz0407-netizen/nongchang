// 厨房（1-04）：菜谱、排队格、按时间做菜（一个接一个）、领取、升级。
// s.kitchen = { built, builtAt, lv, queue:[{ id, start, end }] }
// 排队：加进来时排在最后一个后面（start = max(现在, 上一个 end)），所以离线也照常一个接一个做。
// 做好的占着格子直到领取；领取进仓库 + 菜的经验。
import { ally } from './allybonus.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { addItemSource } from './items.js';
import { addUnlockProvider, addExp, spendGold } from './level.js';
import { itemCount, takeItem, addItem, storeFree } from './store.js';
import { stationBonus } from './station.js';

// 菜进物品表：订单经验按原料算（orderExp）
addItemSource(() => cfg.recipes.map((r) => ({
  id: r.id, kind: 'dish', name: r.name, art: r.art, sell: r.sell, exp: r.exp, unlock: r.unlock,
  orderExp: Object.entries(r.need).reduce((a, [id, n]) => a + (cfg.crop[id]?.exp || 0) * n, 0),
})));
// 升级弹窗「新开放」里加菜谱
addUnlockProvider((lv) => cfg.recipes.filter((r) => r.unlock === lv).map((r) => ({ kind: 'recipe', id: r.id, name: r.name, art: r.art })));

const K = () => cfg.buildings.kitchen;
/** 排队格：厨房等级定 + 烤面包师驻场 +1 */
export const queueSlots = (s) => K().queue[s.kitchen.lv || 0] + Math.round(stationBonus(s, 'kitchen', 'queuePlus'));
/** 做一道菜要多少毫秒：南瓜女巫 −25%、N / R 效率 */
export const cookMs = (s, id) => Math.max(1000, Math.round(cfg.recipe[id].time * 1000 * Math.max(0.3, 1 + stationBonus(s, 'kitchen', 'cookTime') + ally(s, 'cook'))));
/** 菜谱解锁：按等级；荒野解锁的（玉米烙、南瓜粥）看通了第几章 */
export const recipeUnlocked = (s, r) => (r.unlockChapter ? (s.wild?.chapterDone || 0) >= r.unlockChapter : r.unlock <= s.lv);
export const recipesFor = (s) => cfg.recipes.filter((r) => recipeUnlocked(s, r));

/** 菜谱格子用：{ id, name, art, time(秒), lines:[{id, n, have, ok}], ok, count(仓库里有几份) } */
export function recipeView(s, id) {
  const r = cfg.recipe[id];
  const lines = Object.entries(r.need).map(([iid, n]) => ({ id: iid, n, have: itemCount(s, iid), ok: itemCount(s, iid) >= n }));
  return { id, name: r.name, art: r.art, time: r.time, lines, ok: lines.every((l) => l.ok), count: itemCount(s, id) };
}
/** 排队格：[{ id, art, start, end, done, msLeft, progress(0～1) }]，长度 = 已排的；空格界面按 queueSlots 补 */
export function queueView(s, t) {
  return s.kitchen.queue.map((q) => {
    const done = t >= q.end, run = t >= q.start && !done;
    return { id: q.id, art: cfg.recipe[q.id].art, start: q.start, end: q.end, done, running: run, msLeft: Math.max(0, q.end - t), progress: done ? 1 : run ? (t - q.start) / (q.end - q.start) : 0 };
  });
}
export const readyCount = (s, t) => s.kitchen.queue.filter((q) => t >= q.end).length;
/** 厨房头上气泡要不要显示（有做好的） */
export const hasReady = (s, t) => readyCount(s, t) > 0;

/** 生产：扣原料、排到队尾。reason：'noKitchen' 'locked' 'full'（排队格满）'notEnough' */
export function produce(s, id, t) {
  if (!s.kitchen.built) return { ok: false, reason: 'noKitchen' };
  const r = cfg.recipe[id];
  if (!r || !recipeUnlocked(s, r)) return { ok: false, reason: 'locked' };
  if (s.kitchen.queue.length >= queueSlots(s)) return { ok: false, reason: 'full' };
  if (!recipeView(s, id).ok) return { ok: false, reason: 'notEnough' };
  for (const [iid, n] of Object.entries(r.need)) takeItem(s, iid, n);
  const last = s.kitchen.queue[s.kitchen.queue.length - 1];
  const start = Math.max(t, last ? last.end : 0);
  const end = start + cookMs(s, id);
  s.kitchen.queue.push({ id, start, end });
  bus.emit('cookStart', { id, end });
  return { ok: true, end };
}
/** 一键领取做好的：进仓库 + 经验；仓库满了剩下的留着。返回 { n, items, exp, full } */
export function collect(s, t) {
  const r = { ok: false, n: 0, items: {}, exp: 0, full: false };
  const keep = [];
  for (const q of s.kitchen.queue) {
    if (t < q.end || r.full) { keep.push(q); continue; }
    if (storeFree(s) < 1 || !addItem(s, q.id, 1)) { r.full = true; keep.push(q); continue; }
    let n = 1; const dbl = stationBonus(s, 'kitchen', 'cookDouble'); // 熊猫大厨：几率出双份（仓库放得下才多）
    if (dbl > 0 && Math.random() < dbl && addItem(s, q.id, 1)) n = 2;
    r.n++; r.items[q.id] = (r.items[q.id] || 0) + n; r.exp += cfg.recipe[q.id].exp;
  }
  s.kitchen.queue = keep;
  for (const [id, n] of Object.entries(r.items)) bus.emit('cooked', { id, n });
  if (r.exp) addExp(s, r.exp, 'cook');
  s.stats.cooked = (s.stats.cooked || 0) + r.n;
  r.ok = r.n > 0;
  return r;
}
/** 升级信息：{ lv, slots, nextSlots, price, can, reason }；满级 nextSlots = null */
export function kitchenUpgradeInfo(s) {
  const lv = s.kitchen.lv || 0;
  if (!s.kitchen.built) return { lv, slots: queueSlots(s), nextSlots: null, price: 0, can: false, reason: 'noKitchen' };
  if (lv >= K().queue.length - 1) return { lv, slots: queueSlots(s), nextSlots: null, price: 0, can: false, reason: 'max' };
  const price = K().upgradePrice[lv];
  return { lv, slots: queueSlots(s), nextSlots: K().queue[lv + 1], price, can: s.gold >= price, reason: s.gold >= price ? null : 'gold' };
}
/** 马上升一级。12-09 起玩家走 construct.startUp（蓝图 + 时间），到点了用 { paid: true } 调这里 */
export function upgradeKitchen(s, o = {}) {
  const u = kitchenUpgradeInfo(s);
  if (!u.can && !(o.paid && u.reason === 'gold')) return { ok: false, reason: u.reason };
  if (!o.paid) spendGold(s, u.price, 'kitchenUp');
  s.kitchen.lv = u.lv + 1;
  bus.emit('kitchenUp', { lv: s.kitchen.lv, slots: queueSlots(s) });
  return { ok: true, slots: queueSlots(s) };
}
/** 离线超过 8 小时：没做完的往后推（多出的时间不算） */
export function kitchenShift(s, capT, lostMs) {
  if (lostMs <= 0) return;
  for (const q of s.kitchen.queue) {
    if (q.end <= capT) continue;
    q.start += lostMs; q.end += lostMs; // 正在做的进度也停住

  }
}
