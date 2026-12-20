// 果树（12-04，设计11 第二节）：种在主农场的普通地块上（去掉了果园岛）。
// 地块上：p.tree = 树 id、p.plantedAt = 种下时间、p.last = 上次收（或种下）的时间；p.crop 一直是 null。
// 不用浇水、不会缺水；第一次 firstH 小时结果，之后每 everyH 小时结 yield 个，最多攒 keep 轮；砍掉不退钱。
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, spendGold } from './level.js';
import { addItem, storeFree } from './store.js';

export const TREES = () => cfg.trees.trees;
export const treesOpen = (s) => hasFeature(s, 'tree');
/** 种子面板「果树」页签：全部树（unlocked = 到等级没有） */
export const treeList = (s) => Object.entries(TREES()).map(([id, x]) => ({ id, ...x, unlocked: treesOpen(s) && x.unlock <= s.lv }));
/** 已经解锁能种的树 */
export const treesFor = (s) => treeList(s).filter((x) => x.unlocked);
const plotOf = (s, id) => s.plots.find((p) => p.id === id);
/** 这块地空着（没作物也没树） */
export const plotEmpty = (p) => !!p && !p.crop && !p.tree;

/** 一棵树现在：{ rounds(能收几轮), n(能收几个), stage(0 树苗 / 1 长成 / 2 挂果), next(下一次结果的时间，挂果了 null) } */
export function treeState(p, t) {
  const x = TREES()[p.tree], first = p.last === p.plantedAt;
  const wait = (first ? x.firstH : x.everyH) * 3600e3;
  if (t - p.last < wait) return { rounds: 0, n: 0, stage: first ? 0 : 1, next: p.last + wait };
  const rounds = Math.min(x.keep, 1 + Math.floor((t - p.last - wait) / (x.everyH * 3600e3)));
  return { rounds, n: rounds * x.yield, stage: 2, next: null };
}
/** 画面用：tree.<id>.<0～2> */
export const treeArt = (p, t) => (p.tree ? `${TREES()[p.tree].art}.${treeState(p, t).stage}` : null);
export const treeRipe = (p, t) => !!p.tree && treeState(p, t).rounds > 0;

/** 种树到一块空地 → { ok } ；reason：locked / noPlot / busy / tree / gold */
export function plantTree(s, plotId, tree, t) {
  if (!treesOpen(s)) return { ok: false, reason: 'locked' };
  const p = plotOf(s, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  if (!plotEmpty(p)) return { ok: false, reason: 'busy' };
  const x = TREES()[tree]; if (!x || x.unlock > s.lv) return { ok: false, reason: 'tree' };
  if (!spendGold(s, x.price, 'tree')) return { ok: false, reason: 'gold' };
  Object.assign(p, { tree, plantedAt: t, last: t, waterNeed: 0, waterDone: 0, stage: 0, grown: 0, at: 0, gms: 0 });
  bus.emit('treePlanted', { plotId, tree });
  return { ok: true };
}
/** 收一棵（仓库不够就收放得下的轮数）→ 收了几个 */
export function harvestTree(s, plotId, t) {
  const p = plotOf(s, plotId); if (!p || !p.tree) return 0;
  const st = treeState(p, t), x = TREES()[p.tree]; if (!st.rounds) return 0;
  const k = Math.min(st.rounds, Math.floor(storeFree(s) / x.yield)); if (k <= 0) return 0;
  addItem(s, p.tree, k * x.yield); p.last = t;
  bus.emit('treeHarvest', { plotId, tree: p.tree, n: k * x.yield });
  return k * x.yield;
}
/** 一键收所有熟了的树 → { n, items:{树 id:个数} } */
export function harvestAllTrees(s, t) {
  const r = { n: 0, items: {} };
  for (const p of s.plots) if (p.tree) { const k = harvestTree(s, p.id, t); if (k) { r.n += k; r.items[p.tree] = (r.items[p.tree] || 0) + k; } }
  return r;
}
/** 砍掉（不退钱，界面先弹确认框「砍掉不退树苗钱」）→ { ok, tree } */
export function chopTree(s, plotId) {
  const p = plotOf(s, plotId); if (!p || !p.tree) return { ok: false, reason: 'noTree' };
  const tree = p.tree;
  delete p.tree; delete p.last; p.plantedAt = 0;
  bus.emit('treeChopped', { plotId, tree });
  return { ok: true, tree };
}
/** 主农场地里有几棵树（q57 用） */
export const treeCount = (s) => s.plots.filter((p) => p.tree).length;
