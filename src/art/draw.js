// 画法公用（开发2）：登记到开发1 的素材表 src/core/sprites.js（加载页预渲染、玩的时候贴图）。
// reg(id, spec, fn)：fn(ctx, x, y, size, t, opt) 是原来的画法，(x, y) = 锚点；spec = { size, w, h, ax, ay, opt, ...附加信息 }
//   size = 登记时的参考大小（贴图时 scale = 想要的大小 / size）；w, h = 预渲染画布；ax, ay = 锚点在画布里的位置
import { registerArt } from '../core/sprites.js';

export function reg(id, spec, fn) {
  const { size, w, h, ax = w / 2, ay = h / 2, opt = {}, ...extra } = spec;
  registerArt(id, { w, h, ax, ay, size, ...extra, draw: (g) => fn(g, ax, ay, size, 0, opt) });
}
/** 图标类：中心锚点，size 64 */
export const ICON = { size: 64, w: 76, h: 76 };

export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function star(ctx, x, y, R, r, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, d = i % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  ctx.closePath();
}
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
/** 填色 + 描边一起 */
export function fs(ctx, fill, stroke, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.lineJoin = 'round'; ctx.stroke(); }
}
