// 动物房子 / 饲料机 / 守护兽面板（开发2，8-04，设计08 第五节）。逻辑只调开发1 的 core/animals.js、core/guard.js。
// 房子（pen）：没建 → 建造（价格）；建了：动物一格格（在产的进度条 / 产好了发光 / 空着的「饿」）、蓝「喂」（每只 1 份饲料）、绿「收」、黄「再买一只」，
//   下面一行头领守护兽（小卡 + 「守护兽」按钮）。
// 饲料机：配方（玉米 ×1 → 饲料 ×4 / 小麦 ×2 → 饲料 ×4）、排队 3 格、领取。
// 守护兽弹窗（这里和布阵都用）：4 只一排（没的灰），选中那只：品质、等级、强度、技能、词条；喂饲料升级 / 升满 / 进阶（草料精华）/ 洗炼；「带上」/「不带」。
import { upUI, newUI } from '../buildjob.js'; // 12-09 建造队列
import { registerPanel } from './registry.js';
import * as AN from '../../core/animals.js';
import * as GD from '../../core/guard.js';
import { cfg } from '../../core/config.js';
import { text, toast, C, card, fmtNum, fmtTime, flyText, bar, dim, icon } from '../kit.js';
import { drawArt, QUALITY, PEN_ANIMAL, qLabel } from '../../art/index.js';
import { guardLines } from '../growth13.js';
import { rr, fs, star } from '../../art/draw.js';
import { requestDraw } from '../../core/scenes.js';
import { sfx } from '../sound.js';
import { LAYOUT } from '../../scenes/farm_layout.js';
import { lowerBox } from './common.js';
import { itemCount } from '../../core/store.js';

const A = () => cfg.animals, GC = () => cfg.animals.guard;
const prodArt = (p) => (p.item ? `item.${p.item}` : 'item.essence');

// ——— 守护兽弹窗 ———
let gpop = null; // { sel, wash }
export const guardPopOpen = () => !!gpop;
export function openGuard(id) { gpop = { sel: id || Object.keys(GC().list)[0] }; requestDraw(); }
export function closeGuard() { gpop = null; }
const STAT = { powerPct: '技能强度', teamAtkPct: '全队攻击', teamHpPct: '全队生命' };
export function drawGuardPop(ctx, view, ui, changed) {
  if (!gpop) return;
  const s = changed.state, close = () => { gpop = null; requestDraw(); };
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const x = 12, w = view.w - 24, y = view.safe.top + 76, h = view.h - y - view.safe.bottom - 82;
  const inner = ui.panel(ctx, { x, y, w, h, title: '守护兽', onClose: close });
  const ids = Object.keys(GC().list), cw = (inner.w - 24) / 4;
  ids.forEach((id, i) => {
    const g = s.guards[id], cx = inner.x + i * (cw + 8), sel = gpop.sel === id, Q = QUALITY[g ? g.q : 'N'];
    ctx.save(); rr(ctx, cx, inner.y, cw, cw, 10); const gg = ctx.createLinearGradient(0, inner.y, 0, inner.y + cw); gg.addColorStop(0, Q.light); gg.addColorStop(1, Q.col); fs(ctx, gg, sel ? '#3fdc2e' : Q.dark, sel ? 3.5 : 1.5); ctx.restore();
    ctx.save(); if (!g) ctx.globalAlpha = 0.35; drawArt(ctx, GC().list[id].art, cx + cw / 2, inner.y + cw - 6, cw * 0.8); ctx.restore();
    text(ctx, g ? `${g.lv}级` : '没有', cx + 4, inner.y + cw - 9, { size: 11, align: 'left', lw: 2.5 });
    if (g && s.guardOn === id) drawArt(ctx, 'icon.check', cx + cw - 10, inner.y + 10, 20);
    text(ctx, GC().list[id].name, cx + cw / 2, inner.y + cw + 11, { size: 12, color: C.ink, stroke: null });
    ui.hit('gsel_' + id, { x: cx, y: inner.y, w: cw, h: cw }, () => { gpop.sel = id; gpop.wash = false; requestDraw(); });
  });
  const id = gpop.sel, g = s.guards[id], d = GC().list[id];
  let cy = inner.y + cw + 28;
  if (!g) { text(ctx, `建了${Object.values(A().buildings).find((b) => b.leader === id)?.name || ''}就来`, inner.x + inner.w / 2, cy + 40, { size: 16, color: C.inkSoft, stroke: null }); return; }
  card(ctx, { x: inner.x, y: cy, w: inner.w, h: 84 });
  text(ctx, `${qLabel(g.q)} ${d.name}`, inner.x + 12, cy + 18, { size: 18, align: 'left', color: QUALITY[g.q].dark, stroke: null });
  text(ctx, `${g.lv} / ${GC().maxLv[g.q]} 级`, inner.x + inner.w - 12, cy + 18, { size: 14, align: 'right', color: C.ink, stroke: null });
  text(ctx, `强度 ${fmtNum(GD.guardPower(g))}`, inner.x + 12, cy + 44, { size: 15, align: 'left', color: C.ink, stroke: null });
  text(ctx, `技能：${d.skill.name}`, inner.x + 12, cy + 68, { size: 14, align: 'left', color: '#7a3ac8', stroke: null });
  cy += 94;
  // 升级 / 进阶
  const lc = GD.guardLvCost(s, id);
  icon(ctx, 'item.feed', inner.x + 12, cy + 14, 22); text(ctx, `${fmtNum(s.res.feed || 0)}`, inner.x + 26, cy + 15, { size: 13, align: 'left', color: C.ink, stroke: null });
  icon(ctx, 'item.essence', inner.x + 12, cy + 40, 22); text(ctx, `${fmtNum(s.res.essence || 0)}`, inner.x + 26, cy + 41, { size: 13, align: 'left', color: C.ink, stroke: null });
  if (lc.reason === 'max') {
    if (lc.ascend) ui.button(ctx, { id: 'gAscend', x: inner.x + inner.w - 200, y: cy, w: 200, h: 48, text: `进阶 ${qLabel(GC().next[g.q])}`, sub: `草料精华 ${lc.ascend}`, color: (s.res.essence || 0) >= lc.ascend ? 'yellow' : 'gray', size: 17, onTap: () => {
      const r = GD.guardAscend(s, id); if (!r.ok) { toast(r.reason === 'essence' ? '草料精华不够' : '还不能进阶', { color: 'red', icon: 'item.essence' }); return; }
      sfx('ssr'); flyText(`进阶 ${qLabel(r.q)}！`, view.w / 2, view.h * 0.4, { color: '#ffe25a', size: 28 }); changed.changed('guard');
    } });
    else text(ctx, '满级了', inner.x + inner.w - 60, cy + 24, { size: 16, color: '#2f9a22', stroke: null });
  } else {
    const up = (n) => () => { const r = GD.guardLevelUp(s, id, n); if (!r.ok) { toast('饲料不够', { color: 'red', icon: 'item.feed' }); return; } sfx('levelup'); flyText(`+${r.to - r.from} 级`, view.w / 2, view.h * 0.4, { color: '#ffe25a', size: 24 }); changed.changed('guard'); };
    ui.button(ctx, { id: 'gLvMax', x: inner.x + inner.w - 212, y: cy, w: 100, h: 48, text: '升满', color: lc.can ? 'yellow' : 'gray', size: 17, onTap: up('max') });
    ui.button(ctx, { id: 'gLv1', x: inner.x + inner.w - 104, y: cy, w: 104, h: 48, text: '升级', sub: `饲料 ${lc.feed}`, color: lc.can ? 'blue' : 'gray', size: 17, onTap: up(1) });
  }
  cy += 60;
  // 13-11：守护兽 3 条（阵营 / 职业 / 全体，所有英雄生效）+ 洗炼（锁 1 条）
  card(ctx, { x: inner.x, y: cy, w: inner.w, h: 160 });
  guardLines(ctx, view, ui, { x: inner.x + 8, y: cy + 4, w: inner.w - 16, h: 150 }, id);
  // 带上
  const on = s.guardOn === id;
  if (GD.guardOpen(s)) ui.button(ctx, { id: 'gOn', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 52, w: 160, h: 50, text: on ? '不带' : '带去打仗', color: on ? 'gray' : 'red', size: 18, onTap: () => { GD.setGuardOn(s, on ? null : id); sfx('pop', 6); changed.changed('guardOn'); } });
  else text(ctx, `${cfg.levels?.features?.guard ?? 18} 级能带去打仗`, inner.x + inner.w / 2, inner.y + inner.h - 26, { size: 14, color: C.inkSoft, stroke: null });
}

// ——— 动物房子 ———
registerPanel('pen', {
  focus: (a, p) => { const pos = LAYOUT.pens[p.kind]; return pos ? { u: pos.u, v: pos.v, z: 1.4, sy: 0.25 } : null; },
  exit() { gpop = null; },
  get tick() { return 1000; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), id = a.params.kind, b = A().buildings[id], v = AN.penView(s, id, t), box = lowerBox(view, 0.46);
    const inner = ui.panel(ctx, { ...box, title: b.name, onClose: a.close });
    ui.back(ctx, view, a.close);
    if (!v.built) {
      drawArt(ctx, `bld.${id}`, inner.x + inner.w / 2, inner.y + 110, 150);
      text(ctx, `养${({ coop: '鸡', barn: '奶牛', pigsty: '猪', kennel: '羊' })[id]} · 产${({ egg: '蛋', milk: '牛奶', meat: '肉' })[b.product.item] || '草料精华'}`, inner.x + inner.w / 2, inner.y + 150, { size: 15, color: C.ink, stroke: null });
      ui.button(ctx, { id: 'penBuild', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 56, w: 180, h: 52, text: `建造 ${fmtNum(b.price)}`, icon: 'coin', color: s.gold >= b.price ? 'blue' : 'gray', size: 18, onTap: () => { const r = newUI(a, 'pen:' + id); if (!r.ok) { toast(r.reason === 'gold' ? '金币不够' : '建不了', { color: 'red', icon: 'coin' }); return; } sfx('levelup'); a.changed('pen'); } });
      return;
    }
    const p = s.pens[id], sz = 66, gap = 10;
    for (let i = 0; i < p.n; i++) {
      const x = inner.x + i * (sz + gap), y = inner.y, e = p.ends[i], ready = e && e <= t, busy = e && e > t;
      ctx.save(); if (ready) { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 12; } rr(ctx, x, y, sz, sz, 10); fs(ctx, ready ? '#fff4c8' : '#e8f4dc', ready ? '#f5a316' : C.cardLine, ready ? 2.5 : 1.5); ctx.restore();
      drawArt(ctx, `animal.${PEN_ANIMAL[id]}.${busy ? Math.floor(ta / 400 + i) % 2 : 1}`, x + sz / 2, y + sz - 10, 44);
      if (ready) drawArt(ctx, prodArt(b.product), x + sz - 14, y + 14, 24);
      else if (busy) { bar(ctx, { x: x + 4, y: y + sz + 4, w: sz - 8, h: 8, v: 1 - (e - t) / (b.min * 60e3), color: '#4a8ae0' }); text(ctx, fmtTime(e - t), x + sz / 2, y + sz + 20, { size: 11, color: C.ink, stroke: null }); }
      else text(ctx, '饿', x + sz / 2, y + sz + 12, { size: 12, color: C.red, stroke: null });
    }
    if (v.nextPrice != null) { const x = inner.x + p.n * (sz + gap); ui.button(ctx, { id: 'penBuy', x, y: inner.y + 8, w: sz, h: sz - 16, text: '+1', sub: fmtNum(v.nextPrice), color: s.gold >= v.nextPrice ? 'yellow' : 'gray', size: 18, onTap: () => { const r = AN.buyAnimal(s, id); if (!r.ok) { toast(r.reason === 'gold' ? '金币不够' : '满了', { color: 'red', icon: 'coin' }); return; } sfx('pop', 7); a.changed('pen'); } }); }
    // 喂 / 收
    const by = inner.y + sz + 34;
    icon(ctx, 'item.feed', inner.x + 12, by + 22, 24); text(ctx, `饲料 ${fmtNum(s.res.feed || 0)}`, inner.x + 28, by + 23, { size: 14, align: 'left', color: (s.res.feed || 0) > 0 ? C.ink : C.red, stroke: null });
    if (v.ready) ui.button(ctx, { id: 'penCollect', x: inner.x + inner.w - 210, y: by, w: 100, h: 46, text: `收 ${v.ready}`, icon: prodArt(b.product), color: 'green', size: 16, onTap: () => { const n = AN.collectPen(s, id, a.now()); if (!n) { toast('仓库满了', { color: 'red', icon: 'store' }); return; } sfx('cash'); flyText(`+${n}`, view.w / 2, box.y - 20, { icon: prodArt(b.product), size: 22 }); a.changed('pen'); } });
    ui.button(ctx, { id: 'penFeed', x: inner.x + inner.w - 104, y: by, w: 104, h: 46, text: `喂 ${v.idle}`, icon: 'item.feed', color: v.idle && (s.res.feed || 0) > 0 ? 'blue' : 'gray', size: 16, onTap: () => { const n = AN.feedPen(s, id, a.now()); if (!n) { toast((s.res.feed || 0) <= 0 ? '没有饲料' : '都在产', { color: 'red', icon: 'item.feed' }); return; } sfx('pop', 5); a.changed('pen'); } });
    // 头领守护兽
    const gy = by + 58, gid = b.leader, g = s.guards[gid];
    card(ctx, { x: inner.x, y: gy, w: inner.w, h: 64 });
    drawArt(ctx, GC().list[gid].art, inner.x + 36, gy + 58, 52);
    text(ctx, `头领 ${GC().list[gid].name}`, inner.x + 72, gy + 20, { size: 15, align: 'left', color: C.ink, stroke: null });
    if (g) text(ctx, `${qLabel(g.q)} · ${g.lv} 级 · 强度 ${fmtNum(GD.guardPower(g))}`, inner.x + 72, gy + 44, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'penGuard', x: inner.x + inner.w - 104, y: gy + 10, w: 96, h: 44, text: '守护兽', color: 'yellow', size: 15, onTap: () => openGuard(gid) });
    drawGuardPop(ctx, view, ui, { state: s, changed: a.changed });
  },
});

// ——— 饲料机 ———
registerPanel('feedmill', {
  focus: () => ({ u: LAYOUT.feedmill.u, v: LAYOUT.feedmill.v, z: 1.4, sy: 0.25 }),
  get tick() { return 1000; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), F = s.farm2.feedmill, box = lowerBox(view, 0.5);
    const inner = ui.panel(ctx, { ...box, title: A().feedmill.name, onClose: a.close });
    ui.back(ctx, view, a.close);
    if (!F.built) {
      drawArt(ctx, 'bld.feedmill', inner.x + inner.w / 2, inner.y + 110, 90);
      ui.button(ctx, { id: 'fmBuild', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 56, w: 180, h: 52, text: `建造 ${fmtNum(A().feedmill.price)}`, icon: 'coin', color: s.gold >= A().feedmill.price ? 'blue' : 'gray', size: 18, onTap: () => { const r = AN.buildFeedmill(s); if (!r.ok) { toast(r.reason === 'gold' ? '金币不够' : '建不了', { color: 'red', icon: 'coin' }); return; } sfx('levelup'); a.changed('feedmill'); } });
      return;
    }
    // 排队格
    const qs = 54, n = A().feedmill.queue;
    for (let i = 0; i < n; i++) {
      const x = inner.x + i * (qs + 10), y = inner.y, q = F.queue[i];
      if (!q) { ctx.save(); rr(ctx, x, y, qs, qs, 10); ctx.setLineDash([5, 4]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); continue; }
      const done = q.end <= t; ui.slot(ctx, { id: 'fq' + i, x, y, size: qs, art: 'item.feed', n: `×${A().feedmill.recipes[q.r].out}`, sel: done, t: ta });
      text(ctx, done ? '可领取' : fmtTime(q.end - t), x + qs / 2, y + qs + 10, { size: 11, color: done ? '#e8701a' : C.ink, stroke: null });
    }
    if (F.queue.some((q) => q.end <= t)) ui.button(ctx, { id: 'fmCollect', x: inner.x + inner.w - 96, y: inner.y + 6, w: 96, h: 42, text: '领取', color: 'green', size: 17, onTap: () => { const k = AN.collectFeed(s, a.now()); if (k) { sfx('cash'); flyText(`+${k}`, view.w / 2, box.y - 20, { icon: 'item.feed', size: 22 }); a.changed('feed'); } } });
    // 配方
    let ry = inner.y + qs + 30;
    for (const r of AN.feedRecipes(s)) {
      card(ctx, { x: inner.x, y: ry, w: inner.w, h: 62 });
      const [k, need] = Object.entries(r.need)[0];
      drawArt(ctx, `crop.${k}`, inner.x + 28, ry + 31, 40); text(ctx, `×${need}`, inner.x + 52, ry + 31, { size: 14, align: 'left', color: itemCount(s, k) >= need ? C.ink : C.red, stroke: null });
      text(ctx, '→', inner.x + 96, ry + 31, { size: 18, color: C.inkSoft, stroke: null });
      drawArt(ctx, 'item.feed', inner.x + 130, ry + 31, 36); text(ctx, `×${r.out}`, inner.x + 152, ry + 31, { size: 14, align: 'left', color: C.ink, stroke: null });
      icon(ctx, 'clock', inner.x + 196, ry + 31, 16); text(ctx, `${r.min} 分`, inner.x + 207, ry + 32, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
      ui.button(ctx, { id: 'fmMake' + r.i, x: inner.x + inner.w - 88, y: ry + 10, w: 84, h: 42, text: '做', color: r.can && F.queue.length < n ? 'blue' : 'gray', size: 17, onTap: () => { const x = AN.makeFeed(s, r.i, a.now()); if (!x.ok) { toast(x.reason === 'full' ? '排满了' : '原料不够', { color: 'red', icon: `crop.${k}` }); return; } sfx('pop', 4); a.changed('feed'); } });
      ry += 70;
    }
    if (!AN.feedRecipes(s).length) text(ctx, '要玉米或小麦', inner.x + inner.w / 2, ry + 30, { size: 15, color: C.inkSoft, stroke: null });
  },
});
