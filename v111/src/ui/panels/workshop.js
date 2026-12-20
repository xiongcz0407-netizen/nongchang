// 加工坊 4 栋面板（开发2，8-05，设计08 第六节）。逻辑只调开发1 的 core/workshop.js。
// 加工坊（workshop，参数 { kind }）：照厨房：上半屏拉近建筑 + 蓝「升级」；排队格（做好发光「可领取」）、领取；配方一行一张：出什么 ×N ← 原料（够白 / 不够红）、时间、「自动」、「做」。
//   没建：建筑图 + 「要 3 个工人」+ 建造。
// （8-05 的果园面板 13-05 删了）。
import { upUI, newUI, upCostLine } from '../buildjob.js'; // 12-09 建造队列
import { registerPanel } from './registry.js';
import * as WS from '../../core/workshop.js';
import { cfg } from '../../core/config.js';
import { itemCount } from '../../core/store.js';
import { freeWorkers } from '../../core/buildings.js';
import { text, icon, card, fmtNum, fmtTime, C, flyText, toast, drawSlot } from '../kit.js';
import { drawArt, bldId } from '../../art/index.js';
import { rr, fs } from '../../art/draw.js';
import { requestDraw } from '../../core/scenes.js';
import { sfx } from '../sound.js';
import { LAYOUT } from '../../scenes/farm_layout.js';
import { lowerBox, artOf } from './common.js';

const goodsArt = (id) => cfg.workshops.goods?.[id]?.art || artOf(id);

// ——— 加工坊 ———
function wsCollect(a, id) {
  const r = WS.wsCollect(a.state, id, a.now());
  if (r.n) { const p = LAYOUT.workshops[id], [x, y] = a.toScreen(p.u, p.v); const [k] = Object.keys(r.items); flyText(`+${r.n}`, x, y - 60, { icon: goodsArt(k), size: 22 }); sfx('cash'); a.changed('ws'); }
  else toast('仓库满了', { color: 'red', icon: 'store' });
}
registerPanel('workshop', {
  focus: (a, p) => { const w = LAYOUT.workshops[p.kind]; return w ? { u: w.u, v: w.v + 0.3, z: 1.35, sy: 0.27 } : null; },
  get tick() { return 1000; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), id = a.params.kind, v = WS.workshopView(s, id, t), box = lowerBox(view, 0.46);
    if (v.built && !v.up.max) ui.button(ctx, { id: 'wsUp', x: view.w / 2 - 70, y: box.y - 62, w: 140, h: 48, text: '升级', sub: fmtNum(v.up.price), color: v.up.can ? 'blue' : 'gray', size: 18, onTap: () => {
      if (!v.up.can) { toast('金币不够', { color: 'red', icon: 'coin' }); return; }
      const L = cfg.workshops.levels, back = L.workersBack[v.lv + 1] - L.workersBack[v.lv];
      a.confirm({ title: `${v.name}升级`, text: `${upCostLine(a, 'ws:' + id)}\n排队 ${L.queue[v.lv]} → ${L.queue[v.lv + 1]} 格${L.timeMul[v.lv + 1] < L.timeMul[v.lv] ? `，做得更快` : ''}${back > 0 ? `，还 ${back} 个工人` : ''}`, ok: '升级', okIcon: 'coin', onOk: () => { if (upUI(a, 'ws:' + id)) { sfx('levelup'); a.changed('wsUp'); } } });
    } });
    const inner = ui.panel(ctx, { ...box, title: v.built ? `${v.name} ${v.lv + 1}级` : v.name, onClose: a.close });
    ui.back(ctx, view, a.close);
    if (!v.built) {
      drawArt(ctx, `bld.${id}`, inner.x + inner.w / 2, inner.y + 150, 130);
      const fw = freeWorkers(s), ok = fw >= v.workers;
      icon(ctx, 'icon.pop', inner.x + inner.w / 2 - 40, inner.y + 176, 20); text(ctx, `${fw} / ${v.workers}`, inner.x + inner.w / 2 - 26, inner.y + 177, { size: 15, align: 'left', color: ok ? C.ink : C.red, stroke: null });
      ui.button(ctx, { id: 'wsBuild', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 56, w: 180, h: 52, text: `建造 ${fmtNum(v.price)}`, icon: 'coin', color: ok && s.gold >= v.price ? 'blue' : 'gray', size: 18, onTap: () => {
        const r = newUI(a, 'ws:' + id); if (!r.ok) { toast(r.reason === 'workers' ? `还差 ${r.lack} 个工人` : r.reason === 'gold' ? '金币不够' : '建不了', { color: 'red', icon: r.reason === 'workers' ? 'icon.pop' : 'coin' }); return; }
        sfx('build'); a.built && a.built(id); a.changed('ws');
      } });
      return;
    }
    // 排队格
    const qs = 46, qg = 7, q = v.queue;
    ctx.save(); rr(ctx, inner.x - 4, inner.y - 4, inner.w + 8, qs + 22, 12); fs(ctx, 'rgba(80,50,160,.16)', 'rgba(80,50,160,.25)', 1); ctx.restore();
    for (let i = 0; i < v.slots; i++) {
      const x = inner.x + i * (qs + qg), y = inner.y, it = q[i];
      if (!it) { ctx.save(); rr(ctx, x, y, qs, qs, 10); ctx.setLineDash([5, 4]); fs(ctx, 'rgba(120,100,180,.12)', '#a898d8', 2); ctx.restore(); continue; }
      ui.slot(ctx, { id: 'wq' + i, x, y, size: qs, art: goodsArt(it.out), sel: it.ready, t: ta, onTap: () => (it.ready ? wsCollect(a, id) : null) });
      text(ctx, it.ready ? '可领取' : fmtTime(it.left), x + qs / 2, y + qs + 9, { size: 10, color: it.ready ? '#e8701a' : C.ink, stroke: null });
    }
    if (q.some((x) => x.ready)) ui.button(ctx, { id: 'wsCollect', x: inner.x + inner.w - 84, y: inner.y + 4, w: 84, h: 38, text: '领取', color: 'green', size: 16, onTap: () => wsCollect(a, id) });
    // 配方
    let ry = inner.y + qs + 26; const rh = Math.min(76, (inner.y + inner.h - ry) / v.recipes.length - 6);
    for (const r of v.recipes) {
      const on = v.auto === r.id;
      card(ctx, { x: inner.x, y: ry, w: inner.w, h: rh, color: on ? '#fff6d8' : C.card });
      drawSlot(ctx, { x: inner.x + 6, y: ry + (rh - 50) / 2, size: 50, art: goodsArt(r.out), n: r.n > 1 ? `×${r.n}` : null });
      if (on) drawArt(ctx, 'icon.auto', inner.x + 16, ry + (rh - 50) / 2 + 10, 20);
      Object.entries(r.need).forEach(([k, n], j) => {
        const lx = inner.x + 66 + j * 44, have = itemCount(s, k);
        drawSlot(ctx, { x: lx, y: ry + 6, size: 34, art: artOf(k), gray: have < n });
        text(ctx, `${have}/${n}`, lx + 17, ry + 50, { size: 11, color: have >= n ? C.ink : C.red, stroke: null });
      });
      icon(ctx, 'clock', inner.x + 72, ry + rh - 11, 13); text(ctx, fmtTime(r.timeMs), inner.x + 82, ry + rh - 10, { size: 11, align: 'left', color: C.inkSoft, stroke: null });
      ui.button(ctx, { id: 'wsAuto_' + r.id, x: inner.x + inner.w - 130, y: ry + (rh - 38) / 2, w: 58, h: 38, text: on ? '停' : '', icon: on ? null : 'icon.auto', color: 'yellow', size: 15, onTap: () => { WS.wsSetAuto(a.state, id, on ? null : r.id); if (!on) WS.wsTick(a.state, a.now()); sfx('pop', 6); a.changed('wsAuto'); } });
      const can = r.can && q.length < v.slots;
      ui.button(ctx, { id: 'wsMake_' + r.id, x: inner.x + inner.w - 66, y: ry + (rh - 38) / 2, w: 62, h: 38, text: '做', color: can ? 'blue' : 'gray', size: 17, onTap: () => {
        const x = WS.wsProduce(a.state, id, r.id, a.now());
        if (x.ok) { sfx('pop', 4); a.changed('ws'); } else toast(x.reason === 'full' ? '排队满了' : '原料不够', { color: 'red', icon: x.reason === 'full' ? 'clock' : artOf(Object.entries(r.need).find(([k, n]) => itemCount(a.state, k) < n)?.[0] || r.out) });
      } });
      ry += rh + 6;
    }
  },
});
// 13-05（设计11）：果园岛去掉了，果树种在主农场的地里（farm.js 的种子面板「果树」页签、点树收 / 砍）
