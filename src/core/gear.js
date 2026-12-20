// 装备 + 徽章（7-03，设计08 第三、九节）。纯算。
// 装备：s.gear = { next, list: [{ id, slot, role, name, q, lv, affixes: [{ stat, v }], hero }] }
//   12 级开；3 格（武器 / 护具 / 饰品）；强化花金币 + 铁矿；洗炼花洗炼石（左旧右新，选一个留）；穿在谁身上记在装备上，换人不丢强化
// 徽章：s.badges = { next, list: [{ id, kind, star, hero, slot }] }；20 级开；每个英雄 4 格；同种同星 3 个合成 +1 星
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, spendGold } from './level.js';

const E = () => cfg.gear.equip, BG = () => cfg.gear.badge;
export const equipOpen = (s) => hasFeature(s, 'equip');
export const badgeOpen = (s) => hasFeature(s, 'badge');
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const r2 = (x) => Math.round(x * 1000) / 1000;

// ---------- 装备 ----------
/** 词条按职业加权（验收 7-03）：这个职业用得上的 × roleWeight，别的也会出 */
function pickW(pool, role, rnd) { const w = pool.map((a) => (role && (a.roles || []).includes(role) ? E().roleWeight || 3 : 1)), tot = w.reduce((x, y) => x + y, 0); let r = rnd() * tot; for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r < 0) return i; } return pool.length - 1; }
function rollAffixes(q, rnd, role) {
  const n = E().affixN[q], pool = E().affixes.slice(), out = [];
  for (let i = 0; i < n && pool.length; i++) { const a = pool.splice(pickW(pool, role, rnd), 1)[0]; const v = (a.min + rnd() * (a.max - a.min)) * E().affixQMul[q]; out.push({ stat: a.stat, v: a.stat === 'spd' || a.int ? Math.round(v) : r2(v) }); } // 速度、穿透是整数
  return out;
}
function rollQ(rnd) { let r = rnd(), acc = 0; for (const q of ['S', 'A', 'B']) { acc += E().boxRates[q]; if (r < acc) return q; } return 'B'; } // 12-11 品质 史诗 / 传说 / 传说+（红装只能升阶）
const ROLES = ['tank', 'warrior', 'archer', 'mage', 'healer'];
/** 做一件装备（不放进背包）：slot / role / q 不给就随机 */
export function makeEquip(rnd = Math.random, o = {}) {
  const slot = o.slot || pick(rnd, E().slots), role = o.role || pick(rnd, ROLES), q = o.q || rollQ(rnd);
  const name = Array.isArray(E().names[slot]) ? pick(rnd, E().names[slot]) : E().names[slot][role];
  return { slot, role, name, q, lv: 1, affixes: rollAffixes(q, rnd, role), hero: null };
}
export function addEquip(s, e) { const it = { id: s.gear.next++, ...e }; s.gear.list.push(it); bus.emit('equipNew', { id: it.id, q: it.q }); return it; }
/** 开装备箱（远征 / 首通给的 s.res.equipBox）→ { ok, items } */
export function openEquipBoxes(s, n = s.res.equipBox || 0, rnd = Math.random) {
  n = Math.min(n, s.res.equipBox || 0); if (n <= 0) return { ok: false, reason: 'none' };
  s.res.equipBox -= n; const items = [];
  for (let i = 0; i < n; i++) items.push(addEquip(s, makeEquip(rnd)));
  return { ok: true, items };
}
export const getEquip = (s, id) => s.gear.list.find((e) => e.id === id);
/** 装备的主属性（按品质和强化等级） */
export function equipMain(e) {
  const k = E().qMul[e.q] * (1 + E().lvGrowth * (e.lv - 1)), out = {};
  for (const [stat, v] of Object.entries(E().base[e.slot] || {})) out[stat] = (E().rateStats || ['crit']).includes(stat) ? r2(v * (1 + (E().qMul[e.q] - 1) * 0.5) * (1 + E().lvGrowth * 0.5 * (e.lv - 1))) : Math.round(v * k); // 暴击 / 攻速 / 吸血按一半涨
  return out;
}
export const heroEquips = (s, heroId) => s.gear.list.filter((e) => e.hero === heroId);
/** 穿上（同一格原来那件脱下）；英雄要有、装备在别人身上就从别人身上拿下来 */
export function equipOn(s, eqId, heroId) {
  if (!equipOpen(s)) return { ok: false, reason: 'locked' };
  const e = getEquip(s, eqId); if (!e) return { ok: false, reason: 'noEquip' };
  if (!s.heroes[heroId]) return { ok: false, reason: 'noHero' };
  for (const x of heroEquips(s, heroId)) if (x.slot === e.slot && x !== e) x.hero = null;
  e.hero = heroId; bus.emit('equipOn', { id: eqId, hero: heroId }); return { ok: true };
}
export function equipOff(s, eqId) { const e = getEquip(s, eqId); if (!e) return { ok: false, reason: 'noEquip' }; e.hero = null; return { ok: true }; }
/** 一键穿戴：每格挑主属性最好的（不抢别人身上的） */
export function autoEquip(s, heroId) {
  for (const slot of E().slots) {
    const best = s.gear.list.filter((e) => e.slot === slot && (!e.hero || e.hero === heroId)).sort((a, b) => equipScore(b) - equipScore(a))[0];
    if (best) equipOn(s, best.id, heroId);
  }
}
export const equipScore = (e) => { const m = equipMain(e); return (m.atk || 0) * 1.5 + (m.hp || 0) * 0.1 + (m.def || 0) * 2 + (m.res || 0) * 1 + (m.crit || 0) * 200 + (m.aspd || 0) * 300 + (m.armorPen || 0) * 1 + (m.lifesteal || 0) * 300 + (m.spd || 0) * 0.5 + e.affixes.length * 30; };
/** 强化下一级要多少：{ gold, iron, can, reason }；reason：max / gold / iron */
// 验收 7-07：强化 +50 以后金币 ×2（gear.json equip.goldMulAfter）
export function enhanceCost(s, e) {
  if (e.lv >= E().maxLv) return { can: false, reason: 'max' };
  const n = e.lv + 1, gold = Math.round(E().goldK * Math.pow(n, E().goldPow) * (E().goldMulAfter && n > E().goldMulAfter.lv ? E().goldMulAfter.mul : 1)), iron = Math.ceil(n / E().ironEvery);
  const reason = s.gold < gold ? 'gold' : (s.res.iron || 0) < iron ? 'iron' : null;
  return { gold, iron, can: !reason, reason };
}
/** 强化 times 次（'max' = 强到花不起为止）→ { ok, from, to } */
export function enhance(s, eqId, times = 1) {
  const e = getEquip(s, eqId); if (!e) return { ok: false, reason: 'noEquip' };
  const from = e.lv; let n = times === 'max' ? Infinity : times, last = null;
  while (n-- > 0) { const c = enhanceCost(s, e); last = c; if (!c.can) break; spendGold(s, c.gold, 'enhance'); s.res.iron -= c.iron; e.lv += 1; }
  if (e.lv === from) return { ok: false, reason: last && last.reason };
  bus.emit('enhance', { id: eqId, from, to: e.lv }); return { ok: true, from, to: e.lv };
}
/** 洗炼：花洗炼石洗出一组新词条，放在 e.wash（右边），keepWash 决定留哪个 → { ok, old, neu } ；reason：noAffix（R 没词条）/ stone */
export function wash(s, eqId, rnd = Math.random) {
  const e = getEquip(s, eqId); if (!e) return { ok: false, reason: 'noEquip' };
  const cost = E().washCost[e.q]; if (!E().affixN[e.q]) return { ok: false, reason: 'noAffix' };
  if ((s.res.washStone || 0) < cost) return { ok: false, reason: 'stone' };
  s.res.washStone -= cost; e.wash = rollAffixes(e.q, rnd, (e.hero && (cfg.hero[e.hero]?.tag ? 'healer' : cfg.hero[e.hero]?.role)) || e.role); // 按穿着的人的职业偏（12-06：辅助 / 治疗的法师按老「治疗」偏）
  bus.emit('wash', { id: eqId }); return { ok: true, old: e.affixes, neu: e.wash };
}
/** 洗炼选一个：useNew = true 换成新的，false 留旧的 */
export function keepWash(s, eqId, useNew) { const e = getEquip(s, eqId); if (!e || !e.wash) return { ok: false, reason: 'noWash' }; if (useNew) e.affixes = e.wash; delete e.wash; return { ok: true, affixes: e.affixes }; }

/** 红装升阶（12-11）：传说+ 强化到 +60 + 红装材料 ×30 → 红装，强化等级保留、多 1 条词条 → { ok } ；reason：q / lv / mat */
export function redInfo(s, e) {
  const R = E().red; if (!e) return { can: false, reason: 'noEquip' };
  const reason = e.q !== R.fromQ ? 'q' : e.lv < R.minLv ? 'lv' : (s.res.redMat || 0) < R.mat ? 'mat' : null;
  return { can: !reason, reason, mat: R.mat, minLv: R.minLv };
}
export function redUp(s, eqId, rnd = Math.random) {
  const e = getEquip(s, eqId), v = redInfo(s, e); if (!v.can) return { ok: false, reason: v.reason };
  s.res.redMat -= v.mat; e.q = 'X';
  const role = (e.hero && cfg.hero[e.hero]?.role) || e.role, have = new Set(e.affixes.map((a) => a.stat)), pool = E().affixes.filter((a) => !have.has(a.stat));
  if (pool.length) { const a = pool[pickW(pool, role, rnd)], x = (a.min + rnd() * (a.max - a.min)) * E().affixQMul.X; e.affixes.push({ stat: a.stat, v: a.int ? Math.round(x) : r2(x) }); }
  bus.emit('redUp', { id: eqId }); return { ok: true };
}

// ---------- 徽章 ----------
export const badgeKind = (id) => BG().kinds.find((k) => k.id === id);
export function addBadges(s, n, rnd = Math.random, star = 1) {
  const out = [];
  for (let i = 0; i < n; i++) { const b = { id: s.badges.next++, kind: pick(rnd, BG().kinds).id, star, hero: null, slot: null }; s.badges.list.push(b); out.push(b); }
  if (out.length) bus.emit('badgeNew', { n: out.length });
  return out;
}
export const heroBadges = (s, heroId) => s.badges.list.filter((b) => b.hero === heroId);
/** 放进英雄的第 slot 格（0～3），原来那格的拿下来 */
export function badgeOn(s, badgeId, heroId, slot) {
  if (!badgeOpen(s)) return { ok: false, reason: 'locked' };
  const b = s.badges.list.find((x) => x.id === badgeId); if (!b) return { ok: false, reason: 'noBadge' };
  if (!s.heroes[heroId] || slot < 0 || slot >= BG().slots) return { ok: false, reason: 'bad' };
  for (const x of heroBadges(s, heroId)) if (x.slot === slot) { x.hero = null; x.slot = null; }
  b.hero = heroId; b.slot = slot; return { ok: true };
}
export function badgeOff(s, badgeId) { const b = s.badges.list.find((x) => x.id === badgeId); if (!b) return { ok: false }; b.hero = null; b.slot = null; return { ok: true }; }
/** 能合成的：[{ kind, star, n }]（同种同星、没穿着的 ≥ 3 个） */
export function mergeable(s) {
  const m = {};
  for (const b of s.badges.list) if (!b.hero && b.star < BG().maxStar) { const k = `${b.kind}|${b.star}`; m[k] = (m[k] || 0) + 1; }
  return Object.entries(m).filter(([, n]) => n >= BG().merge).map(([k, n]) => { const [kind, star] = k.split('|'); return { kind, star: +star, n }; });
}
/** 合成：3 个同种同星（没穿着的）→ 1 个 +1 星 */
export function mergeBadges(s, kind, star) {
  const pool = s.badges.list.filter((b) => !b.hero && b.kind === kind && b.star === star);
  if (star >= BG().maxStar) return { ok: false, reason: 'max' };
  if (pool.length < BG().merge) return { ok: false, reason: 'notEnough' };
  const used = new Set(pool.slice(0, BG().merge).map((b) => b.id));
  s.badges.list = s.badges.list.filter((b) => !used.has(b.id));
  const nb = { id: s.badges.next++, kind, star: star + 1, hero: null, slot: null }; s.badges.list.push(nb);
  bus.emit('badgeMerge', { kind, star: nb.star }); return { ok: true, badge: nb };
}
/** 一键合成（从低星往上合到合不动） */
export function mergeAll(s) { let n = 0, m; while ((m = mergeable(s)).length) { m.sort((a, b) => a.star - b.star); mergeBadges(s, m[0].kind, m[0].star); n++; } return n; }

// ---------- 加到英雄身上（herogrow.fightStats 调） ----------
/** { atk, hp, def, spd, crit（加的），atkPct, hpPct, defPct, healPct（乘的） } */
export function gearBonus(s, heroId) {
  const o = { atk: 0, hp: 0, def: 0, res: 0, spd: 0, crit: 0, aspd: 0, armorPen: 0, lifesteal: 0, atkPct: 0, hpPct: 0, defPct: 0, healPct: 0 };
  if (!s.gear) return o;
  for (const e of heroEquips(s, heroId)) {
    for (const [k, v] of Object.entries(equipMain(e))) o[k] = (o[k] || 0) + v;
    for (const a of e.affixes) o[a.stat] = (o[a.stat] || 0) + a.v;
  }
  for (const b of heroBadges(s, heroId)) { const k = badgeKind(b.kind); if (k) o[k.stat] += k.perStar * b.star; }
  return o;
}
