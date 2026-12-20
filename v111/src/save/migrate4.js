// 存档 sv 3 → 4（12-08，设计12A 第四节 1）：关卡号制。
// 老档打到老的哪一关 → 换算成新关卡号 = 那一关的怪战力能对上的最大新关卡号（按战力找）；老的首通奖励不再补发。
// wild.best 原来是老关卡的序号（-1 = 没打），换成「打通的最高关卡号」（0 = 没打）；chapterDone（作物 / 菜谱解锁）照旧。
import { cfg } from '../core/config.js';
import { stagePower } from '../core/heroes.js';
import { genPower, MAX_STAGE } from '../core/stagegen.js';
import { power } from '../core/heroes.js';

export function oldBestToN(oldBest) {
  const list = cfg.stages.stages; if (!(oldBest >= 0) || !list[oldBest]) return 0;
  const p = stagePower(list[Math.min(oldBest, list.length - 1)].id);
  let n = 0; for (let k = 1; k <= MAX_STAGE() && genPower(k, power) <= p; k++) n = k;
  return n;
}
export function migrate3to4(s) {
  const w = s.wild || (s.wild = {});
  w.best = oldBestToN(w.best ?? -1);
  if (!w.ms) w.ms = {}; if (w.pickS == null) w.pickS = 0; if (w.quick === undefined) w.quick = null;
  if (w.bank) for (const k of Object.keys(w.bank)) if (!['gold', 'heroexp'].includes(k)) delete w.bank[k]; // 老挂机的技能书 / 碎片 / 铁矿 / 洗炼石零头不要了
  w.frac = {};
  return s;
}
