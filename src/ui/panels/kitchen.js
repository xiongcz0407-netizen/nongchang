// 厨房（开发2，2-04）：照设计02 第五节 3「选种厂」那张 / 设计04 第八节。
// 上半屏镜头拉近厨房 + 蓝「升级」；下半屏：一排排队格（做好的发光「可领取」）、菜谱格子（原料不够变灰、右下是仓库里有几份）、
// 选中那行原料（够白字、不够红字）+ 时间 + 「生产」。
import { upUI, newUI, upCostLine } from '../buildjob.js'; // 12-09 建造队列
import { registerPanel } from './registry.js';
import * as K from '../../core/kitchen.js';
import * as AU from '../../core/auto.js';
import { text, icon, card, fmtNum, fmtTime, C, flyText, toast, drawSlot } from '../kit.js';
import { drawArt } from '../../art/index.js';
import { requestDraw } from '../../core/scenes.js';
import { rr, fs } from '../../art/draw.js';
import { LAYOUT } from '../../scenes/farm_layout.js';
import { lowerBox, artOf, nameOf } from './common.js';
import { drawStationSlots, drawStationPicker } from './station.js';

let sel = null;
const tryCollect = (a) => {
  const r = K.collect(a.state, a.now());
  if (r.ok) { const [x, y] = a.toScreen(LAYOUT.kitchen.u, LAYOUT.kitchen.v); flyText(`+${r.exp}`, x, y - 60, { icon: 'exp', color: '#9ff3ff', to: { x: a.topPos.exp[0], y: a.topPos.exp[1] } }); a.changed('cooked'); }
  else if (r.full) toast('仓库满了', { color: 'red', icon: 'store' });
};
registerPanel('kitchen', {
  focus: () => ({ u: LAYOUT.kitchen.u, v: LAYOUT.kitchen.v + 0.3, z: 1.35, sy: 0.27 }),
  get tick() { return 1000; },
  enter(p, a) { const list = K.recipesFor(a.state); if (!sel || !list.find((r) => r.id === sel)) sel = list[0] && list[0].id; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now();
    // 上半屏：建筑下面中间蓝「升级」
    const up = K.kitchenUpgradeInfo(s), box = lowerBox(view, 0.44);
    if (up.nextSlots) ui.button(ctx, { id: 'kUp', x: view.w / 2 - 70, y: box.y - 62, w: 140, h: 48, text: '升级', sub: `${up.nextSlots} 格 · ${fmtNum(up.price)}`, color: up.can ? 'blue' : 'gray', size: 18, onTap: () => {
      if (!up.can) { toast('金币不够', { color: 'red', icon: 'coin' }); return; }
      a.confirm({ title: '厨房升级', text: `${upCostLine(a, 'kitchen')}\n排队格 ${up.slots} → ${up.nextSlots}？`, ok: '升级', okIcon: 'coin', onOk: () => { if (upUI(a, 'kitchen')) a.changed('kitchen'); } });
    } });
    const inner = ui.panel(ctx, { ...box, title: `厨房 ${(s.kitchen.lv || 0) + 1}级`, onClose: a.close });
    ui.back(ctx, view, a.close);
    drawStationSlots(ctx, ui, a, 'kitchen', box);
    // 排队格
    const q = K.queueView(s, t), slots = K.queueSlots(s), qs = 50, qg = 8;
    ctx.save(); rr(ctx, inner.x - 4, inner.y - 4, inner.w + 8, qs + 24, 12); fs(ctx, 'rgba(80,50,160,.16)', 'rgba(80,50,160,.25)', 1); ctx.restore(); // 排队那一排垫深底，跟菜谱分开
    for (let i = 0; i < slots; i++) {
      const x = inner.x + i * (qs + qg), y = inner.y, it = q[i];
      if (!it) { ctx.save(); rr(ctx, x, y, qs, qs, 10); ctx.setLineDash([5, 4]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); continue; }
      ui.slot(ctx, { id: 'q' + i, x, y, size: qs, art: it.art, sel: it.done, t: ta, onTap: () => (it.done ? tryCollect(a) : null) });
      if (it.done) text(ctx, '可领取', x + qs / 2, y + qs + 10, { size: 11, color: '#e8701a', stroke: null });
      else if (it.running) { ctx.save(); rr(ctx, x + 4, y + qs - 9, qs - 8, 6, 3); fs(ctx, 'rgba(0,0,0,.4)'); rr(ctx, x + 4, y + qs - 9, (qs - 8) * it.progress, 6, 3); fs(ctx, '#ffd23f'); ctx.restore(); text(ctx, fmtTime(it.msLeft), x + qs / 2, y + qs + 10, { size: 11, color: C.ink, stroke: null }); }
      else text(ctx, '排队', x + qs / 2, y + qs + 10, { size: 11, color: C.inkSoft, stroke: null });
    }
    if (K.hasReady(s, t)) ui.button(ctx, { id: 'collect', x: inner.x + inner.w - 96, y: inner.y + 6, w: 96, h: 40, text: '领取', color: 'green', size: 17, onTap: () => tryCollect(a) });
    // 菜谱格子
    const list = K.recipesFor(s), n = 6, gap = 8, sz = Math.floor((inner.w - gap * (n - 1)) / n), gy = inner.y + qs + 30;
    list.forEach((r, i) => {
      const v = K.recipeView(s, r.id);
      const rx = inner.x + (i % n) * (sz + gap), ry0 = gy + Math.floor(i / n) * (sz + gap), av = AU.autoView(s);
      ui.slot(ctx, { id: 'rc_' + r.id, x: rx, y: ry0, size: sz, art: r.art, n: v.count, gray: !v.ok, sel: r.id === sel, dot: av.kitchen === r.id && av.stalled, t: ta, onTap: () => { sel = r.id; requestDraw(); } });
      if (av.kitchen === r.id) drawArt(ctx, 'icon.auto', rx + 12, ry0 + 12, 22);
    });
    // 选中那行：原料 + 时间 + 生产
    const v = sel && K.recipeView(s, sel); if (!v) return;
    const ry = gy + Math.ceil(list.length / n) * (sz + gap) + 2, rh = inner.y + inner.h - ry;
    card(ctx, { x: inner.x, y: ry, w: inner.w, h: rh });
    drawArt(ctx, v.art, inner.x + 30, ry + 28, 44);
    text(ctx, v.name, inner.x + 58, ry + 18, { size: 16, align: 'left', color: C.ink, stroke: null });
    icon(ctx, 'clock', inner.x + 64, ry + 42, 16); text(ctx, fmtTime(v.time * 1000), inner.x + 75, ry + 43, { size: 13, align: 'left', color: C.inkSoft, stroke: null });
    v.lines.forEach((l, j) => {
      const lx = inner.x + 150 + j * 56;
      drawSlot(ctx, { x: lx, y: ry + 8, size: 36, art: artOf(l.id), gray: !l.ok });
      text(ctx, `${l.have}/${l.n}`, lx + 18, ry + 54, { size: 12, color: l.ok ? C.ink : C.red, stroke: null });
    });
    const full = q.length >= slots, can = v.ok && !full;
    if (AU.autoOpen(s)) {
      const on = s.auto.kitchen === sel;
      ui.button(ctx, { id: 'autoCook', x: inner.x + inner.w - 92 - 108, y: ry + rh - 46, w: 102, h: 40, text: on ? '取消自动' : '自动', icon: on ? null : 'icon.auto', color: 'yellow', size: on ? 15 : 17, onTap: () => {
        const r = AU.setAutoKitchen(a.state, on ? null : sel, a.now());
        if (r.ok) { a.changed('auto'); if (!on && !K.recipeView(a.state, sel).ok) toast('原料不够', { icon: artOf(v.lines.find((l) => !l.ok)?.id || sel) }); }
      } });
    }
    ui.button(ctx, { id: 'cook', x: inner.x + inner.w - 92, y: ry + rh - 46, w: 88, h: 40, text: '生产', color: can ? 'blue' : 'gray', size: 18, onTap: () => {
      const r = K.produce(a.state, sel, a.now());
      if (r.ok) a.changed('cook'); else toast(r.reason === 'full' ? '排队满了' : '原料不够', { color: 'red', icon: r.reason === 'full' ? 'clock' : artOf(v.lines.find((l) => !l.ok)?.id || sel) });
    } });
  },
});
