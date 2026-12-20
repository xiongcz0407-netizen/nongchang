// 英雄成长（3-03，设计06 第一节）：升级、升星、技能升级、饱食 / 心情、喂饭、摸摸头。
// 资源 s.res = { heroexp(英雄经验), skillbook(技能书), soil(沃土) }：不占仓库格子；肉 / 蛋是做菜原料，放仓库。
import { growthBonus } from './growth.js'; // 12-11
import { ally } from './allybonus.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { spendGold, addGold } from './level.js';
import { levelCap, lvCost, starCost, skillBookCost, skillUnlockStar, heroStats } from './heroes.js';
import { itemCount, takeItem } from './store.js';
import { dayNo } from './gacha.js';
import { gearBonus } from './gear.js';

const B = () => cfg.battle;
const rec = (s, id) => s.heroes[id];
export function addRes(s, key, n, why = '') { s.res[key] = (s.res[key] || 0) + n; bus.emit('res', { key, n, why }); }

// ---------- 升级 ----------
/** 升下一级的信息：{ lv, next, cap, exp, gold, can, reason }；reason：'cap'（到玩家等级 × 5）'exp' 'gold' */
export function heroLvInfo(s, id) {
  const h = rec(s, id), cap = levelCap(s.lv);
  if (h.lv >= cap) return { lv: h.lv, next: null, cap, exp: 0, gold: 0, can: false, reason: 'cap' };
  const c = lvCost(h.lv + 1);
  const reason = s.res.heroexp < c.exp ? 'exp' : s.gold < c.gold ? 'gold' : null;
  return { lv: h.lv, next: h.lv + 1, cap, exp: c.exp, gold: c.gold, can: !reason, reason };
}
/** 升级：times 次（'max' = 升到升不动为止）。返回 { ok, from, to } */
export function heroLevelUp(s, id, times = 1) {
  const h = rec(s, id); if (!h) return { ok: false, reason: 'noHero' };
  const from = h.lv; let n = times === 'max' ? Infinity : times, last = null;
  while (n-- > 0) {
    const i = heroLvInfo(s, id); last = i;
    if (!i.can) break;
    s.res.heroexp -= i.exp; spendGold(s, i.gold, 'heroLv'); h.lv += 1;
  }
  if (h.lv === from) return { ok: false, reason: last && last.reason };
  bus.emit('heroLv', { hero: id, from, to: h.lv });
  return { ok: true, from, to: h.lv };
}

// ---------- 重生（3-08，验收 3-07：照疯狂水世界「无损重生」）----------
/** 重生能返还多少：{ lv, exp, gold }（2 级到现在等级每级的升级费用加起来）。1 级返回 0。 */
export function rebirthInfo(s, id) {
  const h = rec(s, id); if (!h) return null;
  let exp = 0, gold = 0;
  for (let n = 2; n <= h.lv; n++) { const c = lvCost(n); exp += c.exp; gold += c.gold; }
  return { lv: h.lv, exp, gold, can: h.lv > 1 };
}
/** 重生：回 1 级，100% 返还英雄经验和金币；星级、星魂、技能等级、饱食心情、上阵 / 驻场都不动；免费、不限次。 */
export function rebirth(s, id) {
  const i = rebirthInfo(s, id); if (!i) return { ok: false, reason: 'noHero' };
  if (!i.can) return { ok: false, reason: 'lv1' };
  const h = rec(s, id); h.lv = 1;
  addRes(s, 'heroexp', i.exp, 'rebirth'); addGold(s, i.gold, 'rebirth');
  bus.emit('heroRebirth', { hero: id, from: i.lv, exp: i.exp, gold: i.gold });
  return { ok: true, from: i.lv, exp: i.exp, gold: i.gold };
}

// ---------- 升星 ----------
/** 12-06 万能碎片：超凡用 shard.X，其余用 shard.S */
export const wildKey = (id) => (cfg.hero[id].q === 'X' ? 'shard.X' : 'shard.S');
/** { star, next, need, have(本人碎片), wild(能用的万能碎片), useWild(这次要用几个万能), can, reason }；reason：'max' 'soul'。本人碎片不够自动用万能碎片补 */
export function starInfo(s, id) {
  const h = rec(s, id), wild = (s.res && s.res[wildKey(id)]) || 0;
  if (h.star >= B().maxStar) return { star: h.star, next: null, need: 0, have: h.soul, wild, useWild: 0, can: false, reason: 'max' };
  const need = starCost(h.star + 1), useWild = Math.max(0, need - h.soul), can = h.soul + wild >= need;
  return { star: h.star, next: h.star + 1, need, have: h.soul, wild, useWild: can ? useWild : 0, can, reason: can ? null : 'soul' };
}
export function starUp(s, id) {
  const h = rec(s, id); if (!h) return { ok: false, reason: 'noHero' };
  const i = starInfo(s, id); if (!i.can) return { ok: false, reason: i.reason };
  const own = Math.min(h.soul, i.need); h.soul -= own; if (i.useWild) s.res[wildKey(id)] -= i.useWild; h.star += 1;
  const opened = cfg.hero[id].skills.findIndex((_, k) => skillUnlockStar(k) === h.star);
  bus.emit('heroStar', { hero: id, star: h.star, skillOpened: opened >= 0 ? opened : null });
  return { ok: true, star: h.star, skillOpened: opened >= 0 ? opened : null };
}

// ---------- 技能 ----------
/** 第 i 个技能（0 起）升级信息：{ lv, next, books, can, reason }；reason：'locked'（星不够）'max' 'books' */
export function skillLvInfo(s, id, i) {
  const h = rec(s, id), lv = h.skills[i] || 1;
  if (h.star < skillUnlockStar(i)) return { lv, next: null, books: 0, can: false, reason: 'locked', needStar: skillUnlockStar(i) };
  if (lv >= B().skillMaxLv) return { lv, next: null, books: 0, can: false, reason: 'max' };
  const books = skillBookCost(lv + 1);
  return { lv, next: lv + 1, books, can: s.res.skillbook >= books, reason: s.res.skillbook >= books ? null : 'books' };
}
export function skillUp(s, id, i) {
  const h = rec(s, id); if (!h) return { ok: false, reason: 'noHero' };
  const inf = skillLvInfo(s, id, i); if (!inf.can) return { ok: false, reason: inf.reason };
  s.res.skillbook -= inf.books; h.skills[i] = inf.next;
  bus.emit('heroSkill', { hero: id, i, lv: inf.next });
  return { ok: true, lv: inf.next };
}

// ---------- 饱食 / 心情 ----------
/** 心情每天 −10（北京时间 0 点算，离线也算）。读档 / 过 0 点时调 */
export function settleMood(s, t) {
  const d = dayNo(t), M = B().mood;
  for (const h of Object.values(s.heroes)) {
    const last = dayNo(h.moodAt || t);
    if (d > last) { h.mood = Math.max(0, h.mood - M.perDay * (d - last)); h.moodAt = t; }
  }
}
/** 好菜（带肉 / 蛋）：recipes.json 里 good: true */
export const isGoodDish = (dishId) => !!cfg.recipe[dishId]?.good || !!cfg.workshops?.goods?.[dishId]?.feed;
/** 喂一份能加多少：{ food, mood, fav } ；不能喂返回 null。菜按菜谱；7-05 加工品（feed: true）是好菜：饱食 +40、心情 +15 */
export function foodOf(heroId, id) {
  const F = B().food, M = B().mood, fav = cfg.hero[heroId]?.fav === id;
  if (cfg.recipe[id]) return { food: cfg.recipe[id].good ? F.goodDish : F.dish, mood: fav ? M.feedFav : M.feed, fav };
  if (cfg.workshops?.goods?.[id]?.feed) return { food: F.goodDish, mood: M.feedGoods ?? 15, fav: false };
  return null;
}
/** 喂饭：用仓库里的一份菜。饱食 +25（好菜 +40），心情 +10（最爱 +30）。饱食满了不让喂 */
export function feed(s, id, dishId) {
  const h = rec(s, id); if (!h) return { ok: false, reason: 'noHero' };
  const fo = foodOf(id, dishId); if (!fo) return { ok: false, reason: 'bad' };
  const F = B().food, M = B().mood;
  if (h.food >= F.max) return { ok: false, reason: 'full' };
  if (!takeItem(s, dishId, 1)) return { ok: false, reason: 'notEnough' };
  const { fav, food, mood } = fo;
  h.food = Math.min(F.max, h.food + food); h.mood = Math.min(M.max, h.mood + mood);
  bus.emit('heroFeed', { hero: id, dish: dishId, fav, food, mood });
  return { ok: true, fav, food: h.food, mood: h.mood };
}
/** 喂饭弹窗的菜格子：[{ id, n(仓库几份), fav, good }]，最爱的排前面 */
export function feedChoices(s, id) {
  return cfg.recipes.map((r) => r.id).concat(Object.keys(cfg.workshops?.goods || {}).filter((g) => cfg.workshops.goods[g].feed)).filter((d) => itemCount(s, d) > 0)
    .map((d) => ({ id: d, n: itemCount(s, d), fav: cfg.hero[id].fav === d, good: isGoodDish(d) }))
    .sort((a, b) => b.fav - a.fav);
}
/** 摸摸头：心情 +5，每个英雄每天 3 次 */
export function pet(s, id, t) {
  const h = rec(s, id); if (!h) return { ok: false, reason: 'noHero' };
  const M = B().mood, d = dayNo(t);
  if (h.petDay !== d) { h.petDay = d; h.pets = 0; }
  if (h.pets >= M.petPerDay) return { ok: false, reason: 'limit' };
  h.pets += 1; h.mood = Math.min(M.max, h.mood + M.pet);
  bus.emit('heroPet', { hero: id, mood: h.mood });
  return { ok: true, mood: h.mood, left: M.petPerDay - h.pets };
}
export const petsLeft = (s, id, t) => { const h = rec(s, id); return h.petDay === dayNo(t) ? B().mood.petPerDay - h.pets : B().mood.petPerDay; };
/** 打一关（不管输赢）饱食 −10 */
export function eatForBattle(s, ids) { for (const id of ids) { const h = rec(s, id); if (h) h.food = Math.max(0, h.food - B().food.perBattle); } }

/** 饱食 / 心情带来的效果：{ canFight(饱食 > 0), atkMul(饱食 < 30 → 0.7), expMul(心情 ≥ 80 → 1.2), critAdd } */
export function heroMods(s, id) {
  const h = rec(s, id), F = B().food, M = B().mood;
  return { canFight: h.food > 0, atkMul: h.food < F.lowAt ? F.lowAtkMul : 1, expMul: h.mood >= M.highAt ? M.highExpMul : 1, critAdd: h.mood >= M.highAt ? M.highCrit : 0, hungry: h.food < F.lowAt, happy: h.mood >= M.highAt };
}
/** 进战斗用的属性：英雄属性 × 饱食 / 心情 */
export function fightStats(s, id) {
  const h = rec(s, id), st = heroStats(id, h), m = heroMods(s, id), g = gearBonus(s, id), x = growthBonus(s, id); // 7-03 装备 + 徽章；12-11 核芯 / 专武 / 藏品 / 守护兽 3 条 / 农舍科技
  // 9-03 联盟科技「锋利农具」「结实」：ally(s, 'atk' / 'hp')
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const out = {
    ...st,
    hp: Math.round((st.hp + g.hp) * (1 + g.hpPct + (x.hpPct || 0) + ally(s, 'hp'))),
    atk: Math.round((st.atk + g.atk) * (1 + g.atkPct + (x.atkPct || 0) + ally(s, 'atk')) * m.atkMul),
    def: Math.round((st.def + g.def) * (1 + g.defPct + (x.defPct || 0))),
    res: Math.round(((st.res ?? st.def) + (g.res || 0) + (g.res ? 0 : g.def)) * (1 + g.defPct + (x.defPct || 0))), // 12-05：老装备「防御」也加抗性；12-11 起护具有自己的抗性
    spd: Math.round(st.spd + g.spd),
    aspd: r3((st.aspd || 0) + (g.spd || 0) / 100 + (g.aspd || 0) + (x.aspd || 0)), // 12-05：老「速度」每 1 点 = 攻速 +1%
    crit: r3(st.crit + m.critAdd + g.crit + (x.crit || 0)),
  };
  for (const k of ['armorPen', 'lifesteal']) if (g[k]) out[k] = r3((st[k] || 0) + g[k]);
  for (const k of ['skillPow', 'dodge', 'dmgDown']) if (x[k]) out[k] = r3((st[k] || 0) + x[k]);
  if (g.healPct || st.heal) out.heal = Math.round(((st.heal || 0) + (g.healPct || 0)) * 1000) / 1000; // 12-07 被动「治疗 +」和装备治疗% 加在一起
  return out;
}
/** 英雄列表（我的）：[{ id, rec, def }] 按品质、等级排 */
export function myHeroes(s) {
  const qo = { X: 0, S: 1, A: 2, B: 3, C: 4 }; // 12-06 五档品质
  return Object.entries(s.heroes).map(([id, r]) => ({ id, rec: r, def: cfg.hero[id] })).sort((a, b) => qo[a.def.q] - qo[b.def.q] || b.rec.lv - a.rec.lv);
}
/** 红点：能升级 / 升星 / 技能升级 */
export const heroRedDot = (s, id) => heroLvInfo(s, id).can || starInfo(s, id).can || [0, 1, 2, 3].some((i) => skillLvInfo(s, id, i).can);
