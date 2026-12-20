// 世界 BOSS（9-04，设计09 第四节）：20 级起，按开服天数 7 天轮换，每天 3 次，打 rounds 回合（约 30 秒）算伤害。
//   伤害：用同一个战斗模拟器打一个血打不完的 BOSS，数出每个人打在 BOSS 身上的伤害，再按 BOSS 的抗性打折（看出手的人是物理 / 法术 / 远程 / 治疗、那一下是不是暴击）。
//   世界那半：st.wb = { day, boss, best:{ uid: 伤害 } }（真人发 wboss 动作、AI 按种子自己打）；这天过完 → st.wbLast = { day, boss, ranks, alliances }。
//   我那半：s.wboss = { day, tries, best, claimed }；结算后领奖 claimWboss。
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { simulate, teamUnits } from './battle.js';
import { auraOf, withAura } from './wild.js';
import { guardUnit, withGuardBuff } from './guard.js';
import { aiUnits } from './world.js';
import { addTickets } from './gacha.js';
import { addRes } from './herogrow.js';
import { onDayStart, onDayEnd, onAction, addAiPlanner, sysMsg, dayStart } from './worldsim.js';

const B = () => cfg.world.wboss;
export const wbossOpen = (s) => !!s.world && s.lv >= B().openLv;
/** 开服第 wd 天是哪个 BOSS */
export const bossOf = (wd) => B().list[((wd % B().list.length) + B().list.length) % B().list.length];
const PHYS = ['tank', 'warrior', 'archer'], RANGED = ['archer', 'mage'];
/** 一下伤害打几折 */
function factor(resist, role, crit) {
  let k = 1;
  for (const [t, v] of Object.entries(resist)) {
    if (t === 'all' || (t === 'phys' && (PHYS.includes(role) || role === 'guard')) || (t === 'magic' && role === 'mage') || (t === 'ranged' && RANGED.includes(role)) || (t === 'heal' && role === 'healer') || (t === 'crit' && crit)) k *= v;
  }
  return k;
}
/** BOSS 战斗单位（血打不完；攻击按开服天数涨） */
export function bossUnit(wd) {
  const b = bossOf(wd), S = B().stats, d = Math.max(0, wd);
  return { key: 'wboss.' + b.id, name: b.name, role: 'tank', boss: true, art: 'wboss.' + b.id, lv: 1, stats: { hp: 1e12, atk: Math.round(S.atk * (1 + S.atkPerDay * d)), def: Math.round(S.def * (1 + S.defPerDay * d)), res: Math.round(S.def * (1 + S.defPerDay * d)), spd: S.spd, crit: 0 }, cell: [2, 1], pos: { x: cfg.battle.rt.width - 3, y: (cfg.battle.rt.lanes - 1) / 2 }, still: true, skills: [] }; // 12-02：BOSS 站在右边中间不动
}
/** 打一次：allies 战斗单位 → { dmg, byUnit:{ 下标: 伤害 }, events } */
export function wbossSim(allies, wd, seed, guard) {
  const b = bossOf(wd), ev = simulate(allies, [bossUnit(wd)], seed, { maxTime: B().seconds, guard }).events;
  const roleOf = (uid) => { if (uid === 'g0') return 'guard'; const u = allies[+String(uid).slice(1)] || {}; return u.tag ? 'healer' : u.role; }; // 12-06：辅助 / 治疗（mage + tag）算「治疗」抗性
  let dmg = 0; const byUnit = {};
  for (const e of ev) if (e.type === 'hit' && String(e.dst).startsWith('e') && (String(e.src).startsWith('a') || e.src === 'g0')) {
    const x = Math.round((e.dmg + (e.shield || 0)) * factor(b.resist, roleOf(e.src), e.crit)); dmg += x; byUnit[e.src] = (byUnit[e.src] || 0) + x;
  }
  return { dmg, byUnit, events: ev, boss: b };
}

// ================= 我那半 =================
function today(s, t) { const d = dayNo(t), x = s.wboss; if (x.day !== d) { x.day = d; x.tries = 0; x.best = 0; } return x; }
/** 世界 BOSS 页：{ open, boss:{ id, name, tip, resist }, left, best } */
export function wbossView(s, t) {
  if (!wbossOpen(s)) return { open: false };
  const x = today(s, t), wd = dayNo(t) - s.world.openDay, b = bossOf(wd);
  return { open: true, boss: { id: b.id, name: b.name, tip: b.tip, resist: b.resist, art: 'wboss.' + b.id }, left: B().tries - x.tries, best: x.best, rounds: B().rounds };
}
/** 打一次（用当前阵容，不扣饱食）→ { ok, dmg, best, newBest, events, byUnit, act（新纪录才有，拿去 postAction） } */
export function wbossFight(s, t, seed = t) {
  if (!wbossOpen(s)) return { ok: false, reason: 'locked' };
  const x = today(s, t); if (x.tries >= B().tries) return { ok: false, reason: 'limit' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  const wd = dayNo(t) - s.world.openDay, gu = guardUnit(s), allies = withGuardBuff(withAura(teamUnits(s, s.team), auraOf(s)), gu);
  const r = wbossSim(allies, wd, seed >>> 0, gu);
  x.tries += 1; const newBest = r.dmg > x.best; if (newBest) x.best = r.dmg;
  bus.emit('wboss', { dmg: r.dmg, best: x.best, newBest });
  return { ok: true, dmg: r.dmg, best: x.best, newBest, events: r.events, byUnit: r.byUnit, boss: r.boss, act: newBest ? { type: 'wboss', boss: r.boss.id, dmg: r.dmg } : null };
}

// ================= 世界那半 =================
onDayStart('wboss', (ctx) => { ctx.st.wb = { day: ctx.d, boss: bossOf(ctx.wd).id, best: {} }; });
onAction('wboss', (st, act) => {
  if (!st.wb || act.boss !== st.wb.boss || !(act.dmg > 0)) return;
  st.wb.best[act.uid] = Math.max(st.wb.best[act.uid] || 0, Math.round(act.dmg));
});
// AI：20 级起，每天打 1～3 次（9～22 点），伤害真的用它的阵容模拟（结果按种子定）；每个 AI 一天只算一次模拟，次数多的乘一点运气
addAiPlanner('wboss', (ctx) => {
  const out = [], b = bossOf(ctx.wd);
  for (const ai of ctx.ais) {
    if (ai.lv < B().openLv) continue;
    const r = ctx.R(51, ai.i, ai.alliance.charCodeAt(0)), n = B().aiTries[0] + Math.floor(r() * (B().aiTries[1] - B().aiTries[0] + 1));
    let base = null;
    for (let k = 0; k < n; k++) {
      const t = Math.round(dayStart(ctx.d) + (9 + r() * 13) * 3600e3);
      out.push({ t, uid: ai.uid, ai: true, type: 'wboss', boss: b.id, get dmg() { if (base === null) base = wbossSim(aiUnits(ai), ctx.wd, ai.seed ^ ctx.d).dmg; return Math.round(base * (0.9 + 0.2 * ((k * 0.37 + ai.i * 0.11) % 1))); } });
    }
  }
  return out;
});
onDayEnd('wboss', (ctx) => {
  if (!ctx.final || !ctx.st.wb) return;
  const st = ctx.st, ranks = Object.entries(st.wb.best).map(([uid, dmg]) => ({ uid, dmg, alliance: ctx.allianceOf(uid), name: (ctx.who(uid) || {}).name || '' })).sort((a, b) => b.dmg - a.dmg || (a.uid < b.uid ? -1 : 1));
  const tot = {}; for (const r of ranks) tot[r.alliance] = (tot[r.alliance] || 0) + r.dmg;
  const alliances = Object.entries(tot).map(([a, total]) => ({ a, total })).sort((x, y) => y.total - x.total);
  st.wbLast = { day: st.wb.day, boss: st.wb.boss, ranks, alliances };
  const mine = ranks.findIndex((r) => r.alliance === cfg.world.realAlliance), ai = alliances.findIndex((x) => x.a === cfg.world.realAlliance);
  if (ranks.length) sysMsg(st, dayStart(ctx.d + 1) - 1, `世界 BOSS ${bossOf(ctx.wd).name}：联盟第 ${ai + 1} 名${mine >= 0 ? `，${ranks[mine].name} 个人第 ${mine + 1} 名` : ''}`);
});

/** 今天的排行（世界 BOSS 页）：[{ uid, dmg, alliance, rank }]，前 n 名 + 我 */
export function wbossRanks(st, me, n = 30) {
  if (!st || !st.wb) return { list: [], mine: null };
  const all = Object.entries(st.wb.best).map(([uid, dmg]) => ({ uid, dmg })).sort((a, b) => b.dmg - a.dmg || (a.uid < b.uid ? -1 : 1)).map((x, i) => ({ ...x, rank: i + 1 }));
  return { list: all.slice(0, n), mine: all.find((x) => x.uid === me) || null, total: all.length };
}
/** 昨天的奖励（没领过、打过）→ { day, rank, allianceRank, reward, coins } 或 null */
export function wbossRewardView(s, st, me) {
  const L = st && st.wbLast; if (!L || (s.wboss.claimed || 0) >= L.day) return null;
  const i = L.ranks.findIndex((r) => r.uid === me); if (i < 0) return null;
  const tier = B().rankReward.find((x) => i + 1 <= x.top), ai = L.alliances.findIndex((x) => x.a === (s.world ? s.world.alliance : cfg.world.realAlliance));
  const reward = B().swMatDaily ? { ...tier.reward, swMat: (tier.reward.swMat || 0) + B().swMatDaily } : tier.reward; // 验收 14-03：每天领奖另给专武材料
  return { day: L.day, boss: L.boss, rank: i + 1, of: L.ranks.length, allianceRank: ai + 1, reward, coins: B().allianceReward[ai] || 0 };
}
export function claimWboss(s, st, me) {
  const v = wbossRewardView(s, st, me); if (!v) return { ok: false };
  for (const [k, n] of Object.entries(v.reward)) { if (k === 'ticket') addTickets(s, n, 'wboss'); else addRes(s, k, n, 'wboss'); }
  s.alliance.coins += v.coins; s.wboss.claimed = v.day;
  bus.emit('wbossReward', v);
  return { ok: true, ...v };
}
