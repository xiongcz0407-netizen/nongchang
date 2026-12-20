// 试炼 3 副本（12-10，设计12A 第六节 1；原 7-02 试炼塔）：英雄经验（14 级）/ 强化石（16 级）/ 守护兽经验（17 级），三个共用每天 3 次（北京时间 0 点）；
// 第 1 次免费，第 2、3 次 50 / 100 钻石。档 = 打到的关卡号 ÷ 10（最少 1），可以挑更低的档。
// 打一场：怪 = 那档关卡号（档 × 10）的怪 × 1.1，30 秒里打掉的血 / 怪总血 → 0.5～1.0 倍奖励，全打光 1.2 倍。打过的档能扫荡（1.0 倍，也扣次数）。
// s.trial = { day, used, done: { exp: 打过的最高档, stone, guard } }
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { dayNo } from './gacha.js';
import { simulate, teamUnits } from './battle.js';
import { power } from './heroes.js';
import { onExped, idleRate, withAura, auraOf } from './wild.js';
import { guardUnit, withGuardBuff } from './guard.js';
import { genUnits } from './stagegen.js';
import { grant, spendDiamond } from './grant.js';

const T = () => cfg.midgame.trial3;
export const DUNGEONS = () => T().list.map((d) => d.id);
const dun = (id) => T().list.find((d) => d.id === id);
export const dunOpen = (s, id) => !!dun(id) && hasFeature(s, dun(id).feature);
export const trialOpen = (s) => dunOpen(s, 'exp');
function st(s) { if (!s.trial || !s.trial.done) s.trial = { day: 0, used: 0, done: {} }; return s.trial; }
function roll(s, t) { const x = st(s), d = dayNo(t); if (x.day !== d) { x.day = d; x.used = 0; } return x; }
export const trialMax = (s) => T().perDay + (s.trialBonus || 0);
export const trialLeft = (s, t) => Math.max(0, trialMax(s) - roll(s, t).used);
/** 这次要几钻石（第 1 次免费） */
export const trialCost = (s, t) => { const u = roll(s, t).used, C = T().cost; return C[Math.min(u, C.length - 1)] ?? C[C.length - 1]; };
/** 最高能打第几档 */
export const maxTier = (s) => Math.max(1, Math.floor((s.wild?.best || 0) / 10));
/** 一档的满奖励（1.0 倍）：{ heroexp } / { enhStone, iron } / { feed } */
export function tierReward(s, id, tier) {
  const d = dun(id);
  if (id === 'exp') return { heroexp: Math.round((idleRate(Math.max(1, s.wild?.best || 1))?.heroexp || 0) * d.idleH * (1 + tier * d.tierPct)) };
  if (id === 'stone') return { enhStone: d.enhStone[0] + tier * d.enhStone[1], iron: d.iron[0] + tier * d.iron[1] };
  if (id === 'guard') return { feed: Math.round((d.guardExp[0] + tier * d.guardExp[1]) / T().guardExpPerFeed) + d.feed };
  return {};
}
const mulR = (r, k) => Object.fromEntries(Object.entries(r).map(([a, v]) => [a, Math.round(v * k)]));
/** 一档的怪：档 × 10 关的怪 × 1.1 */
export function tierUnits(tier) {
  const k = T().mobMul;
  return genUnits(tier * 10).map((u) => ({ ...u, stats: { ...u.stats, hp: Math.round(u.stats.hp * k), atk: Math.round(u.stats.atk * k) } }));
}
export const tierPower = (tier) => tierUnits(tier).reduce((a, u) => a + power(u.stats), 0);
/** 面板：{ left, max, cost, list: [{ id, name, art, open, maxTier, done, reward（这档满奖励）, power, canSweep }] } ＋老字段（best / next / nextReward / sweep，给老试炼页） */
export function trialView(s, t, tier = null) {
  const x = roll(s, t), mt = maxTier(s), tr = Math.min(tier || mt, mt);
  const list = T().list.map((d) => ({ id: d.id, name: d.name, art: d.art, open: dunOpen(s, d.id), maxTier: mt, tier: tr, done: x.done[d.id] || 0, reward: tierReward(s, d.id, tr), power: tierPower(tr), canSweep: (x.done[d.id] || 0) >= tr }));
  const e = list[0];
  return { open: trialOpen(s), left: trialLeft(s, t), max: trialMax(s), cost: trialCost(s, t), list, best: e.done, next: tr, top: false, nextPower: e.power, nextReward: e.reward, sweep: e.done ? tierReward(s, 'exp', e.done) : null };
}
function check(s, id, t) {
  if (!dunOpen(s, id)) return 'locked';
  if (trialLeft(s, t) <= 0) return 'count';
  if ((s.res.diamond || 0) < trialCost(s, t)) return 'diamond';
  return null;
}
function use(s, t) { const c = trialCost(s, t); if (c) spendDiamond(s, c, 'trial'); st(s).used += 1; return c; }
/** 打一场 → { ok, win, tier, result, mul, reward, cost } ；reason：locked / count / diamond / tier / team / exped。opt = { dun: 'exp', tier } */
export function trialFight(s, t, seed = t, opt = {}) {
  const id = opt.dun || 'exp', tier = opt.tier || maxTier(s);
  const r0 = check(s, id, t); if (r0) return { ok: false, reason: r0 };
  if (tier < 1 || tier > maxTier(s)) return { ok: false, reason: 'tier' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  if (s.team.some((m) => onExped(s, m.hero))) return { ok: false, reason: 'exped' };
  const gu = guardUnit(s), foes = tierUnits(tier);
  const result = simulate(withGuardBuff(withAura(teamUnits(s, s.team), auraOf(s)), gu), foes, seed, { guard: gu, maxTime: T().maxTime });
  const cost = use(s, t);
  const total = foes.reduce((a, u) => a + u.stats.hp, 0), lost = foes.reduce((a, u, i) => a + Math.max(0, u.stats.hp - (result.left?.e?.[i]?.hp ?? u.stats.hp)), 0);
  const mul = result.win ? T().allMul : T().minMul + (1 - T().minMul) * Math.min(1, lost / Math.max(1, total));
  const reward = mulR(tierReward(s, id, tier), mul); grant(s, reward, 'trial');
  const x = st(s); x.done[id] = Math.max(x.done[id] || 0, tier);
  bus.emit('trial', { dun: id, tier, win: result.win, mul, reward, floor: tier });
  return { ok: true, win: result.win, tier, floor: tier, result, mul: Math.round(mul * 100) / 100, reward, cost };
}
/** 扫荡（打过的档，1.0 倍、扣次数）→ { ok, tier, reward, cost } ；reason 同上 + none（这档没打过） */
export function trialSweep(s, t, opt = {}) {
  const id = opt.dun || 'exp', x = st(s), tier = opt.tier || x.done[id] || 0;
  const r0 = check(s, id, t); if (r0) return { ok: false, reason: r0 };
  if (!tier || (x.done[id] || 0) < tier) return { ok: false, reason: 'none' };
  const cost = use(s, t), reward = tierReward(s, id, tier); grant(s, reward, 'trial');
  bus.emit('trial', { dun: id, tier, sweep: true, reward, floor: tier });
  return { ok: true, tier, floor: tier, reward, cost };
}
