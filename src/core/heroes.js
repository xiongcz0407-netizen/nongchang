// 英雄数值（3-01）：属性公式、等级上限、升级花费、技能开放、怪的属性、战力。数字都在 battle.json / heroes.json / skills.json / monsters.json。
import { cfg } from './config.js';

const B = () => cfg.battle;
import * as _gen from './stagegen.js';
/** 12-06 品质：C 稀有 < B 史诗 < A 传说 < S 传说+ < X 超凡 */
export const Q_ORDER = ['C', 'B', 'A', 'S', 'X'];
export const qRank = (q) => Q_ORDER.indexOf(q);
export const qAtLeast = (q, min) => qRank(q) >= qRank(min);
export const qName = (q) => B().qName?.[q] || q;
/** 基础属性用哪一行：带 tag（辅助 / 治疗）的法师用「healer」那行（设计12A 法师·辅助） */
export const baseKey = (d) => (d.tag ? 'healer' : d.role);
/** 英雄等级上限 = 玩家等级 × 5 */
export const levelCap = (playerLv) => playerLv * B().heroLvCapPerPlayerLv;
/** 升到 n 级要的英雄经验和金币 */
export function lvCost(n) {
  const [ea, eb] = B().lvCost.exp, [ga, gb] = B().lvCost.gold;
  return { exp: Math.round(ea * n ** eb), gold: Math.round(ga * n ** gb) };
}
/** 升 1～5 星要的本人星魂（升到 star 星） */
export const starCost = (star) => B().starCost[star - 1] ?? null;
/** 第 i 个技能（0 起）几星开 */
export const skillUnlockStar = (i) => B().skillUnlockStar[i];
/** 技能升到 lv 级要几本技能书（2～5 级） */
export const skillBookCost = (lv) => B().skillBookCost[lv - 2] ?? null;
const lvMul = (lv) => 1 + B().skillLvMul * ((lv || 1) - 1);

/** 英雄的 4 个技能：[{ id, i, lv, open, def }]；skillLvs 是存档里的 [1..4 级]（没开的也算 1） */
export function skillsOf(heroId, star = 0, skillLvs = []) {
  return cfg.hero[heroId].skills.map((id, i) => ({ id, i, lv: skillLvs[i] || 1, open: star >= skillUnlockStar(i), def: cfg.skill[id] }));
}
/** 一个技能某等级的效果（数值按等级放大；几率、回合、hits 不变） */
export function scaledEffects(skillId, lv = 1) {
  const m = lvMul(lv);
  return (cfg.skill[skillId]?.effects || []).map((e) => ({ ...e, ...(e.mul != null ? { mul: e.mul * m } : {}), ...(e.pct != null ? { pct: e.pct * m } : {}) }));
}

/** 12-05：属性一整套（设计12A 第二节）。护甲 def / 抗性 res 按品质倍率的一半涨；攻速 aspd、暴击、闪避按职业默认，不随等级星级涨 */
export const ZERO_STATS = { hit: 0, armorPen: 0, resPen: 0, lifesteal: 0, skillPow: 0, dmgUp: 0, dmgDown: 0 };
export const dtypeOf = (role) => B().roleBase[role]?.dtype || (['mage', 'healer'].includes(role) ? 'energy' : 'phys');
function baseOf(role, mulQ, lv, star) {
  const rb = B().roleBase[role], g = 1 + B().lvGrowth * (lv - 1), st = 1 + B().starGrowth * star, dq = B().defHalfQ ? 1 + (mulQ - 1) / 2 : mulQ;
  return { hp: rb.hp * mulQ * g * st, atk: rb.atk * mulQ * g * st, def: rb.def * dq * g * st, res: (rb.res ?? rb.def) * dq * g * st, spd: rb.spd * st, aspd: rb.aspd || 0, crit: rb.crit ?? B().crit.base, dodge: rb.dodge || 0, ...ZERO_STATS };
}
/** 英雄属性：{ hp, atk, def, spd, crit }（已加上开了的被动技能，取整） */
export function heroStats(heroId, h = {}) {
  const d = cfg.hero[heroId];
  const lv = h.lv || 1, star = h.star || 0;
  const s = baseOf(baseKey(d), B().qMul[d.q], lv, star);
  for (const sk of skillsOf(heroId, star, h.skills)) {
    if (!sk.open || sk.def.kind !== 'passive') continue;
    for (const e of scaledEffects(sk.id, sk.lv)) if (e.type === 'buff' && !e.turns && e.target === 'self') addPct(s, e.stat, e.pct);
  }
  return round(s);
}
/** 加一条百分比属性：hp / atk / def / res 按比例乘；速度 spd 老写法 = 攻速 +pct（spd 数字也跟着乘，老画面显示用）；def 同时加抗性；其余（暴击、闪避、攻速…）直接加 */
const RATE = ['crit', 'dodge', 'hit', 'aspd', 'lifesteal', 'skillPow', 'dmgUp', 'dmgDown', 'armorPen', 'resPen', 'critDmg', 'move', 'heal'];
export function addPct(s, stat, pct) {
  if (stat === 'spd') { s.spd *= 1 + pct; s.aspd = (s.aspd || 0) + pct; return s; }
  if (stat === 'def') { s.def *= 1 + pct; s.res = (s.res ?? 0) * (1 + pct); return s; } // 「双抗」
  if (stat === 'armor') { s.def *= 1 + pct; return s; } // 12-07 只加护甲
  if (RATE.includes(stat)) { s[stat] = (s[stat] || 0) + pct; return s; }
  s[stat] = (s[stat] || 0) * (1 + pct); return s;
}
/** 怪的属性（monsters.json 的 1 级基础 × 每级 +8%）；12-05：抗性 = 护甲（monsters.json 写了 res 用它），暴击 / 闪避 / 攻速按职业默认 */
export function monsterStats(id, lv = 1) {
  const m = cfg.monster[id], g = 1 + B().lvGrowth * (lv - 1), rb = B().roleBase[m.role] || {};
  return round({ hp: m.hp * g, atk: m.atk * g, def: m.def * g, res: (m.res ?? m.def) * g, spd: m.spd, aspd: m.aspd ?? rb.aspd ?? 0, crit: m.crit ?? rb.crit ?? B().crit.base, dodge: m.dodge ?? rb.dodge ?? 0, ...ZERO_STATS });
}
const r3 = (v) => Math.round((v || 0) * 1000) / 1000;
function round(s) { const o = { ...s, hp: Math.round(s.hp), atk: Math.round(s.atk), def: Math.round(s.def), res: Math.round(s.res ?? s.def), spd: Math.round(s.spd) }; for (const k of RATE) o[k] = r3(s[k]); for (const k of ['critDmg', 'move', 'heal']) if (!o[k]) delete o[k]; return o; }
/** 战力（一个数，布阵 / 列表显示用） */
export const power = (s) => Math.round(s.hp * 0.1 + s.atk * 1.5 + s.def * 2 + s.spd * 0.5 + s.crit * 200);
export const heroPower = (heroId, h) => power(heroStats(heroId, h));
/** 一关敌人的总战力 */
export const stagePower = (stageId) => { if (/^\d+$/.test(String(stageId))) { let t = 0; const { genStats, stageDef } = _gen; const n = +stageId; for (const e of stageDef(n).enemies) t += power(genStats(n, e)); return t; } const st = cfg.stage[stageId], k = st.statMul || 1; return st.enemies.reduce((a, e) => { const b = monsterStats(e.m, e.lv); return a + power({ ...b, hp: b.hp * k, atk: b.atk * k, def: b.def * Math.sqrt(k) }); }, 0); };
export const isFront = ([, row]) => B().grid.frontRows.includes(row);
