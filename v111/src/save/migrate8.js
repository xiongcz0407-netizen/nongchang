// 存档 sv 7 → 8（12-12，设计12A 第八节）：资源地 / 野怪、开服活动、赛季第一次用到时再建；超凡碎片、赛季币补 0。
export function migrate7to8(s) {
  for (const k of ['wfield', 'fest', 'season']) if (s[k] === undefined) s[k] = null;
  for (const k of ['xShard', 'seasonCoin']) if (s.res && s.res[k] == null) s.res[k] = 0;
  return s;
}
