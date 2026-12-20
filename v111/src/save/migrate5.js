// 存档 sv 4 → 5（12-09，设计12A 第五节）：经营对齐。
// 订单今天的单数从 0 算；居民需求、点金、鱼塘、拾荒车第一次用到时再建；建造队列空；小卖部换成折扣商店（今天重新出一批）。
export function migrate4to5(s) {
  s.ordDay = null;
  s.needs = null;
  s.build = { jobs: [] };
  s.alchemy = null;
  s.shop = { day: 0, refresh: 0, items: [] };
  for (const k of ['diamond', 'hourglass', 'blueprint', 'fhCoin']) if (s.res && s.res[k] == null) s.res[k] = 0;
  return s;
}
