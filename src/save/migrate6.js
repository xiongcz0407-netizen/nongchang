// 存档 sv 5 → 6（12-10，设计12A 第六节）：试炼塔改 3 副本。老试炼塔进度：楼层 × 5 = 关卡号，换成英雄经验副本打过的档（÷ 10），奖励不补。竞技场第一次用到时再建。
export function migrate5to6(s) {
  const old = s.trial || {};
  const tier = Math.floor(((old.best || 0) * 5) / 10);
  s.trial = { day: old.day || 0, used: old.used || 0, done: tier ? { exp: tier } : {} };
  if (s.arena === undefined) s.arena = null;
  return s;
}
