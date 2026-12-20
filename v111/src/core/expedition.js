// 远征（7-02，设计08 第二节）：12 级开，20 级 2 队。
// s.exped.slots[i] = { heroes: [id], hours, start, end, power, seed } 或 null
import { ally } from './allybonus.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { fightStats } from './herogrow.js';
import { power } from './heroes.js';
import { rng } from './battle.js';
import { isStationed } from './station.js';
import { giveRewards, onExped } from './wild.js';

const E = () => cfg.midgame.expedition;
export const expedOpen = (s) => hasFeature(s, 'expedition');
export const expedSlotCount = (s) => (!expedOpen(s) ? 0 : hasFeature(s, 'expedition2') ? 2 : 1);
export { onExped };
/** 队伍：[{ i, busy, heroes, hours, start, end, left(毫秒), done }]（slot 数按等级） */
export function expedView(s, t) {
  const out = [];
  for (let i = 0; i < expedSlotCount(s); i++) {
    const x = s.exped.slots[i];
    out.push(x ? { i, busy: true, ...x, left: Math.max(0, x.end - t), done: t >= x.end, preview: expedPreview(x.power, x.hours) } : { i, busy: false });
  }
  return out;
}
/** 能派的英雄：不在驻场、不在别的远征里（上阵的也能去，去了就不能打关） */
export const expedPool = (s) => Object.keys(s.heroes).filter((id) => !isStationed(s, id) && !onExped(s, id));
const hIdx = (hours) => E().hours.indexOf(hours);
const mult = (p) => Math.min(E().multMax, Math.max(E().multMin, Math.sqrt(p / E().powerRef)));
export const teamPowerOf = (s, ids) => ids.reduce((a, id) => a + power(fightStats(s, id)), 0);
/** 预计带回来多少（平均数，界面显示「约」） */
export function expedPreview(p, hours) {
  const k = mult(p) * hours * E().longBonus[hIdx(hours)], out = {};
  for (const [key, v] of Object.entries(E().perHour)) out[key] = Math.round(v * k * 10) / 10;
  return out;
}
/** 能不能派：{ can, reason, need(每人扣多少饱食), hungry:[] }；reason：locked / slot / busy / none / many / hours / hero / stationed / away / hungry */
export function canSend(s, slot, heroes, hours) {
  if (!expedOpen(s)) return { can: false, reason: 'locked' };
  if (slot < 0 || slot >= expedSlotCount(s)) return { can: false, reason: 'slot' };
  if (s.exped.slots[slot]) return { can: false, reason: 'busy' };
  if (!heroes.length) return { can: false, reason: 'none' };
  if (heroes.some((h) => Object.values(s.wfield?.teams || {}).some((x) => x.includes(h)))) return { can: false, reason: 'land' }; // 12-12 占着资源地的英雄不能远征
  if (heroes.length > E().maxHeroes || new Set(heroes).size !== heroes.length) return { can: false, reason: 'many' };
  const i = hIdx(hours); if (i < 0) return { can: false, reason: 'hours' };
  const need = E().food[i];
  for (const id of heroes) {
    if (!s.heroes[id]) return { can: false, reason: 'hero' };
    if (isStationed(s, id)) return { can: false, reason: 'stationed' };
    if (onExped(s, id)) return { can: false, reason: 'away' };
  }
  const hungry = heroes.filter((id) => s.heroes[id].food < need);
  if (hungry.length) return { can: false, reason: 'hungry', hungry, need };
  return { can: true, need };
}
/** 派出去 → { ok, end, preview } */
export function sendExped(s, slot, heroes, hours, t) {
  const c = canSend(s, slot, heroes, hours); if (!c.can) return { ok: false, ...c };
  for (const id of heroes) s.heroes[id].food -= c.need;
  const p = teamPowerOf(s, heroes);
  s.exped.slots[slot] = { heroes: heroes.slice(), hours, start: t, end: t + hours * 3600e3, power: p, seed: (t ^ (p * 2654435761)) >>> 0 };
  bus.emit('expedSend', { slot, heroes, hours });
  return { ok: true, end: s.exped.slots[slot].end, preview: expedPreview(p, hours) };
}
/** 回来了领 → { ok, reward } ；reason：empty / notYet */
export function claimExped(s, slot, t) {
  const x = s.exped.slots[slot]; if (!x) return { ok: false, reason: 'empty' };
  if (t < x.end) return { ok: false, reason: 'notYet', left: x.end - t };
  const r = rng(x.seed), pre = expedPreview(x.power, x.hours), reward = {};
  const am = 1 + ally(s, 'exped'); // 9-03 科技「远行」
  for (const [k, v0] of Object.entries(pre)) { const v = v0 * am, n = Math.floor(v) + (r() < v - Math.floor(v) ? 1 : 0); if (n > 0) reward[k] = n; }
  giveRewards(s, reward);
  s.exped.slots[slot] = null; bus.emit('expedBack', { slot, reward, heroes: x.heroes });
  return { ok: true, reward, heroes: x.heroes };
}
/** 有远征回来了没领（红点、浏览器通知用） */
export const expedReady = (s, t) => expedView(s, t).some((x) => x.busy && x.done);
/** 召回（提前回来，什么都不给，饱食不退） */
export function recallExped(s, slot) { const x = s.exped.slots[slot]; if (!x) return { ok: false, reason: 'empty' }; s.exped.slots[slot] = null; bus.emit('expedRecall', { slot }); return { ok: true }; }
