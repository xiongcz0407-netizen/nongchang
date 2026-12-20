// 竞技场（12-10，设计12A 第六节 2）：13 级开。打别人的防守阵容（真人的 pub.arena + AI），积分、竞技币、每日排名奖、周限购商店。
// s.arena = { score, tk, tkAt, buy: { day, n }, coin: { day, n }, def: [{ hero, cell }] | null, opp: [对手], oppAt, log: [], settled（发过奖的那天）, reward: 待领的排名奖 | null, shop: { week, bought: { key: n } } }
// 真人对手：界面那头从世界成员 / 好友读 users 文件，传进来 real = [{ uk, name, pub }]（pub.arena = arenaSnap 的结果，存档上传时写）。
import { addMail } from './mail.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { dayNo } from './gacha.js';
import { simulate, teamUnits, rng } from './battle.js';
import { power } from './heroes.js';
import { withAura, auraOf, teamPower } from './wild.js';
import { makeWorld, aiList, aiUnits } from './world.js';
import { grant, spendDiamond } from './grant.js';

const A = () => cfg.midgame.arena;
const H = 3600e3;
export const arenaOpen = (s) => hasFeature(s, 'arena');
function st(s) {
  if (!s.arena) s.arena = { score: A().start, tk: A().tkMax, tkAt: 0, buy: { day: 0, n: 0 }, coin: { day: 0, n: 0 }, def: null, opp: [], oppAt: 0, log: [], settled: 0, reward: null, shop: { week: 0, bought: {} } };
  return s.arena;
}
// ---------- 竞技券 ----------
function tkSettle(s, t) {
  const x = st(s), step = A().tkEveryH * H;
  if (!x.tkAt || x.tk >= tkMax(s)) { x.tkAt = t; return; }
  const k = Math.floor((t - x.tkAt) / step);
  if (k > 0) { x.tk = Math.min(tkMax(s), x.tk + k); x.tkAt = x.tk >= tkMax(s) ? t : x.tkAt + k * step; }
}
export const tkMax = (s) => A().tkMax + (s.arenaTkBonus || 0);
/** { tk, max, next（下一张还要几毫秒，满了 null）, buyLeft, buyCost } */
export function ticketView(s, t) {
  tkSettle(s, t); const x = st(s), d = dayNo(t), used = x.buy.day === d ? x.buy.n : 0;
  return { tk: x.tk, max: tkMax(s), next: x.tk >= tkMax(s) ? null : x.tkAt + A().tkEveryH * H - t, buyLeft: A().buyMax - used, buyCost: A().buyCost };
}
/** 钻石买 1 张 → { ok } ；reason：max（今天买满）/ diamond */
export function buyTicket(s, t) {
  const v = ticketView(s, t), x = st(s), d = dayNo(t);
  if (v.buyLeft <= 0) return { ok: false, reason: 'max' };
  if (!spendDiamond(s, A().buyCost, 'arenaTk')) return { ok: false, reason: 'diamond' };
  if (x.buy.day !== d) x.buy = { day: d, n: 0 };
  x.buy.n += 1; x.tk += 1; bus.emit('arenaTk', { tk: x.tk });
  return { ok: true, tk: x.tk };
}
// ---------- 防守阵容 ----------
/** 设竞技防守（不传 = 用现在的上阵） */
export function setArenaDef(s, team = s.team) { if (!team.length) return { ok: false, reason: 'team' }; st(s).def = team.map((m) => ({ hero: m.hero, cell: [...m.cell] })); return { ok: true }; }
export const defTeam = (s) => (st(s).def && st(s).def.every((m) => s.heroes[m.hero]) ? st(s).def : s.team);
/** 存档上传时写进 pub.arena：{ score, power, units } */
export function arenaSnap(s) {
  if (!arenaOpen(s)) return null;
  const team = defTeam(s); if (!team.length) return null;
  const units = withAura(teamUnits(s, team), auraOf(s, team));
  return { score: st(s).score, power: Math.round(teamPower(s, team)), units };
}
// ---------- 对手 ----------
const arenaWorld = (s, t) => s.world || makeWorld('arena|' + (s.gid || s.name || ''), (s.login?.firstDay ? s.login.firstDay * 86400e3 : t));
/** AI 对手池（积分按种子散开、每天涨一点）：[{ uid, ai, name, face, lv, score, raw }] */
export function aiPool(s, t) {
  const w = arenaWorld(s, t), d = Math.max(0, dayNo(t) - w.openDay);
  const list = aiList(w, d).slice().sort((a, b) => a.power - b.power).slice(-A().aiPool);
  return list.map((ai, i) => ({ uid: ai.uid, ai: true, name: ai.name, face: ai.face, lv: ai.lv, score: Math.round(A().start + (i / Math.max(1, list.length - 1) - 0.5) * 2 * A().aiSpread + A().aiDailyUp * d), raw: ai }));
}
/** 一个对手的强度：AI = 我的战力 × (1 + (对方分 − 我的分) ÷ powerPerScore)；真人 = 他自己的 */
function aiTarget(s, o) { return Math.max(1, teamPower(s, s.team.length ? s.team : defTeam(s)) * (1 + (o.score - st(s).score) / A().powerPerScore)); }
export function oppUnits(s, o) {
  if (!o.ai) return o.units || [];
  const k = aiTarget(s, o) / Math.max(1, o.raw.power);
  return aiUnits({ ...o.raw, k });
}
export const oppPower = (s, o) => (o.ai ? Math.round(aiTarget(s, o)) : o.power || 0);
/** 刷新 3 个对手（积分 ±150 里挑，不够放宽）；免费、5 秒冷却 → { ok, opp } */
export function refreshOpp(s, t, real = [], seed = t) {
  const x = st(s); if (!arenaOpen(s)) return { ok: false, reason: 'locked' };
  if (x.oppAt && t - x.oppAt < A().cdS * 1000) return { ok: false, reason: 'cd', left: A().cdS * 1000 - (t - x.oppAt) };
  const humans = real.filter((r) => r.pub?.arena?.units?.length).map((r) => ({ uid: r.uk, ai: false, name: r.name, lv: r.pub.lv, score: r.pub.arena.score, power: r.pub.arena.power, units: r.pub.arena.units }));
  const all = [...humans, ...aiPool(s, t)];
  const R = rng(Math.floor(seed) % 2147483647 || 7);
  let win = A().window, pick = [];
  while (win < 5000) { pick = all.filter((o) => Math.abs(o.score - x.score) <= win); if (pick.length >= A().opp) break; win *= 2; }
  const out = [];
  while (out.length < A().opp && pick.length) out.push(pick.splice(Math.floor(R() * pick.length), 1)[0]);
  x.opp = out.map((o) => (o.ai ? { uid: o.uid, ai: true, name: o.name, face: o.face, lv: o.lv, score: o.score } : o)); x.oppAt = t;
  return { ok: true, opp: oppView(s, t) };
}
/** 现在的 3 个对手：[{ i, uid, ai, name, lv, score, power }] */
export function oppView(s, t) {
  const pool = Object.fromEntries(aiPool(s, t).map((o) => [o.uid, o]));
  return st(s).opp.map((o, i) => { const full = o.ai ? pool[o.uid] || o : o; return { i, uid: o.uid, ai: !!o.ai, name: o.name, lv: o.lv, score: full.score, power: full.raw ? oppPower(s, full) : o.power || 0 }; });
}
// ---------- 打 ----------
const lerp = (a, b, k) => Math.round(a + (b - a) * Math.max(0, Math.min(1, k)));
/** 赢加多少 / 输扣多少：对方比你高得越多，赢得越多、输得越少 */
export const scoreDelta = (my, op, win) => { const k = 0.5 + (op - my) / (2 * A().window); return win ? lerp(A().win[0], A().win[1], k) : -lerp(A().lose[1], A().lose[0], k); };
/** 挑战第 i 个 → { ok, win, result, delta, coin, opp } ；reason：locked / tk / team / bad */
export function arenaFight(s, i, t, seed = t) {
  if (!arenaOpen(s)) return { ok: false, reason: 'locked' };
  const v = ticketView(s, t), x = st(s); if (v.tk <= 0) return { ok: false, reason: 'tk' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  const o0 = x.opp[i]; if (!o0) return { ok: false, reason: 'bad' };
  const o = o0.ai ? aiPool(s, t).find((a) => a.uid === o0.uid) || o0 : o0;
  const result = simulate(withAura(teamUnits(s, s.team), auraOf(s)), oppUnits(s, o), seed);
  if (x.tk >= tkMax(s)) x.tkAt = t;
  if (!x.settled) x.settled = dueDay(t); // 第一次打之前的 21 点不算
  x.tk -= 1;
  const delta = scoreDelta(x.score, o.score, result.win); x.score = Math.max(0, x.score + delta);
  const d = dayNo(t); if (x.coin.day !== d) x.coin = { day: d, n: 0 };
  let coin = 0; if (x.coin.n < A().dailyCoinN) { x.coin.n += 1; coin = result.win ? A().coinWin : A().coinLose; grant(s, { arenaCoin: coin }, 'arena'); }
  let dia = 0; if (A().firstDiamond && x.diaDay !== d) { x.diaDay = d; dia = A().firstDiamond; grant(s, { diamond: dia }, 'arena'); } // 验收 12-03：每天第一次挑战（不论输赢）给钻石
  x.log.unshift({ t, uid: o.uid, name: o.name, win: result.win, delta }); x.log.length = Math.min(x.log.length, 20);
  x.opp = []; x.oppAt = 0; // 打完换一批
  bus.emit('arenaFight', { win: result.win, delta, coin, dia });
  return { ok: true, win: result.win, result, delta, coin, dia, score: x.score, opp: { uid: o.uid, name: o.name, score: o.score } };
}
// ---------- 排名、每日奖、赛季 ----------
/** 排行（真人 + AI）：[{ rank, uid, name, score, me }]，前 n 名 + 我 */
export function arenaRanks(s, t, real = [], n = 50) {
  const me = { uid: 'me', name: s.name, score: st(s).score, me: true };
  const list = [me, ...real.filter((r) => r.pub?.arena).map((r) => ({ uid: r.uk, name: r.name, score: r.pub.arena.score })), ...aiPool(s, t).map((o) => ({ uid: o.uid, name: o.name, score: o.score }))];
  list.sort((a, b) => b.score - a.score || (a.me ? -1 : b.me ? 1 : 0));
  const rows = list.map((r, k) => ({ ...r, rank: k + 1 }));
  return { top: rows.slice(0, n), me: rows.find((r) => r.me) };
}
export const rankReward = (rank) => A().rank.find(([upto]) => rank <= upto)[1];
/** 最近一次过了的北京时间 21 点是哪天 */
export function dueDay(t) { const bj = t + cfg.gacha.dayOffsetH * H, day = Math.floor(bj / 86400e3); return bj - day * 86400e3 >= A().settleH * H ? day : day - 1; }
/** 北京时间 21 点结算：过了今天 21 点还没结算就按现在的排名记一份奖（待领；12-13 邮箱接上后改成发邮件）。没打过的不给 */
export function settleArena(s, t, real = []) {
  const x = st(s); if (!arenaOpen(s) || !x.log.length) return null;
  const due = dueDay(t);
  if (x.settled >= due) return null;
  x.settled = due;
  const rank = arenaRanks(s, t, real).me.rank, reward = rankReward(rank);
  const r = { day: due, rank, reward };
  addMail(s, { id: `arena_${due}`, t, title: '竞技场排名奖', text: `北京时间 21 点结算，你排第 ${rank} 名。`, items: reward }); // 12-13：发邮件
  bus.emit('arenaSettle', r);
  return r;
}
export function claimArenaReward(s) { const x = st(s); if (!x.reward) return { ok: false, reason: 'none' }; const r = x.reward; grant(s, r.reward, 'arenaRank'); x.reward = null; return { ok: true, ...r }; }
/** 赛季结束（12-12 调）：积分 = 1000 + (原分 − 1000) × 0.5 */
export function arenaSeasonReset(s) { const x = st(s); x.score = Math.round(A().start + (x.score - A().start) * A().seasonKeep); return x.score; }
// ---------- 竞技商店（周一 0 点刷限购） ----------
export const weekNo = (t) => Math.floor((dayNo(t) + 3) / 7); // 1970-01-01 是周四
function shopSt(s, t) { const x = st(s), w = weekNo(t); if (x.shop.week !== w) x.shop = { week: w, bought: {} }; return x.shop; }
/** [{ key, name, art, n, price, left, can }] */
export function arenaShop(s, t) {
  const b = shopSt(s, t).bought;
  return A().shop.map((it) => ({ key: it.key, name: it.name, art: it.art, n: it.n || 1, price: it.price, pick: !!it.pickQ, left: it.week - (b[it.key] || 0), can: (s.res.arenaCoin || 0) >= it.price && it.week - (b[it.key] || 0) > 0 }));
}
/** 买；传说碎片自选要传 hero → { ok } ；reason：limit / coin / pick */
export function arenaBuy(s, key, t, hero = null) {
  const it = A().shop.find((x) => x.key === key); if (!it) return { ok: false, reason: 'bad' };
  const b = shopSt(s, t).bought;
  if ((b[key] || 0) >= it.week) return { ok: false, reason: 'limit' };
  if ((s.res.arenaCoin || 0) < it.price) return { ok: false, reason: 'coin' };
  if (it.pickQ && !(hero && cfg.hero[hero] && cfg.hero[hero].q === it.pickQ)) return { ok: false, reason: 'pick' };
  grant(s, { arenaCoin: -it.price }, 'arenaShop');
  if (it.ticket) grant(s, { ticket: it.ticket }, 'arenaShop');
  else if (it.pickQ) grant(s, { heroShard: { [hero]: it.n } }, 'arenaShop');
  else grant(s, { [it.res]: it.n }, 'arenaShop');
  b[key] = (b[key] || 0) + 1; bus.emit('arenaBuy', { key });
  return { ok: true };
}
