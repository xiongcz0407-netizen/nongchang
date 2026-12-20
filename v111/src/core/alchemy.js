// 点金（12-09，设计12A 第五节 5）：钻石换金币。一次 = 2 小时挂机金币 × (1 + 今天已点次数 × 0.1)；
// 每天免费 3 次，之后 20 / 40 / 60 … 钻石（每次 +20，最高 200），每天最多 15 次。没打过关按第 1 关算、最少 minGold。
// s.alchemy = { day, n }
import { cfg } from './config.js';
import { bus } from './events.js';
import { addGold } from './level.js';
import { dayNo } from './gacha.js';
import { idleRate } from './wild.js';
import { spendDiamond } from './grant.js';

const A = () => cfg.home.alchemy;
const today = (s, t) => { const d = dayNo(t); if (!s.alchemy || s.alchemy.day !== d) s.alchemy = { day: d, n: 0 }; return s.alchemy; };
export const alchemyMax = (s) => A().max + (s.alchemyBonus || 0);
export const alchemyFree = (s) => A().free + (s.alchemyFreeBonus || 0);
/** { n（今天点了几次）, max, left, gold（这次给多少）, cost（这次花几钻石，0 = 免费）, freeLeft, can, reason } */
export function alchemyInfo(s, t) {
  const a = today(s, t), n = a.n, max = alchemyMax(s), free = alchemyFree(s);
  const per = idleRate(Math.max(1, s.wild?.best || 0)).gold * A().hours;
  const gold = Math.max(A().minGold, Math.round(per * (1 + n * A().stepMul)));
  const cost = n < free ? 0 : A().cost[Math.min(n - free, A().cost.length - 1)];
  const reason = n >= max ? 'max' : (s.res.diamond || 0) < cost ? 'diamond' : null;
  return { n, max, left: Math.max(0, max - n), gold, cost, freeLeft: Math.max(0, free - n), can: !reason, reason };
}
export function alchemy(s, t) {
  const v = alchemyInfo(s, t);
  if (!v.can) return { ok: false, reason: v.reason };
  if (v.cost) spendDiamond(s, v.cost, 'alchemy');
  s.alchemy.n += 1; addGold(s, v.gold, 'alchemy');
  bus.emit('alchemy', { gold: v.gold, cost: v.cost });
  return { ok: true, gold: v.gold, cost: v.cost };
}
