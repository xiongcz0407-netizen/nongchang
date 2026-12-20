// 英雄详情「装备」页签（开发2，8-03，设计08 第三、九节）：3 个装备格（武器 / 护具 / 饰品）+ 4 个徽章格（20 级）。
// 装备格：品质底 + 图标 + 左上「+强化」；空的虚线 + 格名。点有装备的 → 详情弹窗（主属性、词条、强化 +1 / 满、洗炼、脱下）；
// 点空的 → 背包里这一格的装备列表（好的排前）选一件穿上。下面蓝「一键穿戴」、黄「开箱 N」（有装备箱时）。
// 洗炼：左边当前词条、右边新的，「保留」/「换上」（照疯狂水世界）。徽章格：点了选徽章 / 卸下；有能合的「一键合成」。
// 逻辑只调开发1 的 core/gear.js。
import { requestDraw } from '../core/scenes.js';
import { game } from '../core/game.js';
import { cfg } from '../core/config.js';
import * as GR from '../core/gear.js';
import { text, toast, C, card, fmtNum, flyText, dim, pill } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, QUALITY, EQUIP_ART, qLabel } from '../art/index.js';
import { rr, fs, star } from '../art/draw.js';

const S = () => game.state;
const E = () => cfg.gear.equip, BG = () => cfg.gear.badge;
let pop = null; // { kind: 'eq', id } | { kind: 'pick', slot } | { kind: 'wash', id } | { kind: 'badge', slot }
export const gearPopOpen = () => !!pop;
export function closeGearPop() { pop = null; }
const STAT = { atk: '攻击', hp: '生命', def: '护甲', res: '抗性', crit: '暴击', spd: '速度', aspd: '攻速', armorPen: '护甲穿透', resPen: '抗性穿透', lifesteal: '吸血', atkPct: '攻击', hpPct: '生命', defPct: '护甲', healPct: '治疗' }; // 12-11 新属性
const fmtStat = (k, v) => (['crit', 'aspd', 'lifesteal'].includes(k) || k.endsWith('Pct') ? `+${Math.round(v * 1000) / 10}%` : `+${fmtNum(v)}`);
/** 装备品质字：史诗 / 传说 / 传说+ / 红装（gear.json qName） */
const gq = (q) => E().qName?.[q] || qLabel(q);
const artOf = (e) => EQUIP_ART[e.name] || 'item.equip';

function eqTile(ctx, e, x, y, sz, label) {
  if (!e) { ctx.save(); rr(ctx, x, y, sz, sz, 10); ctx.setLineDash([5, 4]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); text(ctx, label, x + sz / 2, y + sz / 2, { size: 13, color: C.inkSoft, stroke: null }); return; }
  const Q = QUALITY[e.q];
  ctx.save(); rr(ctx, x, y, sz, sz, 10); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g, Q.dark, 2); ctx.restore();
  drawArt(ctx, artOf(e), x + sz / 2, y + sz / 2 + 2, sz * 0.72);
  if (e.lv > 1) text(ctx, `+${e.lv - 1}`, x + 5, y + 11, { size: 12, align: 'left', lw: 3 });
  if (e.affixes.length) for (let i = 0; i < e.affixes.length; i++) { star(ctx, x + sz - 8 - i * 10, y + 9, 4.5, 2); fs(ctx, '#fff8a0', '#7a3a06', 1); }
}

/** 页签内容：a = 区域 */
export function tabGear(ctx, view, ui, a, h) {
  const s = S(), id = h.id;
  if (!GR.equipOpen(s)) { text(ctx, `${cfg.levels?.features?.equip ?? 12} 级开装备`, a.x + a.w / 2, a.y + 60, { size: 16, color: C.inkSoft, stroke: null }); return; }
  const mine = GR.heroEquips(s, id), sz = 76, gap = (a.w - sz * 3) / 2;
  E().slots.forEach((slot, i) => {
    const e = mine.find((q) => q.slot === slot), x = a.x + i * (sz + gap), y = a.y + 4;
    eqTile(ctx, e, x, y, sz, E().slotName[slot]);
    text(ctx, E().slotName[slot], x + sz / 2, y + sz + 10, { size: 11, color: C.inkSoft, stroke: null });
    ui.hit('eq_' + slot, { x, y, w: sz, h: sz }, () => { pop = e ? { kind: 'eq', id: e.id } : { kind: 'pick', slot }; requestDraw(); });
  });
  // 徽章
  let by = a.y + sz + 24;
  if (GR.badgeOpen(s)) {
    const bs = GR.heroBadges(s, id), bsz = 48, bgap = (a.w - bsz * 4) / 3;
    for (let i = 0; i < BG().slots; i++) {
      const b = bs.find((q) => q.slot === i), x = a.x + i * (bsz + bgap);
      if (b) { drawArt(ctx, `badge.${b.kind}`, x + bsz / 2, by + bsz / 2, bsz); for (let k = 0; k < b.star; k++) { star(ctx, x + bsz / 2 - (b.star - 1) * 4 + k * 8, by + bsz + 4, 4, 1.8); fs(ctx, '#ffb81a', '#7a3a06', 0.8); } }
      else { ctx.save(); ctx.beginPath(); ctx.arc(x + bsz / 2, by + bsz / 2, bsz / 2 - 2, 0, Math.PI * 2); ctx.setLineDash([4, 3]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); text(ctx, '徽章', x + bsz / 2, by + bsz / 2, { size: 11, color: C.inkSoft, stroke: null }); }
      ui.hit('bd_' + i, { x, y: by, w: bsz, h: bsz }, () => { pop = { kind: 'badge', slot: i }; requestDraw(); });
    }
    by += bsz + 14;
  }
  // 按钮
  const bb = a.y + a.h - 46, boxes = s.res.equipBox || 0;
  ui.button(ctx, { id: 'autoEquip', x: a.x, y: bb, w: boxes ? a.w / 2 - 6 : a.w, h: 44, text: '一键穿戴', color: 'blue', size: 17, onTap: () => { GR.autoEquip(s, id); sfx('pop', 6); game.changed('equip'); } });
  if (boxes) ui.button(ctx, { id: 'openBoxes', x: a.x + a.w / 2 + 6, y: bb, w: a.w / 2 - 6, h: 44, text: `开箱 ${boxes}`, icon: 'item.equip', color: 'yellow', size: 16, onTap: () => {
    const r = GR.openEquipBoxes(s); if (!r.ok) return;
    sfx('chest_open'); setTimeout(() => sfx('popout'), 450); r.items.slice(0, 6).forEach((e, i) => flyText(`${gq(e.q)} ${e.name}`, view.w / 2, view.h * 0.45 - i * 28, { icon: artOf(e), delay: i * 120, size: 18, color: QUALITY[e.q].light }));
    game.changed('equip');
  } });
}

/** 13-11：养成页签的弹窗也用这个框（onClose 可换） */
export function popBoxExt(ctx, view, ui, title, h, onClose) { dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, onClose); const w = view.w - 30, x = 15, y = Math.max(view.safe.top + 70, (view.h - h) / 2 - 20); return ui.panel(ctx, { x, y, w, h, title, onClose }); }
function popBox(ctx, view, ui, title, h) {
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { pop = null; requestDraw(); });
  const w = view.w - 30, x = 15, y = Math.max(view.safe.top + 70, (view.h - h) / 2 - 20);
  return ui.panel(ctx, { x, y, w, h, title, onClose: () => { pop = null; requestDraw(); } });
}
function affixLines(ctx, list, x, y, w, col = C.ink) {
  if (!list.length) { text(ctx, '没有词条', x, y + 10, { size: 13, align: 'left', color: C.inkSoft, stroke: null }); return; }
  list.forEach((af, i) => { text(ctx, STAT[af.stat] || af.stat, x, y + 10 + i * 24, { size: 14, align: 'left', color: C.inkSoft, stroke: null }); text(ctx, fmtStat(af.stat, af.v), x + w, y + 10 + i * 24, { size: 15, align: 'right', color: col, stroke: null }); });
}

/** 弹窗（页签外面、最上层） */
export function drawGearPop(ctx, view, ui, heroId) {
  if (!pop) return;
  const s = S();
  if (pop.kind === 'eq') {
    const e = GR.getEquip(s, pop.id); if (!e) { pop = null; return; }
    const inner = popBox(ctx, view, ui, `${gq(e.q)} ${e.name}`, e.q === E().red.fromQ || e.q === 'X' ? 460 : 400);
    eqTile(ctx, e, inner.x, inner.y, 80, '');
    text(ctx, `强化 ${e.lv} / ${E().maxLv}`, inner.x + 96, inner.y + 12, { size: 15, align: 'left', color: C.ink, stroke: null });
    Object.entries(GR.equipMain(e)).forEach(([k, v], i) => { text(ctx, STAT[k], inner.x + 96, inner.y + 40 + i * 22, { size: 14, align: 'left', color: C.inkSoft, stroke: null }); text(ctx, fmtStat(k, v), inner.x + inner.w, inner.y + 40 + i * 22, { size: 15, align: 'right', color: C.ink, stroke: null }); });
    card(ctx, { x: inner.x, y: inner.y + 96, w: inner.w, h: 74 });
    affixLines(ctx, e.affixes, inner.x + 10, inner.y + 102, inner.w - 20, '#7a3ac8');
    // 强化
    const c = GR.enhanceCost(s, e), ey = inner.y + 184;
    if (c.reason !== 'max') {
      drawArt(ctx, 'icon.coin', inner.x + 12, ey + 12, 20); text(ctx, fmtNum(c.gold), inner.x + 26, ey + 13, { size: 13, align: 'left', color: s.gold >= c.gold ? C.ink : C.red, stroke: null });
      drawArt(ctx, 'item.iron', inner.x + 12, ey + 36, 20); text(ctx, `${s.res.iron || 0}/${c.iron}`, inner.x + 26, ey + 37, { size: 13, align: 'left', color: (s.res.iron || 0) >= c.iron ? C.ink : C.red, stroke: null });
      const up = (n) => () => { const r = GR.enhance(s, e.id, n); if (!r.ok) { toast(r.reason === 'iron' ? '铁矿不够' : '金币不够', { color: 'red', icon: r.reason === 'iron' ? 'item.iron' : 'coin' }); return; } sfx('levelup'); flyText(`+${r.to - r.from}`, view.w / 2, inner.y + 40, { color: '#ffe25a', size: 24 }); game.changed('enhance'); };
      ui.button(ctx, { id: 'enhMax', x: inner.x + inner.w - 212, y: ey, w: 100, h: 46, text: '强化满', color: c.can ? 'yellow' : 'gray', size: 16, onTap: up('max') });
      ui.button(ctx, { id: 'enh1', x: inner.x + inner.w - 104, y: ey, w: 104, h: 46, text: '强化', color: c.can ? 'blue' : 'gray', size: 18, onTap: up(1) });
    } else text(ctx, '强化满了', inner.x + inner.w / 2, ey + 22, { size: 16, color: '#2f9a22', stroke: null });
    // 13-11 红装升阶：传说+ 强化到 60 级 + 红装材料
    const rv = GR.redInfo(s, e);
    if (e.q === E().red.fromQ) { const ry = ey + 56; card(ctx, { x: inner.x, y: ry, w: inner.w, h: 50, color: '#fff0ec' }); text(ctx, '升红装', inner.x + 12, ry + 16, { size: 15, align: 'left', color: '#c0301a', stroke: null });
      text(ctx, `强化 ${e.lv}/${rv.minLv}`, inner.x + 12, ry + 36, { size: 12, align: 'left', color: e.lv >= rv.minLv ? C.ink : C.red, stroke: null }); drawArt(ctx, 'item.redMat', inner.x + 118, ry + 36, 18); text(ctx, `${s.res.redMat || 0}/${rv.mat}`, inner.x + 130, ry + 37, { size: 12, align: 'left', color: (s.res.redMat || 0) >= rv.mat ? C.ink : C.red, stroke: null });
      ui.button(ctx, { id: 'redUp', x: inner.x + inner.w - 108, y: ry + 6, w: 100, h: 38, text: '升阶', color: rv.can ? 'red' : 'gray', size: 16, onTap: () => { const r = GR.redUp(s, e.id); if (!r.ok) { toast(r.reason === 'lv' ? `强化到 ${rv.minLv} 级` : '红装材料不够', { color: 'red' }); return; } sfx('forge'); flyText('红装！', view.w / 2, inner.y + 40, { color: '#ff6a4a', size: 30 }); game.changed('redUp'); } }); }
    else if (e.q === 'X') text(ctx, '红装', inner.x + inner.w / 2, ey + 70, { size: 16, color: '#e8402e', stroke: null });
    // 洗炼 / 脱下
    const wy = inner.y + inner.h - 50, cost = E().washCost[e.q];
    ui.button(ctx, { id: 'eqOff', x: inner.x, y: wy, w: 96, h: 46, text: '脱下', color: 'gray', size: 16, onTap: () => { GR.equipOff(s, e.id); pop = null; game.changed('equip'); } });
    if (E().affixN[e.q]) ui.button(ctx, { id: 'washBtn', x: inner.x + inner.w - 160, y: wy, w: 160, h: 46, text: `洗炼 · ${cost}`, icon: 'item.washStone', color: (s.res.washStone || 0) >= cost ? 'green' : 'gray', size: 16, onTap: () => {
      const r = GR.wash(s, e.id); if (!r.ok) { toast(r.reason === 'stone' ? '洗炼石不够' : '洗不了', { color: 'red', icon: 'item.washStone' }); return; }
      sfx('pop', 9); pop = { kind: 'wash', id: e.id }; game.changed('wash');
    } });
    text(ctx, `洗炼石 ${s.res.washStone || 0}`, inner.x + inner.w - 80, wy - 12, { size: 11, color: C.inkSoft, stroke: null });
  } else if (pop.kind === 'wash') {
    const e = GR.getEquip(s, pop.id); if (!e || !e.wash) { pop = { kind: 'eq', id: pop.id }; return; }
    const inner = popBox(ctx, view, ui, '洗炼', 330), half = (inner.w - 12) / 2;
    for (const [i, title, list, col] of [[0, '当前', e.affixes, C.ink], [1, '新的', e.wash, '#7a3ac8']]) {
      const x = inner.x + i * (half + 12);
      card(ctx, { x, y: inner.y, w: half, h: 190, color: i ? '#f4ecff' : C.card });
      text(ctx, title, x + half / 2, inner.y + 16, { size: 16, color: i ? '#7a3ac8' : C.ink, stroke: null });
      affixLines(ctx, list, x + 10, inner.y + 36, half - 20, col);
    }
    text(ctx, '→', inner.x + inner.w / 2, inner.y + 95, { size: 22, color: '#7a3ac8', lw: 3 });
    const done = (useNew) => () => { GR.keepWash(s, e.id, useNew); if (useNew) sfx('levelup'); pop = { kind: 'eq', id: e.id }; game.changed('wash'); };
    ui.button(ctx, { id: 'washKeep', x: inner.x, y: inner.y + inner.h - 52, w: half, h: 50, text: '保留', color: 'yellow', size: 18, onTap: done(false) });
    ui.button(ctx, { id: 'washNew', x: inner.x + half + 12, y: inner.y + inner.h - 52, w: half, h: 50, text: '换上', color: 'green', size: 18, onTap: done(true) });
  } else if (pop.kind === 'pick') {
    const list = s.gear.list.filter((e) => e.slot === pop.slot && e.hero !== heroId).sort((p, q) => GR.equipScore(q) - GR.equipScore(p)).slice(0, 12);
    const inner = popBox(ctx, view, ui, `选${E().slotName[pop.slot]}`, 420);
    if (!list.length) { text(ctx, '背包里没有', inner.x + inner.w / 2, inner.y + 60, { size: 16, color: C.inkSoft, stroke: null }); return; }
    const sz = 70, cols = Math.floor((inner.w + 8) / (sz + 8));
    list.forEach((e, i) => {
      const x = inner.x + (i % cols) * (sz + 8), y = inner.y + Math.floor(i / cols) * (sz + 26);
      eqTile(ctx, e, x, y, sz, ''); text(ctx, e.hero ? (cfg.hero[e.hero]?.name || '') : e.name, x + sz / 2, y + sz + 10, { size: 11, color: e.hero ? C.red : C.ink, stroke: null, maxW: sz });
      ui.hit('pick_' + e.id, { x, y, w: sz, h: sz }, () => { GR.equipOn(s, e.id, heroId); sfx('pop', 5); pop = null; game.changed('equip'); });
    });
  } else if (pop.kind === 'badge') {
    const mine = GR.heroBadges(s, heroId).find((b) => b.slot === pop.slot), free = s.badges.list.filter((b) => !b.hero).sort((p, q) => q.star - p.star).slice(0, 15);
    const inner = popBox(ctx, view, ui, '徽章', 420), sz = 56, cols = Math.floor((inner.w + 8) / (sz + 8));
    if (!free.length) text(ctx, '没有空闲的徽章', inner.x + inner.w / 2, inner.y + 50, { size: 15, color: C.inkSoft, stroke: null });
    free.forEach((b, i) => {
      const x = inner.x + (i % cols) * (sz + 8), y = inner.y + Math.floor(i / cols) * (sz + 34), k = GR.badgeKind(b.kind);
      drawArt(ctx, `badge.${b.kind}`, x + sz / 2, y + sz / 2, sz); for (let j = 0; j < b.star; j++) { star(ctx, x + sz / 2 - (b.star - 1) * 4 + j * 8, y + sz + 4, 4, 1.8); fs(ctx, '#ffb81a', '#7a3a06', 0.8); }
      text(ctx, `${STAT[k.stat]}${fmtStat(k.stat, k.perStar * b.star)}`, x + sz / 2, y + sz + 18, { size: 10, color: C.ink, stroke: null, maxW: sz + 6 });
      ui.hit('bpick_' + b.id, { x, y, w: sz, h: sz }, () => { GR.badgeOn(s, b.id, heroId, pop.slot); sfx('pop', 5); pop = null; game.changed('badge'); });
    });
    const bb = inner.y + inner.h - 50;
    if (mine) ui.button(ctx, { id: 'badgeOff', x: inner.x, y: bb, w: 110, h: 46, text: '卸下', color: 'gray', size: 16, onTap: () => { GR.badgeOff(s, mine.id); pop = null; game.changed('badge'); } });
    if (GR.mergeable(s).length) ui.button(ctx, { id: 'badgeMerge', x: inner.x + inner.w - 150, y: bb, w: 150, h: 46, text: '一键合成', color: 'green', size: 17, onTap: () => { const n = GR.mergeAll(s); if (n) { sfx('levelup'); toast(`合成了 ${n} 个`, { icon: 'badge.brave' }); game.changed('badge'); } } });
  }
}
