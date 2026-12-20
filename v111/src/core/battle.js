// 战斗模拟器（12-02 左右即时，设计10 第一节；12-05 属性 / 伤害 / 能量按设计12 第二节 + 设计12A 第二节重做）：纯算，同一个种子结果一模一样；输出带时间戳的事件给画面播。
// 场地 / 走位 / 选目标照 12-02：
//  - 横向 12 格（x 0～12）、6 道（y 0～5）。我方在左、敌方在右。布阵格子 [列, 行] 转 90°：列 → 道，行 → 纵深（我方 x = 行，敌方 x = 11 − 行）。
//  - 每 0.1 秒一步；最多 90 秒（opt.maxTime），时间到敌人没死光 = 输。
//  - 每一步按速度（老 spd，只管先后）轮一遍：晕 / 冰冻的不动；选目标（嘲讽优先；隐身的不能被单体选中；坦克 / 战士 / 治疗：最近的；射手：血最少的；法师：人最挤的）→
//    不在射程就走过去 → 在射程里、出手间隔到了就出手。
// 12-05 属性：生命 hp、攻击 atk、护甲 def、抗性 res、攻速 aspd、暴击 crit（暴伤 ×1.5）、闪避 dodge、命中 hit、护甲穿透 armorPen、抗性穿透 resPen、
//   吸血 lifesteal、技能强度 skillPow、伤害增加 dmgUp、减伤 dmgDown；伤害类型 dtype：phys 打护甲、energy 打抗性（法师 / 治疗是 energy）。
//  - 出手间隔 = 1.2 秒 ÷ (1 + 攻速)。
//  - 伤害 = 攻击 × 倍率 × (1 + 伤害增加 + 技能时的技能强度) × 暴击 × 100 / (100 + max(0, 护甲或抗性 × (1 − 无视防御) − 穿透)) × (1 − 减伤) × 厄运，最少 1。
//  - 普攻会被闪避：闪避率 = clamp(闪避 − 命中, 0, 75%)；闪避了不掉血、攻击方 +5 能量，事件 dodge。技能不判闪避。
//  - 吸血：回 实际伤害 × 吸血；治疗 = 攻击 × 倍率 × (1 + 技能强度)；重伤：受治疗 ×0.5。
//  - 能量：100 格，开局 = 初始能量（startEnergy，默认 0）；普攻命中 +10、普攻被闪避 +5、挨打每次 +5；晕 / 冰冻中不回。
//    到了能量技能的消耗（cost，默认 100）下一次出手就放（沉默中不能放，只普攻）。取代 12-02 的「主动技能每 N × 1.5 秒」：
//    能量技能 = 大招（没有大招的 = 第一个主动技能）；别的主动技能和大招强化都当作「强化」，放能量技能时一起放（设计12：1 能量技能 + 2 被动 + 1 强化；12-07 换新技能）。
//  - 状态（事件 status，st = 名字，sec = 秒）：freeze 冰冻、silence 沉默、knockup 击飞、knockback 击退（推开 n 格）、immune 免控、grievous 重伤、doom 厄运（stacks 层）、fear 胆怯、stealth 隐身。
//    眩晕照旧用 stun 事件，嘲讽照旧 taunt 事件。免控时 stun / freeze / silence / knockup / knockback 都不吃（miss why=immune）。
//  - 守护兽：开打 2 秒放第一次，之后每 6 秒；不上场、不挨打。
// 事件：{ i, t(秒), type, … }；type：start / move / turn / attack / dodge / skill（kind: ult | guard）/ hit / heal / shield / buff / stun / taunt / status / miss / death / energy / end
import { cfg } from './config.js';
import { scaledEffects, monsterStats, isFront, dtypeOf } from './heroes.js';
import { fightStats } from './herogrow.js';
import { genUnits } from './stagegen.js';
import { heroCore, coreEffect, swBoost, swSpecial } from './growth.js'; // 12-11 核芯特效、专武强化招牌

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const B = () => cfg.battle;
const RT = () => cfg.battle.rt;
/** 我方：存档里的阵容 → 战斗单位（属性已乘饱食心情） */
export function teamUnits(s, team) {
  const seen = new Set(); // 12-11：同一阵容同种核芯不叠加（第二个只给属性）
  return team.map((m) => {
    const h = s.heroes[m.hero], d = cfg.hero[m.hero], boost = h.sw ? swBoost(h.sw) : 1;
    const skills = d.skills.map((id, i) => ({ id, lv: h.skills[i] || 1, open: h.star >= B().skillUnlockStar[i], ...(i === 3 && boost > 1 ? { boost } : {}) })); // 专武 5 / 10 级：3 星招牌那条 ×1.25 / ×1.5
    const c = s.cores && heroCore(s, m.hero); let props;
    if (c && !seen.has(c.kind)) { seen.add(c.kind); props = coreEffect(c.kind, c.lv).props; }
    const sp = h.star >= 3 ? swSpecial(m.hero, h.sw) : null; if (sp) props = { ...(props || {}), ...sp }; // 验收 12-11：4 个英雄专武 5 / 10 级单独效果
    return { key: m.hero, name: d.name, role: d.role, tag: d.tag, q: d.q, art: d.art, stats: fightStats(s, m.hero), cell: m.cell, skills, ...(props ? { props } : {}) };
  });
}
/** 敌方：关卡 → 战斗单位 */
export function stageUnits(stageId) {
  if (/^\d+$/.test(String(stageId))) return genUnits(+stageId); // 12-08 关卡号制
  const st = cfg.stage[stageId], k = st.statMul || 1; // statMul：这关的怪整体强多少（3-07 定标用）
  return st.enemies.map((e) => {
    const m = cfg.monster[e.m];
    const skills = m.skill ? [{ id: null, lv: 1, open: true, mon: m.skill }] : [];
    const b = monsterStats(e.m, e.lv);
    const stats = { ...b, hp: Math.round(b.hp * k), atk: Math.round(b.atk * k), def: Math.round(b.def * Math.sqrt(k)), res: Math.round((b.res ?? b.def) * Math.sqrt(k)) };
    return { key: e.m, name: m.name, role: m.role, boss: !!m.boss, art: m.art, lv: e.lv, stats, cell: e.cell, skills };
  });
}

const RANGED = ['archer', 'mage', 'healer'];
/** 布阵格子 → 战场位置（设计10：转 90°） */
export function cellPos(cell, side) { const [c, r] = cell; return { x: side === 'a' ? r : RT().width - 1 - r, y: c }; }

const lvK = (lv) => 1 + B().skillLvMul * ((lv || 1) - 1);
/** 专武强化：倍率 / 百分比 / 秒数 ×k（人数、次数不变） */
const BOOST_KEYS = ['mul', 'pct', 'sec', 'shield', 'v', 'below', 'atkPct', 'hpPct', 'explode', 'taunt', 'deathSave', 'dodgeEnergy', 'startShield', 'atk', 'aspd', 'crit'];
export function boostEffects(effects, k) { if (!k || k === 1) return effects; const f = (e) => (Array.isArray(e) ? e.map(f) : e && typeof e === 'object' ? Object.fromEntries(Object.entries(e).map(([a, v]) => [a, BOOST_KEYS.includes(a) && typeof v === 'number' ? Math.round(v * k * 1000) / 1000 : f(v)])) : e); return f(effects); }
const scale = (effects, lv) => { const m = lvK(lv); return (effects || []).map((e) => ({ ...e, ...(e.mul != null ? { mul: e.mul * m } : {}), ...(e.pct != null ? { pct: e.pct * m } : {}) })); };

function mkUnit(u, side, idx) {
  const R = RT();
  const open = u.skills.filter((x) => x.open).map((x) => {
    if (x.mon) return { kind: x.mon.kind || 'active', name: x.mon.name, cost: x.mon.cost, effects: x.mon.effects, id: null, startEnergy: x.mon.startEnergy, props: x.mon.props, lv: 1 };
    const d = cfg.skill[x.id];
    return { kind: d.kind, name: d.name, cost: d.cost, effects: boostEffects(scaledEffects(x.id, x.lv), x.boost), id: x.id, startEnergy: d.startEnergy, props: boostEffects(d.props, x.boost), replace: boostEffects(d.replace, x.boost), lv: x.lv, anyRange: !!d.anyRange };
  });
  // 12-05 / 12-07：能量技能 = 大招（没有大招的 = 第一个主动技能）；3 星招牌强化（ultPlus）有 replace 就整个换掉能量技能的效果，effects 是放能量技能时多放的；
  // 老技能里别的主动技能也当强化一起放。props = 被动的特殊机制（反伤、两条命、召唤……），开了的技能都合进来。
  const ult0 = open.find((x) => x.kind === 'ult') || open.find((x) => x.kind === 'active') || null;
  const plus = open.filter((x) => x !== ult0 && (x.kind === 'ultPlus' || x.kind === 'active'));
  const rep = plus.find((x) => x.replace);
  const ult = ult0 ? { ...ult0, effects: rep ? scale(rep.replace, ult0.lv) : ult0.effects, cost: (rep && rep.cost) || ult0.cost || B().energy.max } : null;
  const ultPlus = plus.flatMap((x) => x.effects || []);
  const props = Object.assign({}, ...open.map((x) => x.props || {}));
  // 12-11 核芯：反伤 / 开局护盾 / 击杀回能量 加在技能上面；雷蛰、回春、锋芒是新的
  const up = u.props || {};
  for (const [k, v] of Object.entries(up)) { if (k === 'reflectAdd') props.reflect = (props.reflect || 0) + v; else if (k === 'startShieldAdd') props.startShield = (props.startShield || 0) + v; else if (k === 'killEnergy') props.onKill = { ...(props.onKill || {}), energy: ((props.onKill || {}).energy || 0) + v }; else if (k === 'override') Object.assign(props, v); else if (!(k in props)) props[k] = v; }
  const st = u.stats, pos = u.pos || cellPos(u.cell, side);
  const ranged = RANGED.includes(u.role);
  const startEnergy = Math.max(u.startEnergy || 0, props.startEnergy || 0, ...open.map((x) => x.startEnergy || 0));
  return {
    uid: u.uid || side + idx, side, idx, key: u.key, name: u.name, role: u.role, tag: u.tag || null, boss: !!u.boss, cell: u.cell, front: u.cell ? isFront(u.cell) : false, still: !!u.still,
    x: pos.x, y: pos.y, range: u.range ?? (ranged ? R.rangeFar : R.rangeMelee), move: (R.move[u.role] ?? 1) * (1 + (st.move || 0)), size: u.boss ? R.bossSize : 0,
    dtype: u.dtype || st.dtype || dtypeOf(u.role), noEnergy: !!(u.noEnergy || props.noEnergy),
    maxHp: st.hp, hp: st.hp, atk: st.atk, def: st.def || 0, res: st.res ?? st.def ?? 0, spd: st.spd || 100, aspd: st.aspd || 0, crit: st.crit || 0, critDmg: st.critDmg || 0,
    dodge: st.dodge || 0, hit: st.hit || 0, armorPen: st.armorPen || 0, resPen: st.resPen || 0, lifesteal: st.lifesteal || 0, skillPow: st.skillPow || 0, dmgUp: st.dmgUp || 0, dmgDown: st.dmgDown || 0, ctrlHit: st.ctrlHit || 0, // 12-06 羁绊 5 人：控制命中（控制几率 +）
    healMul: 1 + (st.heal || 0), // healMul：7-03 装备「治疗%」词条；12-07 被动「治疗 +」
    shield: 0, energy: Math.min(B().energy.max, startEnergy), stunUntil: 0, tauntUntil: 0, immune: 0, buffs: [], ult, ultPlus, alive: true, nextAct: 0, lastMoveEv: -9, moving: false,
    sts: {}, doom: 0, // 12-05 状态：sts[名字] = 到几秒；doom 层数
    props, owner: u.owner || null, summon: !!u.summon, lives: props.lives || 1, seeds: 0, normals: 0, stacks: {}, dots: [], hots: [], once: {}, form: null, art: u.art,
  };
}
const RATE = ['crit', 'dodge', 'hit', 'aspd', 'lifesteal', 'skillPow', 'dmgUp', 'dmgDown', 'armorPen', 'resPen', 'ctrlHit', 'critDmg'];
/** 当前属性（带 buff）：hp / atk / def / res / spd 按比例乘；其余按加；老写法 spd buff = 攻速 +pct，def buff 同时加抗性；armor buff 只加护甲 */
function statOf(u, k) {
  let add = 0;
  for (const b of u.buffs) if (b.stat === k || (k === 'aspd' && b.stat === 'spd') || (k === 'res' && b.stat === 'def') || (k === 'def' && b.stat === 'armor')) add += b.pct;
  return RATE.includes(k) ? (u[k] || 0) + add : (u[k] || 0) * (1 + add);
}
const critOf = (u) => statOf(u, 'crit');
const r1 = (v) => Math.round(v * 100) / 100;

/**
 * 打一场。allies / enemies：teamUnits / stageUnits 的结果（或者同样格式；可以带 pos:{x,y} 直接给位置、still:true 站着不动）。
 * opt：{ maxTime 秒, guard }。返回 { win, time, stars, events, left:{ a:[{key,hp,maxHp,alive}], e:[…] }, stats:{ uid:{ dmg, taken, heal } } }
 */
export function simulate(allies, enemies, seed = 1, opt = {}) {
  const R = rng(seed), C = RT(), E = B().energy, DT = C.dt;
  const maxTime = opt.maxTime || C.maxTime;
  const units = [...allies.map((u, i) => mkUnit(u, 'a', i)), ...enemies.map((u, i) => mkUnit(u, 'e', i))];
  const ev = []; let t = 0;
  const push = (o) => ev.push({ i: ev.length, t: r1(t), ...o });
  const stats = Object.fromEntries(units.map((u) => [u.uid, { dmg: 0, taken: 0, heal: 0 }])); stats.g0 = { dmg: 0, taken: 0, heal: 0 };
  const unitInfo = (u) => ({ uid: u.uid, key: u.key, name: u.name, side: u.side, role: u.role, tag: u.tag, cell: u.cell, x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, boss: u.boss, ...(u.summon ? { summon: true, owner: u.owner, art: u.art } : {}), ...(u.noEnergy ? { noEnergy: true } : {}) });
  push({ type: 'start', units: units.map(unitInfo), guard: opt.guard ? { uid: 'g0', key: opt.guard.key, name: opt.guard.name, art: opt.guard.art } : null, maxTime });
  const gd = opt.guard ? { uid: 'g0', side: 'a', key: opt.guard.key, name: opt.guard.name, atk: opt.guard.power, def: 0, res: 0, spd: 0, crit: 0, buffs: [], x: 0, y: 2.5, healMul: 1, alive: true, hp: 1, maxHp: 1, energy: 0, dtype: 'phys', sts: {}, doom: 0, noEnergy: true, props: {}, stacks: {}, once: {} } : null;
  const SD = B().status || {}, CAP = B().dodgeCap ?? 0.75;
  const foes = (u) => units.filter((x) => x.alive && x.side !== u.side);
  const pals = (u) => units.filter((x) => x.alive && x.side === u.side);
  const heroesOf = (u) => pals(u).filter((x) => !x.summon);
  const on = (x, st) => (x.sts[st] || 0) > t + 1e-9;
  /** 单体能选中的敌人：隐身的不算（全隐身了就还是全部） */
  const seen = (u) => { const f = foes(u), v = f.filter((x) => !on(x, 'stealth')); return v.length ? v : f; };
  const dist = (a, b) => Math.max(0, Math.hypot(a.x - b.x, (a.y - b.y) * C.laneW) - (a.size || 0) - (b.size || 0));
  const minBy = (l, f) => l.reduce((m, x) => (!m || f(x) < f(m) ? x : m), null);
  const minHp = (l) => minBy(l, (x) => x.hp);
  const minRatio = (l) => minBy(l, (x) => x.hp / x.maxHp);
  const taunter = (u) => {
    if (u.forcedTarget && u.forcedTarget.until > t) { const x = units.find((y) => y.uid === u.forcedTarget.uid); if (x && x.alive) return x; } // 全屏嘲讽
    return foes(u).find((x) => x.tauntUntil > t && (!x.tauntR || dist(u, x) <= x.tauntR + 1e-6)); // tauntR：只嘲讽周围几格的
  };
  const nearest = (u) => minBy(seen(u), (x) => dist(u, x) + (x.y === u.y ? -0.01 : 0));
  const farthest = (u) => minBy(seen(u), (x) => -dist(u, x));
  const near = (c, l, r) => l.filter((y) => Math.hypot(c.x - y.x, (c.y - y.y) * C.laneW) <= r + 1e-9);
  const densest = (u) => { const f = foes(u); return minBy(seen(u), (x) => -near(x, f, C.crowdR).length * 1e9 + x.hp); };
  const crowd = densest;
  const rows = (u) => { const f = seen(u); if (!f.length) return [[], []]; const d0 = Math.min(...f.map((x) => dist(u, x))); const fr = f.filter((x) => dist(u, x) <= d0 + C.rowGap); const bk = f.filter((x) => !fr.includes(x)); return [fr, bk]; };
  const takeN = (l, n, f) => l.slice().sort((a, b) => f(a) - f(b)).slice(0, n);
  /** 选目标。single：单体（吃嘲讽）；e：效果本身（n 几个、radius 半径、width 宽几道、at 以谁为中心）；ctx.main：这次技能的主目标 */
  function pick(u, target, single = true, e = {}, ctx = {}) {
    const f = foes(u); if (!f.length && !['self', 'team', 'lowestAlly', 'allyTopAtk', 'allyLowest', 'allyRangedTopAtk', 'allies', 'mySummons'].includes(target)) return [];
    const tt = single ? taunter(u) : null, n = e.n || 1;
    const main = () => (ctx.main && ctx.main.alive ? ctx.main : null);
    switch (target) {
      case 'front': return [tt || nearest(u)];
      case 'back': { const [, b] = rows(u); return [tt || minHp(b.length ? b : seen(u))]; }
      case 'lowest': return tt ? [tt] : takeN(seen(u), n, (x) => x.hp);
      case 'random': { if (tt) return [tt]; const v = seen(u).slice(), out = []; for (let k = 0; k < n && v.length; k++) out.push(v.splice(Math.floor(R() * v.length), 1)[0]); return out; }
      case 'farthest': return [tt || farthest(u)];
      case 'highestAtk': return tt ? [tt] : takeN(seen(u), n, (x) => -statOf(x, 'atk'));
      case 'densest': return [densest(u)];
      case 'highestEnergy': return tt ? [tt] : takeN(seen(u).filter((x) => x.ult), n, (x) => -x.energy).concat(seen(u).filter((x) => !x.ult)).slice(0, n);
      case 'mySummons': return units.filter((x) => x.alive && x.owner === u.uid);
      case 'main': return main() ? [main()] : [tt || aim(u)];
      case 'hit': return f.filter((y) => ctx.hits && ctx.hits.has(y.uid));
      case 'around': { const c = e.at === 'self' ? u : main() || aim(u); return c ? near(c, f, e.radius || 1) : []; }
      case 'lane': { const c = main() || aim(u); if (!c) return []; const w = ((e.width || 1) - 1) / 2 + 0.5; return f.filter((y) => Math.abs(y.y - c.y) < w); }
      case 'frontRow': return rows(u)[0];
      case 'backRow': { const [fr, b] = rows(u); return b.length ? b : fr; }
      case 'all': return f;
      case 'self': return [u];
      case 'team': return pals(u);
      case 'allies': return pals(u).filter((x) => x !== u);
      case 'lowestAlly': return [minRatio(pals(u))];
      case 'allyLowest': return takeN(heroesOf(u), n, (x) => x.hp / x.maxHp);
      case 'allyTopAtk': return takeN(heroesOf(u).filter((x) => e.notSelf ? x !== u : true), n, (x) => -statOf(x, 'atk'));
      case 'allyRangedTopAtk': { const l = heroesOf(u).filter((x) => x !== u && x.range > 1.5); return takeN(l.length ? l : heroesOf(u).filter((x) => x !== u), n, (x) => -statOf(x, 'atk')); }
      default: return [nearest(u)];
    }
  }
  /** 普通攻击 / 走过去的目标（设计10：照各职业的规则） */
  function aim(u) {
    const tt = taunter(u); if (tt) return tt;
    if (u.role === 'archer') return minHp(seen(u));
    if (u.role === 'mage' && !u.tag) return crowd(u); // 12-06：辅助 / 治疗（tag）照老治疗打最近的
    return nearest(u);
  }
  const controlled = (u) => u.stunUntil > t + 1e-9; // 晕 / 冰冻 / 击飞都记在 stunUntil
  const gain = (u, v) => { if (!u || u.noEnergy || !u.ult || controlled(u) || !u.alive) return; if (on(u, 'drain')) v *= 0.5; u.energy = Math.min(E.max, u.energy + v); };
  function healTo(src, x, v) {
    if (!x || !x.alive || x.noHeal) return 0;
    if (on(x, 'grievous')) v *= B().grievousHeal ?? 0.5;
    const real = Math.min(Math.round(v), x.maxHp - x.hp); if (real <= 0) return 0; x.hp += real;
    if (stats[src.uid]) stats[src.uid].heal += real;
    push({ type: 'heal', src: src.uid, dst: x.uid, v: real, hp: x.hp });
    return real;
  }
  let nSum = 0;
  /** 12-07 召唤物：是战斗单位（有血、出手、能被打），不算上阵人数、不吃羁绊；主人死了跟着消失 */
  function summon(u, e) {
    const out = [];
    for (let k = 0; k < (e.n || 1); k++) {
      if (e.max && units.filter((x) => x.alive && x.owner === u.uid && x.key === e.key).length >= e.max) break;
      const dir = u.side === 'a' ? 1 : -1, y = Math.max(0, Math.min(C.lanes - 1, u.y + (k % 2 ? -0.6 : 0.6) * Math.ceil((k + 1) / 2) * (e.n > 1 ? 1 : 0)));
      const st = { hp: Math.round(u.maxHp * (e.hpPct || 0.3) * (1 + (u.props.summonHp || 0))), atk: Math.round(statOf(u, 'atk') * (e.atkPct || 0.3) * (1 + (u.props.summonAtk || 0))), def: Math.round(u.def * 0.5), res: Math.round(u.res * 0.5), spd: u.spd, crit: 0.05 };
      const su = mkUnit({ uid: `${u.side}s${++nSum}`, key: e.key, name: e.name || e.key, role: e.role || 'warrior', art: e.art || `summon_${e.key}`, stats: st, pos: { x: Math.max(0, Math.min(C.width - 1, u.x + dir * (e.ahead ?? 0.8))), y }, skills: [], summon: true, owner: u.uid, noEnergy: true, still: !!e.still, props: e.explode ? { explode: e.explode } : {} }, u.side, 0);
      su.summonFx = e; units.push(su); stats[su.uid] = { dmg: 0, taken: 0, heal: 0 };
      if (e.taunt) { su.tauntUntil = t + e.taunt; }
      if (e.life) su.lifeUntil = t + e.life;
      push({ type: 'summon', src: u.uid, unit: unitInfo(su) });
      if (e.taunt) push({ type: 'taunt', src: su.uid, sec: e.taunt });
      out.push(su);
    }
    return out;
  }
  function die(x, killer) {
    // 两条命（铁皮稻草人）：第一次死 → 满血重生，攻击 +30%、不再回血；3 星重生时周围放一下
    if (x.lives > 1) {
      x.lives -= 1; x.hp = x.maxHp; x.shield = 0; x.noHeal = !!x.props.reviveNoHeal; x.buffs.push({ stat: 'atk', pct: x.props.reviveAtk || 0.3, until: 1e9 }); x.form = x.props.reviveForm || 'revived';
      push({ type: 'transform', src: x.uid, form: x.form, hp: x.hp, maxHp: x.maxHp, revive: true }); // 跟开发2 13-07 的格式对上
      if (x.props.reviveFx) apply(x, x.props.reviveFx, '重生');
      return;
    }
    // 救命护盾（大白鹅将军 3 星）：第一次受到致死伤害时
    if (x.saveShield && !x.once.saved) { x.once.saved = true; x.hp = 1; x.shield += x.saveShield.v; push({ type: 'shield', src: x.saveShield.src, dst: x.uid, v: x.saveShield.v, save: true }); return; }
    x.alive = false; x.shield = 0; push({ type: 'death', dst: x.uid, src: killer ? killer.uid : null });
    // 死亡触发：梦游稻草人（给击杀者重伤 + 晕）；召唤物自爆；稻草修女的阵让阵亡队友补放一次大招
    if (x.props.deathCurse && killer && killer.alive) { const d = x.props.deathCurse; if (d.grievous) setStatus(x, killer, 'grievous', d.grievous); if (d.stun) setStatus(x, killer, 'stun', d.stun); }
    if (x.props.explode) { const ctx = { main: x, hits: new Set() }; for (const y of near(x, foes(x), 1)) hurt(x, y, x.props.explode, { skill: '自爆', isSkill: true }, ctx); }
    for (const y of units) if (y.alive && y.owner === x.uid && !x.lives) { y.alive = false; push({ type: 'death', dst: y.uid, why: 'owner' }); }
    if (x.summon && x.summonFx && x.summonFx.deathHeal) for (const y of near(x, pals(x), 1.5)) healTo(x, y, y.maxHp * x.summonFx.deathHeal); // 小鹅死了给附近队友回血
    if (x.summon && x.summonFx && x.summonFx.respawn) { const o = units.find((y) => y.uid === x.owner); if (o && o.alive) (o.respawnAt = o.respawnAt || []).push({ at: t + x.summonFx.respawn, e: x.summonFx }); }
    if (!x.summon && x.ult) for (const n of pals(x)) if (n.props.allyDeathCast && !n.once.allyCast && (!n.props.allyDeathCast.needField || (n.fieldUntil || 0) > t)) { n.once.allyCast = true; push({ type: 'skill', src: x.uid, kind: 'ult', name: x.ult.name, id: x.ult.id, last: true }); x.alive = true; apply(x, x.ult.effects, x.ult.name); x.alive = false; break; }
    if (killer && killer.alive && killer.props.onKill) { const k = killer.props.onKill; if (k.energy) { killer.energy = Math.min(E.max, killer.energy + k.energy); push({ type: 'energy', src: killer.uid, v: killer.energy, full: killer.energy >= killer.ult.cost }); } if (k.refill && killer.ult) { killer.energy = E.max; push({ type: 'energy', src: killer.uid, v: killer.energy, full: true }); if (killer.props.killUltUp) killer.ultUp = killer.props.killUltUp; } if (k.recast && (killer.once.recast || 0) < (killer.props.recastN || 1) && killer.ult && killer.casting) { killer.once.recast = (killer.once.recast || 0) + 1; killer.recastNow = true; } }
  }
  /** 打一下：mul = 攻击倍率；o = { pierce 无视防御, skill 技能名, isSkill, dtype, normal 普攻（会被闪避）, lowHp, execute, vsTank, vsDodge, armorPenPct, dot }。返回 true = 打中了 */
  function hurt(src, dst, mul, o = {}, ctx = null) {
    if (!dst.alive) return false;
    if (o.normal && !src.props.ignoreDodge) {
      const rate = Math.max(0, Math.min(CAP, statOf(dst, 'dodge') - statOf(src, 'hit')));
      if (rate > 0 && R() < rate) { push({ type: 'dodge', src: src.uid, dst: dst.uid }); if (dst.props.dodgeEnergy) gain(dst, dst.props.dodgeEnergy); return false; }
    }
    // 分担伤害（大白鹅将军）：dst 挂着 share 的，一部分转到分担的人身上
    if (dst.share && dst.share.until > t && !o.shared) { const g = units.find((y) => y.uid === dst.share.uid); if (g && g.alive && g !== dst) { hurt(src, g, mul * dst.share.pct, { ...o, normal: false, shared: true }, ctx); mul *= 1 - dst.share.pct; } }
    const type = o.dtype || src.dtype || 'phys', en = type === 'energy';
    const penPct = (o.armorPenPct || 0) + ((en ? src.props?.resPenPct : src.props?.armorPenPct) || 0); // 12-07 百分比穿透（战神小鸡、鹰眼猎人、永生老园丁、闪电玉米…）
    const pen = statOf(src, en ? 'resPen' : 'armorPen') + (penPct ? statOf(dst, en ? 'res' : 'def') * penPct : 0);
    const D = Math.max(0, statOf(dst, en ? 'res' : 'def') * (1 - (o.pierce || 0)) - pen);
    let dmg = statOf(src, 'atk') * mul * (1 + statOf(src, 'dmgUp') + (o.isSkill ? statOf(src, 'skillPow') : 0));
    if (src.critNextUp && !o.dot) { dmg *= 1 + src.critNextUp; src.critNextUp = 0; } // 12-11 核芯「锋芒」
    if (src.ultUpNow && o.isSkill) dmg *= 1 + src.ultUpNow; // 专武：矿灯小哥击杀回满后下一次能量技能
    if (o.lowHp && dst.hp / dst.maxHp < o.lowHp.below) dmg *= o.lowHp.mul;
    if (o.vsTank && dst.role === 'tank') dmg *= o.vsTank;
    if (o.surroundBonus) dmg *= 1 + o.surroundBonus * near(src, foes(src), 1.5).length; // 过江鳄 3 星：越被围越疼
    if (o.vsDodge && statOf(dst, 'dodge') > o.vsDodge.above) dmg *= o.vsDodge.mul;
    if (dst.marked && dst.marked.by === src.uid && dst.marked.until > t) dmg *= 1 + dst.marked.pct;
    dmg *= B().defK / (B().defK + D) * (0.95 + R() * 0.1);
    const crit = !o.dot && R() < critOf(src);
    if (crit) dmg *= B().crit.mul + statOf(src, 'critDmg');
    let down = statOf(dst, 'dmgDown') - (on(dst, 'fear') ? (B().fearDown ?? 0.2) : 0);
    if (dst.props.surround) { const k = near(dst, foes(dst), 1.5).length; down += Math.min(dst.props.surround.max, dst.props.surround.per * k); }
    dmg *= (1 - Math.min(0.9, down)) * (1 + (dst.doom || 0) * (B().doomPer ?? 0.05));
    dmg = Math.max(1, Math.round(dmg));
    const hadShield = dst.shield > 0, toShield = Math.min(dst.shield, dmg); dst.shield -= toShield;
    const real = dmg - toShield; dst.hp = Math.max(0, dst.hp - real);
    gain(dst, E.perHurt);
    if (stats[src.uid]) stats[src.uid].dmg += dmg; stats[dst.uid].taken += dmg;
    if (ctx && ctx.hits) ctx.hits.add(dst.uid); if (hitSet) hitSet.add(dst.uid);
    if (src.drainUntil > t && dst.side !== src.side) setStatus(src, dst, 'drain', src.drainUntil - t); // 拳击袋鼠开大：被它打中的回能量 −50%
    push({ type: 'hit', src: src.uid, dst: dst.uid, dmg, shield: toShield, crit, hp: dst.hp, skill: o.skill ?? null, en: dst.energy, dtype: type, ...(o.dot ? { dot: true } : {}) });
    if (crit && src.critStack) src.buffs.push({ stat: 'crit', pct: src.critStack, until: 1e9 });
    if (crit && src.props?.critNext) src.critNextUp = src.props.critNext;
    if (o.normal && src.props?.thunder && dst.alive && R() < src.props.thunder.p) hurt(src, dst, src.props.thunder.mul, { dtype: 'energy', skill: '雷蛰', thunder: true }); // 12-11 核芯「雷蛰」
    // 护盾被打破：打破的人晕（星星占卜师）
    if (hadShield && dst.shield <= 0 && dst.shieldStun && dst.shieldStun.until > t && src.alive && src.side !== dst.side) { const s0 = dst.shieldStun; dst.shieldStun = null; setStatus(units.find((y) => y.uid === s0.src) || dst, src, 'stun', s0.sec); }
    // 反伤：普攻反弹（稻草人骑士）
    if (o.normal && dst.props.reflect && dst.alive && src.alive && src !== dst) { const v = Math.max(1, Math.round(real * dst.props.reflect)); src.hp = Math.max(0, src.hp - v); stats[dst.uid].dmg += v; push({ type: 'hit', src: dst.uid, dst: src.uid, dmg: v, shield: 0, crit: false, hp: src.hp, skill: '反伤', reflect: true }); if (src.hp <= 0) die(src, dst); }
    // 斩杀
    if (o.execute && dst.hp > 0 && dst.hp / dst.maxHp < o.execute) { stats[src.uid].dmg += dst.hp; push({ type: 'hit', src: src.uid, dst: dst.uid, dmg: dst.hp, shield: 0, crit: false, hp: 0, skill: o.skill ?? null, execute: true }); dst.hp = 0; }
    if (dst.hp <= 0) die(dst, src);
    const ls = statOf(src, 'lifesteal'); if (ls > 0 && src.alive && real > 0) healTo(src, src, real * ls);
    return true;
  }
  const HARD = ['stun', 'freeze', 'silence', 'knockup', 'knockback'];
  /** 上状态。sec 不给用默认；控制类遇到免控（次数或 immune 状态）不吃 */
  function setStatus(src, x, st, sec, extra = {}) {
    if (!x || !x.alive) return;
    sec = sec ?? SD[st] ?? 1.5;
    if (HARD.includes(st) && x.side !== src.side) {
      if (on(x, 'immune')) { push({ type: 'miss', src: x.uid, why: 'immune' }); return; }
      if (x.immune > 0) { x.immune -= 1; push({ type: 'miss', src: x.uid, why: 'immune' }); return; }
    }
    if (st === 'stun') { x.stunUntil = Math.max(x.stunUntil, t + sec); push({ type: 'stun', src: src.uid, dst: x.uid, sec }); return; }
    if (st === 'taunt') { x.tauntUntil = t + sec; push({ type: 'taunt', src: x.uid, sec }); return; }
    if (st === 'knockback') {
      const n = extra.n ?? SD.knockback ?? 1.5, dir = x.side === 'e' ? 1 : -1;
      x.x = Math.max(0, Math.min(C.width - 1, x.x + dir * n));
      push({ type: 'status', src: src.uid, dst: x.uid, st, n, x: r1(x.x), y: r1(x.y) }); return;
    }
    if (st === 'freeze' || st === 'knockup') x.stunUntil = Math.max(x.stunUntil, t + sec);
    if (st === 'doom') x.doom = Math.min(B().doomMax ?? 5, (x.doom || 0) + (extra.stacks || 1));
    x.sts[st] = Math.max(x.sts[st] || 0, t + sec);
    push({ type: 'status', src: src.uid, dst: x.uid, st, sec, ...(st === 'doom' ? { stacks: x.doom } : {}) });
  }
  /** 挪位置：事件 pos { dst, x, y, why } */
  function place(x, nx, ny, why) { x.x = Math.max(0, Math.min(C.width - 1, nx)); x.y = Math.max(0, Math.min(C.lanes - 1, ny)); push({ type: 'pos', dst: x.uid, x: r1(x.x), y: r1(x.y), why }); }
  let hitSet = null;
  function apply(u, effects, skillName, isSkill = true, ctx0 = null) {
    let extra = 0; const ctx = ctx0 || { main: null, hits: new Set() }; const prevHit = hitSet; hitSet = ctx.hits;
    for (const e of effects) if (e.type === 'extraHits') extra += e.hits;
    const hitFoes = () => foes(u).filter((y) => ctx.hits.has(y.uid));
    const tgts = (e, single) => { const l = pick(u, e.target, single, e, ctx).filter(Boolean); if (!ctx.main && single && l[0] && l[0].side !== u.side) ctx.main = l[0]; return l; };
    for (const e of effects) {
      if (!u.alive && !u.casting) break;
      if (!foes(u).length && ['dmg', 'stun', 'status', 'move'].includes(e.type)) break;
      const chance = (e.chance ?? 1) + (['stun'].includes(e.type) || (e.type === 'status' && HARD.includes(e.st)) ? statOf(u, 'ctrlHit') : 0);
      if (e.type === 'dmg') {
        let hits = (e.hits || 1) + (e.hits ? extra : 0);
        if (e.hitsFrom === 'seeds') { hits = u.seeds; u.seeds = 0; push({ type: 'status', src: u.uid, dst: u.uid, st: 'seeds', n: 0 }); }
        const o = { pierce: e.pierce, skill: skillName, isSkill, dtype: e.dtype, lowHp: e.lowHp, execute: e.execute, vsTank: e.vsTank, vsDodge: e.vsDodge, armorPenPct: e.armorPenPct, surroundBonus: e.surroundBonus };
        const single = ['front', 'back', 'lowest', 'random', 'farthest', 'highestAtk', 'main'].includes(e.target) && !(e.n > 1);
        if (single) for (let h = 0; h < hits; h++) { const [x] = tgts(e, true); if (x) hurt(u, x, e.mul, o, ctx); }
        else for (let h = 0; h < hits; h++) for (const x of tgts(e, false)) hurt(u, x, e.mul, o, ctx);
        if (e.stunIfMulti) { const c = {}; for (const ev2 of ev) if (ev2.type === 'hit' && ev2.skill === skillName && ev2.src === u.uid && ev2.t === r1(t)) c[ev2.dst] = (c[ev2.dst] || 0) + 1; for (const [uid, k] of Object.entries(c)) if (k >= e.stunIfMulti.n) setStatus(u, units.find((y) => y.uid === uid), 'stun', e.stunIfMulti.sec); }
      } else if (e.type === 'heal') {
        for (const x of tgts(e, false)) healTo(u, x, e.full ? x.maxHp : statOf(u, 'atk') * e.mul * (1 + (isSkill ? statOf(u, 'skillPow') : 0)) * (u.healMul || 1));
      } else if (e.type === 'shield') {
        for (const x of tgts(e, false)) { const v = Math.round((e.base === 'atk' ? statOf(u, 'atk') : u.maxHp) * e.mul); x.shield += v; push({ type: 'shield', src: u.uid, dst: x.uid, v }); if (e.breakStun) x.shieldStun = { src: u.uid, sec: e.breakStun, until: t + (e.sec || 99) }; if (e.share) { x.share = { uid: u.uid, pct: e.share, until: t + (e.shareSec || 6) }; push({ type: 'status', src: u.uid, dst: x.uid, st: 'share', sec: e.shareSec || 6 }); } }
      } else if (e.type === 'buff') {
        for (const x of tgts(e, false)) { const dur = e.sec || (e.turns ? e.turns * C.secPerRound : 999); x.buffs.push({ stat: e.stat, pct: e.pct, until: t + dur }); push({ type: 'buff', src: u.uid, dst: x.uid, stat: e.stat, pct: e.pct, sec: e.sec || e.turns ? dur : null }); }
      } else if (e.type === 'stack') { // 叠层（鹰眼猎人热血）：一场不掉，最多 max 层
        const k = e.key || skillName; const n = u.stacks[k] || 0; if (n < (e.max || 10)) { u.stacks[k] = n + 1; for (const [stat, pct] of Object.entries(e.stats)) u.buffs.push({ stat, pct, until: 1e9 }); push({ type: 'status', src: u.uid, dst: u.uid, st: 'stack', key: k, stacks: n + 1 }); }
      } else if (e.type === 'stun') {
        // 晕：打在这次技能打到的敌人身上（单体 = 那一个；群体 = 每个各掷一次）
        for (const x of hitFoes()) if (R() < chance) setStatus(u, x, 'stun', e.sec || (e.turns || 1) * C.secPerRound);
      } else if (e.type === 'status') { // 12-05：{ st, sec?, chance?, target?（不给 = 这次打到的敌人）, stacks?, n? }
        const list = e.target ? tgts(e, false) : hitFoes();
        for (const x of list) if (R() < chance) setStatus(u, x, e.st, e.sec ?? (e.turns ? e.turns * C.secPerRound : undefined), { stacks: e.stacks, n: e.dist ?? e.knock });
      } else if (e.type === 'energy') { // 给目标加 / 减能量 { target, v }；set: true = 设成 v
        for (const x of tgts(e, false)) if (x && x.alive && x.ult && !x.noEnergy) { x.energy = Math.max(0, Math.min(E.max, e.set ? e.v : x.energy + e.v)); push({ type: 'energy', src: x.uid, v: x.energy, full: x.energy >= x.ult.cost }); }
      } else if (e.type === 'immune') { // 7-04 大白鹅：免控 n 次
        for (const x of tgts(e, false)) { x.immune = (x.immune || 0) + (e.n || 1); push({ type: 'buff', src: u.uid, dst: x.uid, stat: 'immune', pct: 0, sec: null }); }
      } else if (e.type === 'taunt') {
        if (e.global) { for (const x of foes(u)) x.forcedTarget = { uid: u.uid, until: t + (e.sec || 3) }; }
        u.tauntR = e.global ? 0 : e.radius || 0;
        setStatus(u, u, 'taunt', e.sec || e.turns * C.secPerRound);
      } else if (e.type === 'cleanse') { // 解控（月光法师金线）
        for (const x of tgts(e, false)) { x.stunUntil = Math.min(x.stunUntil, t); for (const k of ['freeze', 'silence', 'knockup']) delete x.sts[k]; }
      } else if (e.type === 'mark') { // 被套过的人：对施法者受伤 +pct（套索牛仔 P3）
        for (const x of tgts(e, false)) x.marked = { by: u.uid, pct: e.pct, until: t + (e.sec || 5) };
      } else if (e.type === 'dot' || e.type === 'hot') { // 持续伤害（中毒 / 火）/ 持续回血：每秒一次
        for (const x of tgts(e, false)) { (e.type === 'dot' ? x.dots : x.hots).push({ src: u, mul: e.mul, until: t + e.sec, start: t, next: t + 1, name: skillName, dtype: e.dtype || u.dtype, spread: e.spread }); if (e.type === 'dot') push({ type: 'status', src: u.uid, dst: x.uid, st: 'dot', sec: e.sec }); }
      } else if (e.type === 'drainHits') { // 拳击袋鼠：sec 秒里被它打中的回能量 −50%
        u.drainUntil = t + e.sec;
      } else if (e.type === 'summon') {
        summon(u, e);
      } else if (e.type === 'transform') { // 变身：攻击 ×、普攻溅射 / 带毒；时间到变回
        u.form = e.form; u.formUntil = t + e.sec; u.splash = e.splash || null; u.poisonHit = e.poison || null;
        if (e.atkMul) u.buffs.push({ stat: 'atk', pct: e.atkMul - 1, until: t + e.sec });
        if (e.range) { u.baseRange = u.baseRange ?? u.range; u.range = e.range; }
        push({ type: 'transform', src: u.uid, form: e.form, sec: e.sec });
      } else if (e.type === 'field') { // 阵（稻草修女唤魂阵）：sec 秒里阵里队友每秒回血，中间放一个嘲讽的稻草人
        u.fieldUntil = t + e.sec; u.fieldHeal = e.heal || 0; u.fieldAt = { x: u.x + (u.side === 'a' ? 1.5 : -1.5), y: u.y };
        push({ type: 'status', src: u.uid, dst: u.uid, st: 'field', sec: e.sec, x: r1(u.fieldAt.x), y: r1(u.fieldAt.y) });
        if (e.decoy) summon(u, { ...e.decoy, life: e.sec, still: true });
      } else if (e.type === 'move') { // 挪人：pull 拉到面前 / blink 闪到身后 / charge 冲过去 / throw 甩进敌人堆 / gather 往中间聚 / dive 冲进人最多处
        const dir = u.side === 'a' ? 1 : -1;
        if (e.how === 'pull') for (const x of tgts(e, true)) { place(x, u.x + dir * 1, u.y, 'pull'); if (u.props.pullMark) x.marked = { by: u.uid, pct: u.props.pullMark, until: t + 5 }; }
        else if (e.how === 'blink' || e.how === 'charge' || e.how === 'dive') { const [x] = e.how === 'dive' ? [densest(u)] : tgts(e, true); if (x) { if (!ctx.main) ctx.main = x; place(u, x.x + (e.how === 'blink' ? dir * 0.8 : -dir * 0.8), x.y, e.how); if (e.path) for (const y of foes(u)) if (y !== x && Math.abs(y.y - x.y) < 0.75) hurt(u, y, e.path, { skill: skillName, isSkill: true }, ctx); } }
        else if (e.how === 'throw') { const [x] = tgts(e, true); const c = densest(u); if (x && c && c !== x) place(x, c.x, c.y + 0.3, 'throw'); }
        else if (e.how === 'gather') { const l = e.target ? tgts(e, false) : hitFoes(); if (l.length) { const cx = l.reduce((a, y) => a + y.x, 0) / l.length, cy = l.reduce((a, y) => a + y.y, 0) / l.length; for (const y of l) place(y, y.x + (cx - y.x) * 0.6, y.y + (cy - y.y) * 0.6, 'gather'); } }
      } else if (e.type === 'forEachHitSecond') { // 再找一个最远的（套索牛仔 3 星：拉完再套第二个）
        const others = seen(u).filter((x) => x !== ctx.main); const x2 = minBy(others, (x) => -dist(u, x)); if (x2) apply(u, e.effects, skillName, isSkill, { main: x2, hits: new Set() });
      }
    }
    hitSet = prevHit;
    return ctx;
  }
  function castUlt(u) {
    u.energy -= u.ult.cost; u.casting = true;
    if (u.ultUp) { u.ultUpNow = u.ultUp; u.ultUp = 0; }
    push({ type: 'skill', src: u.uid, kind: 'ult', name: u.ult.name, id: u.ult.id });
    let eff = u.ult.effects;
    if (!u.once.open && (u.props.openSilence || u.props.openTargets)) { // 专武：池塘之王开局那一下
      u.once.open = true;
      eff = eff.map((e) => (e.type === 'status' && e.st === 'silence' && u.props.openSilence ? { ...e, sec: u.props.openSilence } : e.type === 'dmg' && u.props.openTargets ? { ...e, n: u.props.openTargets } : e));
    }
    const ctx = apply(u, [...eff, ...u.ultPlus.filter((e) => e.type === 'extraHits')], u.ult.name);
    apply(u, u.ultPlus.filter((e) => e.type !== 'extraHits'), u.ult.name, true, ctx);
    u.casting = false; u.ultUpNow = 0;
    while (u.recastNow) { u.recastNow = false; push({ type: 'skill', src: u.uid, kind: 'ult', name: u.ult.name, id: u.ult.id, again: true }); u.casting = true; const k = u.props.recastMul || 1; apply(u, k === 1 ? u.ult.effects : u.ult.effects.map((e) => (e.mul != null ? { ...e, mul: e.mul * k } : e)), u.ult.name); u.casting = false; }
  }
  function act(u, target) {
    push({ type: 'turn', src: u.uid });
    if (u.ult && !u.noEnergy && u.energy >= u.ult.cost && !on(u, 'silence')) castUlt(u);
    else {
      push({ type: 'attack', src: u.uid, dst: target.uid });
      const ctx = { main: target, hits: new Set() };
      const ok = hurt(u, target, 1, { normal: true }, ctx);
      gain(u, ok ? E.perHit + (u.props.onHitEnergy || 0) : E.perDodged);
      if (ok) {
        u.normals += 1;
        if (u.splash) for (const y of near(target, foes(u), u.splash.radius || 1)) if (y !== target) hurt(u, y, u.splash.pct, { skill: '溅射' }, ctx);
        if (u.poisonHit) for (const y of [...ctx.hits].map((id) => units.find((z) => z.uid === id))) if (y && y.alive && y.side !== u.side) y.dots.push({ src: u, mul: u.poisonHit.mul, until: t + u.poisonHit.sec, next: t + 1, name: '中毒', dtype: 'energy' });
        if (u.props.seeds && u.normals % u.props.seeds.every === 0 && u.seeds < u.props.seeds.max) { u.seeds += 1; push({ type: 'status', src: u.uid, dst: u.uid, st: 'seeds', n: u.seeds }); }
        if (u.props.knockEvery && u.normals % u.props.knockEvery === 0) setStatus(u, target, 'knockback', undefined, {});
      }
    }
    if (u.ult && !u.noEnergy) push({ type: 'energy', src: u.uid, v: u.energy, full: u.energy >= u.ult.cost });
    u.nextAct = t + C.actSec / Math.max(0.1, 1 + statOf(u, 'aspd'));
  }
  function step(u) {
    const target = aim(u); if (!target) return;
    // 12-07：冲锋 / 闪现 / 拉人这类能量技能（anyRange）不用走到射程里，能量够了就放
    if (u.ult && u.ult.anyRange && !u.noEnergy && u.energy >= u.ult.cost && !on(u, 'silence') && t + 1e-9 >= u.nextAct) { if (u.moving) { u.moving = false; push({ type: 'move', src: u.uid, x: r1(u.x), y: r1(u.y), stop: true }); } act(u, target); return; }
    const d = dist(u, target);
    if (d > u.range + 1e-6) {
      if (u.still) return;
      const dx = target.x - u.x, dy = (target.y - u.y) * C.laneW, len = Math.hypot(dx, dy) || 1;
      const go = Math.min(u.move * DT, d - u.range + 0.01);
      u.x += (dx / len) * go; u.y += (dy / len) * go / C.laneW;
      u.moving = true;
      if (t - u.lastMoveEv >= C.moveEvSec - 1e-9) { u.lastMoveEv = t; push({ type: 'move', src: u.uid, x: r1(u.x), y: r1(u.y) }); }
      return;
    }
    if (u.moving) { u.moving = false; u.lastMoveEv = t; push({ type: 'move', src: u.uid, x: r1(u.x), y: r1(u.y), stop: true }); }
    if (t + 1e-9 >= u.nextAct) act(u, target);
  }
  function unstack() { // 同一边挤在一起：后面的往上下推开一点
    for (const side of ['a', 'e']) {
      const l = units.filter((u) => u.alive && u.side === side && !u.still);
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) {
        const a = l[j], b = l[i];
        if (Math.abs(a.x - b.x) < C.personal && Math.abs(a.y - b.y) < C.personal) { const dir = b.y >= a.y ? 1 : -1; b.y = Math.max(0, Math.min(C.lanes - 1, b.y + dir * C.push)); if (Math.abs(a.y - b.y) < 1e-6) b.y = Math.max(0, Math.min(C.lanes - 1, b.y - C.push)); }
      }
    }
  }
  /** 持续伤害 / 回血：每秒一次 */
  function tickOver(u) {
    for (const d of u.dots) while (d.next <= t + 1e-9 && d.next <= d.until + 1e-9 && u.alive) { d.next += 1; hurt(d.src, u, d.mul, { skill: d.name, isSkill: true, dtype: d.dtype, dot: true }); if (d.next > d.until && d.spread) { const nb = minBy(near(u, pals(u).filter((y) => y !== u), 2), (y) => dist(u, y)); if (nb) nb.dots.push({ ...d, until: t + (d.until - d.start || 5), next: t + 1, spread: null }); } }
    u.dots = u.dots.filter((d) => d.next <= d.until + 1e-9);
    for (const h of u.hots) while (h.next <= t + 1e-9 && h.next <= h.until + 1e-9) { h.next += 1; healTo(h.src, u, statOf(h.src, 'atk') * h.mul * (1 + statOf(h.src, 'skillPow')) * (h.src.healMul || 1)); }
    u.hots = u.hots.filter((h) => h.next <= h.until + 1e-9);
    if (u.props.regen && u.alive) { if (u.regenNext == null) u.regenNext = u.props.regen.every; while (u.regenNext <= t + 1e-9) { u.regenNext += u.props.regen.every; healTo(u, u, u.maxHp * u.props.regen.pct); } } // 12-11 核芯「回春」
  }
  /** 开打那一下：开局召唤（放鹅少年的大鹅）、开局护盾（北境牛王 3 星）、全队常驻被动（齿轮战士全队抗性）、救命护盾记在战力最高的队友身上（大白鹅将军 3 星） */
  function startOfBattle() {
    for (const u of units.slice()) {
      const p = u.props;
      if (p.summonStart) summon(u, p.summonStart);
      if (p.startShield) { const v = Math.round(u.maxHp * p.startShield); u.shield += v; push({ type: 'shield', src: u.uid, dst: u.uid, v }); }
      if (p.teamBuff) for (const x of pals(u)) x.buffs.push({ stat: p.teamBuff.stat, pct: p.teamBuff.pct, until: 1e9 });
      if (p.deathSave) { const top = minBy(heroesOf(u).filter((x) => x !== u), (x) => -(statOf(x, 'atk') * 1.5 + x.maxHp * 0.1)); if (top) top.saveShield = { src: u.uid, v: Math.round(u.maxHp * p.deathSave) }; }
      if (p.critStack) u.critStack = p.critStack;
    }
  }
  const guardAt = C.guardAtSec, guardEvery = C.guardEverySec; let guardNext = guardAt;
  let win = null;
  for (let k = 0; win === null; k++) {
    t = k * DT;
    if (t > maxTime + 1e-9) break;
    if (gd && t + 1e-9 >= guardNext) {
      guardNext += guardEvery;
      push({ type: 'turn', src: 'g0' }); push({ type: 'skill', src: 'g0', kind: 'guard', name: opt.guard.skill.name }); apply(gd, opt.guard.skill.effects, opt.guard.skill.name);
    }
    if (k === 0) startOfBattle();
    for (const u of units) {
      u.buffs = u.buffs.filter((b) => b.until > t); if (u.doom && !((u.sts.doom || 0) > t)) u.doom = 0;
      if (!u.alive) continue;
      if (u.form && u.formUntil <= t + 1e-9 && u.formUntil) { push({ type: 'transform', src: u.uid, form: null }); u.form = null; u.formUntil = 0; u.splash = null; u.poisonHit = null; if (u.baseRange != null) { u.range = u.baseRange; u.baseRange = null; } }
      if (u.lifeUntil && u.lifeUntil <= t + 1e-9) { u.alive = false; push({ type: 'death', dst: u.uid, why: 'timeout' }); continue; }
      tickOver(u);
      // 蜂巢 summon_beehive 不是单位（蜜蜂姐姐自己每 3 秒出蜜蜂），画面画在她脚边
      if (u.props.hive && t + 1e-9 >= (u.hiveNext ?? u.props.hive.every)) { u.hiveNext = t + u.props.hive.every; summon(u, { key: 'bee', name: '小蜜蜂', role: 'archer', hpPct: u.props.hive.hpPct || 0.2, atkPct: u.props.hive.atkPct, max: u.props.hive.max, explode: u.props.hive.explode, art: 'summon_bee' }); }
      if (u.respawnAt && u.respawnAt.length) for (const r of u.respawnAt.filter((r) => r.at <= t + 1e-9)) { u.respawnAt.splice(u.respawnAt.indexOf(r), 1); summon(u, { ...r.e, respawn: r.e.respawn }); }
      if (u.fieldUntil > t && u.fieldHeal && Math.abs((t - Math.round(t))) < DT / 2) for (const x of near(u.fieldAt, pals(u), 2)) healTo(u, x, statOf(u, 'atk') * u.fieldHeal * (1 + statOf(u, 'skillPow')) * u.healMul);
    }
    const order = units.filter((u) => u.alive).sort((a, b) => statOf(b, 'spd') - statOf(a, 'spd') || (a.side === b.side ? a.idx - b.idx : a.side === 'a' ? -1 : 1));
    for (const u of order) {
      if (!u.alive) continue;
      if (u.stunUntil > t + 1e-9) { if (t + 1e-9 >= u.nextAct) { push({ type: 'miss', src: u.uid, why: 'stun' }); u.nextAct = u.stunUntil; } continue; }
      step(u);
      if (!units.some((x) => x.alive && x.side === 'e' && !x.summon)) { win = true; break; }
      if (!units.some((x) => x.alive && x.side === 'a' && !x.summon)) { win = false; break; }
    }
    unstack();
  }
  if (win === null) win = false;
  const dead = units.filter((u) => u.side === 'a' && !u.alive && !u.summon).length;
  const stars = win ? (dead === 0 ? 3 : dead <= 2 ? 2 : 1) : 0;
  const time = r1(Math.min(t, maxTime));
  push({ type: 'end', win, stars, time });
  const left = (side) => units.filter((u) => u.side === side && !u.summon).map((u) => ({ key: u.key, hp: u.hp, maxHp: u.maxHp, alive: u.alive }));
  return { win, time, stars, events: ev, left: { a: left('a'), e: left('e') }, stats };
}

/** 方便：拿存档的阵容打一关 */
export function fightStage(s, team, stageId, seed) {
  return simulate(teamUnits(s, team), stageUnits(stageId), seed);
}
