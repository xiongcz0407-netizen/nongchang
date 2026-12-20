// 七日登录 + 每日任务 + 活跃度宝箱（7-01，设计08 第一节）。天按北京时间 0 点算（gacha.dayNo）。
// 存档：s.signin = { got: [领过的第几天] }；s.frames = [头像框]；s.daily = { day, prog: { 任务id: 次数 }, act(活跃度), boxes: [开过的 at] }
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { dayNo, claimDay2, day2Choices, grantHero } from './gacha.js';
import { giveRewards } from './wild.js';

const D = () => cfg.daily;

// ---------- 七日登录（1 级就开） ----------
/** 日历：[{ day, reward, state: 'got' | 'ready' | 'later' }]；第 N 个登录日起能领第 N 天（漏了的以后照样能补领） */
export function signinView(s) {
  return D().signin.map((x) => ({ day: x.day, reward: x.reward, state: s.signin.got.includes(x.day) ? 'got' : s.login.days >= x.day ? 'ready' : 'later' }));
}
export const signinRedDot = (s) => signinView(s).some((x) => x.state === 'ready');
export const signinDone = (s) => s.signin.got.length >= D().signin.length;
/** 第 2 天三选一 / 第 6 天 SR 自选能选的英雄 */
export function signinChoices(s, day) {
  const r = D().signin.find((x) => x.day === day)?.reward || {};
  if (r.pickSSR) return day2Choices(s) || cfg.gacha.day2Choices.slice();
  if (r.pickSR) return cfg.heroes.filter((h) => h.q === 'A').map((h) => h.id); // 12-06：SR → 传说 A
  return null;
}
/** 领第 day 天。要自选的（第 2、6 天）传 heroId。→ { ok, reward, hero? }；reason：later / got / pick / bad */
export function claimSignin(s, day, t, heroId) {
  const v = signinView(s).find((x) => x.day === day); if (!v) return { ok: false, reason: 'bad' };
  if (v.state === 'got') return { ok: false, reason: 'got' };
  if (v.state === 'later') return { ok: false, reason: 'later' };
  const r = v.reward; let hero = null;
  if (r.pickSSR || r.pickSR) {
    if (!heroId) return { ok: false, reason: 'pick' };
    if (!signinChoices(s, day).includes(heroId)) return { ok: false, reason: 'bad' };
    if (r.pickSSR) { if (s.login.day2Gift) hero = grantHero(s, heroId, t); else { const c = claimDay2(s, heroId, t); if (!c.ok) return { ok: false, reason: c.reason }; hero = c; } }
    else hero = grantHero(s, heroId, t);
  }
  giveRewards(s, r);
  if (r.frame && !s.frames.includes(r.frame)) s.frames.push(r.frame);
  s.signin.got.push(day); bus.emit('signin', { day, reward: r, hero });
  return { ok: true, reward: r, hero };
}

// ---------- 每日任务 + 活跃度（11 级） ----------
export const dailyOpen = (s) => hasFeature(s, 'daily');
/** 过了北京时间 0 点就清零（读档、领、记进度前都会调） */
export function rollDaily(s, t) { const d = dayNo(t); if (s.daily.day !== d) { s.daily = { day: d, prog: {}, act: 0, boxes: [], done: [] }; return true; } return false; }
/** 事件来了记一次（n 默认 1；收菜按个数、做菜按份数） */
export function dailyTick(s, ev, n, t) {
  if (!dailyOpen(s)) return;
  rollDaily(s, t); s.daily.done = s.daily.done || [];
  for (const k of D().tasks) {
    if (k.ev !== ev || s.daily.done.includes(k.id)) continue;
    s.daily.prog[k.id] = Math.min(k.n, (s.daily.prog[k.id] || 0) + n);
    if (s.daily.prog[k.id] >= k.n) { s.daily.done.push(k.id); s.daily.act += k.act; bus.emit('dailyDone', { id: k.id, act: s.daily.act }); }
  }
}
/** 面板：{ open, tasks: [{ id, name, art, n, prog, act, done }], act, boxes: [{ at, reward, state: 'got' | 'ready' | 'later' }] } */
export function dailyView(s, t) {
  rollDaily(s, t); const done = s.daily.done || [];
  return {
    open: dailyOpen(s), act: s.daily.act,
    tasks: D().tasks.map((k) => ({ id: k.id, name: k.name, art: k.art, n: k.n, prog: s.daily.prog[k.id] || 0, act: k.act, done: done.includes(k.id) })),
    boxes: D().boxes.map((b) => ({ at: b.at, reward: b.reward, state: s.daily.boxes.includes(b.at) ? 'got' : s.daily.act >= b.at ? 'ready' : 'later' })),
  };
}
export const dailyRedDot = (s, t) => dailyOpen(s) && dailyView(s, t).boxes.some((b) => b.state === 'ready');
/** 开活跃度宝箱 → { ok, reward, soul? } ；reason：later / got / bad */
export function openBox(s, at, t, rnd = Math.random) {
  rollDaily(s, t);
  const b = D().boxes.find((x) => x.at === at); if (!b) return { ok: false, reason: 'bad' };
  if (s.daily.boxes.includes(at)) return { ok: false, reason: 'got' };
  if (s.daily.act < at) return { ok: false, reason: 'later' };
  giveRewards(s, b.reward); let soul = null;
  if (b.reward.soulSSR) {
    const ssr = cfg.heroes.filter((h) => h.q === 'S'), own = ssr.filter((h) => s.heroes[h.id]), pool = own.length ? own : ssr;
    const id = pool[Math.floor(rnd() * pool.length)].id;
    if (s.heroes[id]) s.heroes[id].soul += b.reward.soulSSR; else { s.pendingSoul = s.pendingSoul || {}; s.pendingSoul[id] = (s.pendingSoul[id] || 0) + b.reward.soulSSR; }
    soul = { hero: id, n: b.reward.soulSSR };
  }
  s.daily.boxes.push(at); bus.emit('dailyBox', { at, reward: b.reward, soul });
  return { ok: true, reward: b.reward, soul };
}

/** 接到事件总线上（main.js、econsim、测试各调一次）。now：时钟 */
export function attachDaily(getState, now) {
  const offs = [];
  const on = (ev, nOf) => offs.push(bus.on(ev, (d) => { const s = getState(); if (s) dailyTick(s, ev, nOf(d || {}), now()); }));
  on('harvested', (d) => d.n || 1);
  on('orderDone', () => 1);
  on('cooked', (d) => d.n || 1);
  on('battle', () => 1);
  on('heroFeed', () => 1);
  on('visitStart', () => 1);
  on('gacha', (d) => d.n || 1);
  on('idleClaim', () => 1);
  return () => offs.forEach((f) => typeof f === 'function' && f());
}
