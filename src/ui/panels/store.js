// 仓库（开发2，2-04）：设计04 第六节。上面容量 + 升级，格子列出所有东西 + 数量；选一样 → 下面卖出（数量 −/+、全部、能卖多少金币）。
import { upUI, newUI, upCostLine } from '../buildjob.js'; // 12-09 建造队列
import { registerPanel } from './registry.js';
import * as St from '../../core/store.js';
import { itemInfo } from '../../core/items.js';
import { text, icon, bar, card, fmtNum, C, flyText, toast } from '../kit.js';
import { drawArt } from '../../art/index.js';
import { requestDraw } from '../../core/scenes.js';
import { fullBox, artOf, nameOf } from './common.js';
import { drawStationSlots, drawStationPicker } from './station.js';

let sel = null, qty = 1;
registerPanel('store', {
  dim: true,
  enter() { sel = null; qty = 1; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: '仓库', onClose: a.close });
    drawStationSlots(ctx, ui, a, 'store', box);
    ui.back(ctx, view, a.close);
    // 容量 + 升级
    const used = St.storeUsed(s), cap = s.store.cap, up = St.storeUpgradeInfo(s);
    icon(ctx, 'store', inner.x + 16, inner.y + 18, 30);
    text(ctx, `容量 ${used}/${cap}`, inner.x + 38, inner.y + 11, { size: 16, align: 'left', color: used >= cap ? C.red : C.ink, stroke: null });
    bar(ctx, { x: inner.x + 38, y: inner.y + 24, w: 150, h: 12, v: used / cap, color: used >= cap ? '#e8413b' : '#3fbf2e' });
    if (up.nextCap) ui.button(ctx, { id: 'storeUp', x: inner.x + inner.w - 132, y: inner.y, w: 132, h: 44, text: `升级 ${up.nextCap} 格`, sub: `${fmtNum(up.price)} 金币`, color: up.can ? 'yellow' : 'gray', size: 15, onTap: () => {
      if (!up.can) { toast('金币不够', { color: 'red', icon: 'coin' }); return; }
      a.confirm({ title: '仓库升级', text: `${upCostLine(a, 'store')}\n仓库升到 ${up.nextCap} 格？`, ok: '升级', okIcon: 'coin', onOk: () => { if (upUI(a, 'store')) a.changed('store'); } });
    } });
    // 东西：作物在前、菜在后，按解锁顺序
    const ids = Object.keys(s.store.items).filter((id) => s.store.items[id] > 0).sort((p, q) => { const A = itemInfo(p), B = itemInfo(q); return (A?.kind === 'dish') - (B?.kind === 'dish') || (A?.unlock || 0) - (B?.unlock || 0); });
    if (sel && !ids.includes(sel)) sel = null;
    if (!sel && ids.length) { sel = ids[0]; qty = 1; }
    const n = 5, gap = 10, sz = Math.floor((inner.w - gap * (n - 1)) / n), gy = inner.y + 54;
    const sellH = 132, rows = Math.max(1, Math.floor((inner.h - 54 - sellH - 8) / (sz + gap)));
    ids.slice(0, rows * n).forEach((id, i) => ui.slot(ctx, { id: 'st_' + id, x: inner.x + (i % n) * (sz + gap), y: gy + Math.floor(i / n) * (sz + gap), size: sz, art: artOf(id), n: s.store.items[id], sel: id === sel, t: ta, onTap: () => { sel = id; qty = 1; requestDraw(); } }));
    if (!ids.length) { icon(ctx, 'store', inner.x + inner.w / 2, gy + 60, 64); return; }
    // 卖出
    const have = St.itemCount(s, sel); qty = Math.max(1, Math.min(qty, have));
    const y = inner.y + inner.h - sellH, x = inner.x, w = inner.w;
    card(ctx, { x, y, w, h: sellH });
    drawArt(ctx, artOf(sel), x + 38, y + 38, 54);
    text(ctx, nameOf(sel), x + 74, y + 24, { size: 18, align: 'left', color: C.ink, stroke: null });
    icon(ctx, 'coin', x + 82, y + 50, 18); text(ctx, `${itemInfo(sel)?.sell || 0} / 个`, x + 94, y + 51, { size: 14, align: 'left', color: C.inkSoft, stroke: null });
    const cy = y + 82, cx = x + 12;
    ui.button(ctx, { id: 'qMinus', x: cx, y: cy, w: 42, h: 38, text: '−', color: 'yellow', size: 22, onTap: () => { qty = Math.max(1, qty - 1); requestDraw(); } });
    text(ctx, String(qty), cx + 70, cy + 19, { size: 22, color: C.ink, stroke: null });
    ui.button(ctx, { id: 'qPlus', x: cx + 98, y: cy, w: 42, h: 38, text: '+', color: 'yellow', size: 22, onTap: () => { qty = Math.min(have, qty + 1); requestDraw(); } });
    ui.button(ctx, { id: 'qAll', x: cx + 148, y: cy, w: 58, h: 38, text: '全部', color: 'yellow', size: 15, onTap: () => { qty = have; requestDraw(); } });
    const bw = w - 12 - (cx + 214 - x);
    ui.button(ctx, { id: 'sell', x: x + w - 12 - bw, y: cy, w: bw, h: 38, text: `卖 +${fmtNum(St.sellValue(sel, qty))}`, icon: 'coin', size: 16, onTap: () => {
      const r = St.sell(a.state, sel, qty); if (!r.ok) return;
      flyText(`+${fmtNum(r.gold)}`, x + w - 12 - bw / 2, cy, { icon: 'coin', color: '#ffe25a', to: { x: a.topPos.gold[0], y: a.topPos.gold[1] } });
      qty = 1; a.changed('sold');
    } });
  },
});
