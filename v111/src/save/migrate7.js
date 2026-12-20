// 存档 sv 6 → 7（12-11，设计12A 第七节）：装备格改名 + 品质换档；守护兽补 3 条（全体生效，送一次免费洗）；核芯 / 藏品 / 农舍从空开始。
import { cfg } from '../core/config.js';
import { ensureLines } from '../core/growth.js';

export function migrate6to7(s) {
  const E = cfg.gear.equip;
  for (const e of s.gear?.list || []) {
    if (E.oldSlot[e.slot]) e.slot = E.oldSlot[e.slot]; // 武器 → 近战、饰品 → 远程，强化等级和词条保留
    if (E.oldQ[e.q]) e.q = E.oldQ[e.q]; // R / SR / SSR → 史诗 / 传说 / 传说+
    if (e.slot === 'ranged' && !E.names.ranged.includes(e.name)) e.name = E.names.ranged[0];
  }
  ensureLines(s);
  if (!s.cores) s.cores = { next: 1, list: [] };
  if (!s.relics) s.relics = {};
  if (!s.farmhouse) s.farmhouse = { lv: 0, tech: {} };
  for (const k of ['coreMat', 'swMat', 'redMat']) if (s.res && s.res[k] == null) s.res[k] = 0;
  return s;
}
