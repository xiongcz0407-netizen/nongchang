// 存档 sv 1 → 2（12-04，设计11 第三节）：地块换成 5 列 × 6 行、去掉果园岛（树搬进田、空地不够退树苗钱、果园扩地的金币和沃土退回）、加 s.seeds。
// 果园岛老配置写死在这里（workshops.json 里已经删了）：开局 4 块、扩第 n 块 3000 × (n − 4) 金币 + 2 × (n − 4) 沃土。
import { cfg } from '../core/config.js';

const OLD = { plots: 4, priceK: 3000, soilPerPlot: 2 };
const OLD_TREE_PRICE = { apple: 2000, orange: 3000, peach: 4500 };

export function migrate1to2(s) {
  const slots = cfg.levels.plots.slots;
  // 1) 已开的地按顺序映射到新 slots 前 N 个，地里的东西原样带过去
  (s.plots || []).forEach((p, i) => { p.id = i; const [x, y] = slots[i] || [p.x, p.y]; p.x = x; p.y = y; });
  // 2) 果园岛的树搬进主农场空地（保留种下时间和攒着的果子）；空地不够退树苗钱
  const o = s.orchard || { n: 0, plots: [] }, note = { moved: 0, refundTrees: 0, gold: 0, soil: 0 };
  for (const t of [...(o.plots || [])].sort((a, b) => a.id - b.id)) {
    const e = (s.plots || []).find((p) => !p.crop && !p.tree);
    if (e) { Object.assign(e, { tree: t.tree, plantedAt: t.plantedAt, last: t.last, waterNeed: 0, waterDone: 0, stage: 0, grown: 0, at: 0 }); note.moved++; }
    else { const g = cfg.trees?.trees?.[t.tree]?.price ?? OLD_TREE_PRICE[t.tree] ?? 0; note.refundTrees++; note.gold += g; }
  }
  // 3) 果园扩地花的金币和沃土全部退回
  for (let n = OLD.plots + 1; n <= (o.n || 0); n++) { note.gold += OLD.priceK * (n - OLD.plots); note.soil += OLD.soilPerPlot * (n - OLD.plots); }
  if (note.gold) s.gold = (s.gold || 0) + note.gold;
  if (note.soil) { s.res = s.res || {}; s.res.soil = (s.res.soil || 0) + note.soil; }
  // 4) 开过果园（20 级）的弹一次小提示
  if ((s.lv || 1) >= 20 || (o.plots || []).length || (o.n || 0) > 0) s.migNote = { v: 2, ...note };
  delete s.orchard;
  s.seeds = s.seeds || {};
  return s;
}

/** 迁移小提示（开发2 弹一次）：有就返回一句话，没有 null。例：「果园岛并进了农场：果树都搬到田里了」「……退回 9000 金币、沃土 6」 */
export function migrationNote(s) {
  const m = s.migNote; if (!m) return null;
  const back = [m.gold ? `${m.gold} 金币` : '', m.soil ? `沃土 ${m.soil}` : ''].filter(Boolean).join('、');
  return `果园岛并进了农场：果树都搬到田里了${back ? `，退回 ${back}` : ''}`;
}
export function markMigrationSeen(s) { delete s.migNote; }
