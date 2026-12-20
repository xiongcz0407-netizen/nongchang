// 联盟（9-03，设计09 第三节）。两半：
//   世界那半（挂在 worldsim 上，每台手机算一样）：st.al[联盟] = { exp, lv, fund, tech:{ id: 级 } }、st.contrib[uid] 累计贡献、st.todayC[uid] 今天贡献、
//     st.helps[uid|id] = { uid, id, kind, at, end, by:[uid] } 求助单；AI 每天按类型捐献、有人求助时陆续来帮；科技有钱就按顺序自动研究；频道系统消息。
//   我自己那半（存档 s.alliance）：联盟币、今天捐了几次、帮了几次、商店买了几次、我发出的求助（应用过几个人帮）、加成快照。
//   动作：{ type:'donate', kind, item, n, exp } / { type:'help', id, kind, end } / { type:'helpGive', to, id }
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { addRes } from './herogrow.js';
import { spendGold } from './level.js';
import { itemCount, takeItem } from './store.js';
import { itemInfo } from './items.js';
import { onDayStart, onAction, addAiPlanner, sysMsg, dayStart } from './worldsim.js';

const A = () => cfg.world.alliance;
export const allianceOpen = (s) => !!s.world && s.lv >= cfg.world.openLv;
export const allianceLv = (exp) => { const L = A().lvExp; let lv = 1; while (lv < L.length && exp >= L[lv]) lv++; return lv; };
const techOf = (id) => A().tech.find((x) => x.id === id);

// ================= 世界那半 =================
const alOf = (st, a) => (st.al[a] ||= { exp: 0, lv: 1, fund: 0, tech: {} });
onDayStart('alliance', (ctx) => {
  const st = ctx.st; st.al ||= {}; st.contrib ||= {}; st.helps ||= {}; st.todayC = {};
  for (const a of cfg.world.alliances) alOf(st, a.id);
  const old = dayStart(ctx.d - 1); for (const [k, h] of Object.entries(st.helps)) if (h.at < old) delete st.helps[k]; // 两天前的求助单不要了
});
/** 有钱就研究：能研的里面先研下一级最便宜的（一样贵按配置顺序） */
function research(st, a, t) {
  const al = alOf(st, a);
  for (;;) {
    let best = null;
    for (const tc of A().tech) { const lv = al.tech[tc.id] || 0; if (al.lv < tc.unlock || lv >= tc.cost.length) continue; const c = tc.cost[lv]; if (!best || c < best.c) best = { tc, c }; }
    if (!best || al.fund < best.c) return;
    al.fund -= best.c; al.tech[best.tc.id] = (al.tech[best.tc.id] || 0) + 1;
    if (a === cfg.world.realAlliance) sysMsg(st, t, `科技「${best.tc.name}」升到 ${al.tech[best.tc.id]} 级`, a);
  }
}
function addExp(st, a, exp, t) {
  const al = alOf(st, a), lv0 = al.lv; al.exp += exp; al.fund += exp; al.lv = allianceLv(al.exp);
  if (al.lv > lv0 && a === cfg.world.realAlliance) sysMsg(st, t, `联盟升到 ${al.lv} 级！`, a);
  research(st, a, t);
}
onAction('donate', (st, act, ctx) => {
  const a = ctx.allianceOf(act.uid), exp = Math.max(0, Math.min(A().exp, Math.round(act.exp || A().exp)));
  if ((st.todayC[act.uid + '#n'] || 0) >= A().donateMax) return; // 每天限次（改过的客户端多发也不算）
  st.todayC[act.uid + '#n'] = (st.todayC[act.uid + '#n'] || 0) + 1;
  st.contrib[act.uid] = (st.contrib[act.uid] || 0) + exp; st.todayC[act.uid] = (st.todayC[act.uid] || 0) + exp;
  if (!act.ai && a === cfg.world.realAlliance) { const who = ctx.who(act.uid); sysMsg(st, act.t, `${who ? who.name : '有人'} 捐了${act.kind === 'gold' ? '金币' : (itemInfo(act.item)?.name || '东西') + ' ×' + act.n}`, a); }
  addExp(st, a, exp, act.t);
});
onAction('help', (st, act, ctx) => {
  if (!A().helpKinds.includes(act.kind) || !act.id) return;
  const k = act.uid + '|' + act.id; if (st.helps[k]) return;
  st.helps[k] = { uid: act.uid, id: act.id, kind: act.kind, at: act.t, end: act.end || act.t + 3600e3, by: [], alliance: ctx.allianceOf(act.uid) };
});
export const helpCap = (st, a) => A().helpMax + techLv(st, a, 'help') * techOf('help').per;
const techLv = (st, a, id) => (st.al && st.al[a] && st.al[a].tech[id]) || 0;
onAction('helpGive', (st, act, ctx) => {
  const h = st.helps[act.to + '|' + act.id]; if (!h || act.uid === h.uid || h.by.includes(act.uid) || act.t > h.end) return;
  if (h.by.length >= helpCap(st, h.alliance) || ctx.allianceOf(act.uid) !== h.alliance) return;
  h.by.push(act.uid); st.contrib[act.uid] = (st.contrib[act.uid] || 0) + 1;
});
// AI 捐献：每个 AI 每天按类型 0～3 次，8～23 点
addAiPlanner('donate', (ctx) => {
  const out = [];
  for (const ai of ctx.ais) {
    const r = ctx.R(31, ai.i, ai.alliance.charCodeAt(0)), [lo, hi] = A().aiDonate[ai.type], n0 = lo + Math.floor(r() * (hi - lo + 1));
    const n = ai.alliance === cfg.world.realAlliance ? Math.floor(n0 * A().realAiDonateMul + r()) : n0; // 验收 9-03：我们联盟的 AI 捐得多一点
    for (let k = 0; k < n; k++) out.push({ t: Math.round(dayStart(ctx.d) + (8 + r() * 15) * 3600e3), uid: ai.uid, ai: true, type: 'donate', kind: 'gold', exp: A().exp });
  }
  return out;
});
// AI 来帮忙：真人每发一个求助，同盟的 AI 陆续来 aiHelp 个（不同的 AI，隔 20 秒～3 分钟一个）
addAiPlanner('help', (ctx) => {
  const out = [];
  for (const h of ctx.humans.filter((x) => x.type === 'help')) {
    const a = ctx.allianceOf(h.uid), pool = ctx.ais.filter((x) => x.alliance === a); if (!pool.length) continue;
    const r = ctx.R(41, [...String(h.uid + h.id)].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7)), n = Math.min(pool.length, A().aiHelp[0] + Math.floor(r() * (A().aiHelp[1] - A().aiHelp[0] + 1)));
    let t = h.t; const used = new Set();
    for (let k = 0; k < n; k++) {
      t += Math.round((A().aiHelpGapSec[0] + r() * (A().aiHelpGapSec[1] - A().aiHelpGapSec[0])) * 1000);
      let ai = pool[Math.floor(r() * pool.length)]; while (used.has(ai.uid)) ai = pool[(pool.indexOf(ai) + 1) % pool.length]; used.add(ai.uid);
      out.push({ t, uid: ai.uid, ai: true, type: 'helpGive', to: h.uid, id: h.id });
    }
  }
  return out;
});

/** 联盟信息（联盟页顶上）：{ id, name, lv, exp, next, fund, tech:[{ id, name, lv, max, unlock, open, cost, bonus }], leader } */
export function allianceInfo(st, a = cfg.world.realAlliance, members = []) {
  const al = (st && st.al && st.al[a]) || { exp: 0, lv: 1, fund: 0, tech: {} }, L = A().lvExp;
  const tech = A().tech.map((tc) => { const lv = al.tech[tc.id] || 0; return { id: tc.id, name: tc.name, art: tc.art, key: tc.key, lv, max: tc.cost.length, unlock: tc.unlock, open: al.lv >= tc.unlock, cost: tc.cost[lv] ?? null, bonus: tc.per * lv }; });
  return { id: a, name: cfg.world.alliances.find((x) => x.id === a).name, lv: al.lv, exp: al.exp, next: L[al.lv] ?? null, fund: al.fund, tech, leader: leaderOf(st, members) };
}
/** 盟主：真人里累计贡献最高的；没有真人就 AI 里最高的。members = world.members(...) */
export function leaderOf(st, members) {
  const c = (m) => (st && st.contrib && st.contrib[m.uid]) || 0;
  const humans = members.filter((m) => !m.ai), pool = humans.length ? humans : members;
  return pool.slice().sort((x, y) => c(y) - c(x) || (x.joinedAt || 0) - (y.joinedAt || 0))[0] || null;
}
/** 成员今天 / 累计贡献 */
export const contribOf = (st, uid) => ({ today: (st && st.todayC && st.todayC[uid]) || 0, total: (st && st.contrib && st.contrib[uid]) || 0 });
/** 科技加成合计 { key: 小数 } */
export function techBonus(st, a = cfg.world.realAlliance) {
  const out = {}; for (const tc of A().tech) { const lv = techLv(st, a, tc.id); if (lv) out[tc.key] = (out[tc.key] || 0) + tc.per * lv; } return out;
}

// ================= 我自己那半（存档 s.alliance） =================
function today(s, t) { const d = dayNo(t), x = s.alliance; if (x.day !== d) { x.day = d; x.donateToday = 0; x.helpToday = 0; x.shopBought = {}; x.warToday = 0; } return x; }

/** 能捐什么：[{ kind:'gold', cost, can }, { kind:'crop'|'dish', item, n, can }]，每样东西一行；left = 今天还能捐几次 */
export function donateOptions(s, t) {
  const x = today(s, t), left = A().donateMax - x.donateToday, out = [];
  const cost = A().goldCost; out.push({ kind: 'gold', cost, exp: A().exp, coins: coinsPer(s), can: left > 0 && s.gold >= cost });
  for (const [id, n0] of Object.entries(s.store.items)) {
    const kind = cfg.crop[id] ? 'crop' : cfg.recipe[id] ? 'dish' : null; if (!kind) continue;
    const n = A().itemN[kind]; out.push({ kind, item: id, n, have: n0, exp: A().exp, coins: coinsPer(s), can: left > 0 && n0 >= n });
  }
  return { left, list: out };
}
const coinsPer = (s) => Math.round(A().coins * (1 + (s.alliance.bonus.donateCoins || 0)));
/** 捐一次（本机先扣、先给联盟币）→ { ok, act（拿去 postAction）, coins } */
export function donate(s, kind, item, t) {
  if (!allianceOpen(s)) return { ok: false, reason: 'locked' };
  const x = today(s, t); if (x.donateToday >= A().donateMax) return { ok: false, reason: 'limit' };
  let act;
  if (kind === 'gold') { const cost = A().goldCost; if (s.gold < cost) return { ok: false, reason: 'gold' }; spendGold(s, cost, 'donate'); act = { type: 'donate', kind, exp: A().exp }; }
  else {
    const k = cfg.crop[item] ? 'crop' : cfg.recipe[item] ? 'dish' : null; if (!k || k !== kind) return { ok: false, reason: 'bad' };
    const n = A().itemN[k]; if (itemCount(s, item) < n) return { ok: false, reason: 'need' };
    takeItem(s, item, n); act = { type: 'donate', kind, item, n, exp: A().exp };
  }
  x.donateToday += 1; const coins = coinsPer(s); x.coins += coins;
  bus.emit('allianceDonate', { kind, item, coins });
  return { ok: true, act, coins };
}

/** 能求助的东西（远征 / 厨房 / 加工坊在做的、还没求过的）：[{ kind, ref, end }] */
export function helpTargets(s, t) {
  const out = [], asked = new Set(Object.values(s.alliance.helps).map((h) => h.kind + ':' + h.ref));
  (s.exped.slots || []).forEach((x, i) => { if (x && x.end > t && !x.hid) out.push({ kind: 'exped', ref: String(i), end: x.end }); });
  const kq = (s.kitchen.queue || []).find((q) => q.end > t && !q.hid); if (kq) out.push({ kind: 'kitchen', ref: 'k', end: kq.end });
  for (const [id, w] of Object.entries(s.ws || {})) { const q = (w.queue || []).find((y) => y.end > t && !y.hid); if (q) out.push({ kind: 'ws', ref: id, end: q.end }); }
  return out.filter((x) => !asked.has(x.kind + ':' + x.ref) || x.kind !== 'exped');
}
/** 求助 → { ok, act }：给那个计时打上记号（hid），以后按帮的人数往前拨 */
export function askHelp(s, kind, ref, t) {
  if (!allianceOpen(s)) return { ok: false, reason: 'locked' };
  const tg = timerOf(s, kind, ref, t, null); if (!tg) return { ok: false, reason: 'none' };
  const id = `${kind}:${ref}:${t.toString(36)}`; tg.hid = id;
  s.alliance.helps[id] = { kind, ref, at: t, got: 0 };
  return { ok: true, act: { type: 'help', id, kind, end: tg.end } };
}
function timerOf(s, kind, ref, t, hid) {
  const ok = (q) => q && (hid ? q.hid === hid : q.end > t && !q.hid);
  if (kind === 'exped') { const x = s.exped.slots[+ref]; return ok(x) ? x : null; }
  if (kind === 'kitchen') return (s.kitchen.queue || []).find(ok) || null;
  if (kind === 'ws') return ((s.ws[ref] && s.ws[ref].queue) || []).find(ok) || null;
  return null;
}
/** 往前拨 ms：那一格结束时间提前，同一队后面排着的跟着提前（不早于现在） */
function pull(s, kind, ref, hid, ms, t) {
  const tg = timerOf(s, kind, ref, t, hid); if (!tg) return 0;
  const cut = Math.min(ms, Math.max(0, tg.end - t)); if (!cut) return 0;
  const q = kind === 'kitchen' ? s.kitchen.queue : kind === 'ws' ? s.ws[ref].queue : [tg];
  const i = q.indexOf(tg);
  for (let k = i; k < q.length; k++) { q[k].end -= cut; if (k > i && q[k].start != null) q[k].start -= cut; }
  return cut;
}
/** 帮别人一次（本机先给币，每天 helpGiveMax 次算钱）→ { ok, act, coins } */
export function giveHelp(s, req, t) {
  if (!allianceOpen(s)) return { ok: false, reason: 'locked' };
  const x = today(s, t), coins = x.helpToday < A().helpGiveMax ? A().helpCoins : 0;
  x.helpToday += 1; x.coins += coins;
  return { ok: true, coins, act: { type: 'helpGive', to: req.uid, id: req.id } };
}
/** 别人的求助（我能帮的）：同盟、没结束、没满、我没帮过 */
export function helpList(st, me, t, a = cfg.world.realAlliance) {
  if (!st || !st.helps) return [];
  return Object.values(st.helps).filter((h) => h.alliance === a && h.uid !== me && h.end > t && !h.by.includes(me) && h.by.length < helpCap(st, a)).sort((x, y) => x.at - y.at);
}
/** 「一键帮忙」：全部帮一遍 → [act] */
export function helpAll(s, st, me, t) { return helpList(st, me, t).map((h) => giveHelp(s, h, t).act); }

/** 结算结果应用到我的存档：联盟等级、加成快照、我的求助有几个人帮了（多出来的往前拨） → { pulled: 毫秒合计, helpers } */
export function applyWorld(s, st, me, t) {
  if (!st || !st.al) return { pulled: 0, helpers: 0 };
  const a = s.world ? s.world.alliance : cfg.world.realAlliance, al = st.al[a];
  s.alliance.lv = al ? al.lv : 1;
  s.alliance.cityBonus = {}; // 9-05 占的城
  for (const [city, o] of Object.entries(st.owners || {})) if (o === a) { const c = cfg.world.cities.find((x) => x.id === city); for (const [k, v] of Object.entries(cfg.world.citywar.bonus[c.kind])) s.alliance.cityBonus[k] = (s.alliance.cityBonus[k] || 0) + v; }
  const tb = techBonus(st, a); s.alliance.bonus = { ...tb };
  for (const [k, v] of Object.entries(s.alliance.cityBonus)) s.alliance.bonus[k] = (s.alliance.bonus[k] || 0) + v;
  let pulled = 0, helpers = 0;
  for (const [id, h] of Object.entries(s.alliance.helps)) {
    const w = st.helps && st.helps[me + '|' + id], n = w ? w.by.length : 0;
    if (n > h.got) { pulled += pull(s, h.kind, h.ref, id, (n - h.got) * A().helpSec * 1000, t); helpers += n - h.got; h.got = n; }
    if (t - h.at > 2 * 86400e3) delete s.alliance.helps[id];
  }
  if (helpers) bus.emit('allianceHelped', { helpers, pulled });
  return { pulled, helpers };
}

/** 联盟商店：[{ i, key, name, art, n, price, left, can }] */
export function allyShop(s, t) {
  const x = today(s, t);
  return A().shop.map((it, i) => ({ i, key: it.key, name: it.name, art: it.art, n: it.n, price: it.price, soul: !!it.soul, left: it.limit - (x.shopBought[it.key] || 0), can: allianceOpen(s) && (x.shopBought[it.key] || 0) < it.limit && x.coins >= it.price }));
}
/** 买（星魂要选一个自己有的英雄）→ { ok } */
export function allyBuy(s, key, t, heroId) {
  const v = allyShop(s, t).find((x) => x.key === key); if (!v) return { ok: false, reason: 'bad' };
  if (!v.can) return { ok: false, reason: v.left <= 0 ? 'limit' : 'coins' };
  const it = A().shop.find((x) => x.key === key);
  if (it.soul) { if (!s.heroes[heroId]) return { ok: false, reason: 'hero' }; s.heroes[heroId].soul += it.n; }
  else addRes(s, it.res, it.n, 'allyShop');
  s.alliance.coins -= it.price; s.alliance.shopBought[key] = (s.alliance.shopBought[key] || 0) + 1;
  bus.emit('allyBuy', { key, n: it.n, hero: heroId || null });
  return { ok: true };
}
