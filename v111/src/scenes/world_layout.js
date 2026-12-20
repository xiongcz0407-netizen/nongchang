// 世界地图布局（开发2，10-01）：城、老家、相邻都从开发1 的 cfg.world（9-01，坐标 0～100）来，这里只管换成地图坐标（390 × 680）。
import { cfg } from '../core/config.js';
export const MAP_W = 390, MAP_H = 680;
/** 0～100 → 地图坐标（竖着拉长，四周留海） */
export const toMap = (x, y) => [25 + x * 3.4, 40 + y * 6];
export const homes = () => Object.fromEntries(Object.entries(cfg.world?.homes || {}).map(([id, p]) => [id, toMap(p.x, p.y)]));
export const cities = () => (cfg.world?.cities || []).map((c) => ({ ...c, mx: toMap(c.x, c.y)[0], my: toMap(c.x, c.y)[1] }));
export const center = () => { const c = cities().find((x) => x.kind === 'castle'); return c ? [c.mx, c.my] : [195, 340]; };
/** 路：每座城的 adj（`home:<联盟>` 或城 id），去重 */
export function roads() {
  const out = [], seen = new Set();
  for (const c of cfg.world?.cities || []) for (const a of c.adj) { const k = [c.id, a].sort().join('|'); if (!seen.has(k)) { seen.add(k); out.push([c.id, a]); } }
  return out;
}
export function posOf(id) {
  if (id.startsWith('home:')) return homes()[id.slice(5)] || null;
  const c = cities().find((x) => x.id === id); return c ? [c.mx, c.my] : null;
}
/** 加成文字（cfg.world.cityBonus：村 yieldPct、镇 expPct、城 allPct） */
export const KIND = { village: '村', town: '镇', castle: '城' };
export function bonusText(kind) {
  const b = cfg.world?.cityBonus?.[kind] || {}, pct = (v) => `+${Math.round(v * 100)}%`;
  if (b.yieldPct) return `作物产量 ${pct(b.yieldPct)}`; if (b.expPct) return `经验 ${pct(b.expPct)}`; if (b.allPct) return `全部 ${pct(b.allPct)}`; return '';
}
