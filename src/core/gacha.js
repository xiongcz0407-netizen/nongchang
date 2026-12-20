// 酒馆抽卡（3-02，设计06 第二节；12-06 照设计12A 第一节 5：5 档品质、心愿单、200 抽自选、职业招募、友情召唤）
// s.gacha = { tickets, pity(多少抽没出传说+), pulls(一共抽了几次), firstDone(教程十连做过没), shards(招募令碎片), wish:{ ids, cnt }, msClaimed(200 抽自选领了几次) }
// s.heroes = { id: { lv, exp, star, soul(= 碎片), skills:[1,1,1,1], food, mood, moodAt, pets, petDay } }
// s.login = { firstDay, lastDay, days, day2Gift }（天按北京时间 0 点算）
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { qAtLeast, qRank } from './heroes.js';

const G = () => cfg.gacha;
const TOP = () => G().pityQ || 'S';

/** 新英雄的存档记录 */
export function newHeroRec(t) {
  const st = cfg.battle.start;
  return { lv: 1, exp: 0, star: 0, soul: 0, skills: [1, 1, 1, 1], food: st.food, mood: st.mood, moodAt: t, pets: 0, petDay: 0 };
}
/** 得到一个英雄：没有就加进来，有了变碎片。返回 { hero, q, isNew, soul(碎片) } */
export function grantHero(s, id, t) {
  const q = cfg.hero[id].q;
  if (!s.heroes[id]) {
    s.heroes[id] = newHeroRec(t);
    if (s.pendingSoul && s.pendingSoul[id]) { s.heroes[id].soul += s.pendingSoul[id]; delete s.pendingSoul[id]; } // 小卖部先买的星魂
    bus.emit('heroNew', { hero: id, q }); return { hero: id, q, isNew: true, soul: 0 };
  }
  const soul = cfg.battle.shardPerDup[q];
  s.heroes[id].soul += soul;
  return { hero: id, q, isNew: false, soul };
}

function rollQ(rnd, rates = G().rates) {
  let r = rnd(), acc = 0;
  for (const q of ['X', 'S', 'A', 'B', 'C']) { if (!rates[q]) continue; acc += rates[q]; if (r < acc) return q; }
  return 'C';
}
/** 当前赛季（12-07 赛季前都是 1） */
let SEASON = 0; // 12-12：赛季按世界开服天数算（season.js 设）
export const setSeason = (n) => { SEASON = n || 0; };
export const curSeason = () => SEASON || G().season || 1;
/** 这个英雄在不在普通卡池：超凡不进；赛季没到不进；poolLv（7-06）要玩家到等级。roles = 职业招募只出这几个职业 */
export const inPool = (h, s, roles = null) => h.q !== 'X' && !h.noPool && (h.season || 1) <= curSeason() && (!s || !h.poolLv || s.lv >= h.poolLv) && (!roles || roles.includes(h.role));
const pickHero = (q, rnd, s, roles = null) => {
  let l = cfg.heroes.filter((h) => h.q === q && inPool(h, s, roles));
  for (let k = qRank(q) - 1; !l.length && k >= 0; k--) l = cfg.heroes.filter((h) => qRank(h.q) === k && inPool(h, s, roles)); // 这档没人（比如只选了 2 个职业）就往下一档
  return l[Math.floor(rnd() * l.length)].id;
};
export const poolHeroes = (s) => cfg.heroes.filter((h) => inPool(h, s)).map((h) => h.id);

/** 招募令 */
export const tickets = (s) => s.gacha.tickets;
/** 「再 N 抽必出 SSR」 */
export const pityLeft = (s) => G().pity - s.gacha.pity;
/** 能不能抽：{ can, reason } reason：'locked'（3 级前）'tickets' */
export function canPull(s, n) {
  if (!hasFeature(s, 'tavern')) return { can: false, reason: 'locked' };
  const cost = n >= 10 ? G().cost.ten : G().cost.single * n;
  return s.gacha.tickets >= cost ? { can: true, cost } : { can: false, reason: 'tickets', cost };
}
/** 抽卡：n = 1 或 10。返回 { ok, results:[{ hero, q, isNew, soul, wish? }] }。rnd 可以换（测试固定种子）。
 *  opt.roles = [职业, 职业]：职业招募（花 res.classTicket，只出这两个职业）。 */
export function pull(s, n, t, rnd = Math.random, opt = {}) {
  const roles = opt.roles || null;
  if (roles) {
    if (!hasFeature(s, 'tavern')) return { ok: false, reason: 'locked' };
    if (roles.length !== (G().classTicket?.pick || 2) || roles.some((r) => !cfg.battle.roleName[r])) return { ok: false, reason: 'roles' };
    if ((s.res.classTicket || 0) < n) return { ok: false, reason: 'tickets' };
    s.res.classTicket -= n;
  } else {
    const c = canPull(s, n);
    if (!c.can) return { ok: false, reason: c.reason };
    s.gacha.tickets -= c.cost;
  }
  const qs = [];
  const firstTen = !roles && n === 10 && !s.gacha.firstDone;
  for (let i = 0; i < n; i++) {
    s.gacha.pity += 1;
    let q = s.gacha.pity >= G().pity ? TOP() : rollQ(rnd);
    if (qAtLeast(q, TOP())) s.gacha.pity = 0;
    qs.push(q);
  }
  // 十连至少 1 个史诗：都没有就把最后一个换成史诗
  if (n === 10 && !qs.some((q) => qAtLeast(q, G().tenMinQ))) qs[qs.length - 1] = G().tenMinQ;
  const ids = qs.map((q) => pickHero(q, rnd, s, roles));
  // 教程第一次十连：必出稻草人骑士（换掉一个稀有 / 史诗的位置；这次也算保底：出了传说+ 清零）
  if (firstTen) {
    if (!ids.includes(G().firstSSR)) {
      let k = qs.lastIndexOf('C'); if (k < 0) k = qs.lastIndexOf('B'); if (k < 0) k = qs.length - 1;
      qs[k] = TOP(); ids[k] = G().firstSSR;
      s.gacha.pity = qs.length - 1 - qs.lastIndexOf(TOP()); // 保底从最后一个传说+ 之后重新数
    }
    // 验收 11-02：这一抽还另外出了别的传说+ 时，稻草人骑士排在最前面（开出来第一个大立绘是它）
    const kk = ids.indexOf(G().firstSSR), first = qs.indexOf(TOP());
    if (first >= 0 && first < kk) { [ids[first], ids[kk]] = [ids[kk], ids[first]]; }
    s.gacha.firstDone = true;
  }
  // 心愿单（12-06）：累计 100 抽后选 2 个传说+，之后每 30 抽必出其中一个（抽到心愿英雄就重新数；两个都有了就照常）
  const wishHit = new Set();
  if (!roles) for (let i = 0; i < n; i++) {
    const W = wishState(s); if (!W.active) break;
    if (W.ids.includes(ids[i])) { s.gacha.wish.cnt = 0; continue; }
    s.gacha.wish.cnt += 1;
    if (s.gacha.wish.cnt >= G().wish.every) {
      const left = W.ids.filter((id) => !s.heroes[id] && !ids.slice(0, i).includes(id));
      const pickFrom = left.length ? left : W.ids;
      ids[i] = pickFrom[Math.floor(rnd() * pickFrom.length)]; qs[i] = cfg.hero[ids[i]].q; s.gacha.wish.cnt = 0; s.gacha.pity = 0; wishHit.add(i);
    }
  }
  s.gacha.pulls += roles ? 0 : n;
  const results = ids.map((id, i) => ({ ...grantHero(s, id, t), ...(wishHit.has(i) ? { wish: true } : {}) }));
  bus.emit('gacha', { n, results, roles });
  return { ok: true, results };
}

// ---------- 心愿单（12-06）----------
/** { open(累计够 100 抽了没), active(选好 2 个、还没都拿到), ids, cnt(离下一次必出已经抽了几次), left(还差几抽必出) } */
export function wishState(s) {
  const W = G().wish, g = s.gacha, w = g.wish || { ids: [], cnt: 0 };
  const open = (g.pulls || 0) >= W.after, done = w.ids.length === W.pick && w.ids.every((id) => s.heroes[id]);
  const active = open && w.ids.length === W.pick && !done;
  return { open, active, done, ids: w.ids.slice(), cnt: w.cnt, left: active ? W.every - w.cnt : null, choices: open ? cfg.heroes.filter((h) => h.q === TOP() && inPool(h, s)).map((h) => h.id) : [] };
}
/** 选心愿英雄（2 个传说+）；能换，换了计数不清 → { ok }；reason：locked / count / hero */
export function setWish(s, ids) {
  const W = wishState(s); if (!W.open) return { ok: false, reason: 'locked' };
  if (!Array.isArray(ids) || ids.length !== G().wish.pick || new Set(ids).size !== ids.length) return { ok: false, reason: 'count' };
  if (ids.some((id) => !W.choices.includes(id))) return { ok: false, reason: 'hero' };
  s.gacha.wish = { ids: ids.slice(), cnt: s.gacha.wish?.cnt || 0 };
  bus.emit('wishSet', { ids }); return { ok: true };
}

// ---------- 累计 200 抽送 1 个传说+ 自选（12-06）----------
/** 现在能领几个 */
export const milestoneLeft = (s) => Math.floor((s.gacha.pulls || 0) / G().milestone.every) - (s.gacha.msClaimed || 0);
export const milestoneChoices = (s) => cfg.heroes.filter((h) => h.q === G().milestone.q && inPool(h, s)).map((h) => h.id);
/** 领：选一个传说+（已经有就变碎片）→ { ok, hero, isNew, soul } ；reason：none / hero */
export function claimMilestone(s, heroId, t) {
  if (milestoneLeft(s) <= 0) return { ok: false, reason: 'none' };
  if (!milestoneChoices(s).includes(heroId)) return { ok: false, reason: 'hero' };
  s.gacha.msClaimed = (s.gacha.msClaimed || 0) + 1;
  const r = grantHero(s, heroId, t); bus.emit('milestone', r); return { ok: true, ...r };
}

// ---------- 友情召唤（5-03；12-06 照设计12A：10 友情点一抽，出真英雄：传说+ 1%、传说 2%、史诗 11.5%、稀有 85.5%）----------
export const canFriendPull = (s) => (s.friendPts || 0) >= cfg.social.friendGacha.cost;
/** → { ok, result: { hero, q, isNew, soul } } ；reason：points */
export function friendPull(s, t, rnd = Math.random) {
  const F = cfg.social.friendGacha; if (!canFriendPull(s)) return { ok: false, reason: 'points' };
  s.friendPts -= F.cost;
  const q = rollQ(rnd, F.rates);
  const result = grantHero(s, pickHero(q, rnd, s), t);
  bus.emit('friendGacha', { result });
  return { ok: true, result };
}

/** 加招募令（任务、升级、首通等） */
export function addTickets(s, n, why = '') { s.gacha.tickets += n; bus.emit('tickets', { n, why }); }
/** 招募令碎片：攒够 10 个自动换 1 个招募令 */
export function addShards(s, n) {
  s.gacha.shards += n;
  const per = cfg.stages.shardPerTicket || 10;
  const k = Math.floor(s.gacha.shards / per);
  if (k > 0) { s.gacha.shards -= k * per; addTickets(s, k, 'shard'); }
}
/** 升级送招募令（3 级教程 10 个）：接到 levelUp 事件上 */
export function onLevelUpTickets(s, lv) {
  const n = G().levelTickets[String(lv)]; if (n) addTickets(s, n, lv === 3 ? 'tutorial' : 'levelUp');
  const x = (G().levelHeroExp || {})[String(lv)]; if (x) { s.res.heroexp = (s.res.heroexp || 0) + x; bus.emit('res', { key: 'heroexp', n: x, why: 'levelUp' }); } // 升级送英雄经验（3-07）
}

// ---------- 第二天登录送 SSR 三选一 ----------
/** 北京时间的「第几天」 */
export const dayNo = (t) => Math.floor((t + G().dayOffsetH * 3600e3) / 86400e3);
/** 每次进游戏（和过 0 点）调一下：记登录天数 */
export function touchLogin(s, t) {
  const d = dayNo(t);
  if (!s.login.firstDay) s.login.firstDay = d;
  if (s.login.lastDay !== d) { s.login.lastDay = d; s.login.days += 1; bus.emit('loginDay', { days: s.login.days }); }
}
/** 第二天登录礼：能领吗（第 2 个登录日起、没领过）；返回三选一的英雄 id 或 null */
export function day2Choices(s) {
  if (s.login.day2Gift || s.login.days < 2) return null;
  return G().day2Choices.slice();
}
/** 领第二天的 SSR（三选一）。已经有这个英雄就变星魂 */
export function claimDay2(s, heroId, t) {
  const ch = day2Choices(s);
  if (!ch) return { ok: false, reason: 'notReady' };
  if (!ch.includes(heroId)) return { ok: false, reason: 'bad' };
  s.login.day2Gift = true;
  const r = grantHero(s, heroId, t);
  bus.emit('day2Gift', r);
  return { ok: true, ...r };
}

/** 接到事件总线上：升级送招募令（main.js、econsim、测试各调一次） */
export function attachGacha(getState) {
  return bus.on('levelUp', (d) => { const s = getState(); if (s) onLevelUpTickets(s, d.lv); });
}
