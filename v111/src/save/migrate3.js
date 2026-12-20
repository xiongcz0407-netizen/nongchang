// 存档 sv 2 → 3（12-06，设计12 第一节 / 设计12A 第一节）：职业 4、阵营 3、品质 5 档、星魂改叫碎片。
// 英雄在存档里只存 id + 等级 / 星级 / 技能等级 / 碎片（字段还叫 soul），职业、阵营、品质都在配置里，所以这里要动的很少：
//  - 星级、等级、技能等级全保留（升档的英雄照新档算属性）；碎片数照搬；
//  - 抽卡加心愿单 / 200 抽自选的计数（累计抽数 pulls 照旧算进 200 抽）；万能碎片、职业招募令从 0 开始。
export function migrate2to3(s) {
  s.gacha = s.gacha || {};
  if (!s.gacha.wish) s.gacha.wish = { ids: [], cnt: 0 };
  if (s.gacha.msClaimed == null) s.gacha.msClaimed = 0;
  s.res = s.res || {};
  for (const k of ['shard.S', 'shard.X', 'classTicket']) if (s.res[k] == null) s.res[k] = 0;
  return s;
}
