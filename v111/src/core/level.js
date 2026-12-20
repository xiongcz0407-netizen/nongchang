// 金币、经验、升级、解锁（1-02）
import { cfg } from './config.js';
import { bus } from './events.js';

/** 从 lv 升到 lv+1 要的经验；满级返回 0 */
export const expNeed = (lv) => (lv >= cfg.levels.maxLv ? 0 : cfg.levels.expTo[String(lv + 1)] || 0);
export const isMaxLv = (lv) => lv >= cfg.levels.maxLv;

/** 解锁提供者：别的模块（菜谱等）往这里加「到 lv 级新开放的东西」 */
const providers = [
  (lv) => (cfg.levels.features[String(lv)] || []).map((f) => ({ kind: 'feature', ...f })),
  (lv) => cfg.crops.filter((c) => c.unlock === lv).map((c) => ({ kind: 'crop', id: c.id, name: c.name, art: c.art })),
  // 12-04（设计11 第一节 4）：13 / 16 / 20 / 25 级「田地上限 +N」
  (lv) => {
    const cap = cfg.levels.plots?.capByLv || {}; if (lv < 13 || !(String(lv) in cap)) return [];
    const prev = Math.max(0, ...Object.entries(cap).filter(([l]) => +l < lv).map(([, n]) => n)), n = cap[String(lv)] - prev;
    return n > 0 ? [{ kind: 'plots', id: 'plots', name: `田地上限 +${n}`, art: 'icon.expand', n }] : [];
  },
];
export const addUnlockProvider = (fn) => providers.push(fn);
/** 到 lv 级新开放的东西：[{ kind:'feature'|'crop'|…, id, name, art }] */
export const unlocksAt = (lv) => providers.flatMap((p) => p(lv));
/** 某个功能开了没（feature id，比如 'expand'、'house'、'kitchen'） */
export function featureLv(id) {
  for (const [lv, list] of Object.entries(cfg.levels.features)) if (list.some((f) => f.id === id)) return +lv;
  return Infinity;
}
export const hasFeature = (s, id) => s.lv >= featureLv(id);

/** 加经验，可能连升几级。返回升到的等级列表。事件 levelUp { lv, unlocks } 每升一级发一次 */
export function addExp(s, n, why = '') {
  if (!(n > 0)) return [];
  s.exp += Math.round(n);
  bus.emit('exp', { n: Math.round(n), why });
  return checkUp(s);
}
function checkUp(s) {
  const ups = [];
  while (!isMaxLv(s.lv) && s.exp >= expNeed(s.lv)) {
    s.exp -= expNeed(s.lv); s.lv += 1; ups.push(s.lv);
    bus.emit('levelUp', { lv: s.lv, unlocks: unlocksAt(s.lv) });
  }
  return ups;
}
/** 调试：直接升一级（经验清零） */
export function debugLevelUp(s) {
  if (isMaxLv(s.lv)) return false;
  s.exp = expNeed(s.lv); checkUp(s); // 走一遍正常升级（发事件）
  s.exp = 0; return true;
}
export function addGold(s, n, why = '') { s.gold += Math.round(n); bus.emit('gold', { n: Math.round(n), why }); }
/** 扣金币；不够返回 false 不扣 */
export function spendGold(s, n, why = '') {
  if (s.gold < n) return false;
  s.gold -= n; bus.emit('gold', { n: -n, why }); return true;
}
