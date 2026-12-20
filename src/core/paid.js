// 商城（12-13，设计13 + 设计12A 第九节）：不真付钱。点买 = 发申请（requestBuy），Arvin 在 GM 页批了 → 发一封带 buy 的邮件 → 领的时候 grantBuy 发东西。
// s.paid = { req: { 申请id: { id, item, price, at, status: pending / ok / no } }, vipExp, vipGot: [领过的 VIP 礼包级], buy: { 商品: 次数 }, buyLog: { 商品: [时间] },
//           firstDone: { 钻石档: true }, first: { day0, got: [第几天] } | null, cards: { small: { until, day }, big: { until, day } },
//           pass: { season, premium, exp, got: { free: [级], paid: [级] } }, fund: { on, got: [级] }, popup: { day, n, list: [{ item, until }] }, pickX }
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo, grantHero } from './gacha.js';
import { grant } from './grant.js';
import { weekNo } from './arena.js';

const P = () => cfg.shop_paid;
const DAY = 86400e3;
export const itemOf = (id) => P().items.find((x) => x.id === id) || null;
export const pst = (s) => s.paid || (s.paid = { req: {}, vipExp: 0, vipGot: [], buy: {}, buyLog: {}, firstDone: {}, first: null, cards: {}, pass: { season: 0, premium: false, exp: 0, got: { free: [], paid: [] } }, fund: { on: false, got: [] }, popup: { day: 0, n: 0, list: [] }, pickX: 0 });
// ---------- VIP ----------
export function vipLv(s) { const e = pst(s).vipExp; let lv = 0; P().vip.exp.forEach((need, i) => { if (e >= need) lv = i + 1; }); return lv; }
/** { lv, exp, next（下一级要多少）, gifts: [{ lv, give, state: got / ready / later }] } */
export function vipView(s) {
  const lv = vipLv(s), x = pst(s);
  return { lv, exp: x.vipExp, next: P().vip.exp[lv] ?? null, gifts: P().vip.gifts.map((give, i) => ({ lv: i + 1, give, state: x.vipGot.includes(i + 1) ? 'got' : lv >= i + 1 ? 'ready' : 'later' })) };
}
export function claimVipGift(s, lv) {
  const g = vipView(s).gifts.find((x) => x.lv === lv); if (!g) return { ok: false, reason: 'bad' };
  if (g.state !== 'ready') return { ok: false, reason: g.state };
  pst(s).vipGot.push(lv); const r = { ...g.give }; if (r.pickX) { pst(s).pickX += r.pickX; delete r.pickX; } grant(s, r, 'vipGift');
  return { ok: true, give: g.give };
}
// ---------- 特权（月卡 + VIP）：每分钟 / 领了东西以后调，写进 s 上各玩法读的加成字段 ----------
export const cardOn = (s, kind, t) => (pst(s).cards[kind]?.until || 0) > t;
export function applyPriv(s, t) {
  const v = vipLv(s), V = P().vip, C = P().cards, sm = cardOn(s, 'small', t), bg = cardOn(s, 'big', t);
  s.idleBonus = (sm ? C.small.idleBonus : 0) + V.idlePerLv * v;
  s.quickFreeBonus = (sm ? C.small.quickFree : 0) + V.quickAt.filter((l) => v >= l).length;
  s.idleMaxHBonus = bg ? C.big.idleMaxH : 0;
  s.orderBonus = bg ? C.big.orderBonus : 0;
  s.alchemyFreeBonus = bg ? C.big.alchemyFree : 0;
  s.alchemyBonus = Math.floor(v / V.alchemyEvery);
  s.trialBonus = V.trialAt.filter((l) => v >= l).length;
  s.arenaTkBonus = V.arenaTkAt.filter((l) => v >= l).length * V.arenaTk;
  s.buildBonus = v >= V.buildAt ? 1 : 0;
}
// ---------- 限购 ----------
function periodKey(lim, t, s) { return lim.per === 'day' ? dayNo(t) : lim.per === 'week' ? weekNo(t) : lim.per === 'season' ? (s.season?.n || 1) : 0; }
/** 这个商品还能买几次（不限购 = Infinity） */
export function buyLeft(s, id, t) {
  const it = itemOf(id); if (!it || !it.limit) return Infinity;
  const k = periodKey(it.limit, t, s), log = pst(s).buyLog[id] || [];
  return Math.max(0, it.limit.n - log.filter((x) => x === k).length);
}
/** 商城页一格：{ id, tab, name, price, left, pending, can, reason, double（首次双倍）, active（月卡还剩几天）} */
export function shopItemView(s, id, t) {
  const it = itemOf(id), x = pst(s); if (!it) return null;
  const pending = Object.values(x.req).some((r) => r.item === id && r.status === 'pending');
  const left = buyLeft(s, id, t);
  const popup = it.kind === 'popup' ? x.popup.list.find((p) => p.item === id && p.until > t) : true;
  const reason = pending ? 'pending' : left <= 0 ? 'limit' : !popup ? 'hidden' : it.vipNeed && vipLv(s) < it.vipNeed ? 'vip' : null;
  return { id, tab: it.tab, kind: it.kind, name: it.name, price: it.price, art: it.art, left, pending, can: !reason, reason, double: !!it.firstDouble && !x.firstDone[id], cardDays: it.card ? Math.max(0, Math.ceil(((x.cards[it.card]?.until || 0) - t) / DAY)) : null };
}
export const shopTab = (s, tab, t) => P().items.filter((x) => x.tab === tab).map((x) => shopItemView(s, x.id, t)).filter((v) => v.reason !== 'hidden');
// ---------- 申请 ----------
/** 点「购买」→ { ok, req: { id, item, price, at, status, name, farm } }（拿去 save/paid.postRequest 写云端） */
export function requestBuy(s, id, t, rnd = Math.random) {
  const v = shopItemView(s, id, t); if (!v) return { ok: false, reason: 'bad' };
  if (!v.can) return { ok: false, reason: v.reason };
  const rid = `r${t.toString(36)}${Math.floor(rnd() * 1e6).toString(36)}`;
  const req = { id: rid, item: id, price: v.price, at: t, status: 'pending', name: s.name, farm: s.farmName || '', gid: s.gid };
  pst(s).req[rid] = req; bus.emit('buyRequest', { id: rid, item: id });
  return { ok: true, req };
}
/** 「我的申请」：新的在前 */
export const myRequests = (s) => Object.values(pst(s).req).sort((a, b) => b.at - a.at);
/** 云端申请状态回来了（批了 / 没批）→ 改本地 */
export function setReqStatus(s, rid, status) { const r = pst(s).req[rid]; if (r && r.status !== status) { r.status = status; bus.emit('buyStatus', { id: rid, status }); return true; } return false; }
// ---------- 批了以后：领邮件时发东西 ----------
/** 发一个买到的商品（限购在这里扣、首次双倍在这里算、VIP 经验在这里加）→ { give, card?, pass? } */
export function grantBuy(s, id, t) {
  const it = itemOf(id), x = pst(s); if (!it) return null;
  const lv0 = vipLv(s);
  x.buy[id] = (x.buy[id] || 0) + 1;
  if (it.limit) (x.buyLog[id] ||= []).push(periodKey(it.limit, t, s));
  x.vipExp += it.price * P().vipPerYuan;
  const out = { id, give: null };
  if (it.kind === 'diamond' || it.kind === 'gift' || it.kind === 'popup') {
    const g = { ...it.give }; if (it.firstDouble && !x.firstDone[id]) { x.firstDone[id] = true; for (const k of Object.keys(g)) g[k] *= 2; out.double = true; }
    if (g.pickShardA) { x.pickA = (x.pickA || 0) + g.pickShardA; delete g.pickShardA; } // 传说碎片自选：选英雄时再发（claimPickA）
    grant(s, g, 'buy'); out.give = g;
  }
  if (it.kind === 'first') { x.first = { day0: dayNo(t), got: [] }; claimFirst(s, t); }
  if (it.kind === 'card') { const c = (x.cards[it.card] ||= { until: 0, day: 0 }); c.until = Math.max(c.until, t) + it.days * DAY; grant(s, it.now, 'card'); out.give = it.now; out.card = it.card; }
  if (it.kind === 'pass') { x.pass.premium = true; out.pass = true; }
  if (it.kind === 'fund') { x.fund.on = true; }
  if (it.kind === 'popup') x.popup.list = x.popup.list.filter((p) => p.item !== id);
  applyPriv(s, t);
  const lv1 = vipLv(s); if (lv1 > lv0) bus.emit('vipUp', { from: lv0, to: lv1 });
  bus.emit('buyGranted', { id });
  return out;
}
// ---------- 首充（分 3 天领） ----------
export function firstView(s, t) { const x = pst(s), f = x.first; if (!f) return { bought: false }; const day = dayNo(t) - f.day0 + 1; return { bought: true, days: itemOf('firstpay').days.map((g, i) => ({ day: i + 1, give: g, state: f.got.includes(i + 1) ? 'got' : day >= i + 1 ? 'ready' : 'later' })) }; }
export function claimFirst(s, t) {
  const v = firstView(s, t); if (!v.bought) return { ok: false, reason: 'none' }; let n = 0;
  for (const d of v.days) if (d.state === 'ready') { pst(s).first.got.push(d.day); const g = { ...d.give }; if (g.hero) { grantHero(s, g.hero, t); delete g.hero; } grant(s, g, 'firstpay'); n++; }
  return { ok: n > 0, n };
}
// ---------- 月卡：每天自己点领（不领不补）----------
export function cardView(s, kind, t) { const c = pst(s).cards[kind] || { until: 0, day: 0 }, it = P().items.find((x) => x.card === kind); const on = c.until > t; return { kind, on, left: on ? Math.ceil((c.until - t) / DAY) : 0, canClaim: on && c.day !== dayNo(t), daily: it.daily, warn: on && c.until - t <= P().cards.warnDays * DAY }; }
export function claimCard(s, kind, t) { const v = cardView(s, kind, t); if (!v.canClaim) return { ok: false, reason: v.on ? 'got' : 'off' }; pst(s).cards[kind].day = dayNo(t); grant(s, v.daily, 'card'); return { ok: true, give: v.daily }; }
// ---------- 成长基金 ----------
export function fundView(s) { const x = pst(s).fund; return { on: x.on, list: itemOf('fund').fund.map(([lv, dm]) => ({ lv, diamond: dm, state: x.got.includes(lv) ? 'got' : x.on && s.lv >= lv ? 'ready' : 'later' })) }; }
export function claimFund(s) { const v = fundView(s); let n = 0; for (const r of v.list) if (r.state === 'ready') { pst(s).fund.got.push(r.lv); grant(s, { diamond: r.diamond }, 'fund'); n++; } return { ok: n > 0, n }; }
// ---------- 战令（一个赛季 50 级）----------
const PS = () => P().pass;
function passSt(s) { const x = pst(s).pass, n = s.season?.n || 1; if (x.season !== n) Object.assign(x, { season: n, premium: false, exp: 0, got: { free: [], paid: [] } }); return x; }
export const passLv = (s) => Math.min(PS().maxLv, Math.floor(passSt(s).exp / PS().perLv));
export function addPassExp(s, n) { if (n > 0) passSt(s).exp += n; }
/** { season, lv, exp, premium, rows: [{ lv, free, paid, freeState, paidState }] } */
export function passView(s) {
  const x = passSt(s), lv = passLv(s), F = PS().free, Pd = PS().paid, rows = [];
  for (let l = 1; l <= PS().maxLv; l++) {
    const free = l % F.every === 0 ? F.cycle[(l / F.every - 1) % F.cycle.length] : null;
    const paid = Pd.special[String(l)] || Pd.cycle[(l - 1) % Pd.cycle.length];
    rows.push({ lv: l, free, paid, freeState: !free ? null : x.got.free.includes(l) ? 'got' : lv >= l ? 'ready' : 'later', paidState: x.got.paid.includes(l) ? 'got' : lv >= l && x.premium ? 'ready' : 'later' });
  }
  return { season: x.season, lv, exp: x.exp, premium: x.premium, rows };
}
/** 一键领能领的（免费 + 买了的高级，补前面的）→ { ok, n } */
export function claimPass(s) {
  const v = passView(s), x = passSt(s); let n = 0;
  for (const r of v.rows) {
    if (r.freeState === 'ready') { x.got.free.push(r.lv); grant(s, r.free, 'pass'); n++; }
    if (r.paidState === 'ready') { x.got.paid.push(r.lv); const g = { ...r.paid }; if (g.pickS) { s.wild.pickS = (s.wild.pickS || 0) + g.pickS; delete g.pickS; } if (g.frame) { (s.frames ||= []).includes(g.frame) || s.frames.push(g.frame); delete g.frame; } grant(s, g, 'pass'); n++; }
  }
  return { ok: n > 0, n };
}
// ---------- 弹窗礼包 ----------
/** 触发一个时机（gotS / stageLose / lv13 / lv16 / lv23）：没买过、今天弹不到 3 次 → 记下来 24 小时有效 → 商品 id 或 null */
export function popupTrigger(s, when, t) {
  const x = pst(s), d = dayNo(t); if (x.popup.day !== d) { x.popup.day = d; x.popup.n = 0; }
  if (x.popup.n >= P().popup.perDay || x.popupOff === d) return null;
  const it = P().items.find((i) => i.kind === 'popup' && i.when === when); if (!it || buyLeft(s, it.id, t) <= 0) return null;
  if (x.popup.list.some((p) => p.item === it.id && p.until > t)) return null;
  x.popup.n += 1; x.popup.list = x.popup.list.filter((p) => p.until > t); x.popup.list.push({ item: it.id, until: t + it.hours * 3600e3 });
  bus.emit('popupGift', { id: it.id }); return it.id;
}
/** 「今天不再弹」 */
export function popupOffToday(s, t) { pst(s).popupOff = dayNo(t); }
/** 接上事件：战令经验、弹窗时机（main / 测试 attach 一次） */
export function attachPaid(getState, now) {
  const on = (ev, fn) => bus.on(ev, (d) => { const s = getState(); if (s) fn(s, d || {}, now()); });
  on('orderDone', (s) => addPassExp(s, PS().exp.order));
  on('battle', (s, d, t) => { if (d.win && d.first) addPassExp(s, PS().exp.stage); if (d.win === false) popupTrigger(s, 'stageLose', t); });
  on('dailyDone', (s, d) => addPassExp(s, PS().exp.dailyAct * (cfg.daily.tasks.find((k) => k.id === d.id)?.act || 0)));
  on('levelUp', (s, d, t) => { if ([13, 16, 23].includes(d.lv ?? s.lv)) popupTrigger(s, 'lv' + (d.lv ?? s.lv), t); });
  on('gacha', (s, d, t) => { if ((d.results || []).some((r) => r.q === 'S')) popupTrigger(s, 'gotS', t); });
}
/** 传说碎片自选（每周特惠 68 元）：选一个传说英雄 */
export function claimPickA(s, heroId) { const x = pst(s); if (!x.pickA) return { ok: false, reason: 'none' }; if (cfg.hero[heroId]?.q !== 'A') return { ok: false, reason: 'bad' }; grant(s, { heroShard: { [heroId]: x.pickA } }, 'pickA'); x.pickA = 0; return { ok: true }; }
