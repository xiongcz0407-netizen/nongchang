// 串门和来访信箱（5-02，设计07 第二、三节），纯算、不碰网络（云端读写在 src/save/social.js）。
//
// 串门的人（我）：v = startVisit(s, uk, name, fs, t) 开一次串门（fs = 对方的存档，只读拿来显示）
//   visitWater / visitWaterAll / visitFeed / visitPet / visitLike / visitMsg → 改 fs 让画面马上看到，动作记进 v.acts
//   离开时（或攒了几条）social.sendVisit(v) 把 v.acts 写进对方信箱，写完 v.acts 清空
// 被串门的人（对方）：上线和在线每 2 分钟读信箱 → settleInbox(s, msgs, t) 按时间顺序结算，校验不对的作废
//
// 信箱文件 { from, name, t, acts: [{ type, t, plotId, plantedAt, waterIdx, heroId, dish, msg }] }
//   type：water 浇水 / feed 喂饭 / pet 摸摸 / like 点赞 / msg 留言（回留言板也是 msg）/ assist 借了你的助战英雄（5-04）
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { settlePlot, needsWater, getPlot } from './farm.js';
import { isGoodDish, addRes, foodOf } from './herogrow.js';
import { takeItem, addItem, itemCount } from './store.js';

const V = () => cfg.social.visit;
const B = () => cfg.battle;
const zero = () => ({ water: 0, feed: 0, pet: 0, like: 0, assist: 0 });
function dayRec(log, uk, t) { const d = dayNo(t); if (log.day !== d) { log.day = d; log.perUser = {}; } return (log.perUser[uk] ||= zero()); }

// ---------- 友情点 ----------
/** 加友情点（每天上限 ptsDayCap，按 t 的北京时间那天算）→ 实际加了多少 */
export function addFriendPts(s, n, t, why = '') { const d = dayNo(t), pd = s.ptsDay; if (pd.day !== d) { pd.day = d; pd.n = 0; } const k = Math.max(0, Math.min(n, V().ptsDayCap - pd.n)); pd.n += k; s.friendPts += k; if (k) bus.emit('friendPts', { n: k, why }); return k; }
export const ptsLeftToday = (s, t) => (s.ptsDay.day === dayNo(t) ? V().ptsDayCap - s.ptsDay.n : V().ptsDayCap);

// ---------- 串门的人 ----------
/** 今天对 uk 还能做几次：{ water, feed, pet, like } */
export function visitLeft(s, uk, t) {
  const L = V().limit, r = s.visitLog.day === dayNo(t) ? s.visitLog.perUser[uk] || zero() : zero();
  return { water: L.water - r.water, feed: L.feed - r.feed, pet: L.pet - r.pet, like: L.like - r.like };
}
/** 他今天来过我家（我是回访）：浇水友情点 × returnMul */
export const isReturnVisit = (s, uk, t) => s.visitors.some((x) => x.uk === uk && dayNo(x.t) === dayNo(t));

/** 开始串门。fs = 对方存档（拿来显示；会被改成「帮过以后」的样子，不会存回去） */
export function startVisit(s, uk, name, fs, t) {
  if (fs) for (const p of fs.plots || []) settlePlot(p, t);
  bus.emit('visitStart', { uk }); // 7-01 每日任务「去串门」
  return { uk, name, fs, acts: [], t };
}
function act(s, v, type, t, extra) {
  const r = dayRec(s.visitLog, v.uk, t);
  if (type !== 'msg') { if (r[type] >= V().limit[type]) return null; r[type] += 1; }
  const a = { type, t, ...extra }; v.acts.push(a); if (v.onAct) v.onAct(a); return a; // onAct：AI 邻居记下「你帮过它」（5-03）
}
/** 帮浇一块缺水的地 → { ok, pts } / { ok: false, reason: 'limit' | 'noWater' | 'noPlot' } */
export function visitWater(s, v, plotId, t) {
  const p = v.fs && getPlot(v.fs, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  settlePlot(p, t); if (!needsWater(p)) return { ok: false, reason: 'noWater' };
  if (visitLeft(s, v.uk, t).water <= 0) return { ok: false, reason: 'limit' };
  act(s, v, 'water', t, { plotId, plantedAt: p.plantedAt, waterIdx: p.waterDone });
  p.waterDone += 1; p.at = t; // 画面上马上变湿
  const pts = addFriendPts(s, V().pts.water * (isReturnVisit(s, v.uk, t) ? V().returnMul : 1), t, 'water');
  bus.emit('visitAct', { type: 'water', uk: v.uk, plotId, pts });
  return { ok: true, pts };
}
/** 一键帮浇（按地块顺序浇到限次用完）→ { ok, n, pts } */
export function visitWaterAll(s, v, t) {
  let n = 0, pts = 0;
  for (const p of (v.fs && v.fs.plots) || []) { const r = visitWater(s, v, p.id, t); if (r.ok) { n++; pts += r.pts; } else if (r.reason === 'limit') break; }
  return { ok: n > 0, n, pts };
}
/** 用自己仓库的菜喂对方英雄 → { ok, fav, pts, gift } ；reason：limit / noHero / notEnough / full / bad */
export function visitFeed(s, v, heroId, dish, t, rnd = Math.random) {
  const h = v.fs && v.fs.heroes && v.fs.heroes[heroId]; if (!h) return { ok: false, reason: 'noHero' };
  if (!foodOf(heroId, dish)) return { ok: false, reason: 'bad' };
  if (visitLeft(s, v.uk, t).feed <= 0) return { ok: false, reason: 'limit' };
  if (h.food >= B().food.max) return { ok: false, reason: 'full' };
  if (itemCount(s, dish) < 1) return { ok: false, reason: 'notEnough' };
  takeItem(s, dish, 1); act(s, v, 'feed', t, { heroId, dish });
  const fav = feedHero(h, heroId, dish);
  const pts = addFriendPts(s, V().pts.feed, t, 'feed');
  let gift = null; const T = V().thank;
  if (rnd() < T.chance) { gift = T.gifts[Math.floor(rnd() * T.gifts.length)]; if (gift.item) addItem(s, gift.item, gift.n); else addRes(s, gift.res, gift.n, 'thank'); }
  bus.emit('visitAct', { type: 'feed', uk: v.uk, heroId, dish, fav, pts, gift });
  return { ok: true, fav, pts, gift };
}
/** 摸摸对方英雄 → { ok, pts } */
export function visitPet(s, v, heroId, t) {
  const h = v.fs && v.fs.heroes && v.fs.heroes[heroId]; if (!h) return { ok: false, reason: 'noHero' };
  if (visitLeft(s, v.uk, t).pet <= 0) return { ok: false, reason: 'limit' };
  act(s, v, 'pet', t, { heroId }); h.mood = Math.min(B().mood.max, h.mood + B().mood.pet);
  const pts = addFriendPts(s, V().pts.pet, t, 'pet'); bus.emit('visitAct', { type: 'pet', uk: v.uk, heroId, pts });
  return { ok: true, pts };
}
/** 点赞农场 → { ok, pts } */
export function visitLike(s, v, t) {
  if (visitLeft(s, v.uk, t).like <= 0) return { ok: false, reason: 'limit' };
  act(s, v, 'like', t, {}); if (v.fs) v.fs.fame = (v.fs.fame || 0) + V().likeFame;
  const pts = addFriendPts(s, V().pts.like, t, 'like'); bus.emit('visitAct', { type: 'like', uk: v.uk, pts });
  return { ok: true, pts };
}
/** 留言（预设句 presets[i] 或自己写，最多 msgMax 个字）→ { ok } ；也用来回留言板（v 只要 { uk, acts }） */
export function visitMsg(s, v, msg, t) {
  const m = cleanMsg(msg); if (!m) return { ok: false, reason: 'empty' };
  act(s, v, 'msg', t, { msg: m }); return { ok: true, msg: m };
}
export const cleanMsg = (msg) => [...String(msg || '').replace(/[\r\n\t]+/g, ' ').trim()].slice(0, V().msgMax).join('');
/** 5-04 借了好友的助战英雄：记一条给他（v = replyVisit(...)，然后 sendVisit 写进他信箱） */
export function assistThanks(v, heroId, t) { v.acts.push({ type: 'assist', t, heroId }); return v; }
/** 回留言板：开一个只用来写信的「串门」（不用对方存档） */
export const replyVisit = (uk, name, t) => ({ uk, name, fs: null, acts: [], t });

function feedHero(h, heroId, dish) {
  const F = B().food, M = B().mood, fo = foodOf(heroId, dish) || { food: F.dish, mood: M.feed, fav: false };
  h.food = Math.min(F.max, h.food + fo.food); h.mood = Math.min(M.max, h.mood + fo.mood);
  return fo.fav;
}

// ---------- 被串门的人：结算信箱 ----------
/** msgs = [{ from, name, t, acts }]（几个文件一起）→ 按动作时间顺序结算，返回「谁来过」[{ uk, name, t, water, feeds:[{heroId, dish}], pets, like, msgs:[] }]
 *  - 浇水：那块地还是同一次种的（plantedAt）、还停在同一个浇水点（waterIdx）、现在确实缺水 → 浇上，从来访时间起接着长；否则作废
 *  - 喂饭 / 摸摸：加到英雄身上（上限 100）；点赞：人气 +1；留言：进留言板
 *  - 限次：同一个人同一天（北京时间）超过 limit 的作废（防改过的客户端） */
export function settleInbox(s, msgs, t) {
  const all = [];
  for (const m of msgs || []) for (const a of (m && Array.isArray(m.acts) ? m.acts : [])) if (m.from && a && a.type) all.push({ m, a: { ...a, t: Math.min(+a.t || +m.t || t, t) } });
  all.sort((x, y) => x.a.t - y.a.t);
  const out = new Map();
  for (const { m, a } of all) {
    const rep = out.get(m.from) || { uk: m.from, name: String(m.name || '').slice(0, 16), t: a.t, water: 0, feeds: [], pets: 0, like: 0, msgs: [], assist: 0, assistPts: 0 };
    if (applyAct(s, m.from, a, rep)) { rep.t = a.t; out.set(m.from, rep); }
  }
  const list = [...out.values()];
  if (list.length) {
    for (const r of list) s.visitors.push({ ...r, seen: false });
    s.visitors.sort((a, b) => a.t - b.t); if (s.visitors.length > V().visitorsMax) s.visitors.splice(0, s.visitors.length - V().visitorsMax);
    bus.emit('visitors', { n: list.length });
  }
  return list;
}
function applyAct(s, from, a, rep) {
  const L = V().limit;
  if (a.type in L) { const r = dayRec(s.visitIn, from, a.t); if (r[a.type] >= L[a.type]) return false; r[a.type] += 1; }
  if (a.type === 'water') {
    const p = getPlot(s, a.plotId); if (!p || !p.crop || p.plantedAt !== a.plantedAt || p.waterDone !== a.waterIdx) return false;
    if (p.at <= a.t) settlePlot(p, a.t);
    if (!needsWater(p)) return false;
    p.waterDone = Math.min(p.waterNeed, p.waterDone + 1); p.at = Math.min(p.at, Math.max(a.t, p.plantedAt)); // 停在浇水点上不长，从来访时间起接着长
    bus.emit('watered', { plotId: p.id, crop: p.crop, by: from }); rep.water++; return true;
  }
  if (a.type === 'feed') {
    const h = s.heroes[a.heroId]; if (!h || !foodOf(a.heroId, a.dish)) return false;
    feedHero(h, a.heroId, a.dish); rep.feeds.push({ heroId: a.heroId, dish: a.dish }); return true;
  }
  if (a.type === 'pet') { const h = s.heroes[a.heroId]; if (!h) return false; h.mood = Math.min(B().mood.max, h.mood + B().mood.pet); rep.pets++; return true; }
  if (a.type === 'assist') { if (!cfg.hero[a.heroId]) return false; const k = addFriendPts(s, cfg.social.assist.lendPts, a.t, 'assist'); rep.assist = (rep.assist || 0) + 1; rep.assistPts = (rep.assistPts || 0) + k; return true; } // 5-04 借了我的助战英雄
  if (a.type === 'like') { s.fame += V().likeFame; rep.like++; return true; }
  if (a.type === 'gift') { if (!String(from).startsWith('ai_')) return false; const k = addFriendPts(s, Math.max(0, Math.min(50, +a.n || 0)), a.t, 'gift'); rep.gift = (rep.gift || 0) + k; return k > 0; } // 设计15：AI 好友来串门送的友情点（只认 AI，本机算的）
  if (a.type === 'msg') {
    const msg = cleanMsg(a.msg); if (!msg) return false;
    s.board.push({ from, name: rep.name, t: a.t, msg }); if (s.board.length > V().boardMax) s.board.splice(0, s.board.length - V().boardMax);
    rep.msgs.push(msg); return true;
  }
  return false;
}
/** 离线弹窗「谁来过」（还没看过的）；看过调 markVisitorsSeen */
export const unseenVisitors = (s) => s.visitors.filter((v) => !v.seen);
export function markVisitorsSeen(s) { for (const v of s.visitors) v.seen = true; }
