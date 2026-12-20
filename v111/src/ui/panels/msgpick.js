// 选一句留言（开发2，6-02）：预设 12 句（两列胶囊）+ 「自己写」（最多 20 个字）。串门留言、留言板回复共用。
import { cfg } from '../../core/config.js';
import { text, dim, C } from '../kit.js';
import { rr, fs } from '../../art/draw.js';
import { requestDraw } from '../../core/scenes.js';
import { askText } from '../input.js';

let pick = null; // { title, onPick }
export const msgPicking = () => !!pick;
export function openMsgPick(o) { pick = o; requestDraw(); }
export function closeMsgPick() { pick = null; }

export function drawMsgPick(ctx, view, ui) {
  if (!pick) return;
  const P = cfg.social.visit.presets, close = () => { pick = null; requestDraw(); };
  const done = (m) => { const f = pick && pick.onPick; pick = null; requestDraw(); if (m && f) f(m); };
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const rows = Math.ceil(P.length / 2), ch = 42, gap = 8, x = 12, w = view.w - 24, h = 44 + 30 + rows * (ch + gap) + 64;
  const y = Math.max(view.safe.top + 70, view.h - view.safe.bottom - 90 - h);
  const inner = ui.panel(ctx, { x, y, w, h, title: pick.title || '留言', onClose: close });
  const cw = (inner.w - gap) / 2;
  P.forEach((m, i) => {
    const cx = inner.x + (i % 2) * (cw + gap), cy = inner.y + Math.floor(i / 2) * (ch + gap), id = 'msg' + i, pr = ui.pressed(id);
    ctx.save(); rr(ctx, cx, cy + (pr ? 1 : 0), cw, ch, ch / 2); fs(ctx, pr ? '#e2d8ff' : '#fff', '#a898d8', 1.5); ctx.restore();
    text(ctx, m, cx + cw / 2, cy + ch / 2 + 1, { size: 14, color: C.ink, stroke: null, maxW: cw - 14 });
    ui.hit(id, { x: cx, y: cy, w: cw, h: ch }, () => done(m));
  });
  ui.button(ctx, { id: 'msgOwn', x: inner.x + inner.w / 2 - 80, y: inner.y + rows * (ch + gap) + 4, w: 160, h: 46, text: '自己写', color: 'yellow', size: 18, onTap: async () => {
    const m = await askText({ title: pick.title || '留言', placeholder: `最多 ${cfg.social.visit.msgMax} 个字`, max: cfg.social.visit.msgMax });
    done(m);
  } });
}
