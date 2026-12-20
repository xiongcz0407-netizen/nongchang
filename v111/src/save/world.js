/* 世界的云端那一半（9-01，设计09 第一、六节）。都在 cloud.wrap 队里。
     nongchang/world/current.json               { id, seed, openDay, t }：唯一的世界（朋友都进这一个）；第一个到 16 级的真人建
     nongchang/world/<id>/members/<uk>.json     { uk, name, lv, power, face, joinedAt, t }：真人名单（进世界时写，等级 / 战力变了再写）
     nongchang/world/<id>/<日号>/<uk>_<时间>_<随机>.json   真人的一个动作 { uid, t, type, power, lv, … }（9-02）
     nongchang/world/<id>/<日号>/day.json         这天结束 10 分钟后第一个看到的人把当天动作合成一份（以后只读这个），散文件删掉
   本机缓存 world_cache_<id> = { st: 已经结束的最后一天的结算结果 }（不进存档）。 */
import * as CL from './cloud.js';
import { cfg } from '../core/config.js';
import { makeWorld, joinWorld } from '../core/world.js';
import { teamPower } from '../core/wild.js';
import { dayNo } from '../core/gacha.js';
import { storage } from './storage.js';
import { settleWorld, validAct, dayStart } from '../core/worldsim.js';
import { applyWorld } from '../core/alliance.js'; // 挂联盟的结算钩子
import '../core/wboss.js'; // 挂世界 BOSS 的结算钩子
import '../core/citywar.js'; // 挂城战的结算钩子
import '../core/wfield.js'; // 12-12 资源地
import '../core/season.js'; // 12-12 赛季第一天清归属
import { festActs, markPosted } from '../core/festival.js'; // 12-12 开服活动
import { arenaSnap } from '../core/arena.js';
import { feedActs, markFeedPosted } from '../core/crowd.js'; // 设计15 跑马灯

const { gh } = CL;
const CUR = 'world/current.json';
const memPath = (id, uk) => `world/${id}/members/${uk}.json`;
const readJ = async (p) => { const t = await gh.get(p); return t ? JSON.parse(t) : null; };

/** 我的名片（写进 members）：s.team 战力当战力 */
export const memberCard = (s, uk, t) => ({ uk, name: (CL.acct && CL.acct.name) || s.name || '', lv: s.lv, power: s.team && s.team.length ? Math.round(teamPower(s)) : 0, face: s.face || 0, joinedAt: s.world ? s.world.joinedAt : t, t, pub: { lv: s.lv, arena: arenaSnap(s), best: s.wild ? s.wild.best : 0 } }); // 设计15：全服排行要关卡 // 验收 13-14：名片带竞技防守阵容（竞技场真人对手从这读）

/** 进世界：16 级以下 → { ok:true, world:null }。没有世界就建一个（开服 = 今天）；有了就进；把自己写进名单；返回 { world, real:[名片] }
 *  两个人同时建：后写的盖掉先写的，写完再读一遍，以云端为准（存档里的不一样就换成云端那个） */
export const ensureWorld = CL.wrap(async (s, t) => {
  if (s.lv < cfg.world.openLv) return { ok: true, world: null, real: [] };
  const a = await CL.me();
  let w = await readJ(CUR);
  if (!w) { const nw = makeWorld('w' + t.toString(36), t); await gh.put(CUR, JSON.stringify({ ...nw, t }), 'world'); w = await readJ(CUR); }
  const world = { id: w.id, seed: w.seed, openDay: w.openDay };
  if (s.world && s.world.id !== world.id) s.world = null; // 云端是另一个世界（同时建的情况）：换过去
  joinWorld(s, world, t);
  const card = memberCard(s, a.uk, t), old = await readJ(memPath(world.id, a.uk));
  const ap = (c) => (c && c.pub && c.pub.arena ? c.pub.arena.power : 0);
  if (!old || old.lv !== card.lv || old.power !== card.power || old.name !== card.name || ap(old) !== ap(card)) await gh.put(memPath(world.id, a.uk), JSON.stringify(old ? { ...card, joinedAt: old.joinedAt } : card), 'member');
  return { ok: true, world, real: await readMembers(world.id) };
});
async function readMembers(id) {
  const out = [];
  for (const f of await gh.list(`world/${id}/members`)) { const j = await readJ(`world/${id}/members/${f.name}`); if (j) out.push(j); }
  return out.sort((x, y) => (x.joinedAt || 0) - (y.joinedAt || 0));
}
/** 只读真人名单（联盟页刷新用） */
export const worldMembers = CL.wrap(async (id) => ({ ok: true, real: await readMembers(id) }));

// ---------- 9-02 动作文件 ----------
const dayDir = (id, d) => `world/${id}/${d}`;
/** 发一个动作（捐献、宣战、出征、世界 BOSS、频道…）：写成小文件。带上我现在的战力 / 等级（AI 缩放用） */
export const postAction = CL.wrap(async (s, act, t) => {
  if (!s.world) return { ok: false, err: 'noworld' };
  const a = await CL.me(), d = dayNo(t);
  const full = { ...act, uid: a.uk, t, power: s.team && s.team.length ? Math.round(teamPower(s)) : 0, lv: s.lv };
  if (!validAct(full, d, a.uk)) return { ok: false, err: 'bad' };
  await gh.put(`${dayDir(s.world.id, d)}/${a.uk}_${t.toString(36)}_${Math.random().toString(36).slice(2, 6)}.json`, JSON.stringify(full), 'act');
  return { ok: true, act: full };
});
/** 读一天的动作：有 day.json 只读它；没有就读散文件（文件名里的人和内容对不上的丢掉） */
async function readDay(id, d) {
  const merged = await readJ(`${dayDir(id, d)}/day.json`);
  if (merged) return { acts: merged.acts || [], merged: true, files: [] };
  const acts = [], files = await gh.list(dayDir(id, d));
  for (const f of files) {
    if (f.name === 'day.json') continue;
    const uk = f.name.split('_').slice(0, -2).join('_'), j = await readJ(`${dayDir(id, d)}/${f.name}`).catch(() => null);
    if (j && validAct(j, d, uk)) acts.push(j);
  }
  return { acts, merged: false, files };
}
/** 合并一天（这天结束 mergeAfterMin 分钟以后）：写 day.json，删散文件 */
async function mergeDay(id, d, t, got) {
  if (got.merged || t < dayStart(d + 1) + cfg.world.mergeAfterMin * 60e3) return false;
  await gh.put(`${dayDir(id, d)}/day.json`, JSON.stringify({ day: d, acts: got.acts }), 'day');
  for (const f of got.files) if (f.name !== 'day.json') await gh.del(`${dayDir(id, d)}/${f.name}`, f.sha).catch(() => {});
  return true;
}
const cacheKey = (id) => 'world_cache_' + id;
const readCache = (id) => { try { return JSON.parse(storage.get(cacheKey(id)) || 'null'); } catch (e) { return null; } };
/** 世界结算：读还没结算的那些天（从缓存往后到今天），合并该合并的，算出今天到现在的结果。结束了的天存缓存 */
export const syncWorld = CL.wrap(async (w, real, t) => {
  const cache = readCache(w.id), today = dayNo(t), from = cache && cache.st && cache.st.day < today ? cache.st.day + 1 : w.openDay, days = {};
  for (let d = from; d <= today; d++) { const got = await readDay(w.id, d); days[d] = got.acts; if (d < today) await mergeDay(w.id, d, t, got); }
  const r = settleWorld(w, days, real, t, cache);
  if (r.done && r.done.day >= w.openDay) storage.set(cacheKey(w.id), JSON.stringify({ st: r.done }));
  return { ok: true, st: r.st };
});

/** 开机起：16 级起进世界（名单每 10 分钟刷一次，升级马上刷）；世界结算每 2 分钟一次（发了动作调 refreshWorld 马上算）。结果放 worldNow */
export const worldNow = { world: null, real: [], at: 0, st: null, syncAt: 0 };
let runner = null;
export const refreshWorld = () => (runner ? runner(true) : Promise.resolve());
export function startWorld(game, now, bus, hidden = () => typeof document !== 'undefined' && document.hidden) {
  const run = async (force) => {
    const s = game.state; if (!s || s.lv < cfg.world.openLv) return;
    let t = now();
    if (force || !worldNow.world || t - worldNow.at >= 600e3) {
      const r = await ensureWorld(s, t); if (!r.ok || !r.world) return;
      const first = !worldNow.world; Object.assign(worldNow, { world: r.world, real: r.real, at: t }); if (first) { game.changed('world'); game.save(); }
    }
    t = now(); const d = dayNo(t);
    if (s.world && s.world.helloDay !== d) { const h = await postAction(s, { type: 'hello' }, t); if (h.ok) { s.world.helloDay = d; game.save(); } } // 每天报一次到（战力给 AI 缩放用）
    if (s.world) for (const a of festActs(s, t)) { const r = await postAction(s, a, t); if (r.ok) { markPosted(s, a); game.save(); } } // 12-12 开服活动的分变了就报
    if (s.world) for (const a of feedActs(s)) { const r = await postAction(s, a, a.t); if (r.ok) { markFeedPosted(s, a); game.save(); } } // 设计15：自己的大事上别人的跑马灯
    if (!force && (hidden() || t - worldNow.syncAt < 120e3)) return;
    const ws = await syncWorld(worldNow.world, worldNow.real, now()); if (ws.ok) { worldNow.st = ws.st; worldNow.syncAt = t; const me = (await CL.me().catch(() => null))?.uk; if (me) applyWorld(game.state, ws.st, me, now()); game.changed('world'); game.save(); }
  };
  runner = run;
  if (bus) bus.on('levelUp', () => run(true));
  run(true);
  return typeof setInterval !== 'undefined' ? setInterval(() => run(false), 60000) : null;
}

/** 验收 13-14：竞技场真人对手 = 世界名单里除了自己、带了防守阵容的人（没进世界 / 没真人 → []，竞技场全用 AI）。
 *  画面：AR.refreshOpp(s, now(), arenaReal(myUk)) */
export const arenaReal = (myUk) => (worldNow.real || []).filter((r) => r && r.uk !== myUk && r.pub && r.pub.arena && r.pub.arena.units && r.pub.arena.units.length);

/** 设计15：世界频道发一句（20 字）→ 世界动作 wchat（发了马上结算一次）。没进世界 → { ok: false, err: 'noworld' } */
export async function sendWorldChat(s, text, t) {
  const { wchatAct } = await import('../core/crowd.js'); const a = wchatAct(text, t); if (!a) return { ok: false, err: 'empty' };
  const r = await postAction(s, a, t); if (r.ok) refreshWorld(); return r;
}
