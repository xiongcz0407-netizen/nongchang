// 订单板（开发2，2-04）：设计04 第五节。每张单一张浅色卡片：左居民头像，中间要的东西（有几个 / 要几个，不够红字），右边奖励 + 交付 / 丢掉；空位显示补单倒计时。
import { registerPanel } from './registry.js';
import * as O from '../../core/orders.js';
import { text, icon, card, bar, fmtNum, fmtTime, C, flyText, redDot } from '../kit.js';
import { rewardItems } from './daily.js';
import { drawArt } from '../../art/index.js';
import { fullBox, artOf } from './common.js';
import { drawStationSlots, drawStationPicker } from './station.js';

registerPanel('orders', {
  dim: true,
  get tick() { return 1000; },
  enter(p, a) { if (O.settleOrders(a.state, a.now())) a.changed('orders'); },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now();
    const box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: '订单板', onClose: a.close });
    drawStationSlots(ctx, ui, a, 'orders', box);
    ui.back(ctx, view, a.close);
    // 13-10：今天 n/40 + 每 10 单一个小宝箱
    const dv = O.orderDayView ? O.orderDayView(s, t) : null, top = dv ? 52 : 0;
    if (dv) {
      text(ctx, `今天 ${dv.n}/${dv.max}`, inner.x + 4, inner.y + 18, { size: 16, align: 'left', color: dv.full ? C.red : C.ink, stroke: null });
      const bx0 = inner.x + 96, bw = inner.w - 110;
      bar(ctx, { x: bx0, y: inner.y + 12, w: bw, h: 12, v: dv.n / Math.max(1, dv.max), color: '#ff9f1c' });
      (dv.boxes || []).forEach((b) => { const x = bx0 + bw * (b.i / (dv.boxes.length || 4)), ready = b.state === 'ready';
        ui.button(ctx, { id: 'obox' + b.i, x: x - 20, y: inner.y - 2, w: 40, h: 40, icon: b.i >= (dv.boxes.length || 4) ? 'icon.chest.gold' : 'icon.chest', color: ready ? 'yellow' : 'gray', onTap: () => { if (!ready) return; const r = O.claimOrderBox(a.state, b.i, a.now()); if (r && r.ok !== false) { rewardItems(b.reward || r.reward || {}).forEach((it, j) => flyText(`+${fmtNum(it.n)}`, view.w / 2, view.h * 0.4 - j * 26, { icon: it.art, delay: j * 100, size: 20 })); a.changed('orderBox'); } } });
        if (b.state === 'got') drawArt(ctx, 'icon.check', x + 12, inner.y + 4, 16); if (ready) redDot(ctx, x + 18, inner.y, 6); });
    }
    const n = s.orders.length, gap = 8, ch = Math.min(108, Math.floor((inner.h - top - gap * (n - 1)) / Math.max(1, n)));
    s.orders.forEach((o, i) => {
      const x = inner.x, y = inner.y + top + i * (ch + gap), w = inner.w;
      if (O.isWaiting(o)) {
        card(ctx, { x, y, w, h: ch, color: '#ebe5fb' });
        const tomorrow = dv && (dv.full || dv.n + s.orders.filter((q) => !O.isWaiting(q)).length >= dv.max);
        icon(ctx, 'clock', x + w / 2 - 56, y + ch / 2, 26);
        text(ctx, tomorrow ? '明天再来' : `新订单 ${fmtTime(O.waitLeft(o, t))}`, x + w / 2 + 10, y + ch / 2 + 1, { size: 17, color: C.inkSoft, stroke: null });
        return;
      }
      const ok = O.canDeliver(s, o);
      card(ctx, { x, y, w, h: ch, color: ok ? '#fffbe6' : undefined, line: ok ? '#ffd23f' : undefined });
      const fz = Math.min(52, ch - 34);
      drawArt(ctx, `face.${(o.face || 0) % 6}`, x + 8 + fz / 2, y + ch / 2 - 6, fz);
      text(ctx, `#${o.id}`, x + 8 + fz / 2, y + ch - 14, { size: 11, color: C.inkSoft, stroke: null });
      // 验收 13-10 必须改 1：每样东西一列，「有/要」在自己图标下面；列宽不够就缩图标，超过 3 样换两行
      const lines = O.orderLines(s, o), slimRow = ch < 80, x0 = x + 14 + fz, x1 = x + w - (slimRow ? 178 : 118);
      const rows = lines.length > 3 ? 2 : 1, per = Math.ceil(lines.length / rows), colW = Math.min(64, (x1 - x0) / Math.max(1, per)), rowH = (ch - 8) / rows;
      const sz = Math.max(16, Math.min(50, colW - 8, rowH - 20));
      lines.forEach((l, j) => {
        const r = Math.floor(j / per), c = j % per, cx = x0 + c * colW + colW / 2, sy = y + 4 + r * rowH;
        ui.slot(ctx, { id: `ord${i}_${j}`, x: cx - sz / 2, y: sy, size: sz, art: artOf(l.id), t: ta });
        text(ctx, `${Math.min(l.have, 999)}/${l.n}`, cx, sy + sz + 9, { size: rows > 1 || colW < 56 ? 11 : 13, color: l.ok ? C.ink : C.red, stroke: null, maxW: colW - 2 });
      });
      const rx = x + w - 112, slim = ch < 80; // 13-10：一天 40 单后板上能有 8 张，卡矮了就把奖励放到按钮左边
      if (slim) { const qx = x + w - 172; icon(ctx, 'coin', qx, y + ch / 2 - 10, 16); text(ctx, fmtNum(o.gold), qx + 10, y + ch / 2 - 9, { size: 12, align: 'left', color: C.ink, stroke: null }); icon(ctx, 'exp', qx, y + ch / 2 + 10, 16); text(ctx, fmtNum(o.exp), qx + 10, y + ch / 2 + 11, { size: 12, align: 'left', color: C.ink, stroke: null }); }
      else { icon(ctx, 'coin', rx + 10, y + 18, 20); text(ctx, fmtNum(o.gold), rx + 24, y + 19, { size: 15, align: 'left', color: C.ink, stroke: null });
      icon(ctx, 'exp', rx + 62, y + 18, 20); text(ctx, fmtNum(o.exp), rx + 76, y + 19, { size: 15, align: 'left', color: C.ink, stroke: null }); }
      const by = slim ? y + (ch - 38) / 2 : y + ch - 44;
      if (ok) {
        ui.button(ctx, { id: `deliver${i}`, x: rx, y: by, w: 104, h: 38, text: '交付', size: 18, onTap: () => {
          const r = O.deliver(a.state, i, a.now()); if (!r.ok) return;
          flyText(`+${fmtNum(r.gold)}`, rx + 52, by, { icon: 'coin', color: '#ffe25a', to: { x: a.topPos.gold[0], y: a.topPos.gold[1] } });
          flyText(`+${fmtNum(r.exp)}`, rx + 52, by - 16, { icon: 'exp', color: '#9ff3ff', to: { x: a.topPos.exp[0], y: a.topPos.exp[1] }, delay: 150 });
          a.changed('orders');
        } });
        redDot(ctx, x + w - 4, y + 4, 8);
      } else {
        ui.button(ctx, { id: `discard${i}`, x: rx + 24, y: by + 4, w: 80, h: 32, text: '丢掉', color: 'red', size: 15, onTap: () => a.confirm({ title: '丢掉订单', text: '不要这张单了？', ok: '丢掉', okColor: 'red', onOk: () => { if (O.discard(a.state, i, a.now()).ok) a.changed('orders'); } }) });
      }
    });
  },
});
