// 养成补全（12-11，设计12A 第七节 2～6）：核芯、专武、藏品、守护兽洗炼 3 条、农舍科技。属性统一从 growthBonus(s, 英雄) 加进 fightStats。
// s.cores = { next, list: [{ id, kind, lv, hero }] }；s.heroes[id].sw = 专武等级（0 = 没激活）；s.relics = { 藏品id: { star, dup } }；
// s.guards[id].lines = [{ kind: 'faction' | 'role' | 'rand', key?, stat, v }]（3 条，全体英雄生效，不上阵也算），linesNew = 洗出来还没选的；
// s.farmhouse = { lv（0 = 没建）, tech: { field, free, craft }（每支点到第几个） }
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { addRes } from './herogrow.js';

const G = () => cfg.growth;
const r3 = (x) => Math.round(x * 1000) / 1000;
const FACTIONS = ['field', 'free', 'craft'], ROLES = ['tank', 'warrior', 'archer', 'mage'];
const add = (o, k, v) => { o[k] = r3((o[k] || 0) + v); };

// ---------- 核芯 ----------
const C = () => G().core;
export const coreOpen = (s) => hasFeature(s, C().feature);
const cst = (s) => s.cores || (s.cores = { next: 1, list: [] });
export const coreDef = (kind) => C().list.find((x) => x.id === kind);
export const heroCore = (s, heroId) => cst(s).list.find((c) => c.hero === heroId) || null;
/** 合成：random 50 个材料随机一个、pick 100 个自选 → { ok, core } ；reason：locked / mat / bad */
export function synthCore(s, mode = 'random', kind = null, rnd = Math.random) {
  if (!coreOpen(s)) return { ok: false, reason: 'locked' };
  const cost = C().synth[mode]; if (!cost) return { ok: false, reason: 'bad' };
  if (mode === 'pick' && !coreDef(kind)) return { ok: false, reason: 'bad' };
  if ((s.res.coreMat || 0) < cost) return { ok: false, reason: 'mat' };
  addRes(s, 'coreMat', -cost, 'core');
  const k = mode === 'pick' ? kind : C().list[Math.floor(rnd() * C().list.length)].id;
  const c = { id: cst(s).next++, kind: k, lv: 1, hero: null }; cst(s).list.push(c);
  bus.emit('coreNew', { id: c.id, kind: k }); return { ok: true, core: c };
}
/** 装上（一人一个，原来那个卸下） */
export function coreOn(s, coreId, heroId) {
  const c = cst(s).list.find((x) => x.id === coreId); if (!c) return { ok: false, reason: 'bad' };
  if (!s.heroes[heroId]) return { ok: false, reason: 'noHero' };
  const old = heroCore(s, heroId); if (old && old !== c) old.hero = null;
  c.hero = heroId; bus.emit('coreOn', { id: coreId, hero: heroId }); return { ok: true };
}
export function coreOff(s, coreId) { const c = cst(s).list.find((x) => x.id === coreId); if (!c) return { ok: false, reason: 'bad' }; c.hero = null; return { ok: true }; }
/** 升级：材料 10 / 20 / 40 / 80 */
export function coreUpInfo(s, c) { if (!c) return { can: false, reason: 'bad' }; if (c.lv >= C().maxLv) return { can: false, reason: 'max' }; const mat = C().lvCost[c.lv - 1]; return { mat, can: (s.res.coreMat || 0) >= mat, reason: (s.res.coreMat || 0) >= mat ? null : 'mat' }; }
export function coreUp(s, coreId) {
  const c = cst(s).list.find((x) => x.id === coreId), v = coreUpInfo(s, c); if (!v.can) return { ok: false, reason: v.reason };
  addRes(s, 'coreMat', -v.mat, 'core'); c.lv += 1; bus.emit('coreUp', { id: coreId, lv: c.lv }); return { ok: true, lv: c.lv };
}
/** 核芯给战斗的特效（props / 属性），同种在一个阵容里只算第一个 */
export function coreEffect(kind, lv) {
  const d = coreDef(kind); if (!d) return {};
  const v = d.v[Math.min(lv, d.v.length) - 1];
  switch (kind) {
    case 'thunder': return { props: { thunder: { p: d.p, mul: v } } };
    case 'catch': return { props: { killEnergy: v } };
    case 'blade': return { props: { reflectAdd: v } };
    case 'harvest': return { props: { startShieldAdd: v } };
    case 'gale': return { stats: { aspd: v } };
    case 'wall': return { stats: { dmgDown: v } };
    case 'spring': return { props: { regen: { every: d.every, pct: v } } };
    case 'edge': return { props: { critNext: v } };
    default: return {};
  }
}

// ---------- 专武 ----------
const SW = () => G().sw;
export const swOpen = (s) => hasFeature(s, SW().feature);
/** { has（这个英雄有专武）, lv, can, reason, mat, shard, next（下一级加多少） } ；reason：locked / q / star / mat / shard / max */
export function swInfo(s, id) {
  const h = s.heroes[id], d = cfg.hero[id]; if (!h || !d) return { has: false, can: false, reason: 'bad' };
  const has = SW().q.includes(d.q), lv = h.sw || 0;
  if (!has) return { has, lv, can: false, reason: 'q' };
  if (!swOpen(s)) return { has, lv, can: false, reason: 'locked' };
  if (h.star < SW().minStar) return { has, lv, can: false, reason: 'star' };
  if (lv >= SW().maxLv) return { has, lv, can: false, reason: 'max' };
  const mat = lv ? SW().matPerLv * lv : SW().activate.mat, shard = lv ? 0 : SW().activate.shard;
  const reason = (s.res.swMat || 0) < mat ? 'mat' : (h.soul || 0) < shard ? 'shard' : null;
  return { has, lv, mat, shard, can: !reason, reason, statPct: SW().statPerLv, boost: swBoost(lv + 1) };
}
/** 激活 / 升一级 */
export function swUp(s, id) {
  const v = swInfo(s, id); if (!v.can) return { ok: false, reason: v.reason };
  addRes(s, 'swMat', -v.mat, 'sw'); if (v.shard) s.heroes[id].soul -= v.shard;
  s.heroes[id].sw = (s.heroes[id].sw || 0) + 1;
  bus.emit('swUp', { hero: id, lv: s.heroes[id].sw }); return { ok: true, lv: s.heroes[id].sw };
}
/** 专武 5 / 10 级的单独效果（招牌是开关的 4 个英雄）→ props（战斗用）或 null */
export function swSpecial(heroId, lv) { const sp = SW().special?.[heroId]; if (!sp || !lv) return null; let o = null; for (const [k, v] of Object.entries(sp)) if (!k.startsWith('_') && lv >= +k) o = v; return o; }
/** 专武强化招牌技能（3 星那条）的倍数：5 级 ×1.25、10 级 ×1.5（倍率 / 百分比 / 秒数，人数次数不变） */
export function swBoost(lv) { let b = 1; for (const [k, v] of Object.entries(SW().boost)) if (lv >= +k) b = Math.max(b, v); return b; }

// ---------- 藏品 ----------
const RL = () => G().relic;
export const relicOpen = (s) => hasFeature(s, RL().feature);
const rst = (s) => s.relics || (s.relics = {});
/** 拿到一件（有了就算重复，攒着升星）→ { id, isNew } */
export function addRelic(s, id) {
  if (!RL().list.some((x) => x.id === id)) return null;
  const r = rst(s), isNew = !r[id];
  if (isNew) r[id] = { star: 0, dup: 0 }; else r[id].dup += 1;
  bus.emit('relicNew', { id, isNew }); return { id, isNew };
}
export const randomRelic = (rnd = Math.random) => RL().list[Math.floor(rnd() * RL().list.length)].id;
/** 升星：用重复的 1 / 2 / 3 / 4 / 5 件 */
export function relicStarUp(s, id) {
  const x = rst(s)[id]; if (!x) return { ok: false, reason: 'none' };
  if (x.star >= RL().starCost.length) return { ok: false, reason: 'max' };
  const need = RL().starCost[x.star]; if (x.dup < need) return { ok: false, reason: 'dup', need };
  x.dup -= need; x.star += 1; bus.emit('relicStar', { id, star: x.star }); return { ok: true, star: x.star };
}
/** 藏品页：{ list: [{ id, set, name, stat, have, star, dup, need, pct }], sets: [{ id, name, n, bonus }], stars, master: { at, next } } */
export function relicView(s) {
  const r = rst(s), list = RL().list.map((d) => { const x = r[d.id]; return { ...d, have: !!x, star: x ? x.star : 0, dup: x ? x.dup : 0, need: x && x.star < RL().starCost.length ? RL().starCost[x.star] : null, pct: x ? r3(RL().base + RL().perStar * x.star) : 0 }; });
  const sets = Object.entries(RL().sets).map(([id, name]) => { const n = list.filter((x) => x.set === id && x.have).length; return { id, name, n, bonus: RL().setBonus.filter(([k]) => n >= k).map(([k, b]) => ({ at: k, ...b })) }; });
  const stars = list.reduce((a, x) => a + x.star, 0), got = RL().master.filter((k) => stars >= k).length;
  return { list, sets, stars, master: { level: got, next: RL().master[got] ?? null, pct: r3(got * RL().masterPct) } };
}

// ---------- 守护兽洗炼 3 条 ----------
const GL = () => G().guardLines;
function rollLine(kind, rnd, key = null) {
  const c = GL()[kind], stat = c.stats[Math.floor(rnd() * c.stats.length)], v = r3(c.min + rnd() * (c.max - c.min));
  if (kind === 'faction') return { kind, key: key || FACTIONS[Math.floor(rnd() * FACTIONS.length)], stat, v };
  if (kind === 'role') return { kind, key: key || ROLES[Math.floor(rnd() * ROLES.length)], stat, v };
  return { kind, stat, v };
}
export const rollLines = (rnd = Math.random) => [rollLine('faction', rnd), rollLine('role', rnd), rollLine('rand', rnd)];
/** 没有 3 条的守护兽（老档 / 新抓的）补上，老档送一次免费洗 */
export function ensureLines(s, rnd = Math.random) {
  for (const g of Object.values(s.guards || {})) if (!g.lines) { g.lines = rollLines(rnd); g.freeWash = true; }
}
/** 洗：洗炼石 washCost（锁 1 条 ×2；老档第一次免费），洗出来放 linesNew，keepLines 选留哪个 → { ok, old, neu, cost } ；reason：noGuard / stone */
export function washLines(s, id, lock = null, rnd = Math.random) {
  ensureLines(s, rnd); const g = s.guards?.[id]; if (!g) return { ok: false, reason: 'noGuard' };
  const cost = g.freeWash ? 0 : GL().washCost * (lock != null ? GL().lockMul : 1);
  if ((s.res.washStone || 0) < cost) return { ok: false, reason: 'stone', cost };
  if (cost) addRes(s, 'washStone', -cost, 'guardWash'); g.freeWash = false;
  g.linesNew = g.lines.map((x, i) => (i === lock ? { ...x } : rollLine(x.kind, rnd)));
  bus.emit('guardLines', { id }); return { ok: true, old: g.lines, neu: g.linesNew, cost };
}
export function keepLines(s, id, useNew) { const g = s.guards?.[id]; if (!g || !g.linesNew) return { ok: false, reason: 'noWash' }; if (useNew) g.lines = g.linesNew; delete g.linesNew; return { ok: true, lines: g.lines }; }

// ---------- 农舍科技 ----------
const FH = () => G().farmhouse;
export const farmhouseOpen = (s) => hasFeature(s, FH().feature);
export const fhState = (s) => s.farmhouse || (s.farmhouse = { lv: 0, tech: {} });
/** 第 i 个节点（1 起）：{ i, big, cost, stats: { hpPct?, atkPct?, skillPow? }, aura? } */
export function techNode(i) {
  const F = FH(), cost = F.cost[0] + F.cost[1] * i;
  if (i % F.big.every === 0) return { i, big: true, cost, stats: { hpPct: F.big.hpPct, atkPct: F.big.atkPct }, aura: F.big.aura };
  const [stat, v] = F.small[(i - 1 - Math.floor(i / F.big.every)) % F.small.length];
  return { i, big: false, cost, stats: { [stat]: v } };
}
/** 每支能点到第几个（农舍每级开 6 个） */
export const techCap = (s) => Math.min(FH().perBranch, fhState(s).lv * FH().nodesPerLv);
/** 科技页：{ open, lv, cap, coin, branches: [{ id, n, next: 节点 | null, can, reason, total: 已加的 }] } */
export function techView(s) {
  const fh = fhState(s), cap = techCap(s), coin = s.res.fhCoin || 0;
  return { open: farmhouseOpen(s), lv: fh.lv, cap, coin, branches: FACTIONS.map((id) => {
    const n = fh.tech[id] || 0, next = n < FH().perBranch ? techNode(n + 1) : null;
    const reason = !farmhouseOpen(s) || !fh.lv ? 'locked' : !next ? 'max' : n >= cap ? 'cap' : coin < next.cost ? 'coin' : null;
    return { id, n, next, can: !reason, reason, total: techTotal(s, id) };
  }) };
}
/** 点一个（这一支的下一个） */
export function techUp(s, branch) {
  const b = techView(s).branches.find((x) => x.id === branch); if (!b) return { ok: false, reason: 'bad' };
  if (!b.can) return { ok: false, reason: b.reason };
  addRes(s, 'fhCoin', -b.next.cost, 'tech'); fhState(s).tech[branch] = b.n + 1;
  bus.emit('techUp', { branch, n: b.n + 1 }); return { ok: true, n: b.n + 1 };
}
/** 这一支点了的加成合计：{ hpPct, atkPct, skillPow, aura } */
export function techTotal(s, branch) {
  const n = fhState(s).tech[branch] || 0, o = {};
  for (let i = 1; i <= n; i++) { const x = techNode(i); for (const [k, v] of Object.entries(x.stats)) add(o, k, v); if (x.aura) add(o, 'aura', x.aura); }
  return o;
}

// ---------- 合起来：一个英雄多了多少 ----------
/** { hpPct, atkPct, skillPow, crit, dodge, aspd, dmgDown }（fightStats 加；核芯的特效另外在 coreEffect） */
export function growthBonus(s, heroId) {
  const o = {}, d = cfg.hero[heroId], h = s.heroes?.[heroId]; if (!d || !h) return o;
  // 核芯：每级 +1% 生命 / 攻击（「一点属性」）+ 属性类特效
  const c = s.cores && heroCore(s, heroId);
  if (c) { add(o, 'hpPct', C().statPerLv * c.lv); add(o, 'atkPct', C().statPerLv * c.lv); for (const [k, v] of Object.entries(coreEffect(c.kind, c.lv).stats || {})) add(o, k, v); }
  // 专武：每级 生命 / 攻击 +3%
  if (h.sw) { add(o, 'hpPct', SW().statPerLv * h.sw); add(o, 'atkPct', SW().statPerLv * h.sw); }
  // 藏品：单件 + 套装 + 大师（全体）
  if (s.relics) {
    const v = relicView(s);
    for (const x of v.list) if (x.have) add(o, x.stat, x.pct);
    for (const st of v.sets) for (const b of st.bonus) for (const [k, val] of Object.entries(b)) if (k !== 'at') add(o, k, val);
    if (v.master.pct) { add(o, 'hpPct', v.master.pct); add(o, 'atkPct', v.master.pct); add(o, 'defPct', v.master.pct); }
  }
  // 守护兽 3 条（所有守护兽都算）
  for (const g of Object.values(s.guards || {})) for (const x of g.lines || []) {
    if (x.kind === 'faction' && x.key !== d.faction) continue;
    if (x.kind === 'role' && x.key !== d.role) continue;
    add(o, x.stat, x.v);
  }
  // 农舍科技（这个英雄的阵营那一支）
  if (s.farmhouse) { const t = techTotal(s, d.faction); for (const k of ['hpPct', 'atkPct', 'skillPow']) if (t[k]) add(o, k, t[k]); }
  return o;
}
