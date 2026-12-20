// 守护兽（7-04，设计08 第五节）：18 级能带去打仗，不占 5 人位；开战第 2 回合放技能，之后每 4 回合一次。
// s.guards[id] = { lv, q, affixes: [{ stat, v }], wash? }；s.guardOn = 带哪只（null = 不带）
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';

const G = () => cfg.animals.guard;
export const guardOpen = (s) => hasFeature(s, 'guard');
const r3 = (x) => Math.round(x * 1000) / 1000;
/** 守护兽的强度（技能按它算，像英雄的攻击） */
export function guardPower(g) { const pp = g.affixes.filter((a) => a.stat === 'powerPct').reduce((x, a) => x + a.v, 0); return Math.round(G().base * G().qMul[g.q] * (1 + G().lvGrowth * (g.lv - 1)) * (1 + pp)); }
export function setGuardOn(s, id) { if (id && !s.guards[id]) return { ok: false, reason: 'noGuard' }; s.guardOn = id || null; bus.emit('guardOn', { id }); return { ok: true }; }
/** 升级要多少饲料：{ feed, can, reason }；reason：max（这一品质满级了，要进阶）/ feed */
export function guardLvCost(s, id) {
  const g = s.guards[id]; if (g.lv >= G().maxLv[g.q]) return { can: false, reason: 'max', ascend: G().next[g.q] ? G().ascend[g.q] : null };
  const feed = G().feedPerLv * g.lv; return { feed, can: (s.res.feed || 0) >= feed, reason: (s.res.feed || 0) >= feed ? null : 'feed' };
}
export function guardLevelUp(s, id, times = 1) {
  const g = s.guards[id]; if (!g) return { ok: false, reason: 'noGuard' };
  const from = g.lv; let n = times === 'max' ? Infinity : times, last = null;
  while (n-- > 0) { const c = guardLvCost(s, id); last = c; if (!c.can) break; s.res.feed -= c.feed; g.lv += 1; }
  if (g.lv === from) return { ok: false, reason: last && last.reason };
  bus.emit('guardLv', { id, from, to: g.lv }); return { ok: true, from, to: g.lv };
}
function rollAffixes(q, rnd) { const pool = G().affixes.slice(), out = []; for (let i = 0; i < G().affixN[q] && pool.length; i++) { const a = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; out.push({ stat: a.stat, v: r3(a.min + rnd() * (a.max - a.min)) }); } return out; }
/** 进阶（满级时）：R → SR → SSR，等级保留，花草料精华；新品质带词条 → { ok, q } ；reason：notMax / top / essence */
export function guardAscend(s, id, rnd = Math.random) {
  const g = s.guards[id]; if (!g) return { ok: false, reason: 'noGuard' };
  const nq = G().next[g.q]; if (!nq) return { ok: false, reason: 'top' };
  if (g.lv < G().maxLv[g.q]) return { ok: false, reason: 'notMax' };
  const cost = G().ascend[g.q]; if ((s.res.essence || 0) < cost) return { ok: false, reason: 'essence', cost };
  s.res.essence -= cost; g.q = nq;
  while (g.affixes.length < G().affixN[nq]) { const pool = G().affixes.filter((x) => !g.affixes.some((y) => y.stat === x.stat)); const x = pool[Math.floor(rnd() * pool.length)]; g.affixes.push({ stat: x.stat, v: r3(x.min + rnd() * (x.max - x.min)) }); } // 旧词条留着，补到这一品质的条数
  bus.emit('guardAscend', { id, q: nq }); return { ok: true, q: nq };
}
/** 洗炼（SR 起）：花草料精华洗出新词条放 g.wash；keepGuardWash 选留哪个 */
export function guardWash(s, id, rnd = Math.random) {
  const g = s.guards[id]; if (!g) return { ok: false, reason: 'noGuard' };
  if (!G().affixN[g.q]) return { ok: false, reason: 'noAffix' };
  if ((s.res.essence || 0) < G().washCost) return { ok: false, reason: 'essence' };
  s.res.essence -= G().washCost; g.wash = rollAffixes(g.q, rnd); return { ok: true, old: g.affixes, neu: g.wash };
}
export function keepGuardWash(s, id, useNew) { const g = s.guards[id]; if (!g || !g.wash) return { ok: false }; if (useNew) g.affixes = g.wash; delete g.wash; return { ok: true }; }

/** 进战斗：{ key, name, art, power, at, every, effects, teamAtkPct, teamHpPct }；没开 / 没带 → null */
export function guardUnit(s) {
  if (!guardOpen(s) || !s.guardOn || !s.guards[s.guardOn]) return null;
  const g = s.guards[s.guardOn], d = G().list[s.guardOn], sum = (st) => g.affixes.filter((a) => a.stat === st).reduce((x, a) => x + a.v, 0);
  return { key: `guard:${s.guardOn}`, name: d.name, art: d.art, power: guardPower(g), at: G().at, every: G().every, skill: d.skill, teamAtkPct: sum('teamAtkPct'), teamHpPct: sum('teamHpPct') };
}
/** 全队加成词条：进战斗前乘到我方属性上 */
export function withGuardBuff(units, gu) {
  if (!gu || (!gu.teamAtkPct && !gu.teamHpPct)) return units;
  return units.map((u) => ({ ...u, stats: { ...u.stats, atk: Math.round(u.stats.atk * (1 + gu.teamAtkPct)), hp: Math.round(u.stats.hp * (1 + gu.teamHpPct)) } }));
}
