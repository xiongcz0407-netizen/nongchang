// 图标（开发2）：icon.<名>。(x, y) = 中心，size = 直径。
import { reg, ICON, rr, star, circle, fs } from './draw.js';

const O = '#3a2414'; // 通用深描边

// 金币：黄圆 + 中间方孔
reg('icon.coin', ICON, (c, x, y, s) => {
  const r = s / 2;
  circle(c, x, y + r * 0.08, r); fs(c, '#c7861a');
  circle(c, x, y, r * 0.96);
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff3a6'); g.addColorStop(0.55, '#ffd23f'); g.addColorStop(1, '#e9a21c');
  fs(c, g, O, Math.max(1, s * 0.07));
  circle(c, x, y, r * 0.68); fs(c, null, '#d18b12', Math.max(1, s * 0.05));
  const q = r * 0.26;
  c.fillStyle = '#b8740e'; c.fillRect(x - q, y - q, q * 2, q * 2);
  c.strokeStyle = '#8a540a'; c.lineWidth = Math.max(1, s * 0.04); c.strokeRect(x - q, y - q, q * 2, q * 2);
});

// 经验：亮蓝绿星
reg('icon.exp', ICON, (c, x, y, s) => {
  const r = s / 2;
  star(c, x, y + r * 0.06, r, r * 0.48);
  const g = c.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#9ff3ff'); g.addColorStop(1, '#2aa6e8');
  fs(c, g, '#164a7a', Math.max(1, s * 0.08));
  star(c, x - r * 0.12, y - r * 0.12, r * 0.32, r * 0.15); fs(c, 'rgba(255,255,255,.75)');
});

// 星形等级徽章底（顶栏用；文字由界面写）
reg('icon.levelstar', ICON, (c, x, y, s) => {
  const r = s / 2;
  star(c, x, y + r * 0.05, r, r * 0.62);
  const g = c.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#ffe26a'); g.addColorStop(1, '#f39a1b');
  fs(c, g, O, Math.max(1.5, s * 0.06));
});

// 人口：两个小人头肩
reg('icon.pop', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.07);
  const person = (px, py, k, col) => {
    c.beginPath(); c.ellipse(px, py + r * 0.62 * k, r * 0.46 * k, r * 0.36 * k, 0, Math.PI, 0); c.closePath();
    fs(c, col, O, lw);
    circle(c, px, py, r * 0.3 * k); fs(c, '#ffd9b0', O, lw);
  };
  person(x + r * 0.32, y - r * 0.22, 0.85, '#4fb2ff');
  person(x - r * 0.22, y - r * 0.08, 1, '#ff7a59');
});

// 仓库：蓝顶小房子
reg('icon.store', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.07);
  c.beginPath(); c.rect(x - r * 0.72, y - r * 0.15, r * 1.44, r * 0.95); fs(c, '#d9a46a', O, lw);
  c.beginPath(); c.moveTo(x - r * 0.95, y - r * 0.1); c.lineTo(x, y - r * 0.9); c.lineTo(x + r * 0.95, y - r * 0.1); c.closePath();
  fs(c, '#3b8cf0', O, lw);
  c.beginPath(); c.rect(x - r * 0.3, y + r * 0.2, r * 0.6, r * 0.6); fs(c, '#8a5a2b', O, lw);
  c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.2); c.lineTo(x + r * 0.3, y + r * 0.8); c.moveTo(x + r * 0.3, y + r * 0.2); c.lineTo(x - r * 0.3, y + r * 0.8);
  c.strokeStyle = '#5b3716'; c.lineWidth = lw * 0.7; c.stroke();
});

// 水滴
reg('icon.drop', ICON, (c, x, y, s) => {
  const r = s / 2;
  c.beginPath();
  c.moveTo(x, y - r);
  c.bezierCurveTo(x + r * 0.15, y - r * 0.6, x + r * 0.75, y - r * 0.05, x + r * 0.7, y + r * 0.35);
  c.arc(x, y + r * 0.32, r * 0.7, 0, Math.PI);
  c.bezierCurveTo(x - r * 0.75, y - r * 0.05, x - r * 0.15, y - r * 0.6, x, y - r);
  c.closePath();
  const g = c.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, '#8fe0ff'); g.addColorStop(1, '#1f7fe0');
  fs(c, g, '#0f3f80', Math.max(1, s * 0.07));
  c.beginPath(); c.ellipse(x - r * 0.25, y + r * 0.2, r * 0.13, r * 0.25, 0.3, 0, Math.PI * 2); fs(c, 'rgba(255,255,255,.8)');
});

// 锁
reg('icon.lock', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.08);
  c.beginPath(); c.arc(x, y - r * 0.15, r * 0.42, Math.PI, 0); c.strokeStyle = O; c.lineWidth = r * 0.3; c.stroke();
  c.beginPath(); c.arc(x, y - r * 0.15, r * 0.42, Math.PI, 0); c.strokeStyle = '#b9c0cc'; c.lineWidth = r * 0.16; c.stroke();
  rr(c, x - r * 0.68, y - r * 0.18, r * 1.36, r * 1.05, r * 0.18);
  const g = c.createLinearGradient(x, y - r * 0.2, x, y + r);
  g.addColorStop(0, '#ffd75a'); g.addColorStop(1, '#e39a16');
  fs(c, g, O, lw);
  circle(c, x, y + r * 0.25, r * 0.15); fs(c, O);
  c.fillRect(x - r * 0.05, y + r * 0.25, r * 0.1, r * 0.3);
});

// 时钟（倒计时胶囊用）
reg('icon.clock', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.08);
  circle(c, x, y, r * 0.9); fs(c, '#fff', O, lw);
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - r * 0.55); c.moveTo(x, y); c.lineTo(x + r * 0.4, y + r * 0.15);
  c.strokeStyle = O; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
});

// 对勾（已上阵 / 已完成）
reg('icon.check', ICON, (c, x, y, s) => {
  const r = s / 2;
  circle(c, x, y, r); fs(c, '#3fcf52', '#1d6b24', Math.max(1, s * 0.07));
  c.beginPath(); c.moveTo(x - r * 0.45, y); c.lineTo(x - r * 0.1, y + r * 0.35); c.lineTo(x + r * 0.5, y - r * 0.35);
  c.strokeStyle = '#fff'; c.lineWidth = r * 0.25; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
});

// ——— 底栏页签图标（2-03）———
// 农场：一棵小苗从土里冒出来
reg('icon.farm', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  c.beginPath(); c.ellipse(x, y + r * 0.5, r * 0.8, r * 0.32, 0, 0, Math.PI * 2); fs(c, '#a8703f', O, lw);
  c.strokeStyle = '#2f7a1c'; c.lineWidth = r * 0.14; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + r * 0.45); c.lineTo(x, y - r * 0.2); c.stroke();
  const lf = (dir) => { c.beginPath(); c.moveTo(x, y - r * 0.1); c.quadraticCurveTo(x + dir * r * 0.9, y - r * 0.6, x + dir * r * 0.75, y - r * 0.05); c.quadraticCurveTo(x + dir * r * 0.4, y + r * 0.1, x, y - r * 0.1); fs(c, '#6fd04a', '#1f5a12', lw); };
  lf(-1); lf(1);
});
// 英雄：剑 + 盾
reg('icon.hero', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  c.save(); c.translate(x + r * 0.15, y); c.rotate(-0.7);
  c.beginPath(); c.rect(-r * 0.09, -r * 0.95, r * 0.18, r * 1.1); fs(c, '#e8eef6', O, lw);
  c.beginPath(); c.rect(-r * 0.36, r * 0.12, r * 0.72, r * 0.14); fs(c, '#f5b316', O, lw);
  c.beginPath(); c.rect(-r * 0.08, r * 0.26, r * 0.16, r * 0.38); fs(c, '#8a4a1e', O, lw);
  c.restore();
  c.beginPath(); c.moveTo(x - r * 0.75, y - r * 0.35); c.lineTo(x - r * 0.05, y - r * 0.5); c.lineTo(x - r * 0.05, y + r * 0.2); c.quadraticCurveTo(x - r * 0.2, y + r * 0.75, x - r * 0.4, y + r * 0.85); c.quadraticCurveTo(x - r * 0.8, y + r * 0.5, x - r * 0.75, y - r * 0.35); c.closePath();
  fs(c, '#3b8cf0', O, lw); star(c, x - r * 0.4, y + r * 0.1, r * 0.2, r * 0.09); fs(c, '#ffd23f');
});
// 荒野：枯树 + 紫地
reg('icon.wild', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  c.beginPath(); c.ellipse(x, y + r * 0.55, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); fs(c, '#7a6a8a', O, lw);
  c.strokeStyle = O; c.lineWidth = r * 0.2; c.lineCap = 'round'; c.lineJoin = 'round';
  const tree = () => { c.beginPath(); c.moveTo(x, y + r * 0.55); c.lineTo(x, y - r * 0.2); c.lineTo(x - r * 0.45, y - r * 0.6); c.moveTo(x, y - r * 0.05); c.lineTo(x + r * 0.5, y - r * 0.45); c.lineTo(x + r * 0.55, y - r * 0.8); c.moveTo(x + r * 0.28, y - r * 0.25); c.lineTo(x + r * 0.7, y - r * 0.3); c.stroke(); };
  tree(); c.strokeStyle = '#6a4a3a'; c.lineWidth = r * 0.1; tree();
});
// 好友：两颗心
reg('icon.friends', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  const heart = (hx, hy, k, col) => { c.beginPath(); c.moveTo(hx, hy + k * 0.7); c.bezierCurveTo(hx - k * 1.1, hy, hx - k * 0.7, hy - k * 0.85, hx, hy - k * 0.35); c.bezierCurveTo(hx + k * 0.7, hy - k * 0.85, hx + k * 1.1, hy, hx, hy + k * 0.7); fs(c, col, O, lw); };
  heart(x + r * 0.25, y - r * 0.15, r * 0.6, '#ff8fb0'); heart(x - r * 0.2, y + r * 0.1, r * 0.7, '#ff4f6a');
});
// 酒馆：啤酒杯
reg('icon.tavern', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.07);
  c.beginPath(); c.arc(x + r * 0.5, y + r * 0.1, r * 0.3, -Math.PI / 2, Math.PI / 2); c.strokeStyle = O; c.lineWidth = r * 0.22; c.stroke(); c.strokeStyle = '#d8a050'; c.lineWidth = r * 0.12; c.stroke();
  rr(c, x - r * 0.6, y - r * 0.45, r * 1.1, r * 1.3, r * 0.15);
  const g = c.createLinearGradient(0, y - r * 0.45, 0, y + r * 0.85); g.addColorStop(0, '#ffd24a'); g.addColorStop(1, '#e8901a'); fs(c, g, O, lw);
  for (const [dx, rr2] of [[-0.4, 0.28], [-0.05, 0.32], [0.3, 0.26]]) { circle(c, x + r * dx, y - r * 0.5, r * rr2); fs(c, '#ffffff', O, lw); }
  c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - r * 0.42, y - r * 0.1, r * 0.12, r * 0.75);
});

// 地图气泡：蓝色定位针（里面空白圆，界面往里放图标 / 数字）。锚点 = 针尖，size = 针宽
reg('fx.pin', { size: 64, w: 72, h: 92, ax: 36, ay: 86 }, (c, x, y, s) => {
  const r = s / 2;
  c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - r * 0.35, y - r * 0.55, x - r, y - r * 0.9, x - r, y - r * 1.55);
  c.arc(x, y - r * 1.55, r, Math.PI, 0); c.bezierCurveTo(x + r, y - r * 0.9, x + r * 0.35, y - r * 0.55, x, y); c.closePath();
  const g = c.createLinearGradient(0, y - r * 2.5, 0, y); g.addColorStop(0, '#7fd0ff'); g.addColorStop(1, '#1f7fe0');
  fs(c, g, '#0f3a80', s * 0.06);
  circle(c, x, y - r * 1.55, r * 0.72); fs(c, '#ffffff', '#0f3a80', s * 0.03);
});

// ——— 2-04：建造、引导手指、升级弹窗「新开放」的功能图标 ———
// 建造：锤子
reg('icon.build', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  c.save(); c.translate(x, y); c.rotate(-0.6);
  rr(c, -r * 0.1, -r * 0.35, r * 0.2, r * 1.25, r * 0.08); fs(c, '#c0803e', O, lw);
  rr(c, -r * 0.55, -r * 0.75, r * 1.1, r * 0.42, r * 0.1); fs(c, '#9aa4b4', O, lw);
  c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-r * 0.48, -r * 0.7, r * 0.9, r * 0.1);
  c.restore();
});
// 引导手指：白手套指尖朝下（锚点 = 指尖）
reg('fx.hand', { size: 48, w: 52, h: 60, ax: 20, ay: 4 }, (c, x, y, s) => {
  const k = s / 48;
  c.beginPath();
  c.moveTo(x - 4 * k, y + 2 * k); c.lineTo(x - 5 * k, y + 22 * k); c.quadraticCurveTo(x - 14 * k, y + 20 * k, x - 12 * k, y + 28 * k);
  c.lineTo(x - 4 * k, y + 42 * k); c.lineTo(x + 18 * k, y + 50 * k); c.lineTo(x + 26 * k, y + 34 * k); c.lineTo(x + 24 * k, y + 22 * k);
  c.quadraticCurveTo(x + 22 * k, y + 17 * k, x + 16 * k, y + 19 * k); c.quadraticCurveTo(x + 13 * k, y + 14 * k, x + 8 * k, y + 17 * k);
  c.quadraticCurveTo(x + 5 * k, y + 13 * k, x + 4 * k, y + 16 * k); c.lineTo(x + 4 * k, y + 2 * k); c.quadraticCurveTo(x, y - 3 * k, x - 4 * k, y + 2 * k); c.closePath();
  fs(c, '#ffffff', '#2a2050', 2.2 * k);
  c.strokeStyle = '#b8b0d0'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x + 4 * k, y + 22 * k); c.lineTo(x + 4 * k, y + 27 * k); c.moveTo(x + 10 * k, y + 21 * k); c.lineTo(x + 10 * k, y + 27 * k); c.moveTo(x + 16 * k, y + 22 * k); c.lineTo(x + 16 * k, y + 28 * k); c.stroke();
});
// 任务：卷轴
reg('icon.quest', ICON, (c, x, y, s) => {
  const r = s / 2, lw = Math.max(1, s * 0.06);
  rr(c, x - r * 0.6, y - r * 0.7, r * 1.2, r * 1.4, r * 0.1); fs(c, '#fff3c8', O, lw);
  for (const yy of [-0.7, 0.7]) { rr(c, x - r * 0.78, y + r * yy - r * 0.14, r * 1.56, r * 0.28, r * 0.14); fs(c, '#d8a050', O, lw); }
  c.strokeStyle = '#b08a50'; c.lineWidth = lw; c.beginPath(); for (const yy of [-0.3, 0, 0.3]) { c.moveTo(x - r * 0.38, y + r * yy); c.lineTo(x + r * 0.38, y + r * yy); } c.stroke();
  c.beginPath(); c.moveTo(x + r * 0.15, y + r * 0.2); c.lineTo(x + r * 0.32, y + r * 0.4); c.lineTo(x + r * 0.6, y - r * 0.05); c.strokeStyle = '#e8413b'; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.stroke();
});
reg('icon.water', ICON, (c, x, y, s) => { // 浇水：水壶
  const r = s / 2, lw = Math.max(1, s * 0.06);
  c.beginPath(); c.moveTo(x - r * 0.1, y - r * 0.1); c.lineTo(x - r * 0.85, y - r * 0.55); c.lineTo(x - r * 0.75, y - r * 0.38); c.lineTo(x - r * 0.15, y + r * 0.15); fs(c, '#4fa6e8', O, lw);
  rr(c, x - r * 0.25, y - r * 0.35, r * 0.95, r * 0.95, r * 0.25); fs(c, '#6fc0ff', O, lw);
  c.beginPath(); c.arc(x + r * 0.25, y - r * 0.38, r * 0.35, Math.PI, 0); c.strokeStyle = O; c.lineWidth = r * 0.14; c.stroke();
  for (const [dx, dy] of [[-0.95, -0.25], [-1.0, 0.05], [-0.8, 0.2]]) { circle(c, x + r * dx, y + r * dy, r * 0.08); fs(c, '#2f8cf0'); }
});
reg('icon.expand', ICON, (c, x, y, s) => { // 扩地：地块 + 加号
  const r = s / 2;
  c.beginPath(); c.moveTo(x, y - r * 0.5); c.lineTo(x + r * 0.9, y); c.lineTo(x, y + r * 0.5); c.lineTo(x - r * 0.9, y); c.closePath(); fs(c, '#b07a42', O, s * 0.05);
  circle(c, x + r * 0.5, y - r * 0.45, r * 0.38); fs(c, '#3fbf2e', '#1d5a12', s * 0.05);
  c.strokeStyle = '#fff'; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + r * 0.3, y - r * 0.45); c.lineTo(x + r * 0.7, y - r * 0.45); c.moveTo(x + r * 0.5, y - r * 0.65); c.lineTo(x + r * 0.5, y - r * 0.25); c.stroke();
});
reg('icon.formation', ICON, (c, x, y, s) => { // 布阵：3×3 格子 + 两个人
  const r = s / 2;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { rr(c, x - r * 0.8 + i * r * 0.55, y - r * 0.8 + j * r * 0.55, r * 0.48, r * 0.48, r * 0.06); fs(c, (i + j) % 2 ? '#e8d8a8' : '#d8c088', O, s * 0.03); }
  circle(c, x - r * 0.27, y - r * 0.27, r * 0.18); fs(c, '#e8413b', O, s * 0.03); circle(c, x + r * 0.28, y + r * 0.28, r * 0.18); fs(c, '#3b8cf0', O, s * 0.03);
});
reg('icon.idle', ICON, (c, x, y, s) => { // 挂机：小电视 + Zz
  const r = s / 2;
  rr(c, x - r * 0.8, y - r * 0.5, r * 1.6, r * 1.1, r * 0.15); fs(c, '#8a5ad8', O, s * 0.05);
  rr(c, x - r * 0.62, y - r * 0.35, r * 1.24, r * 0.8, r * 0.1); fs(c, '#bde8ff', O, s * 0.03);
  text3(c, 'Zz', x, y + r * 0.05, r * 0.6, '#3a2a8a');
  c.strokeStyle = O; c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(x - r * 0.3, y - r * 0.5); c.lineTo(x - r * 0.5, y - r * 0.85); c.moveTo(x + r * 0.3, y - r * 0.5); c.lineTo(x + r * 0.5, y - r * 0.85); c.stroke();
});
reg('icon.station', ICON, (c, x, y, s) => { // 驻场：小旗插在地上
  const r = s / 2;
  c.beginPath(); c.ellipse(x, y + r * 0.6, r * 0.75, r * 0.25, 0, 0, Math.PI * 2); fs(c, '#6fd04a', O, s * 0.04);
  c.strokeStyle = O; c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.6); c.lineTo(x - r * 0.2, y - r * 0.8); c.stroke();
  c.beginPath(); c.moveTo(x - r * 0.15, y - r * 0.8); c.lineTo(x + r * 0.75, y - r * 0.5); c.lineTo(x - r * 0.15, y - r * 0.2); c.closePath(); fs(c, '#e8413b', O, s * 0.04);
});
reg('icon.aura', ICON, (c, x, y, s) => { // 阵营光环
  const r = s / 2;
  for (let i = 0; i < 3; i++) { circle(c, x, y, r * (0.85 - i * 0.22)); fs(c, ['#ffe27a', '#ffb84a', '#ff7a3a'][i], O, s * 0.03); }
  star(c, x, y, r * 0.3, r * 0.13); fs(c, '#fff');
});
reg('icon.auto', ICON, (c, x, y, s) => { // 自动生产：齿轮
  const r = s / 2; c.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, d = i % 2 ? r * 0.62 : r * 0.85; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  c.closePath(); fs(c, '#9aa4b4', O, s * 0.05); circle(c, x, y, r * 0.28); fs(c, '#ffffff', O, s * 0.04);
});
reg('icon.replant', ICON, (c, x, y, s) => { // 自动续种：小苗 + 循环箭头
  const r = s / 2;
  c.beginPath(); c.arc(x, y, r * 0.75, 0.3, Math.PI * 1.7); c.strokeStyle = O; c.lineWidth = r * 0.22; c.stroke(); c.strokeStyle = '#3fbf2e'; c.lineWidth = r * 0.12; c.stroke();
  const ax = x + Math.cos(Math.PI * 1.7) * r * 0.75, ay = y + Math.sin(Math.PI * 1.7) * r * 0.75;
  c.beginPath(); c.moveTo(ax + r * 0.3, ay - r * 0.05); c.lineTo(ax - r * 0.05, ay - r * 0.3); c.lineTo(ax - r * 0.05, ay + r * 0.2); c.closePath(); fs(c, '#3fbf2e', O, s * 0.04);
  c.strokeStyle = '#2f7a1c'; c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(x, y + r * 0.3); c.lineTo(x, y - r * 0.15); c.stroke();
  c.beginPath(); c.ellipse(x - r * 0.15, y - r * 0.2, r * 0.18, r * 0.1, -0.5, 0, Math.PI * 2); fs(c, '#6fd04a', O, s * 0.03);
  c.beginPath(); c.ellipse(x + r * 0.15, y - r * 0.25, r * 0.18, r * 0.1, 0.5, 0, Math.PI * 2); fs(c, '#6fd04a', O, s * 0.03);
});
reg('icon.boss', ICON, (c, x, y, s) => { // BOSS：枯树精的脸（发光眼）
  const r = s / 2;
  c.beginPath(); c.moveTo(x - r * 0.7, y + r * 0.8); c.lineTo(x - r * 0.75, y - r * 0.3); c.lineTo(x - r * 0.95, y - r * 0.85); c.lineTo(x - r * 0.4, y - r * 0.55); c.lineTo(x, y - r * 0.9); c.lineTo(x + r * 0.4, y - r * 0.55); c.lineTo(x + r * 0.95, y - r * 0.85); c.lineTo(x + r * 0.75, y - r * 0.3); c.lineTo(x + r * 0.7, y + r * 0.8); c.closePath();
  fs(c, '#5a4a6a', O, s * 0.05);
  for (const dx of [-0.32, 0.32]) { circle(c, x + r * dx, y - r * 0.05, r * 0.16); fs(c, '#c8ff5a', '#2a3a10', s * 0.03); }
  c.beginPath(); c.moveTo(x - r * 0.35, y + r * 0.4); for (let i = 0; i <= 6; i++) c.lineTo(x - r * 0.35 + i * r * 0.117, y + r * (0.4 + (i % 2 ? 0.15 : 0))); c.strokeStyle = '#c8ff5a'; c.lineWidth = s * 0.04; c.stroke();
});
reg('icon.kitchen', ICON, (c, x, y, s) => { // 厨房（任务条用）：锅
  const r = s / 2;
  c.beginPath(); c.moveTo(x - r * 0.8, y - r * 0.2); c.lineTo(x + r * 0.8, y - r * 0.2); c.lineTo(x + r * 0.6, y + r * 0.6); c.lineTo(x - r * 0.6, y + r * 0.6); c.closePath(); fs(c, '#5a5a6a', O, s * 0.05);
  rr(c, x - r * 0.9, y - r * 0.35, r * 1.8, r * 0.2, r * 0.1); fs(c, '#7a7a8a', O, s * 0.04);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = r * 0.1; c.lineCap = 'round';
  for (const dx of [-0.3, 0, 0.3]) { c.beginPath(); c.moveTo(x + r * dx, y - r * 0.45); c.quadraticCurveTo(x + r * (dx - 0.15), y - r * 0.65, x + r * dx, y - r * 0.85); c.stroke(); }
});
function text3(c, s, x, y, size, col) { c.font = `bold ${size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }

// ——— 8-01：日历、每日任务、宝箱、七日头像框 ———
reg('icon.calendar', ICON, (c, x, y, s) => { // 日历：红顶 + 白页 + 两个圈 + 「7」
  const r = s / 2, lw = Math.max(1, s * 0.05);
  rr(c, x - r * 0.75, y - r * 0.6, r * 1.5, r * 1.4, r * 0.16); fs(c, '#ffffff', O, lw);
  rr(c, x - r * 0.75, y - r * 0.6, r * 1.5, r * 0.42, r * 0.16); fs(c, '#e8413b', O, lw);
  for (const dx of [-0.38, 0.38]) { rr(c, x + r * dx - r * 0.07, y - r * 0.78, r * 0.14, r * 0.32, r * 0.07); fs(c, '#5a5a6a', O, lw * 0.6); }
  c.font = `bold ${r * 0.9}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a2350'; c.fillText('7', x, y + r * 0.32);
});
reg('icon.daily', ICON, (c, x, y, s) => { // 每日任务：夹板 + 三行勾
  const r = s / 2, lw = Math.max(1, s * 0.05);
  rr(c, x - r * 0.62, y - r * 0.72, r * 1.24, r * 1.5, r * 0.12); fs(c, '#c88a48', O, lw);
  rr(c, x - r * 0.5, y - r * 0.55, r * 1.0, r * 1.22, r * 0.08); fs(c, '#fffaf0', O, lw * 0.7);
  rr(c, x - r * 0.25, y - r * 0.85, r * 0.5, r * 0.28, r * 0.1); fs(c, '#8a8aa8', O, lw * 0.7);
  for (const [i, ok] of [[0, 1], [1, 1], [2, 0]]) { const yy = y - r * 0.28 + i * r * 0.36; c.strokeStyle = ok ? '#2f9a22' : '#c8c0d8'; c.lineWidth = r * 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r * 0.36, yy); c.lineTo(x - r * 0.26, yy + r * 0.1); c.lineTo(x - r * 0.1, yy - r * 0.1); c.stroke(); c.strokeStyle = '#a8a0c0'; c.lineWidth = r * 0.06; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + r * 0.36, yy); c.stroke(); }
});
function chest(c, x, y, s, open, gold) {
  const r = s / 2, lw = Math.max(1, s * 0.05), body = gold ? '#f2b62a' : '#b8743a', dark = gold ? '#a8700a' : '#7a4018';
  rr(c, x - r * 0.8, y - r * 0.15, r * 1.6, r * 0.85, r * 0.1); fs(c, body, O, lw);
  if (open) { c.beginPath(); c.moveTo(x - r * 0.8, y - r * 0.15); c.lineTo(x - r * 0.7, y - r * 0.85); c.lineTo(x + r * 0.7, y - r * 0.85); c.lineTo(x + r * 0.8, y - r * 0.15); c.closePath(); fs(c, dark, O, lw); ell2(c, x, y - r * 0.2, r * 0.6, r * 0.16); fs(c, '#ffe27a'); for (let i = 0; i < 3; i++) { star(c, x + (i - 1) * r * 0.45, y - r * (0.95 + (i % 2) * 0.15), r * 0.16, r * 0.07); fs(c, '#fff8a0'); } }
  else { c.beginPath(); c.moveTo(x - r * 0.8, y - r * 0.15); c.quadraticCurveTo(x, y - r * 0.85, x + r * 0.8, y - r * 0.15); c.closePath(); fs(c, dark, O, lw); }
  rr(c, x - r * 0.8, y - r * 0.2, r * 1.6, r * 0.16, r * 0.05); fs(c, '#ffd23f', O, lw * 0.6);
  rr(c, x - r * 0.14, y - r * 0.18, r * 0.28, r * 0.34, r * 0.06); fs(c, '#ffe27a', O, lw * 0.6);
}
const ell2 = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
reg('icon.chest', ICON, (c, x, y, s) => chest(c, x, y, s, false, false));
reg('icon.chest.open', ICON, (c, x, y, s) => chest(c, x, y, s, true, false));
reg('icon.chest.gold', ICON, (c, x, y, s) => chest(c, x, y, s, false, true));
reg('icon.chest.gold.open', ICON, (c, x, y, s) => chest(c, x, y, s, true, true));
reg('frame.seven', { size: 64, w: 76, h: 76 }, (c, x, y, s) => { // 七日头像框：金色圆环 + 7 颗星 + 底下红飘带
  const r = s / 2;
  c.lineWidth = r * 0.16; c.strokeStyle = '#a8700a'; c.beginPath(); c.arc(x, y, r * 0.9, 0, Math.PI * 2); c.stroke(); c.lineWidth = r * 0.1; c.strokeStyle = '#ffd23f'; c.stroke();
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32; star(c, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 0.13, r * 0.06); fs(c, '#fff8a0', '#a8700a', 1); }
  c.beginPath(); c.moveTo(x - r * 0.6, y + r * 0.72); c.lineTo(x + r * 0.6, y + r * 0.72); c.lineTo(x + r * 0.5, y + r * 0.98); c.lineTo(x - r * 0.5, y + r * 0.98); c.closePath(); fs(c, '#e8413b', '#7a1a10', 1);
});

// ——— 8-02：远征、试炼塔、洗炼石、装备、铁矿 ———
reg('icon.expedition', ICON, (c, x, y, s) => { // 远征：鼓鼓的背包 + 小旗
  const r = s / 2, lw = Math.max(1, s * 0.05);
  rr(c, x - r * 0.55, y - r * 0.45, r * 1.1, r * 1.2, r * 0.3); fs(c, '#c8803a', O, lw);
  rr(c, x - r * 0.4, y + r * 0.05, r * 0.8, r * 0.45, r * 0.12); fs(c, '#a8602a', O, lw * 0.8);
  c.strokeStyle = O; c.lineWidth = lw; c.beginPath(); c.arc(x, y - r * 0.45, r * 0.3, Math.PI, 0); c.stroke();
  c.strokeStyle = '#6a3a16'; c.lineWidth = lw * 1.2; c.beginPath(); c.moveTo(x + r * 0.45, y - r * 0.2); c.lineTo(x + r * 0.62, y - r * 0.95); c.stroke();
  c.beginPath(); c.moveTo(x + r * 0.62, y - r * 0.95); c.lineTo(x + r * 0.95, y - r * 0.82); c.lineTo(x + r * 0.58, y - r * 0.66); c.closePath(); fs(c, '#e8413b', O, lw * 0.7);
});
reg('icon.trial', ICON, (c, x, y, s) => { // 试炼塔：三层石塔 + 尖顶
  const r = s / 2, lw = Math.max(1, s * 0.05);
  for (const [i, w] of [[0, 0.7], [1, 0.58], [2, 0.46]]) { const yy = y + r * 0.55 - i * r * 0.42; rr(c, x - r * w, yy - r * 0.38, r * w * 2, r * 0.42, r * 0.06); fs(c, ['#9a94b0', '#aaa4c0', '#bab4d0'][i], O, lw); rr(c, x - r * 0.08, yy - r * 0.3, r * 0.16, r * 0.22, r * 0.08); fs(c, '#ffd23f', O, lw * 0.6); }
  c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.67); c.lineTo(x, y - r * 1.05); c.lineTo(x + r * 0.5, y - r * 0.67); c.closePath(); fs(c, '#7a4fe0', O, lw);
});
reg('item.washStone', ICON, (c, x, y, s) => { // 洗炼石：蓝紫晶石
  const r = s / 2, lw = Math.max(1, s * 0.05);
  c.beginPath(); c.moveTo(x, y - r * 0.8); c.lineTo(x + r * 0.55, y - r * 0.2); c.lineTo(x + r * 0.35, y + r * 0.7); c.lineTo(x - r * 0.35, y + r * 0.7); c.lineTo(x - r * 0.55, y - r * 0.2); c.closePath();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#a8e0ff'); g.addColorStop(0.5, '#6a8af0'); g.addColorStop(1, '#7a3ac8'); fs(c, g, '#1a1a5a', lw);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(x, y - r * 0.8); c.lineTo(x - r * 0.1, y + r * 0.7); c.moveTo(x - r * 0.55, y - r * 0.2); c.lineTo(x + r * 0.55, y - r * 0.2); c.stroke();
  star(c, x + r * 0.5, y - r * 0.6, r * 0.16, r * 0.06); fs(c, '#fff');
});
reg('item.equip', ICON, (c, x, y, s) => { // 装备：木盾 + 斜剑
  const r = s / 2, lw = Math.max(1, s * 0.05);
  c.save(); c.translate(x + r * 0.1, y); c.rotate(-0.7); rr(c, -r * 0.08, -r * 0.85, r * 0.16, r * 1.3, r * 0.05); fs(c, '#e0e4f0', O, lw); rr(c, -r * 0.28, r * 0.4, r * 0.56, r * 0.12, r * 0.05); fs(c, '#c8a050', O, lw * 0.8); rr(c, -r * 0.07, r * 0.5, r * 0.14, r * 0.35, r * 0.05); fs(c, '#8a5a2a', O, lw * 0.8); c.restore();
  c.beginPath(); c.moveTo(x - r * 0.75, y - r * 0.45); c.lineTo(x - r * 0.05, y - r * 0.45); c.lineTo(x - r * 0.05, y + r * 0.05); c.quadraticCurveTo(x - r * 0.4, y + r * 0.75, x - r * 0.4, y + r * 0.75); c.quadraticCurveTo(x - r * 0.75, y + r * 0.4, x - r * 0.75, y + r * 0.05); c.closePath(); fs(c, '#c8803a', O, lw);
  circle(c, x - r * 0.4, y, r * 0.14); fs(c, '#ffd23f', O, lw * 0.7);
});
reg('item.iron', ICON, (c, x, y, s) => { // 铁矿：灰黑石块带亮点
  const r = s / 2, lw = Math.max(1, s * 0.05);
  c.beginPath(); c.moveTo(x - r * 0.7, y + r * 0.4); c.lineTo(x - r * 0.5, y - r * 0.4); c.lineTo(x + r * 0.1, y - r * 0.65); c.lineTo(x + r * 0.7, y - r * 0.2); c.lineTo(x + r * 0.6, y + r * 0.55); c.closePath(); fs(c, '#6a6a7a', O, lw);
  for (const [dx, dy] of [[-0.3, 0], [0.2, -0.2], [0.3, 0.25]]) { c.beginPath(); c.moveTo(x + dx * r, y + dy * r - r * 0.12); c.lineTo(x + dx * r + r * 0.1, y + dy * r); c.lineTo(x + dx * r, y + dy * r + r * 0.12); c.lineTo(x + dx * r - r * 0.1, y + dy * r); c.closePath(); fs(c, '#d8e0f0'); }
});
// 第五批（10-01）：世界（小地图卷 + 旗）、世界 BOSS（紫角 + 红眼）
reg('icon.world', ICON, (c, x, y, s) => {
  const k = s / 40;
  c.beginPath(); c.moveTo(x - 15 * k, y - 10 * k); c.lineTo(x - 5 * k, y - 14 * k); c.lineTo(x + 5 * k, y - 10 * k); c.lineTo(x + 15 * k, y - 14 * k); c.lineTo(x + 15 * k, y + 12 * k); c.lineTo(x + 5 * k, y + 16 * k); c.lineTo(x - 5 * k, y + 12 * k); c.lineTo(x - 15 * k, y + 16 * k); c.closePath(); fs(c, '#e8d8a0', '#5a3a1a', 1.6 * k);
  c.fillStyle = '#7ac85a'; c.beginPath(); c.ellipse(x - 4 * k, y + 2 * k, 7 * k, 5 * k, 0.3, 0, Math.PI * 2); c.fill(); c.fillStyle = '#5aa0e6'; c.beginPath(); c.ellipse(x + 8 * k, y + 6 * k, 4 * k, 3 * k, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(90,58,26,.5)'; c.lineWidth = 1 * k; for (const dx of [-5, 5]) { c.beginPath(); c.moveTo(x + dx * k, y - 12 * k); c.lineTo(x + dx * k, y + 14 * k); c.stroke(); }
  c.strokeStyle = '#4a3020'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x + 4 * k, y + 2 * k); c.lineTo(x + 4 * k, y - 16 * k); c.stroke(); c.beginPath(); c.moveTo(x + 4 * k, y - 16 * k); c.lineTo(x + 14 * k, y - 13 * k); c.lineTo(x + 4 * k, y - 9 * k); fs(c, '#e8413b', '#7a1a10', 1 * k);
});
reg('icon.wboss', ICON, (c, x, y, s) => {
  const k = s / 40; circle(c, x, y + 2 * k, 14 * k); fs(c, '#7a4ac8', '#2a1048', 1.6 * k);
  for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(x + sx * 7 * k, y - 8 * k); c.lineTo(x + sx * 14 * k, y - 20 * k); c.lineTo(x + sx * 11 * k, y - 6 * k); fs(c, '#f2e8d0', '#5a4a3a', 1 * k); }
  for (const sx of [-1, 1]) { c.save(); c.shadowColor = '#ff5a5a'; c.shadowBlur = 5 * k; circle(c, x + sx * 5 * k, y, 2.8 * k); fs(c, '#ff5a5a'); c.restore(); }
  c.beginPath(); c.moveTo(x - 6 * k, y + 8 * k); c.lineTo(x - 3 * k, y + 11 * k); c.lineTo(x, y + 8 * k); c.lineTo(x + 3 * k, y + 11 * k); c.lineTo(x + 6 * k, y + 8 * k); c.strokeStyle = '#fff'; c.lineWidth = 1.4 * k; c.stroke();
});
// 联盟币（10-02）：紫色硬币 + 麦穗
reg('icon.allycoin', ICON, (c, x, y, s) => {
  const k = s / 40; circle(c, x, y, 15 * k); fs(c, '#9a6ad8', '#3a1a7a', 1.8 * k); circle(c, x, y, 11 * k); fs(c, '#b88af0', '#6a3ab0', 1 * k);
  c.strokeStyle = '#ffe25a'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x, y + 8 * k); c.lineTo(x, y - 8 * k); c.stroke();
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(x + sx * 3 * k, y - 5 * k + i * 4 * k, 2.6 * k, 1.4 * k, sx * 0.6, 0, Math.PI * 2); c.fillStyle = '#ffe25a'; c.fill(); }
});
