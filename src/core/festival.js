// 开服活动日历（12-12，设计12A 第八节 2）：开服前 14 天 6 个榜，跟 AI 一起排（AI 分 = 最强真人 × 0.7～1.15，按种子）；最后一天北京时间 21 点结算，奖励先待领（12-13 邮箱接）。
// 首周 7 日目标：第 1～7 天攒积分（活跃度 ×2、首通每关 5、交单每单 3），2000 分送北境牛王。
// 天 = 开服第几天（1 起）：进了世界按世界开服，没进按第一次登录那天。
// s.fest = { score: { 榜: 分 }, claimed: { 榜: true }, posted: { 榜: 发过的分 }, truck: { day, tries }, week: { pts, got }, pickX }
// 世界那半：真人发 { type:'fest', ev, score }（分变了才发）→ st.fest[榜][uid] = 分；翻车货车每打一次发 { type:'truckHit', dmg } → st.truck = { dmg, hp, last }
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo, grantHero, curSeason } from './gacha.js';
import { simulate, teamUnits } from './battle.js';
import { auraOf, withAura } from './wild.js';
import { R, strSeed, aiList, makeWorld } from './world.js';
import { grant } from './grant.js';
import { addMail } from './mail.js';
import { onDayStart, onAction, addAiPlanner, sysMsg, dayAt } from './worldsim.js';

const FE = () => cfg.season.fest;
const fst = (s) => s.fest || (s.fest = { score: {}, claimed: {}, posted: {}, truck: { day: 0, tries: 0 }, week: { pts: 0, got: false }, pickX: 0 });
export const festStartDay = (s) => (s.world ? s.world.openDay : s.login?.firstDay || 0);
export const festDay = (s, t) => dayNo(t) - festStartDay(s) + 1;
const evDef = (id) => FE().list.find((x) => x.id === id);
export const evActive = (s, id, t) => { const e = evDef(id), d = festDay(s, t); return !!e && d >= e.days[0] && d <= e.days[1]; };
/** 结算时间：最后一天北京时间 21 点 */
export const evEndT = (s, id) => dayAt(festStartDay(s) + evDef(id).days[1] - 1, FE().settleH);
const addScore = (s, id, n, t) => { if (evActive(s, id, t) && t < evEndT(s, id)) fst(s).score[id] = (fst(s).score[id] || 0) + n; };

// ---------- 记分（main / 测试 attach 一次） ----------
export function attachFest(getState, now) {
  const on = (ev, fn) => bus.on(ev, (d) => { const s = getState(); if (s) fn(s, d || {}, now()); });
  on('orderDone', (s, d, t) => { addScore(s, 'order', 1, t); week(s, FE().week.pts.order, t); });
  on('kill', (s, d, t) => addScore(s, 'kill', d.n || 1, t));
  on('mobFight', (s, d, t) => addScore(s, 'raid', 1, t));
  on('sold', (s, d, t) => addScore(s, 'market', d.gold || 0, t));
  on('battle', (s, d, t) => { if (d.win && d.first) week(s, FE().week.pts.stage, t); if (evActive(s, 'stage', t) && t < evEndT(s, 'stage')) fst(s).score.stage = Math.max(fst(s).score.stage || 0, s.wild.best || 0); });
  on('dailyDone', (s, d, t) => week(s, FE().week.pts.act * (cfg.daily.tasks.find((k) => k.id === d.id)?.act || 0), t));
}
// ---------- 首周 7 日目标 ----------
function week(s, n, t) {
  const W = FE().week; if (festDay(s, t) > W.days || !n) return; const x = fst(s).week, was = x.pts; x.pts += n;
  const M = W.mid; if (M && was < M.at && x.pts >= M.at) addMail(s, { id: 'week_mid', title: `首周目标 ${M.at} 分`, text: '首周目标达到一半，送你主坦碎片。', items: M.reward }, t); // 验收 12-03：1000 分档发邮件
}
export function weekView(s, t) { const W = FE().week, x = fst(s).week; return { open: festDay(s, t) <= W.days || !x.got, day: festDay(s, t), pts: x.pts, goal: W.goal, hero: W.hero, got: x.got, can: !x.got && x.pts >= W.goal }; }
export function claimWeek(s, t) { const v = weekView(s, t); if (!v.can) return { ok: false, reason: v.got ? 'got' : 'pts' }; fst(s).week.got = true; grantHero(s, v.hero, t); bus.emit('weekGoal', { hero: v.hero }); return { ok: true, hero: v.hero }; }

// ---------- 排行（真人 + AI） ----------
/** 一个榜现在的排行：{ rows: [{ rank, uid, name, score, ai, me }], me } ；st = 世界结算结果（没有就只有我 + AI） */
export function evRanks(s, id, t, st = null, real = [], me = 'me') {
  const mine = fst(s).score[id] || 0, reals = Object.entries(st?.fest?.[id] || {}).filter(([uid]) => uid !== me).map(([uid, score]) => ({ uid, name: (real.find((r) => r.uk === uid) || {}).name || '', score, ai: false }));
  const ref = Math.max(mine, ...reals.map((r) => r.score), 1);
  const w = s.world || makeWorld('fest|' + (s.gid || s.name || ''), festStartDay(s) * 86400e3), ais = aiList(w, Math.max(0, festDay(s, t) - 1)).slice(0, FE().aiN);
  const rows = [{ uid: me, name: s.name, score: mine, me: true }, ...reals, ...ais.map((a, i) => { const r = R(w.seed, 81, strSeed(id), i)(); return { uid: a.uid, name: a.name, ai: true, score: Math.round(ref * (FE().aiMul[0] + r * (FE().aiMul[1] - FE().aiMul[0]))) }; })];
  rows.sort((a, b) => b.score - a.score || (a.me ? -1 : b.me ? 1 : 0));
  rows.forEach((r, k) => { r.rank = k + 1; });
  return { rows, me: rows.find((r) => r.me) };
}
const rankReward = (id, rank) => (evDef(id).rewards || []).find(([upto]) => rank <= upto)?.[1] || null;
/** 活动页：[{ id, name, days, state: 'later' | 'on' | 'done', score, endT, rank, reward（按现在排名）, claim（能领） }] */
export function festView(s, t, st = null, real = [], me = 'me') {
  return FE().list.map((e) => {
    const d = festDay(s, t), state = d < e.days[0] ? 'later' : t < evEndT(s, e.id) ? 'on' : 'done';
    const rk = state === 'later' ? null : evRanks(s, e.id, t, st, real, me).me.rank;
    const reward = e.truck ? truckReward(s) : rk ? rankReward(e.id, rk) : null;
    return { id: e.id, name: e.name, days: e.days, state, score: fst(s).score[e.id] || 0, endT: evEndT(s, e.id), rank: rk, reward, claim: state === 'done' && !fst(s).claimed[e.id] && !!reward && (!!fst(s).score[e.id]) };
  });
}
/** 领（结算后）→ { ok, reward } */
export function claimFest(s, id, t, st = null, real = [], me = 'me') {
  const v = festView(s, t, st, real, me).find((x) => x.id === id); if (!v) return { ok: false, reason: 'bad' };
  if (!v.claim) return { ok: false, reason: fst(s).claimed[id] ? 'got' : v.state };
  fst(s).claimed[id] = true;
  const r = { ...v.reward };
  if (r.pickX) { fst(s).pickX += r.pickX; delete r.pickX; }
  if (r.pickS) { s.wild.pickS = (s.wild.pickS || 0) + r.pickS; delete r.pickS; }
  if (r.heroShardS) { delete r.heroShardS; }
  if (id === 'truck' && st?.truck?.last === me) r['shard.S'] = (r['shard.S'] || 0) + FE().truck.lastHit.heroShardS; // 最后一击：传说+ 碎片 ×20（发万能碎片）
  r.seasonCoin = (r.seasonCoin || 0) + cfg.season.season.coin.fest;
  grant(s, r, 'fest'); bus.emit('festClaim', { id, reward: r });
  return { ok: true, reward: r };
}
/** 超凡自选（闯关榜第 1 名）：当季的超凡 */
export const pickXChoices = () => cfg.heroes.filter((h) => h.q === 'X' && (h.season || 1) <= curSeason()).map((h) => h.id);
export function claimPickX(s, heroId, t) { if (!fst(s).pickX) return { ok: false, reason: 'none' }; if (!pickXChoices().includes(heroId)) return { ok: false, reason: 'bad' }; fst(s).pickX -= 1; grantHero(s, heroId, t); return { ok: true }; }
/** 要发给世界的分（分变了才发）→ [{ type:'fest', ev, score }]；发了以后调 markPosted */
export function festActs(s, t) { const x = fst(s), out = []; for (const e of FE().list) { const v = x.score[e.id] || 0; if (v && v !== x.posted[e.id] && evActive(s, e.id, t) && !e.truck) out.push({ type: 'fest', ev: e.id, score: v }); } return out; }
export function markPosted(s, act) { fst(s).posted[act.ev] = act.score; }

// ---------- 翻车货车（第 11～14 天，全服一起打一个大 BOSS） ----------
const TK = () => FE().truck;
/** 货车：打不完的血，攻击按挂机等级 */
export function truckUnit(s) { const L = Math.max(1, s.wild?.best || 1), k = (L / 36) ** 0.6; return { key: 'truck', name: '翻车货车', role: 'tank', boss: true, art: 'icon.boss', lv: 1, stats: { hp: 1e12, atk: Math.round(200 * k), def: Math.round(40 * k), res: Math.round(40 * k), spd: 100, crit: 0 }, cell: [3, 4], skills: [] }; }
export function truckLeft(s, t) { const x = fst(s).truck, d = dayNo(t); if (x.day !== d) { x.day = d; x.tries = 0; } return TK().tries - x.tries; }
/** 打一次（30 秒，数打在货车上的伤害）→ { ok, dmg, total, act } */
export function truckFight(s, t, seed = t) {
  if (!evActive(s, 'truck', t) || t >= evEndT(s, 'truck')) return { ok: false, reason: 'closed' };
  if (truckLeft(s, t) <= 0) return { ok: false, reason: 'count' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  const r = simulate(withAura(teamUnits(s, s.team), auraOf(s)), [truckUnit(s)], seed >>> 0, { maxTime: TK().seconds });
  const dmg = r.events.filter((e) => e.type === 'hit' && String(e.dst).startsWith('e')).reduce((a, e) => a + e.dmg + (e.shield || 0), 0);
  fst(s).truck.tries += 1; fst(s).score.truck = (fst(s).score.truck || 0) + dmg;
  bus.emit('truck', { dmg });
  return { ok: true, dmg, total: fst(s).score.truck, events: r.events, act: { type: 'truckHit', dmg } };
}
/** 按自己的总伤害给的档（最高那档） */
export function truckReward(s) { const d = fst(s).score.truck || 0; let r = null; for (const [at, give] of TK().tiers) if (d >= at) r = give; return r; }
onDayStart('fest', (ctx) => { ctx.st.fest ||= {}; });
onAction('fest', (st, act) => { st.fest ||= {}; if (!evDef(act.ev)) return; const m = (st.fest[act.ev] ||= {}); m[act.uid] = Math.max(m[act.uid] || 0, Math.round(+act.score || 0)); });
const truckHp = (ctx) => TK().hpBase + TK().hpPerReal * Math.max(1, (ctx.real || []).length);
onAction('truckHit', (st, act, ctx) => {
  const day = ctx.wd + 1, e = evDef('truck'); if (day < e.days[0] || day > e.days[1]) return;
  const tr = (st.truck ||= { dmg: 0, hp: truckHp(ctx), last: null }); if (tr.last) return;
  tr.dmg += Math.max(0, Math.round(+act.dmg || 0));
  if (tr.dmg >= tr.hp) { tr.last = act.uid; sysMsg(st, act.t, `${(ctx.who(act.uid) || {}).name || ''} 打翻了货车！`); }
});
addAiPlanner('truck', (ctx) => {
  const day = ctx.wd + 1, e = evDef('truck'); if (day < e.days[0] || day > e.days[1]) return [];
  const r = ctx.R(83), n = TK().aiHitsPerDay[0] + Math.floor(r() * (TK().aiHitsPerDay[1] - TK().aiHitsPerDay[0] + 1)), out = [];
  for (let k = 0; k < n && ctx.ais.length; k++) { const ai = ctx.ais[Math.floor(r() * ctx.ais.length)]; out.push({ t: Math.round(dayAt(ctx.d, 9 + r() * 13)), uid: ai.uid, ai: true, type: 'truckHit', dmg: Math.round(TK().aiDmg[0] + r() * (TK().aiDmg[1] - TK().aiDmg[0])), k }); }
  return out;
});
