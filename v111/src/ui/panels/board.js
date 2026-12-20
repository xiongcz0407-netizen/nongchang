// 留言板（开发2，6-02）：设计07 第七节。自己农场订单板旁边的小木牌，点开：谁留了什么（新的在上），每条「回」一句（写进对方信箱）。
import { registerPanel } from './registry.js';
import * as VI from '../../core/visit.js';
import * as SO from '../../save/social.js';
import { text, toast, C, card, fmtTime } from '../kit.js';
import { drawArt } from '../../art/index.js';
import { requestDraw } from '../../core/scenes.js';
import { LAYOUT } from '../../scenes/farm_layout.js';
import { fullBox } from './common.js';
import { drawMsgPick, openMsgPick, msgPicking, closeMsgPick } from './msgpick.js';

export { faceOf } from '../face.js';
import { faceOf } from '../face.js';
export const agoText = (ms) => (ms < 60e3 ? '刚刚' : ms < 3600e3 ? `${Math.floor(ms / 60e3)} 分钟前` : ms < 86400e3 ? `${Math.floor(ms / 3600e3)} 小时前` : `${Math.floor(ms / 86400e3)} 天前`);

registerPanel('board', {
  focus: () => ({ u: LAYOUT.board.u, v: LAYOUT.board.v, z: 1.4, sy: 0.12 }),
  dim: true,
  exit() { closeMsgPick(); },
  draw(ctx, view, ui, a) {
    const s = a.state, t = a.now(), box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: '留言板', onClose: a.close });
    ui.back(ctx, view, a.close);
    const list = (s.board || []).slice().sort((p, q) => q.t - p.t), rh = 74;
    if (!list.length) { drawArt(ctx, 'bld.board', inner.x + inner.w / 2, inner.y + 120, 90); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(inner.x - 4, inner.y, inner.w + 8, inner.h); ctx.clip();
    list.slice(0, Math.floor(inner.h / (rh + 8))).forEach((m, i) => {
      const y = inner.y + i * (rh + 8);
      card(ctx, { x: inner.x, y, w: inner.w, h: rh });
      drawArt(ctx, faceOf(m.from), inner.x + 32, y + rh / 2, 46);
      text(ctx, m.name || '？', inner.x + 62, y + 18, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 180 });
      text(ctx, agoText(Math.max(0, t - m.t)), inner.x + inner.w - 74, y + 18, { size: 11, align: 'right', color: C.inkSoft, stroke: null });
      text(ctx, m.msg, inner.x + 62, y + 48, { size: 15, align: 'left', color: '#3a2a6a', stroke: null, maxW: inner.w - 140 });
      if (m.from) ui.button(ctx, { id: 'reply' + i, x: inner.x + inner.w - 66, y: y + 18, w: 60, h: 38, text: '回', color: 'green', size: 17, onTap: () => openMsgPick({ title: `回 ${m.name || ''}`, onPick: async (msg) => {
        const v = VI.replyVisit(m.from, m.name, a.now()); // AI 邻居：sendVisit 不写云端 const r = VI.visitMsg(a.state, v, msg, a.now()); if (!r.ok) return;
        const w = await SO.sendVisit(a.state, v, a.now());
        toast(w && w.ok ? '回好了' : '连不上云端', w && w.ok ? { icon: 'icon.friends' } : { color: 'red' }); requestDraw();
      } }) });
    });
    ctx.restore();
    if (msgPicking()) drawMsgPick(ctx, view, ui);
  },
});
