// 订单板（1-03）：同时 3 / 4 / 6 张单；交付 → 金币 + 经验。
// 12-09（设计12A 第五节 1）：每天最多 40 单（北京时间 0 点重置，交 / 丢都算一单）；空位按「今天第几单」冷却 15 秒 / 1 分 / 4 分 / 10 分再补；每 10 单一个小宝箱。
// s.orders[i] = 一张单 { id, need:[{id,n}], gold, exp, face }，或空位 { wait: 补单时间 }；s.ordDay = { day, n: 今天第几单, box: [领过的档 1～4] }
import { ally } from './allybonus.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { itemInfo, unlockedItems } from './items.js';
import { itemCount, takeItem } from './store.js';
import { goodsMakeable } from './workshop.js';
import { addGold, addExp } from './level.js';
import { stationBonus } from './station.js';
import { addRes } from './herogrow.js';
import { dayNo } from './gacha.js';

const H = () => cfg.home.orders;
/** 下一个北京时间 0 点（ms） */
export const nextDayStart = (t) => { const off = cfg.gacha.dayOffsetH * 3600e3; return (dayNo(t) + 1) * 86400e3 - off; };
/** 过了 0 点：今天的单数清零、等「明天」的空位马上补 */
export function rollOrderDay(s, t) {
  const d = dayNo(t);
  if (!s.ordDay || s.ordDay.day !== d) {
    s.ordDay = { day: d, n: 0, box: [] };
    for (const o of s.orders) if (o.wait !== undefined && o.wait > t) o.wait = 0;
    return true;
  }
  return false;
}
/** 交 / 丢了今天第 k 单之后，空位等多少秒 */
export const cdAfter = (k) => { for (const [to, sec] of H().cdByIdx) if (k <= to) return sec; return H().cdByIdx[H().cdByIdx.length - 1][1]; };
/** 今天：{ n, max, left, full, boxes:[{ i, at, state: 'got' | 'ready' | 'later', reward }] } */
export function orderDayView(s, t) {
  rollOrderDay(s, t);
  const max = H().perDay + (s.orderBonus || 0), n = s.ordDay.n, boxes = [];
  for (let i = 1; i * H().boxEvery <= max; i++) boxes.push({ i, at: i * H().boxEvery, state: s.ordDay.box.includes(i) ? 'got' : n >= i * H().boxEvery ? 'ready' : 'later', reward: orderBoxReward(s) });
  return { n, max, left: Math.max(0, max - n), full: n >= max, boxes };
}
export const orderBoxReward = (s) => ({ gold: H().box.goldPerLv * s.lv, hourglass: H().box.hourglass, fhCoin: H().box.fhCoin });
/** 领第 i 个小宝箱 → { ok, reward } ；reason：later / got */
export function claimOrderBox(s, i, t) {
  const v = orderDayView(s, t).boxes.find((b) => b.i === i);
  if (!v) return { ok: false, reason: 'bad' };
  if (v.state !== 'ready') return { ok: false, reason: v.state };
  s.ordDay.box.push(i);
  const r = v.reward; addGold(s, r.gold, 'orderBox'); addRes(s, 'hourglass', r.hourglass, 'orderBox'); addRes(s, 'fhCoin', r.fhCoin, 'orderBox');
  bus.emit('orderBox', { i, reward: r });
  return { ok: true, reward: r };
}
/** 这一单算上以后，还能不能再出新单（板上的单 + 今天已做的 < 上限） */
const canIssue = (s) => s.ordDay.n + s.orders.filter((o) => o.wait === undefined).length < H().perDay + (s.orderBonus || 0);
function afterAction(s, idx, t) {
  s.ordDay.n += 1;
  s.orders[idx] = { wait: t + cdAfter(s.ordDay.n) * 1000 };
}

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** 这个等级同时几张单 */
export function orderSlots(lv) {
  let n = 0;
  for (const [l, c] of Object.entries(cfg.orders.slotsByLv)) if (lv >= +l) n = Math.max(n, c);
  return n;
}
/** 一样东西要多少秒：作物 = 生长秒，菜 = 做菜秒 */
const secOf = (id) => (cfg.crop[id] ? cfg.crop[id].grow : cfg.recipe?.[id]?.time || goodsSec(id) || 60);
/** 7-05 加工品：按做它的那个配方的时间 */
const goodsSec = (id) => { for (const w of Object.values(cfg.workshops?.workshops || {})) { const r = w.recipes.find((x) => x.out === id); if (r) return r.time / (r.n || 1); } return 0; };
/** 每样东西个数上限：min(qty.max, max(1, round(qtyBySec ÷ 秒数))) */
export const secOfItem = (id) => secOf(id);
export const qtyCap = (id) => Math.min(cfg.orders.qty.max, Math.max(1, Math.round(cfg.orders.qtyBySec / secOf(id))));
/** 一张单的总时间（秒）：作物按 6 块地一起长，菜按厨房一个接一个做 */
export const orderSec = (need) => need.reduce((a, { id, n }) => a + (cfg.crop[id] ? (n * secOf(id)) / cfg.orders.parallelPlots : n * secOf(id)), 0);
/** 压到 maxOrderSec 以内：先减占时间最多那样的个数，都是 1 了还超就去掉最费时的那样（至少留 1 样） */
export function capOrder(need) {
  const max = cfg.orders.maxOrderSec;
  const part = (x) => orderSec([x]);
  while (orderSec(need) > max) {
    const big = need.filter((x) => x.n > 1).sort((a, b) => part(b) - part(a))[0];
    if (big) big.n -= 1;
    else if (need.length > 1) need.splice(need.indexOf(need.slice().sort((a, b) => part(b) - part(a))[0]), 1);
    else break;
  }
  return need;
}
/** 订单 / 居民需求能要的东西（已解锁、做得出来的） */
export const orderPool = (s) => unlockedItems(s.lv).filter((it) => (it.kind === 'goods' ? goodsMakeable(s, it.id) : it.kind !== 'dish' || (s.kitchen?.built && Object.keys(cfg.recipe[it.id]?.need || {}).every((k) => cfg.crop[k] || (cfg.items || []).some((x) => x.id === k && x.order && x.unlock <= s.lv)))));
/** 随机出一张单（从已解锁的作物 / 菜里挑） */
export function makeOrder(s) {
  const O = cfg.orders;
  const pool = orderPool(s);
  const k = Math.min(rnd(O.kinds.min, O.kinds.max), pool.length);
  const need = [];
  // 当前任务要「用 X 交单」、板上又没有带 X 的单：这张单一定带上 X（不然任务卡住）
  const q = cfg.quests[s.quest?.idx];
  if (q && q.type === 'order' && q.item && !s.quest.done && pool.some((it) => it.id === q.item) && !s.orders.some((o) => o.need && o.need.some((x) => x.id === q.item))) {
    pool.splice(pool.findIndex((it) => it.id === q.item), 1);
    need.push({ id: q.item, n: rnd(1, Math.min(2, qtyCap(q.item))) });
  }
  for (let i = need.length; i < k; i++) {
    const it = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    need.push({ id: it.id, n: rnd(O.qty.min, qtyCap(it.id)) });
  }
  capOrder(need);
  return { id: nextId(s), need, ...orderReward(need), face: rnd(0, O.faces - 1) };
}
/** 奖励：卖价合计 × 1.5、收获经验合计 × 2（菜按原料的经验算：items 里的 orderExp） */
export function orderReward(need) {
  let sell = 0, exp = 0;
  for (const { id, n } of need) { const it = itemInfo(id); sell += it.sell * n; exp += (it.orderExp ?? it.exp) * n; }
  return { gold: Math.round(sell * cfg.orders.goldMul), exp: Math.round(exp * cfg.orders.expMul) };
}
function nextId(s) { s.stats.orderSeq = (s.stats.orderSeq || 0) + 1; return s.stats.orderSeq; }

/** 补单：空位到时间就出新单；等级涨了加空位（马上出单）。界面每次打开 / 每秒调一下 */
export function settleOrders(s, t) {
  rollOrderDay(s, t);
  const want = orderSlots(s.lv);
  while (s.orders.length < want) s.orders.push({ wait: 0 });
  let added = 0;
  for (let i = 0; i < s.orders.length; i++) {
    const o = s.orders[i];
    if (o.wait === undefined || o.wait > t) continue;
    if (canIssue(s)) { s.orders[i] = makeOrder(s); added++; }
    else o.wait = nextDayStart(t); // 今天 40 单满了：板子写「明天再来」
  }
  if (added) bus.emit('ordersNew', { n: added });
  return added;
}

// ---------- 查询 ----------
export const isWaiting = (o) => o.wait !== undefined;
/** 每样要的东西：[{ id, n, have, ok }]（不够的界面标红） */
export const orderLines = (s, o) => o.need.map(({ id, n }) => ({ id, n, have: itemCount(s, id), ok: itemCount(s, id) >= n }));
export const canDeliver = (s, o) => !isWaiting(o) && o.need.every(({ id, n }) => itemCount(s, id) >= n);
/** 订单板头上的数字：能交的单数 */
export const deliverableCount = (s) => s.orders.filter((o) => canDeliver(s, o)).length;
/** 空位还要等多少毫秒（倒计时）；不是空位返回 null */
export const waitLeft = (o, t) => (isWaiting(o) ? Math.max(0, o.wait - t) : null);

// ---------- 动作 ----------
export function deliver(s, idx, t) {
  const o = s.orders[idx];
  if (!o || isWaiting(o)) return { ok: false, reason: 'noOrder' };
  if (!canDeliver(s, o)) return { ok: false, reason: 'notEnough' };
  rollOrderDay(s, t);
  if (s.ordDay.n >= H().perDay + (s.orderBonus || 0)) return { ok: false, reason: 'dayMax' };
  for (const { id, n } of o.need) takeItem(s, id, n);
  afterAction(s, idx, t);
  s.stats.orders = (s.stats.orders || 0) + 1;
  bus.emit('orderDone', { idx, need: o.need, gold: o.gold, exp: o.exp });
  addGold(s, o.gold, 'order');
  const exp = Math.round(o.exp * (1 + stationBonus(s, 'orders', 'orderExp') + ally(s, 'orderExp'))); // 9-03 科技「勤劳」 // 星星占卜师 / N、R 效率
  addExp(s, exp, 'order');
  addRes(s, 'fhCoin', H().fhCoinPerOrder, 'order'); // 12-09：农舍币（12-11 农舍科技用）
  return { ok: true, gold: o.gold, exp, fhCoin: H().fhCoinPerOrder };
}
export function discard(s, idx, t) {
  const o = s.orders[idx];
  if (!o || isWaiting(o)) return { ok: false, reason: 'noOrder' };
  rollOrderDay(s, t);
  afterAction(s, idx, t);
  bus.emit('orderDiscard', { idx });
  return { ok: true };
}
