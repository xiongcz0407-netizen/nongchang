// 助战（5-04，设计07 第六节）：15 级开。纯算。
//   - 自己在英雄详情里设「我的助战英雄」→ 存档上传时放进 users 文件的 pub.assist（好友不用读我的整个存档）
//   - 推关时布阵多一排「助战」：好友（pub.assist）/ 邻居（最强的那个）各一个可选，一场只能上 1 个，每天 3 次
//   - 借了谁的，往他信箱写一条 { type: 'assist', heroId } → 他结算时拿 10 友情点（visit.js settleInbox）
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { heroStats } from './heroes.js';
import { fightStats } from './herogrow.js';
import { neighborCard, neighborAssist } from './neighbors.js';

const A = () => cfg.social.assist;
export const assistOpen = (s) => s.lv >= A().openLv;
export const assistLv = () => A().openLv;

/** 设我的助战英雄（null = 不设）→ { ok } */
export function setAssistHero(s, id) {
  if (id && !s.heroes[id]) return { ok: false, reason: 'noHero' };
  s.assistHero = id || null; bus.emit('assistHero', { hero: s.assistHero }); return { ok: true };
}
/** pub.assist：好友那边借我英雄要的东西（我这边的属性，已经算好） */
export function assistSnap(s) {
  const id = s.assistHero, h = id && s.heroes[id]; if (!h) return null;
  return { hero: id, lv: h.lv, star: h.star, skills: h.skills.slice(), stats: fightStats(s, id) };
}
/** 今天还能借几次 */
export const assistLeft = (s, t) => (s.assistUsed.day === dayNo(t) ? A().perDay - s.assistUsed.n : A().perDay);

/** 布阵「助战」排能选的：好友（rows = social.friendRows 的结果，读 pub.assist）+ 邻居 → [{ from, name, ai, hero, lv, star, skills, stats }]，强的排前面 */
export function assistOptions(s, rows, t) {
  const out = [];
  for (const r of rows || []) { const a = r.pub && r.pub.assist; if (a && cfg.hero[a.hero]) out.push({ from: r.uk, name: r.name, ai: false, ...a }); }
  for (const nb of s.neighbors) {
    const a = neighborAssist(s, nb, t); if (!a) continue;
    out.push({ from: nb.id, name: neighborCard(s, nb).name, ai: true, hero: a.hero, lv: a.rec.lv, star: a.rec.star, skills: a.rec.skills, stats: heroStats(a.hero, a.rec) });
  }
  const pw = (o) => o.stats.hp / 10 + o.stats.atk * 2 + o.stats.def;
  return out.sort((a, b) => pw(b) - pw(a));
}
/** 能不能带这个助战：{ can, reason }；reason：locked / count（今天 3 次用完）/ cell（格子不能放或被占） */
export function canAssist(s, opt, cell, t) {
  if (!assistOpen(s)) return { can: false, reason: 'locked' };
  if (assistLeft(s, t) <= 0) return { can: false, reason: 'count' };
  const ok = cfg.battle.grid.cells.some((c) => c[0] === cell[0] && c[1] === cell[1]);
  if (!ok || s.team.some((m) => m.cell[0] === cell[0] && m.cell[1] === cell[1])) return { can: false, reason: 'cell' };
  if (!opt || !cfg.hero[opt.hero] || !opt.stats) return { can: false, reason: 'bad' };
  return { can: true };
}
/** 助战 → 战斗单位（和 battle.teamUnits 一样的样子；key 前面加 assist:，跟自己的同名英雄分开） */
export function assistUnit(opt, cell) {
  const d = cfg.hero[opt.hero];
  const skills = d.skills.map((id, i) => ({ id, lv: (opt.skills && opt.skills[i]) || 1, open: (opt.star || 0) >= cfg.battle.skillUnlockStar[i] }));
  return { key: `assist:${opt.hero}`, name: d.name, role: d.role, tag: d.tag, q: d.q, art: d.art, stats: { ...opt.stats }, cell, skills, assist: true, from: opt.from, fromName: opt.name };
}
/** 用掉一次（打完调；不管输赢） */
export function useAssist(s, opt, t) { const d = dayNo(t); if (s.assistUsed.day !== d) { s.assistUsed.day = d; s.assistUsed.n = 0; } s.assistUsed.n += 1; bus.emit('assistUsed', { from: opt.from, hero: opt.hero }); }
