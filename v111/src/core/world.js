// 世界生成（9-01，设计09 第一、二节）。纯算：同一个世界（id + 种子）在每台手机上算出一样的 4 个联盟、80 个 AI 玩家、地图。
//   - 世界：{ id, seed, openDay }（openDay = 第一个真人到 16 级那天的北京时间日号，gacha.dayNo）；开服前 peaceDays 天不能互打
//   - 4 个联盟（world.json alliances），每个 allianceSize 个位子；真人都进 realAlliance，真人占几个位子，那个联盟就少几个 AI（从最后一个往前让）
//   - AI 玩家：名字（像真人网名、整个世界不重复）、头像、农场名、类型（勤快 / 一般 / 佛系）、等级（按开服天数涨）、阵容（真英雄配置）、战力
//     「最强的 AI 比最强的真人强一点」：aiList / aiPlayer 传 ref（这一天最强真人的战力），所有 AI 一起按比例缩放；不传就不缩
//   - AI 的农场：借 5-03 邻居的农场算法（种子 + 时间），串门能去
// 存档 s.world = { id, seed, openDay, joinedAt, alliance }；真人名单在云端（save/world.js），这里只当参数传进来。
import { cfg } from './config.js';
import { rng } from './battle.js';
import { dayNo, newHeroRec } from './gacha.js';
import { heroStats, power } from './heroes.js';
import { neighborFarm } from './neighbors.js';

const W = () => cfg.world;
const T = () => cfg.world.ai.types;
export const R = (...k) => { let h = 2166136261; for (const x of k) { h ^= x >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return rng(h >>> 0); };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const ibetween = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));
export const strSeed = (str) => [...String(str)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** 新世界：id 随便（云端文件名用），种子从 id 来；openDay = 开服那天 */
export function makeWorld(id, t) { return { id, seed: strSeed('world|' + id), openDay: dayNo(t) }; }
/** 开服第几天（开服当天 = 0） */
export const worldDay = (w, t) => dayNo(t) - w.openDay;
/** 能不能互打（开服头 peaceDays 天是发育期） */
export const warOpen = (w, t) => worldDay(w, t) >= W().peaceDays;
export const allianceIds = () => W().alliances.map((a) => a.id);
export const allianceOf = (id) => W().alliances.find((a) => a.id === id);

/** 真人进世界（存档）：16 级以上才进；联盟固定 realAlliance */
export function joinWorld(s, w, t) {
  if (s.lv < W().openLv) return { ok: false, err: 'lv' };
  if (s.world && s.world.id === w.id) return { ok: true, again: true };
  s.world = { id: w.id, seed: w.seed, openDay: w.openDay, joinedAt: t, alliance: W().realAlliance };
  return { ok: true };
}

// ---------- AI 名字（整个世界不重复） ----------
function nameCandidate(r) {
  const N = W().ai.names, k = r();
  if (k < 0.3) return pick(r, N.likes) + pick(r, N.foods) + '的' + pick(r, N.animals);
  if (k < 0.55) return pick(r, N.pre) + pick(r, N.family) + pick(r, N.verbs);
  if (k < 0.8) return pick(r, N.plants) + pick(r, N.tails);
  return pick(r, N.whole);
}
const namesCache = new Map();
/** 整个世界 80 个 AI 的名字（按编号顺序生成，撞了就重抽；跟真人名字撞了也重抽） */
export function aiNames(w, realNames = []) {
  const key = w.seed + '|' + realNames.join(',');
  if (namesCache.has(key)) return namesCache.get(key);
  const used = new Set(realNames), out = {};
  for (const a of allianceIds()) for (let i = 0; i < W().allianceSize; i++) {
    const r = R(w.seed, 11, strSeed(a), i); let n = '';
    for (let k = 0; k < 40 && (!n || used.has(n)); k++) n = nameCandidate(r);
    if (used.has(n)) n = n.slice(0, 6) + (i + 1);
    used.add(n); out[`${a}:${i}`] = n;
  }
  namesCache.set(key, out); return out;
}

// ---------- AI 玩家 ----------
export const aiUid = (a, i) => `ai_${a}_${i}`;
export const parseAiUid = (uid) => { const m = /^ai_([a-z]+)_(\d+)$/.exec(uid || ''); return m ? { a: m[1], i: +m[2] } : null; };
export function aiType(w, a, i) {
  const r = R(w.seed, 12, strSeed(a), i)(); let acc = 0;
  for (const [k, v] of Object.entries(T())) { acc += v.share; if (r < acc) return k; }
  return 'normal';
}
/** 开服第 d 天这个 AI 几级 */
export function aiLv(w, a, i, d) {
  const ty = T()[aiType(w, a, i)], j = (R(w.seed, 13, strSeed(a), i)() * 2 - 1) * W().ai.jitter;
  const C = W().ai.curve; // V1.2：照 V1.1 真人曲线（设计15）
  if (C) { const x = Math.max(0, d); let v = C.at(-1)[1]; for (let k = 1; k < C.length; k++) if (x <= C[k][0]) { const [a0, y0] = C[k - 1], [a1, y1] = C[k]; v = y0 + (y1 - y0) * (x - a0) / (a1 - a0); break; } return Math.max(1, Math.min(cfg.levels.maxLv, Math.round(v + (ty.lvAdd || 0) + j))); }
  return Math.max(1, Math.min(cfg.levels.maxLv, Math.round(ty.base + ty.rate * Math.max(0, d) + j)));
}
/** 阵容（5 个，坦克战士前排）：谁是固定的（种子），等级 / 星 / 技能按天涨 */
function aiTeam(w, a, i, lv, d) {
  const ty = T()[aiType(w, a, i)], r = R(w.seed, 14, strSeed(a), i), size = cfg.battle.teamSize;
  const pool = cfg.heroes.filter((h) => (h.poolLv || 0) <= lv), ssr = pool.filter((h) => h.q === 'S'), mid = pool.filter((h) => h.q === 'A' || h.q === 'B'); // 12-06 五档
  const nSsr = Math.min(ssr.length, ibetween(r, ty.ssr) + (d >= 4 ? 1 : 0), size), ids = [];
  const take = (arr) => { const left = arr.filter((h) => !ids.includes(h.id)); if (left.length) ids.push(pick(r, left).id); };
  for (let k = 0; k < nSsr; k++) take(ssr);
  while (ids.length < size) take(mid);
  const grid = cfg.battle.grid, front = grid.cells.filter((c) => grid.frontRows.includes(c[1])), back = grid.cells.filter((c) => !grid.frontRows.includes(c[1]));
  const melee = (id) => ['tank', 'warrior'].includes(cfg.hero[id].role);
  const order = [...ids.filter(melee), ...ids.filter((x) => !melee(x))];
  return order.map((id) => {
    const h = newHeroRec(0), rr = R(w.seed, 15, strSeed(a), i, strSeed(id)), cap = lv * cfg.battle.heroLvCapPerPlayerLv;
    h.lv = Math.max(1, Math.min(cap, Math.round(cap * ty.heroLvFrac * (0.92 + 0.08 * rr()))));
    h.star = Math.min(cfg.battle.starCost.length, Math.floor(d * ty.star + rr() * 1.5 + (cfg.hero[id].q === 'S' ? 1 : 0)));
    h.skills = h.skills.map(() => Math.min(5, 1 + Math.floor(d / 2)));
    h.food = 100; h.mood = 100;
    return { hero: id, cell: (melee(id) ? (front.shift() || back.shift()) : (back.shift() || front.shift())), rec: h };
  });
}
/** 装备 / 徽章 / 守护兽 / 科技 都没逐个算，按天折成一个属性倍数 */
const gearMul = (w, a, i, d) => 1 + T()[aiType(w, a, i)].gearPerDay * Math.max(0, d);

/** 一个 AI 玩家的样子（开服第 d 天）。k：整体缩放（aiScale 算） */
export function aiRaw(w, a, i, d, names) {
  const r = R(w.seed, 16, strSeed(a), i), lv = aiLv(w, a, i, d), ty = aiType(w, a, i), team = aiTeam(w, a, i, lv, d), gm = gearMul(w, a, i, d);
  const nm = (names || aiNames(w))[`${a}:${i}`];
  const p = Math.round(team.reduce((x, m) => x + power(heroStats(m.hero, m.rec)), 0) * gm);
  return { uid: aiUid(a, i), ai: true, alliance: a, i, name: nm, face: Math.floor(r() * W().ai.faces), farm: nm.slice(0, 4) + pick(r, W().ai.farmTails), type: ty, typeName: T()[ty].name, lv, team, gearMul: gm, power: p, seed: (w.seed ^ Math.imul(strSeed(a) + i, 2654435761)) >>> 0 };
}
/** 「最强的 AI 比最强的真人强 topOverReal」：返回所有 AI 战力要乘的数（没有 ref 就 1） */
export function aiScale(w, d, ref, names, realCount = 0) {
  if (!ref) return 1;
  let top = 0; // 12-06 修：只看真在场的 AI（真人占掉的位子不算），不然最强的那个被让出去时「最强 AI = 真人 × 1.08」对不上
  for (const a of allianceIds()) for (const i of aiSlots(a, realCount)) top = Math.max(top, aiRaw(w, a, i, d, names).power);
  return top ? (ref * W().ai.topOverReal) / top : 1;
}
/** 一个 AI（已缩放）；opt = { ref, realNames } */
export function aiPlayer(w, uid, d, opt = {}) {
  const p = parseAiUid(uid); if (!p) return null;
  const names = aiNames(w, opt.realNames || []), k = opt.k ?? aiScale(w, d, opt.ref, names, (opt.realNames || []).length), x = aiRaw(w, p.a, p.i, d, names);
  return { ...x, k, power: Math.round(x.power * k) };
}
/** 一个联盟有哪些 AI 位子（真人联盟：真人占了几个，最后几个 AI 让出来） */
export function aiSlots(a, realCount = 0) {
  const n = W().allianceSize - (a === W().realAlliance ? Math.min(W().allianceSize, realCount) : 0);
  return Array.from({ length: Math.max(0, n) }, (_, i) => i);
}
/** 全世界的 AI（已缩放）：[{ uid, alliance, name, face, lv, power, type, team … }]；real = 真人名单 [{ uk, name }] */
export function aiList(w, d, real = [], ref = 0) {
  const realNames = real.map((x) => x.name), names = aiNames(w, realNames), k = aiScale(w, d, ref, names, real.length), out = [];
  for (const a of allianceIds()) for (const i of aiSlots(a, real.length)) { const x = aiRaw(w, a, i, d, names); out.push({ ...x, k, power: Math.round(x.power * k) }); }
  return out;
}

/** 联盟成员表（联盟页用）：真人在前（按进世界的先后），AI 在后（按战力）。real = [{ uk, name, lv, power, face, joinedAt }] */
export function members(w, a, d, real = [], ref = 0) {
  const humans = a === W().realAlliance ? real.slice().sort((x, y) => (x.joinedAt || 0) - (y.joinedAt || 0)).map((x) => ({ ...x, uid: x.uk, ai: false, alliance: a })) : [];
  const ais = aiList(w, d, real, ref).filter((x) => x.alliance === a).sort((x, y) => y.power - x.power);
  return [...humans, ...ais];
}

/** AI 的战斗单位（城战守军、世界 BOSS 用）：属性乘 装备倍数 × 缩放 */
export function aiUnits(ai) {
  const B = cfg.battle, k = ai.gearMul * (ai.k || 1);
  return ai.team.map((m) => {
    const d = cfg.hero[m.hero], st = heroStats(m.hero, m.rec);
    const skills = d.skills.map((id, i) => ({ id, lv: m.rec.skills[i] || 1, open: m.rec.star >= B.skillUnlockStar[i] }));
    return { key: m.hero, name: d.name, role: d.role, tag: d.tag, q: d.q, art: d.art, stats: { ...st, hp: Math.round(st.hp * k), atk: Math.round(st.atk * k), def: Math.round(st.def * Math.sqrt(k)), res: Math.round((st.res ?? st.def) * Math.sqrt(k)) }, cell: m.cell, skills };
  });
}

/** AI 的农场（串门用）：借邻居的算法，名字 / 等级 / 英雄换成这个 AI 的 */
export function aiFarm(s, w, uid, t, opt = {}) {
  const ai = aiPlayer(w, uid, worldDay(w, t), opt); if (!ai) return null;
  const fs = neighborFarm(s, { id: uid, seed: ai.seed, lvOffset: ai.lv - s.lv, ni: 0, fi: 0, face: ai.face, likeMe: 0, wet: { day: 0, plots: [] } }, t);
  return { ...fs, name: ai.name, farmName: ai.farm, lv: ai.lv, heroes: Object.fromEntries(ai.team.map((m) => [m.hero, m.rec])) };
}

// ---------- 地图 ----------
/** 地图：城 [{ id, kind, name, x, y, adj, owner }] + 4 个老家。owner：开服时都是 null（中立）；9-05 城战改 */
export function worldMap(w, owners = {}) {
  return { homes: W().homes, alliances: W().alliances, cities: W().cities.map((c) => ({ ...c, owner: owners[c.id] || null })) };
}
/** 某联盟能宣战的城：跟它的老家或它占着的城相邻（地图是无向的）、还不是它的 */
export function attackable(a, owners = {}) {
  const mine = new Set(['home:' + a, ...Object.entries(owners).filter(([, o]) => o === a).map(([id]) => id)]);
  const near = (c) => c.adj.some((x) => mine.has(x)) || W().cities.some((y) => mine.has(y.id) && y.adj.includes(c.id));
  return W().cities.filter((c) => owners[c.id] !== a && near(c)).map((c) => c.id);
}
