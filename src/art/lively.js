// 16-01（开发2）热闹感小图：icon.heart（点赞 / 来访）、icon.horn（全服跑马灯）、icon.rank（排行）、icon.chat（世界频道）、fx.drop（浇水水滴）。
import { reg, ICON, rr, circle, fs } from './draw.js';

const O = '#3a2a1a';
function heart(c, x, y, r, col, dark) {
  c.beginPath(); c.moveTo(x, y + r * 0.85);
  c.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.75, y - r * 1.05, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.75, y - r * 1.05, x + r * 1.3, y - r * 0.1, x, y + r * 0.85);
  c.closePath(); fs(c, col, dark, Math.max(1, r * 0.14));
}
reg('icon.heart', ICON, (c, x, y, s) => { const r = s * 0.42; heart(c, x, y + r * 0.05, r, '#ff4a6a', '#9a1a3a'); circle(c, x - r * 0.42, y - r * 0.38, r * 0.16); fs(c, 'rgba(255,255,255,.7)'); });
reg('icon.horn', ICON, (c, x, y, s) => {
  const k = s / 32;
  c.beginPath(); c.moveTo(x - 11 * k, y - 4 * k); c.lineTo(x - 4 * k, y - 4 * k); c.lineTo(x + 9 * k, y - 11 * k); c.lineTo(x + 9 * k, y + 11 * k); c.lineTo(x - 4 * k, y + 4 * k); c.lineTo(x - 11 * k, y + 4 * k); c.closePath(); fs(c, '#ffd23a', O, 1.6 * k);
  rr(c, x - 8 * k, y + 3 * k, 5 * k, 8 * k, 2 * k); fs(c, '#e8a020', O, 1.4 * k);
  c.strokeStyle = '#fff'; c.lineWidth = 2 * k; c.lineCap = 'round';
  c.beginPath(); c.arc(x + 9 * k, y, 6 * k, -0.7, 0.7); c.stroke();
  c.beginPath(); c.arc(x + 9 * k, y, 11 * k, -0.6, 0.6); c.stroke();
});
reg('icon.rank', ICON, (c, x, y, s) => {
  const k = s / 32, b = y + 12 * k;
  [[-9, 12, '#c0c8d8', '2'], [0, 19, '#ffd23a', '1'], [9, 8, '#e09a5a', '3']].forEach(([dx, h, col]) => { rr(c, x + (dx - 4.5) * k, b - h * k, 9 * k, h * k, 1.5 * k); fs(c, col, O, 1.4 * k); });
  c.beginPath(); const sx = x, sy = y - 12 * k; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = (i % 2 ? 2.4 : 5.5) * k; c.lineTo(sx + Math.cos(a) * rr2, sy + Math.sin(a) * rr2); } c.closePath(); fs(c, '#fff4a0', O, 1.2 * k);
});
reg('icon.chat', ICON, (c, x, y, s) => {
  const k = s / 32;
  rr(c, x - 13 * k, y - 11 * k, 26 * k, 18 * k, 7 * k); fs(c, '#6ad0ff', O, 1.6 * k);
  c.beginPath(); c.moveTo(x - 6 * k, y + 6 * k); c.lineTo(x - 9 * k, y + 13 * k); c.lineTo(x + 1 * k, y + 6 * k); c.closePath(); fs(c, '#6ad0ff');
  [-6, 0, 6].forEach((dx) => { circle(c, x + dx * k, y - 2 * k, 2 * k); fs(c, '#fff'); });
});
reg('fx.drop', ICON, (c, x, y, s) => {
  const r = s * 0.32; c.beginPath(); c.moveTo(x, y - r * 1.6); c.quadraticCurveTo(x + r * 1.1, y, x, y + r); c.quadraticCurveTo(x - r * 1.1, y, x, y - r * 1.6); c.closePath(); fs(c, '#5ac8ff', '#1a6aa0', Math.max(1, r * 0.15));
  circle(c, x - r * 0.3, y - r * 0.1, r * 0.2); fs(c, 'rgba(255,255,255,.8)');
});
