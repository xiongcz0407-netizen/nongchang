// 人口和建造（1-04）：小木屋加人口；厨房要空闲工人。
// 人口：上限 cap = 开局 4 + 每栋小木屋 4；房子建好居民马上住进来（居民数 = cap）；
//       在建筑里干活的是 used（厨房 2 人）；空闲 = cap − used。
// s.houses = 小木屋栋数；s.pop = { cap, used }；厨房见 kitchen.js（s.kitchen.built）
import { cfg } from './config.js';
import { bus } from './events.js';
import { spendGold, hasFeature, featureLv } from './level.js';

const B = () => cfg.buildings;
export const popView = (s) => ({ residents: s.pop.cap, cap: s.pop.cap, used: s.pop.used, free: s.pop.cap - s.pop.used });
export const freeWorkers = (s) => s.pop.cap - s.pop.used;

/** 到这个等级一共能建几栋小木屋 */
export function houseSlots(lv) {
  let n = 0;
  for (const [l, c] of Object.entries(B().house.slotsByLv)) if (lv >= +l) n = Math.max(n, c);
  return n;
}
/** 建造信息（建造面板 / 按钮用）：{ kind, name, art, price, can, reason, needLv, needWorkers, lackWorkers, count, max }
 *  reason：'level'（要 needLv 级）'max'（这个等级建满了）'gold' 'workers'（缺 lackWorkers 个人）'built'（厨房已经有了） */
export function buildInfo(s, kind) {
  if (kind === 'house') {
    const H = B().house, max = houseSlots(s.lv), count = s.houses;
    const allMax = Math.max(...Object.values(H.slotsByLv));
    let reason = null, needLv = 0;
    if (!hasFeature(s, 'house')) { reason = 'level'; needLv = featureLv('house'); }
    else if (count >= max) {
      if (count >= allMax) reason = 'max';
      else { reason = 'level'; needLv = Math.min(...Object.entries(H.slotsByLv).filter(([, c]) => c > count).map(([l]) => +l)); }
    } else if (s.gold < H.price) reason = 'gold';
    return { kind, name: H.name, art: H.art, price: H.price, can: !reason, reason, needLv, needWorkers: 0, lackWorkers: 0, count, max };
  }
  if (kind === 'kitchen') {
    const K = B().kitchen, built = !!s.kitchen.built;
    const lack = Math.max(0, K.workers - freeWorkers(s));
    let reason = null, needLv = 0;
    if (built) reason = 'built';
    else if (!hasFeature(s, 'kitchen')) { reason = 'level'; needLv = featureLv('kitchen'); }
    else if (lack > 0) reason = 'workers';
    else if (s.gold < K.price) reason = 'gold';
    return { kind, name: K.name, art: K.art, price: K.price, can: !reason, reason, needLv, needWorkers: K.workers, lackWorkers: lack, count: built ? 1 : 0, max: 1 };
  }
  return null;
}
/** 能建的东西列表（建造面板）：等级还没到的不列（规则：用不了的不显示） */
export const buildList = (s) => ['house', 'kitchen'].map((k) => buildInfo(s, k)).filter((b) => b.reason !== 'level' || b.count > 0);

export function build(s, kind, t, o = {}) {
  const b = buildInfo(s, kind);
  if (!b) return { ok: false, reason: 'bad' };
  if (!b.can && !(o.paid && b.reason === 'gold')) return { ok: false, reason: b.reason, lackWorkers: b.lackWorkers };
  if (!o.paid) spendGold(s, b.price, 'build');
  if (kind === 'house') { s.houses += 1; s.pop.cap += B().house.pop; }
  if (kind === 'kitchen') { s.kitchen.built = true; s.kitchen.builtAt = t; s.pop.used += B().kitchen.workers; }
  bus.emit('built', { kind, count: kind === 'house' ? s.houses : 1 });
  bus.emit('pop', popView(s));
  return { ok: true };
}
