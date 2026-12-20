// 英雄驻场 + 农技（3-05，设计06 第五节）：s.station = { plot:[heroId|null…], kitchen:[…], store:[…], orders:[…] }
// 驻场的英雄不能上阵。农技在农场逻辑里用 stationBonus(s, bld, type) 取。
import { cfg } from './config.js';
import { bus } from './events.js';

const ST = () => cfg.battle.station;
export const BLDS = ['plot', 'kitchen', 'store', 'orders'];
export const stationOpen = (s) => s.lv >= ST().lv;
/** 这栋建筑几个驻场位 */
export function stationSlots(s, bld) { if (!stationOpen(s)) return 0; return s.lv >= 10 && ST().slotsAt10[bld] ? ST().slotsAt10[bld] : ST().slots[bld]; }
const list = (s, bld) => { s.station = s.station || {}; s.station[bld] = s.station[bld] || []; return s.station[bld]; };
/** 英雄驻在哪：{ bld, slot } 或 null */
export function stationOf(s, heroId) {
  for (const b of BLDS) { const i = (s.station?.[b] || []).indexOf(heroId); if (i >= 0) return { bld: b, slot: i }; }
  return null;
}
export const isStationed = (s, heroId) => !!stationOf(s, heroId);
/** 放英雄进驻场位（heroId = null 是撤下）。原来在别处驻场的先撤；在阵容里的从阵容拿掉 */
export function setStation(s, bld, slot, heroId) {
  if (!BLDS.includes(bld) || slot < 0 || slot >= stationSlots(s, bld)) return { ok: false, reason: 'locked' };
  if (heroId && !s.heroes[heroId]) return { ok: false, reason: 'noHero' };
  if (heroId) { const old = stationOf(s, heroId); if (old) list(s, old.bld)[old.slot] = null; }
  list(s, bld)[slot] = heroId || null;
  if (heroId && Array.isArray(s.team)) s.team = s.team.filter((m) => m.hero !== heroId);
  bus.emit('station', { bld, slot, hero: heroId || null });
  return { ok: true };
}
/** 这栋建筑上某种农技加起来多少（type 见 heroes.json farm.type）；N / R 的 efficiency 也算进对应的类型 */
export function stationBonus(s, bld, type) {
  let v = 0;
  for (const id of (s.station?.[bld] || []).slice(0, stationSlots(s, bld))) {
    if (!id) continue; const f = cfg.hero[id].farm;
    if (f.bld === bld && f.type === type) v += f.value;
    if (f.type === 'efficiency' && EFF[bld] === type) v += EFF_SIGN[type] * f.value;
  }
  return v;
}
/** N / R 的效率在每栋建筑算成哪种农技 */
const EFF = { plot: 'growAll', kitchen: 'cookTime', store: 'sellBonus', orders: 'orderExp' };
const EFF_SIGN = { growAll: -1, cookTime: -1, sellBonus: 1, orderExp: 1 };
/** 驻场英雄的某个农技参数（growAfterWater 的秒数等） */
export function stationParam(s, bld, type, key) {
  for (const id of s.station?.[bld] || []) { const f = id && cfg.hero[id].farm; if (f && f.bld === bld && f.type === type && f[key] != null) return f[key]; }
  return null;
}
