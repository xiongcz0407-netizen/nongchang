// 13-11 养成画面（开发2，设计12A 第七节；接口在 12-11 结果文档）：
//   tabGrowth  英雄详情「养成」页签：核芯格（合成 / 装 / 升级）+ 专武（激活 / 升级，5 / 10 级招牌变强）
//   drawRelics 藏品馆（4 套 × 6 格、星、套装进度、大师）
//   guardLines 守护兽 3 条（锁 1 条、洗、新旧对比）
import { cfg } from '../core/config.js';
import { game } from '../core/game.js';
import * as GR from '../core/growth.js';
import { featureLv } from '../core/level.js';
import { text, toast, C, card, bar, fmtNum, flyText, icon } from './kit.js';
import { sfx } from './sound.js';
import { drawArt, FACTION } from '../art/index.js';
import { relicArt } from '../art/newicons.js';
import { rr, fs, star, circle } from '../art/draw.js';

const S = () => game.state;
const STAT = { hpPct: '生命', atkPct: '攻击', defPct: '护甲', resPct: '抗性', skillPow: '技能强度', crit: '暴击', dodge: '闪避', aspd: '攻速', dmgDown: '减伤', dmgUp: '增伤', hit: '命中', lifesteal: '吸血' };
export const statText = (k, v) => `${STAT[k] || k} +${Math.round(v * 1000) / 10}%`;
const CORE_COL = { thunder: '#ffd23f', catch: '#3a8ef0', blade: '#c8d0e0', harvest: '#f0a818', gale: '#3fd8d0', wall: '#8a8ea0', spring: '#4fc84a', edge: '#ff4a3a' }; // 验收 13-11：雷蛰黄、渔获蓝、刃甲银、丰收金、疾风青、铁壁灰、回春绿、锋芒红
function coreGem(ctx, kind, x, y, sz, lv) {
  ctx.save(); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * sz / 2, y + Math.sin(a) * sz / 2); } ctx.closePath();
  const g = ctx.createRadialGradient(x - sz * 0.15, y - sz * 0.15, 2, x, y, sz / 2); const col = CORE_COL[kind] || '#9ae'; g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, col); g.addColorStop(0.8, col); g.addColorStop(1, 'rgba(20,20,50,.85)'); fs(ctx, g, '#1a1a3a', 2); ctx.restore();
  if (lv) text(ctx, String(lv), x + sz / 2 - 6, y + sz / 2 - 6, { size: 11, lw: 3 });
}
let corePick = false;
/** 英雄详情「养成」页签 */
export function tabGrowth(ctx, view, ui, a, h) {
  const s = S(), id = h.id;
  // —— 核芯 ——
  card(ctx, { x: a.x, y: a.y, w: a.w, h: 98 });
  text(ctx, '核芯', a.x + 10, a.y + 14, { size: 15, align: 'left', color: C.ink, stroke: null });
  if (!GR.coreOpen(s)) text(ctx, `${featureLv(cfg.growth.core.feature)} 级开`, a.x + a.w / 2, a.y + 60, { size: 14, color: C.inkSoft, stroke: null });
  else {
    const c = GR.heroCore(s, id), cx = a.x + 46, cy = a.y + 58;
    if (c) { coreGem(ctx, c.kind, cx, cy, 56, c.lv); const d = GR.coreDef(c.kind); text(ctx, `${d.name} ${c.lv} 级`, a.x + 84, a.y + 40, { size: 15, align: 'left', color: C.ink, stroke: null }); text(ctx, d.desc, a.x + 84, a.y + 62, { size: 12, align: 'left', color: C.inkSoft, stroke: null, maxW: a.w - 200 });
      const up = GR.coreUpInfo(s, c);
      if (up.reason !== 'max') ui.button(ctx, { id: 'coreUp', x: a.x + a.w - 104, y: a.y + 42, w: 96, h: 44, text: '升级', sub: `材料 ${up.mat}`, color: up.can ? 'blue' : 'gray', size: 15, onTap: () => { const r = GR.coreUp(s, c.id); if (!r.ok) { toast('核芯材料不够', { color: 'red', icon: 'item.coreMat' }); return; } sfx('levelup'); game.changed('coreUp'); } });
      else text(ctx, '满级', a.x + a.w - 56, a.y + 74, { size: 14, color: '#2f9a22', stroke: null }); }
    else { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.setLineDash([5, 4]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); text(ctx, '空', cx, cy, { size: 13, color: C.inkSoft, stroke: null }); }
    drawArt(ctx, 'item.coreMat', a.x + a.w - 90, a.y + 16, 20); text(ctx, fmtNum(s.res.coreMat || 0), a.x + a.w - 78, a.y + 17, { size: 13, align: 'left', color: C.ink, stroke: null });
    ui.hit('coreSlot', { x: cx - 30, y: cy - 30, w: 60, h: 60 }, () => { corePick = true; game.changed('ui'); });
  }
  // —— 专武 ——
  const sw = GR.swInfo(s, id), sy = a.y + 104, ch = a.h - 104;
  card(ctx, { x: a.x, y: sy, w: a.w, h: ch, color: sw.has ? undefined : '#e6e2ee' });
  text(ctx, '专武', a.x + 10, sy + 14, { size: 15, align: 'left', color: C.ink, stroke: null });
  if (!sw.has) { text(ctx, '传说+ / 超凡英雄才有', a.x + a.w / 2, sy + 60, { size: 13, color: C.inkSoft, stroke: null }); return; }
  drawArt(ctx, 'icon.sw', a.x + 40, sy + 44, 44, { alpha: sw.lv ? 1 : 0.4 });
  text(ctx, sw.lv ? `${sw.lv} 级` : '没激活', a.x + 76, sy + 34, { size: 16, align: 'left', color: C.ink, stroke: null });
  text(ctx, `生命 / 攻击 +${Math.round((sw.lv || 0) * (cfg.growth.sw.statPerLv) * 100)}%`, a.x + 76, sy + 54, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
  // 5 / 10 级招牌变强：一条进度 10 格，5、10 两格是星
  const px = a.x + 12, pw = a.w - 24, py = sy + 80;
  for (let i = 1; i <= 10; i++) { const x = px + (i - 0.5) * pw / 10, on = i <= (sw.lv || 0); if (i % 5) { circle(ctx, x, py, 5); fs(ctx, on ? '#ffb81a' : '#d8d0e8'); } else { star(ctx, x, py, 10, 4.2); fs(ctx, on ? '#ff8a1a' : '#d8d0e8', on ? '#7a3a06' : '#a898c8', 1.5); text(ctx, i === 5 ? '招牌×1.25' : '招牌×1.5', x, py + 18, { size: 10, color: on ? '#c05a08' : C.inkSoft, stroke: null }); } }
  if (sw.reason === 'max') { text(ctx, '满级', a.x + a.w / 2, sy + ch - 26, { size: 15, color: '#2f9a22', stroke: null }); return; }
  const why = { locked: `${featureLv(cfg.growth.sw.feature)} 级开`, star: `${cfg.growth.sw.minStar} 星开`, mat: '专武材料不够', shard: '碎片不够' }[sw.reason];
  const by = sy + ch - 50;
  drawArt(ctx, 'icon.sw', a.x + 18, by + 22, 20); text(ctx, `${s.res.swMat || 0}/${sw.mat ?? '-'}`, a.x + 32, by + 23, { size: 13, align: 'left', color: (s.res.swMat || 0) >= (sw.mat || 0) ? C.ink : C.red, stroke: null });
  if (sw.shard) { drawArt(ctx, 'item.soul', a.x + 98, by + 22, 20); text(ctx, `${h.rec.soul || 0}/${sw.shard}`, a.x + 112, by + 23, { size: 13, align: 'left', color: (h.rec.soul || 0) >= sw.shard ? C.ink : C.red, stroke: null }); }
  ui.button(ctx, { id: 'swUp', x: a.x + a.w - 120, y: by, w: 112, h: 46, text: sw.lv ? '升级' : '激活', color: sw.can ? 'yellow' : 'gray', size: 17, onTap: () => { const r = GR.swUp(s, id); if (!r.ok) { toast(why || '还不行', { color: 'red' }); return; } sfx('forge'); flyText(r.lv === 1 ? '专武激活！' : `专武 ${r.lv} 级`, view.w / 2, view.h * 0.3, { color: '#ffe25a', size: 26 }); game.changed('swUp'); } });
  if (!sw.can && why) text(ctx, why, a.x + a.w - 64, by - 10, { size: 11, color: C.red, stroke: null });
}
/** 选核芯弹窗（页签外面画） */
export function drawCorePick(ctx, view, ui, heroId, popBox) {
  if (!corePick) return false;
  const s = S(), close = () => { corePick = false; game.changed('ui'); };
  const inner = popBox(ctx, view, ui, '核芯', 440, close), list = (s.cores?.list || []).slice().sort((p, q) => (p.hero === heroId ? -1 : 0) - (q.hero === heroId ? -1 : 0) || q.lv - p.lv);
  const sz = 64, cols = Math.floor((inner.w + 8) / (sz + 8));
  list.slice(0, cols * 3).forEach((c, i) => { const x = inner.x + (i % cols) * (sz + 8), y = inner.y + Math.floor(i / cols) * (sz + 30), d = GR.coreDef(c.kind);
    coreGem(ctx, c.kind, x + sz / 2, y + sz / 2, sz - 6, c.lv); text(ctx, d.name, x + sz / 2, y + sz + 10, { size: 11, color: C.ink, stroke: null, maxW: sz + 6 }); if (c.hero) { ctx.save(); rr(ctx, x - 2, y - 4, sz * 0.62, 15, 7); fs(ctx, c.hero === heroId ? '#3fbf2e' : '#e8413b', '#fff', 1); ctx.restore(); text(ctx, c.hero === heroId ? '装着' : (cfg.hero[c.hero]?.name || '').slice(0, 3), x - 2 + sz * 0.31, y + 3.5, { size: 9, lw: 2, maxW: sz * 0.6 }); }
    ui.hit('core_' + c.id, { x, y, w: sz, h: sz }, () => { if (c.hero === heroId) GR.coreOff(s, c.id); else GR.coreOn(s, c.id, heroId); sfx('pop', 6); close(); }); });
  if (!list.length) text(ctx, '还没有核芯', inner.x + inner.w / 2, inner.y + 50, { size: 15, color: C.inkSoft, stroke: null });
  const syn = cfg.growth.core.synth, by = inner.y + inner.h - 50;
  ui.button(ctx, { id: 'coreSynth', x: inner.x, y: by, w: inner.w, h: 46, text: '合成一个', sub: `核芯材料 ${s.res.coreMat || 0}/${syn.random}`, icon: 'item.coreMat', color: (s.res.coreMat || 0) >= syn.random ? 'green' : 'gray', size: 16, onTap: () => { const r = GR.synthCore(s, 'random'); if (!r.ok) { toast('核芯材料不够', { color: 'red', icon: 'item.coreMat' }); return; } sfx('forge'); toast(`${GR.coreDef(r.core.kind).name}！`, { icon: 'item.coreMat' }); game.changed('core'); } });
  return true;
}

// ——— 藏品馆 ———
export function drawRelics(ctx, view, ui, box, ta) {
  const s = S(), v = GR.relicView(s), x = box.x, w = box.w;
  // 大师：总星数
  text(ctx, `总星 ${v.stars}`, x + 6, box.y + 12, { size: 15, align: 'left', color: C.ink, stroke: null });
  text(ctx, v.master.next ? `大师 ${v.master.level} 级 · 下一级 ${v.master.next} 星` : `大师 ${v.master.level} 级`, x + w - 6, box.y + 12, { size: 13, align: 'right', color: '#7a3ad8', stroke: null });
  const rowH = (box.h - 30) / 4, sz = Math.min(46, (w - 16) / 6 - 8);
  v.sets.forEach((st, r) => {
    const y = box.y + 26 + r * rowH; card(ctx, { x, y, w, h: rowH - 6 });
    text(ctx, `${st.name} ${st.n}/6`, x + 10, y + 13, { size: 14, align: 'left', color: C.ink, stroke: null });
    const SB = cfg.growth.relic.setBonus, bw = (w - 16) / SB.length; // 套装加成一排小牌：2 / 4 / 6 件，够了变绿
    SB.forEach(([k, b], i) => { const on = st.n >= k, bx = x + 8 + i * bw, byy = y + rowH - 26; ctx.save(); rr(ctx, bx + 2, byy, bw - 4, 18, 9); fs(ctx, on ? '#e6f6dc' : '#f0ecf6', on ? '#3fbf2e' : '#d8d0e8', 1); ctx.restore(); text(ctx, `${k}件 ${Object.entries(b).map(([kk, vv]) => statText(kk, vv)).join(' ')}`, bx + bw / 2, byy + 9, { size: 10, color: on ? '#2f9a22' : C.inkSoft, stroke: null, maxW: bw - 8 }); });
    v.list.filter((it) => it.set === st.id).forEach((it, i) => {
      const cx = x + 8 + i * ((w - 16) / 6) + ((w - 16) / 6 - sz) / 2, cy = y + 26;
      ctx.save(); rr(ctx, cx, cy, sz, sz, 8); fs(ctx, it.have ? '#fff4d8' : '#e6e2ee', it.have ? '#c8a050' : '#c8c0d8', 1.5); ctx.restore();
      ctx.save(); if (!it.have) ctx.globalAlpha = 0.25; drawArt(ctx, relicArt(it.id), cx + sz / 2, cy + sz / 2, sz * 0.9); ctx.restore();
      for (let k = 0; k < it.star; k++) { star(ctx, cx + 6 + k * 8, cy + sz + 6, 3.6, 1.6); fs(ctx, '#ffb81a', '#7a3a06', 0.6); }
      const can = it.have && it.need != null && it.dup >= it.need;
      if (it.have && it.dup) text(ctx, `+${it.dup}`, cx + sz - 4, cy + 8, { size: 10, align: 'right', color: can ? '#2f9a22' : C.ink, lw: 2 });
      if (can) { circle(ctx, cx + sz - 2, cy + 2, 5); fs(ctx, '#e8413b', '#fff', 1.2); }
      ui.hit('relic_' + it.id, { x: cx, y: cy, w: sz, h: sz }, () => { if (!it.have) { toast(`${it.name}：拾荒车 / 活动里找`, { icon: relicArt(it.id) }); return; } const r = GR.relicStarUp(s, it.id); if (r.ok) { sfx('star'); flyText(`${it.name} ${r.star} 星`, view.w / 2, view.h * 0.4, { icon: relicArt(it.id), color: '#ffe25a', size: 20 }); game.changed('relic'); } else toast(r.reason === 'max' ? '满星了' : `还要 ${it.need - it.dup} 件`, { color: 'red', icon: relicArt(it.id) }); });
    });
  });
}

// ——— 守护兽 3 条 ———
let gLock = null;
const LK = (x) => (x.kind === 'faction' ? FACTION[x.key]?.name || x.key : x.kind === 'role' ? cfg.battle.roleName?.[x.key] || x.key : '全体');
/** 守护兽弹窗里画 3 条 + 洗；a = 区域，id = 守护兽 → 用掉的高度 */
export function guardLines(ctx, view, ui, a, id) {
  const s = S(); GR.ensureLines(s); const g = s.guards?.[id]; if (!g) return 0;
  const GLc = cfg.growth.guardLines, hasNew = !!g.linesNew;
  text(ctx, '全体英雄加成', a.x + 4, a.y + 10, { size: 14, align: 'left', color: C.ink, stroke: null });
  const row = (list, y0, col, lockable) => list.forEach((x, i) => { const y = y0 + i * 26;
    if (lockable) { const on = gLock === i; ctx.save(); rr(ctx, a.x + 2, y - 9, 18, 18, 4); fs(ctx, on ? '#ffd23f' : '#fff', '#8a7aa8', 1.5); ctx.restore(); if (on) text(ctx, '锁', a.x + 11, y + 1, { size: 10, color: '#7a3a06', stroke: null }); ui.hit('glock' + i, { x: a.x, y: y - 12, w: 24, h: 24 }, () => { gLock = gLock === i ? null : i; game.changed('ui'); }); }
    text(ctx, `${LK(x)}`, a.x + (lockable ? 28 : 6), y + 1, { size: 13, align: 'left', color: C.inkSoft, stroke: null }); text(ctx, statText(x.stat, x.v), a.x + (hasNew ? a.w / 2 - 8 : a.w - 6), y + 1, { size: 13, align: 'right', color: col, stroke: null }); });
  row(g.lines, a.y + 34, C.ink, !hasNew);
  if (hasNew) { g.linesNew.forEach((x, i) => text(ctx, statText(x.stat, x.v), a.x + a.w - 6, a.y + 35 + i * 26, { size: 13, align: 'right', color: '#7a3ac8', stroke: null })); text(ctx, '→', a.x + a.w / 2 + 14, a.y + 60, { size: 16, color: '#7a3ac8', stroke: null });
    const by = a.y + 112, hw = a.w / 2 - 6;
    ui.button(ctx, { id: 'glKeep', x: a.x, y: by, w: hw, h: 40, text: '保留', color: 'yellow', size: 16, onTap: () => { GR.keepLines(s, id, false); game.changed('guardLines'); } });
    ui.button(ctx, { id: 'glNew', x: a.x + hw + 12, y: by, w: hw, h: 40, text: '换上', color: 'green', size: 16, onTap: () => { GR.keepLines(s, id, true); sfx('levelup'); game.changed('guardLines'); } });
    return 156; }
  const cost = g.freeWash ? 0 : GLc.washCost * (gLock != null ? GLc.lockMul : 1);
  ui.button(ctx, { id: 'glWash', x: a.x + a.w - 150, y: a.y + 112, w: 150, h: 40, text: cost ? `洗炼 · ${cost}` : '洗炼 · 免费', icon: 'item.washStone', color: (s.res.washStone || 0) >= cost ? 'green' : 'gray', size: 15, onTap: () => { const r = GR.washLines(s, id, gLock); if (!r.ok) { toast('洗炼石不够', { color: 'red', icon: 'item.washStone' }); return; } sfx('pop', 9); game.changed('guardLines'); } });
  return 156;
}
