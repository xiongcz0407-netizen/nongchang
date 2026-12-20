// 物品表：仓库、订单、任务里的东西都按 id 查。作物来自 crops.json；菜谱（1-04）用 addItemSource 加进来。
import { cfg } from './config.js';

let cache = null, cacheKey = null;
const sources = [
  () => cfg.crops.map((c) => ({ id: c.id, kind: 'crop', name: c.name, art: c.art, sell: c.sell, exp: c.exp, unlock: c.unlock })),
  // 荒野掉的食材（肉、蛋）：不进订单（unlock 99），做菜、卖都行
  () => (cfg.items || []).map((it) => ({ id: it.id, kind: 'ing', name: it.name, art: it.art, sell: it.sell, exp: 0, orderExp: it.orderExp, unlock: it.order ? it.unlock : 99 })), // 12-09：鱼（order: true）到等级进订单,
];
export const addItemSource = (fn) => { sources.push(fn); cache = null; };
function table() {
  const key = cfg.crops; // 配置换了就重建
  if (!cache || cacheKey !== key || cache.size === 0) { cache = new Map(sources.flatMap((f) => f()).map((it) => [it.id, it])); cacheKey = key; }
  return cache;
}
export const _resetItemCache = () => { cache = null; };
/** { id, kind:'crop'|'dish', name, art, sell, exp, unlock } ；没有返回 null */
export const itemInfo = (id) => table().get(id) || null;
export const allItems = () => [...table().values()];
/** 已解锁（等级够）的东西 */
export const unlockedItems = (lv) => allItems().filter((it) => it.unlock <= lv);
