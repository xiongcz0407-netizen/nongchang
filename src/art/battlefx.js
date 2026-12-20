// 战斗特效（开发2，4-01）：都会动，不进预渲染，现画。k = 0～1 的进度（播放器按时间算好传进来）。
//   drawSlash  刀光（战士 / 坦克）     drawArrow 箭（射手）      drawOrb 法球（法师，带拖尾）
//   drawHeal   治疗光（绿十字往上飘）   drawHit   打中的白星爆  drawUltimate 大招全屏（色光 + 放射线 + 名字由界面写）
import { star, circle, fs } from './draw.js';

const ease = (k) => 1 - (1 - k) ** 3;
/** 刀光：(x,y) 中心，size 半径，dir = 1 往右下砍 / −1 往左下 */
export function drawSlash(c, x, y, size, k, dir = 1, col = '#ffffff') {
  if (k <= 0 || k >= 1) return;
  const a0 = -2.2 * dir, a1 = a0 + 2.4 * dir * ease(k), alpha = k < 0.7 ? 1 : (1 - k) / 0.3;
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, size * (1 - i * 0.12), Math.min(a0, a1), Math.max(a0, a1)); c.strokeStyle = i === 0 ? col : `rgba(180,220,255,${0.6 - i * 0.2})`; c.lineWidth = size * (0.16 - i * 0.04); c.stroke(); }
  c.restore();
}
/** 箭：从 (x0,y0) 飞到 (x1,y1) */
export function drawArrow(c, x0, y0, x1, y1, k) {
  if (k <= 0 || k >= 1) return;
  const e = ease(k), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(k * Math.PI) * 18, a = Math.atan2(y1 - y0 - Math.cos(k * Math.PI) * 18, x1 - x0);
  c.save(); c.translate(x, y); c.rotate(a);
  c.strokeStyle = '#7a4a1e'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-16, 0); c.lineTo(6, 0); c.stroke();
  c.beginPath(); c.moveTo(10, 0); c.lineTo(3, -4); c.lineTo(3, 4); c.closePath(); fs(c, '#c8d0dc', '#2a1a10', 1);
  c.beginPath(); c.moveTo(-16, 0); c.lineTo(-20, -4); c.lineTo(-13, 0); c.lineTo(-20, 4); c.closePath(); fs(c, '#ffffff');
  c.restore();
}
/** 法球：带拖尾，col 按阵营 / 技能给 */
export function drawOrb(c, x0, y0, x1, y1, k, col = '#b88aff') {
  if (k <= 0 || k >= 1) return;
  for (let i = 5; i >= 0; i--) {
    const kk = Math.max(0, k - i * 0.04), e = ease(kk), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    const r = 9 - i * 1.2;
    const g = c.createRadialGradient(x, y, 0, x, y, r * 1.8); g.addColorStop(0, i ? col : '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 1 - i * 0.15; c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.8, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}
/** 治疗光：脚下绿圈 + 绿十字往上飘 */
export function drawHeal(c, x, y, size, k) {
  if (k <= 0 || k >= 1) return;
  c.save();
  c.globalAlpha = Math.sin(k * Math.PI);
  const g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, 'rgba(140,255,140,.6)'); g.addColorStop(1, 'rgba(140,255,140,0)');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, size, size * 0.4, 0, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 4; i++) {
    const px = x + (i - 1.5) * size * 0.4, py = y - size * 0.2 - ease((k + i * 0.15) % 1) * size * 1.4, s = size * 0.13;
    c.fillStyle = '#5aff7a'; c.fillRect(px - s / 3, py - s, (s * 2) / 3, s * 2); c.fillRect(px - s, py - s / 3, s * 2, (s * 2) / 3);
  }
  c.restore();
}
/** 打中：白色星爆 */
export function drawHit(c, x, y, size, k, col = '#ffffff') {
  if (k <= 0 || k >= 1) return;
  c.save(); c.globalAlpha = 1 - k;
  star(c, x, y, size * (0.5 + k * 0.7), size * 0.2 * (1 + k), 8, k); fs(c, col);
  circle(c, x, y, size * 0.25 * (1 - k)); fs(c, '#fff8c0');
  c.restore();
}
/** 大招全屏：变暗 + 中间色光 + 放射线转（名字、立绘由界面画在上面） */
export function drawUltimate(c, view, k, col = '#ffc21a') {
  if (k <= 0 || k >= 1) return;
  const a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1, cx = view.w / 2, cy = view.h * 0.45;
  c.save();
  c.globalAlpha = a * 0.6; c.fillStyle = '#100820'; c.fillRect(0, 0, view.w, view.h);
  c.globalAlpha = a;
  c.translate(cx, cy); c.rotate(k * 1.2);
  for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(-16, -view.h); c.lineTo(16, -view.h); c.closePath(); c.fillStyle = col; c.globalAlpha = a * 0.22; c.fill(); }
  c.restore();
  c.save(); c.globalAlpha = a;
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, view.w * 0.6); g.addColorStop(0, 'rgba(255,255,230,.9)'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a * 0.55; c.fillStyle = g; c.fillRect(0, 0, view.w, view.h);
  if (k < 0.12) { c.globalAlpha = (0.12 - k) / 0.12; c.fillStyle = '#fff'; c.fillRect(0, 0, view.w, view.h); } // 一闪
  c.restore();
}
