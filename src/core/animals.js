// 养动物 + 饲料机（7-04，设计08 第五节）：16 级开。
//   饲料机：玉米 1 → 饲料 4（小麦 2 → 饲料 4，7-05 有小麦以后能用），排队 3 格，饲料放 s.res.feed
//   鸡舍 / 牛棚 / 猪圈 / 狗窝：建了一开始 2 只，能再买；一只吃 1 份饲料产 1 个（蛋 / 牛奶 / 肉 / 草料精华）；产好了收
//   建房子时头领（守护兽）跟着来：s.guards[leader] = { lv: 1, q: 'R', affixes: [] }
// s.farm2.feedmill = { built, queue: [{ r(配方下标), end }] }；s.pens[id] = { n, ends: [] }
import { rollLines } from './growth.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, spendGold } from './level.js';
import { itemCount, takeItem, addItem } from './store.js';
import { addRes } from './herogrow.js';

const A = () => cfg.animals;
export const animalsOpen = (s) => hasFeature(s, 'animals');
export const PENS = () => Object.keys(A().buildings);

// ---------- 饲料机 ----------
export function buildFeedmill(s) {
  if (!animalsOpen(s)) return { ok: false, reason: 'locked' };
  if (s.farm2.feedmill.built) return { ok: false, reason: 'built' };
  if (!spendGold(s, A().feedmill.price, 'build')) return { ok: false, reason: 'gold' };
  s.farm2.feedmill.built = true; bus.emit('built', { id: 'feedmill' }); return { ok: true };
}
/** 配方（原料没有的不列，比如还没有小麦）：[{ i, need, out, min, can }] */
export function feedRecipes(s) {
  return A().feedmill.recipes.map((r, i) => ({ i, ...r, can: Object.entries(r.need).every(([k, n]) => itemCount(s, k) >= n) })).filter((r) => Object.keys(r.need).every((k) => cfg.crop[k]));
}
/** 放一份进饲料机（排在最后一个后面）→ { ok, end } ；reason：locked / full / need */
export function makeFeed(s, i, t) {
  const F = s.farm2.feedmill; if (!F.built) return { ok: false, reason: 'locked' };
  if (F.queue.length >= A().feedmill.queue) return { ok: false, reason: 'full' };
  const r = A().feedmill.recipes[i]; if (!r || !Object.keys(r.need).every((k) => cfg.crop[k])) return { ok: false, reason: 'bad' };
  if (!Object.entries(r.need).every(([k, n]) => itemCount(s, k) >= n)) return { ok: false, reason: 'need' };
  for (const [k, n] of Object.entries(r.need)) takeItem(s, k, n);
  const start = Math.max(t, F.queue.length ? F.queue[F.queue.length - 1].end : t), end = start + r.min * 60e3;
  F.queue.push({ r: i, end }); bus.emit('feedStart', { end }); return { ok: true, end };
}
/** 收做好的饲料 → 收了几份 */
export function collectFeed(s, t) {
  const F = s.farm2.feedmill; let n = 0;
  F.queue = F.queue.filter((q) => { if (q.end <= t) { n += A().feedmill.recipes[q.r].out; return false; } return true; });
  if (n) { addRes(s, 'feed', n, 'feedmill'); bus.emit('feedDone', { n }); }
  return n;
}

// ---------- 动物房子 ----------
export function buildPen(s, id, t, o = {}) {
  const b = A().buildings[id]; if (!b) return { ok: false, reason: 'bad' };
  if (!animalsOpen(s)) return { ok: false, reason: 'locked' };
  if (s.pens[id]) return { ok: false, reason: 'built' };
  if (!o.paid && !spendGold(s, b.price, 'build')) return { ok: false, reason: 'gold' };
  s.pens[id] = { n: b.animals[0], ends: Array(b.animals[0]).fill(0) };
  if (!s.guards[b.leader]) s.guards[b.leader] = { lv: 1, q: 'R', affixes: [], lines: rollLines() }; // 12-11 守护兽 3 条（全体英雄生效） // 头领跟着来
  bus.emit('built', { id }); bus.emit('guardNew', { id: b.leader });
  return { ok: true };
}
/** 再买一只 → { ok } ；reason：max / gold */
export function buyAnimal(s, id) {
  const b = A().buildings[id], p = s.pens[id]; if (!p) return { ok: false, reason: 'notBuilt' };
  if (p.n >= b.animals[1]) return { ok: false, reason: 'max' };
  if (!spendGold(s, b.animalPrice[p.n], 'animal')) return { ok: false, reason: 'gold' };
  p.n += 1; p.ends.push(0); bus.emit('animalNew', { id, n: p.n }); return { ok: true };
}
/** 喂：每只空着的吃 1 份饲料开始产 → 喂了几只 */
export function feedPen(s, id, t) {
  const b = A().buildings[id], p = s.pens[id]; if (!p) return 0;
  let n = 0;
  for (let i = 0; i < p.n; i++) if (!p.ends[i] && (s.res.feed || 0) > 0) { s.res.feed -= 1; p.ends[i] = t + b.min * 60e3; n++; }
  if (n) bus.emit('penFed', { id, n });
  return n;
}
/** 收产好的 → 收了几个（仓库满了蛋 / 奶 / 肉留在动物身上下次收） */
export function collectPen(s, id, t) {
  const b = A().buildings[id], p = s.pens[id]; if (!p) return 0;
  let n = 0;
  for (let i = 0; i < p.n; i++) {
    if (!p.ends[i] || p.ends[i] > t) continue;
    if (b.product.item) { if (!addItem(s, b.product.item, 1)) break; } else addRes(s, b.product.res, 1, 'pen');
    p.ends[i] = 0; n++;
  }
  if (n) bus.emit('penCollect', { id, n, product: b.product });
  return n;
}
/** 房子面板 / 头上气泡：{ built, n, max, busy, ready, idle, next(最早产好的时间), product, nextPrice } */
export function penView(s, id, t) {
  const b = A().buildings[id], p = s.pens[id];
  if (!p) return { built: false, price: b.price, name: b.name };
  const busy = p.ends.filter((e) => e > t).length, ready = p.ends.filter((e) => e && e <= t).length;
  return { built: true, name: b.name, n: p.n, max: b.animals[1], busy, ready, idle: p.n - busy - ready, next: Math.min(...p.ends.filter((e) => e > t), Infinity), product: b.product, nextPrice: p.n < b.animals[1] ? b.animalPrice[p.n] : null };
}
