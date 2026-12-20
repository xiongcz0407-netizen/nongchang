// 存档 sv 9 → 10（12-15，设计14 第四节）：引导。有英雄或 ≥ 5 级 → 强制段算走完（不给奖励）；老功能用过的算看过；V1.1 新功能照样引导。
import { migrateGuide } from '../core/guide.js';
export function migrate9to10(s) { if (!s.guide) migrateGuide(s); return s; }
