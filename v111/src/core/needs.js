// 居民每日需求（12-09，设计12A 第五节 2）：每天北京时间 0 点出 6 个，每个 = 某个居民想要「某样东西 × N」（N ≈ 3～8 分钟的产量）。
// 交了就满足：玩家经验（≈ 同等级一张订单的 2 倍）+ 农舍币 30；满足 3 个、6 个各开一个宝箱。
// s.needs = { day, list: [{ face, id, n, done }], boxes: [领过的 at] }
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { itemCount, takeItem } from './store.js';
import { orderPool, secOfItem, orderReward, orderSec } from './orders.js';
import { grant } from './grant.js';

const N = () => cfg.home.needs;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** 能要的东西：已解锁的里面最新的 latest 样（按解锁等级从高往低；验收 13-10：别出「小白菜 236」） */
export function needPool(s) {
  const all = orderPool(s).map((it) => ({ it, lv: it.unlock ?? 0 }));
  return all.sort((a, b) => b.lv - a.lv).slice(0, N().latest || 10).map((x) => x.it);
}
function makeNeed(s, used) {
  let pool = needPool(s).filter((it) => !used.has(it.id));
  if (!pool.length) pool = needPool(s);
  if (!pool.length) return null;
  const it = pool[Math.floor(Math.random() * pool.length)];
  const sec = rnd(N().secMin, N().secMax), par = cfg.crop[it.id] ? cfg.orders.parallelPlots : 1;
  const n = Math.max(N().nMin || 1, Math.min(N().nMax || 999, Math.round((sec * par) / secOfItem(it.id))));
  return { face: rnd(0, cfg.orders.faces - 1), id: it.id, n, done: false };
}
/** 过了 0 点出今天的 6 个 */
export function rollNeeds(s, t, lvRefresh = true) {
  const d = dayNo(t);
  if (s.needs && s.needs.day === d && s.needs.list.length) {
    if (!lvRefresh || s.needs.lv === s.lv) return false;
    // 验收 13-14：当天升了级，没交的、已经不在「最新 10 样」里的换成新的（交了的不动）
    s.needs.lv = s.lv; const ids = new Set(needPool(s).map((it) => it.id)), used = new Set(s.needs.list.map((x) => x.id)); let ch = 0;
    s.needs.list.forEach((x, i) => { if (x.done || ids.has(x.id)) return; const y = makeNeed(s, used); if (!y) return; used.add(y.id); s.needs.list[i] = y; ch++; });
    if (ch) bus.emit('needsNew', { n: ch });
    return ch > 0;
  }
  const used = new Set(), list = [];
  for (let i = 0; i < N().n; i++) { const x = makeNeed(s, used); if (!x) break; used.add(x.id); list.push(x); }
  s.needs = { day: d, lv: s.lv, list, boxes: [] };
  bus.emit('needsNew', { n: list.length });
  return true;
}
/** 满足一个给多少：经验 = 同样东西做成一张订单的经验（压到一张单的时长）× 2，农舍币 30 */
export function needReward(s, x) {
  const need = [{ id: x.id, n: x.n }], sec = orderSec(need), base = orderReward(need).exp;
  return { exp: Math.max(1, Math.round(base * Math.min(1, cfg.orders.maxOrderSec / Math.max(1, sec)) * N().expMul)), fhCoin: N().fhCoin };
}
/** 面板：{ list: [{ i, face, id, n, have, done, can, reward }], done, total, boxes: [{ at, reward, state }] } */
export function needsView(s, t) {
  rollNeeds(s, t);
  const list = s.needs.list.map((x, i) => ({ i, face: x.face, id: x.id, n: x.n, have: itemCount(s, x.id), done: x.done, can: !x.done && itemCount(s, x.id) >= x.n, reward: needReward(s, x) }));
  const done = list.filter((x) => x.done).length;
  return { list, done, total: list.length, boxes: N().boxes.map((b) => ({ at: b.at, reward: b.reward, state: s.needs.boxes.includes(b.at) ? 'got' : done >= b.at ? 'ready' : 'later' })) };
}
/** 居民头上冒「!」：有能交的 */
export const needsRedDot = (s, t) => needsView(s, t).list.some((x) => x.can) || needsView(s, t).boxes.some((b) => b.state === 'ready');
/** 交第 i 个 → { ok, reward } ；reason：done / notEnough / bad */
export function fulfillNeed(s, i, t) {
  rollNeeds(s, t, false); // 交的时候不换（换只在打开看的时候）
  const x = s.needs.list[i]; if (!x) return { ok: false, reason: 'bad' };
  if (x.done) return { ok: false, reason: 'done' };
  if (itemCount(s, x.id) < x.n) return { ok: false, reason: 'notEnough' };
  takeItem(s, x.id, x.n); x.done = true;
  const r = needReward(s, x); grant(s, r, 'need');
  bus.emit('needDone', { i, id: x.id, n: x.n, reward: r });
  return { ok: true, reward: r };
}
/** 领满足 3 个 / 6 个的宝箱 */
export function claimNeedBox(s, at, t) {
  const b = needsView(s, t).boxes.find((x) => x.at === at); if (!b) return { ok: false, reason: 'bad' };
  if (b.state !== 'ready') return { ok: false, reason: b.state };
  s.needs.boxes.push(at); grant(s, b.reward, 'needBox');
  bus.emit('needBox', { at, reward: b.reward });
  return { ok: true, reward: b.reward };
}
