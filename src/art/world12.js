// 13-12（开发2）世界和活动画面的小图：赛季币、超凡碎片、资源地 4 种、野怪、活动、货车、转盘、赛季头像框。设计出图后照 id 盖掉。
import { reg, ICON, rr, circle, fs, star } from './draw.js';
import { drawArt } from './index.js'; // 只在画的时候用（循环引用没事）

const O = '#3a2a1a';
// 超凡碎片 = 万能碎片 X 那张图
reg('item.xShard', ICON, (c, x, y, s) => drawArt(c, 'item.shard.X', x, y, s));
// 赛季币：紫底金边、中间一颗星
reg('item.seasonCoin', ICON, (c, x, y, s) => {
  const r = s * 0.36;
  circle(c, x, y + r * 0.1, r); fs(c, '#6a3aa8', '#2a1448', Math.max(1.2, s * 0.03));
  circle(c, x, y, r); fs(c, '#a06ae8', '#2a1448', Math.max(1.2, s * 0.03));
  circle(c, x, y, r * 0.76); fs(c, null, '#ffd24a', Math.max(1, s * 0.035));
  star(c, x, y, r * 0.5, r * 0.22); fs(c, '#ffe25a', '#8a4a06', Math.max(1, s * 0.02));
  c.beginPath(); c.ellipse(x - r * 0.4, y - r * 0.45, r * 0.25, r * 0.12, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
});
// 野怪：戴面巾的土匪头
reg('icon.mob', ICON, (c, x, y, s) => {
  const r = s * 0.34;
  circle(c, x, y, r); fs(c, '#e8b888', O, Math.max(1.2, s * 0.03));
  c.beginPath(); c.moveTo(x - r * 1.05, y + r * 0.05); c.quadraticCurveTo(x, y + r * 1.3, x + r * 1.05, y + r * 0.05); c.closePath(); fs(c, '#c83a2a', O, Math.max(1, s * 0.025));
  c.beginPath(); c.ellipse(x, y - r * 0.62, r * 1.05, r * 0.42, 0, Math.PI, 0); fs(c, '#5a3a22', O, Math.max(1, s * 0.025));
  for (const d of [-1, 1]) { circle(c, x + d * r * 0.38, y - r * 0.15, r * 0.12); fs(c, '#1a1a2a'); c.strokeStyle = '#1a1a2a'; c.lineWidth = Math.max(1, s * 0.025); c.beginPath(); c.moveTo(x + d * r * 0.62, y - r * 0.42); c.lineTo(x + d * r * 0.18, y - r * 0.3); c.stroke(); }
  for (const d of [-0.4, 0.05, 0.45]) { circle(c, x + d * r, y + r * 0.55, r * 0.08); fs(c, '#fff'); }
});
// 活动：一面小旗 + 日历
reg('icon.fest', ICON, (c, x, y, s) => {
  const r = s * 0.42;
  rr(c, x - r * 0.8, y - r * 0.55, r * 1.6, r * 1.4, r * 0.18); fs(c, '#fff8ea', O, Math.max(1.2, s * 0.03));
  rr(c, x - r * 0.8, y - r * 0.55, r * 1.6, r * 0.42, r * 0.18); fs(c, '#e8413b', O, Math.max(1.2, s * 0.03));
  for (const d of [-0.45, 0.45]) { rr(c, x + d * r - r * 0.07, y - r * 0.75, r * 0.14, r * 0.35, r * 0.06); fs(c, '#8a8aa0', O, 1); }
  star(c, x, y + r * 0.38, r * 0.42, r * 0.18); fs(c, '#ffc21a', '#8a4a06', Math.max(1, s * 0.02));
});
// 翻车货车：侧翻的货车 + 掉出来的箱子
reg('icon.truck', ICON, (c, x, y, s) => {
  const r = s * 0.4;
  c.save(); c.translate(x, y); c.rotate(-0.35);
  rr(c, -r * 0.95, -r * 0.45, r * 1.25, r * 0.8, r * 0.1); fs(c, '#d8a060', O, Math.max(1.2, s * 0.03));
  rr(c, r * 0.3, -r * 0.25, r * 0.6, r * 0.6, r * 0.1); fs(c, '#4a8ad8', O, Math.max(1.2, s * 0.03));
  rr(c, r * 0.45, -r * 0.15, r * 0.3, r * 0.22, r * 0.04); fs(c, '#cfe8ff', O, 1);
  for (const dx of [-0.6, 0.55]) { circle(c, dx * r, r * 0.42, r * 0.2); fs(c, '#3a3a4a', O, 1.2); circle(c, dx * r, r * 0.42, r * 0.07); fs(c, '#c8c8d0'); }
  c.restore();
  for (const [dx, dy, col] of [[-0.75, 0.55, '#c8803a'], [-0.35, 0.72, '#e8c040']]) { rr(c, x + dx * r - r * 0.17, y + dy * r - r * 0.17, r * 0.34, r * 0.34, r * 0.05); fs(c, col, O, 1); }
});
// 赛季转盘：彩色扇形 + 指针
reg('icon.wheel', ICON, (c, x, y, s) => {
  const r = s * 0.38, cols = ['#e8413b', '#ffc21a', '#3fbf2e', '#4a8ad8', '#a06ae8', '#ff8a2a'];
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x, y + r * 0.08); c.arc(x, y + r * 0.08, r, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2); c.closePath(); fs(c, cols[i]); }
  circle(c, x, y + r * 0.08, r); fs(c, null, O, Math.max(1.4, s * 0.035));
  circle(c, x, y + r * 0.08, r * 0.2); fs(c, '#fff8ea', O, 1.2);
  c.beginPath(); c.moveTo(x - r * 0.2, y - r * 1.12); c.lineTo(x + r * 0.2, y - r * 1.12); c.lineTo(x, y - r * 0.7); c.closePath(); fs(c, '#ffe25a', O, 1.2);
});
// 资源地（地图上的小牌用）
reg('land.wheat', ICON, (c, x, y, s) => drawArt(c, 'crop.wheat', x, y, s));
reg('land.wood', ICON, (c, x, y, s) => {
  const r = s * 0.4;
  for (const [dx, k] of [[-0.42, 0.8], [0.42, 0.85], [0, 1]]) { rr(c, x + dx * r - r * 0.07, y + r * 0.2, r * 0.14, r * 0.5, 2); fs(c, '#8a5a2a', O, 1); c.beginPath(); c.moveTo(x + dx * r, y - r * 0.9 * k); c.lineTo(x + dx * r + r * 0.42 * k, y + r * 0.28); c.lineTo(x + dx * r - r * 0.42 * k, y + r * 0.28); c.closePath(); fs(c, dx ? '#3f9a3a' : '#4fb84a', O, Math.max(1, s * 0.025)); }
});
reg('land.mine', ICON, (c, x, y, s) => {
  const r = s * 0.42;
  c.beginPath(); c.moveTo(x - r, y + r * 0.6); c.lineTo(x - r * 0.3, y - r * 0.6); c.lineTo(x + r * 0.2, y - r * 0.2); c.lineTo(x + r * 0.5, y - r * 0.5); c.lineTo(x + r, y + r * 0.6); c.closePath(); fs(c, '#8a8278', O, Math.max(1.2, s * 0.03));
  c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.6); c.quadraticCurveTo(x, y - r * 0.2, x + r * 0.3, y + r * 0.6); c.closePath(); fs(c, '#2a2220', O, 1);
  rr(c, x - r * 0.38, y - r * 0.02, r * 0.76, r * 0.1, 2); fs(c, '#8a5a2a', O, 1);
});
reg('land.pond', ICON, (c, x, y, s) => {
  const r = s * 0.42;
  c.beginPath(); c.ellipse(x, y + r * 0.1, r, r * 0.62, 0, 0, Math.PI * 2); fs(c, '#4fa8e8', '#2a6aa0', Math.max(1.2, s * 0.03));
  c.beginPath(); c.ellipse(x - r * 0.4, y - r * 0.05, r * 0.24, r * 0.12, 0.3, 0, Math.PI * 2); fs(c, '#4fb84a', O, 1);
  c.beginPath(); c.ellipse(x + r * 0.25, y + r * 0.25, r * 0.28, r * 0.12, 0, 0, Math.PI * 2); fs(c, '#ffb040', O, 1);
});
// 赛季头像框：紫金环 + 顶上一颗星
reg('frame.season', ICON, (c, x, y, s) => {
  const r = s * 0.4;
  circle(c, x, y, r); fs(c, null, '#a06ae8', Math.max(2, s * 0.08));
  circle(c, x, y, r); fs(c, null, '#ffd24a', Math.max(1, s * 0.03));
  star(c, x, y - r, r * 0.3, r * 0.13); fs(c, '#ffe25a', '#8a4a06', 1);
});
