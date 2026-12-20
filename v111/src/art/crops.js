// 作物（开发2）：设计04 第二节「果实画法」。
//   crop.<id>.<0～3>：地块上的 4 个阶段（种子 → 芽 → 长高 → 成熟）；(x, y) = 地块中心，size = 地块宽
//   crop.<id>：收下来的东西（仓库 / 订单格子用）；(x, y) = 中心，size = 格子里的大小
//   seed.<id>：种子袋（种子面板用）
// 每种作物颜色 + 形状都不同；成熟时轻轻晃（界面贴图时 rot = cropSway(t, x)）+ 每 3 秒闪一下（界面贴 fx.sparkle，见 cropSparkle）。
import { reg, ICON, rr, star, circle, fs } from './draw.js';
import { leaf, ell, rng } from './iso.js';

const LN = '#24521a';        // 叶子描边
const LEAF = '#5fb83a', LEAF2 = '#3f8f28', LEAFHI = '#8fdc5c';

// ——— 果实 / 收获物（中心 x,y，k = 缩放：1 ≈ 宽 16 像素）———
const F = {
  cabbage(c, x, y, k) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; ell(c, x + Math.cos(a) * 5 * k, y + Math.sin(a) * 3.2 * k, 6 * k, 4.6 * k, a); fs(c, i % 2 ? '#4fae32' : '#3f9a28', LN, 1.1 * k); c.strokeStyle = 'rgba(240,250,230,.9)'; c.lineWidth = 1.3 * k; c.beginPath(); c.moveTo(x + Math.cos(a) * 1.5 * k, y + Math.sin(a) * 1 * k); c.lineTo(x + Math.cos(a) * 8 * k, y + Math.sin(a) * 5 * k); c.stroke(); }
    ell(c, x, y - 1 * k, 4.6 * k, 3.6 * k); fs(c, '#f4f8e8', LN, 1 * k);
    c.strokeStyle = 'rgba(60,110,30,.6)'; c.lineWidth = 0.8 * k; c.beginPath(); c.moveTo(x - 2 * k, y - 1 * k); c.quadraticCurveTo(x, y - 3 * k, x + 2 * k, y - 1 * k); c.stroke();
  },
  radish(c, x, y, k) { // 白长条 + 顶上红
    for (const a of [-0.45, 0, 0.45]) leaf(c, x, y - 7 * k, 8 * k, 3 * k, a, LEAF, LN, 0.9 * k);
    c.beginPath(); c.moveTo(x - 4 * k, y - 6 * k); c.quadraticCurveTo(x - 4.5 * k, y + 4 * k, x, y + 10 * k); c.quadraticCurveTo(x + 4.5 * k, y + 4 * k, x + 4 * k, y - 6 * k); c.closePath();
    fs(c, '#fbfbf2', '#6a5a5a', 1.1 * k);
    c.save(); c.clip(); c.fillStyle = '#e8435a'; c.fillRect(x - 6 * k, y - 8 * k, 12 * k, 5 * k); c.restore();
    c.beginPath(); c.moveTo(x - 4 * k, y - 6 * k); c.quadraticCurveTo(x - 4.5 * k, y + 4 * k, x, y + 10 * k); c.quadraticCurveTo(x + 4.5 * k, y + 4 * k, x + 4 * k, y - 6 * k); c.closePath();
    fs(c, null, '#6a5a5a', 1.1 * k);
    c.strokeStyle = 'rgba(120,110,110,.5)'; c.lineWidth = 0.7 * k; c.beginPath(); c.moveTo(x - 2 * k, y + 1 * k); c.lineTo(x - 0.5 * k, y + 1.5 * k); c.moveTo(x + 1 * k, y + 4 * k); c.lineTo(x + 2.5 * k, y + 4.3 * k); c.stroke();
  },
  lettuce(c, x, y, k) { // 嫩黄绿卷叶球：外圈大波浪叶边 + 中间明显卷心（跟小白菜的深绿圆叶分开）
    const R = 8.5 * k;
    c.beginPath();
    for (let i = 0; i <= 42; i++) { const a = (i / 42) * Math.PI * 2, r = R * (1 + 0.16 * Math.sin(a * 7)); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86); }
    c.closePath(); fs(c, '#d4ee4a', '#6a8a10', 1.3 * k);
    c.beginPath();
    for (let i = 0; i <= 30; i++) { const a = (i / 30) * Math.PI * 2, r = R * 0.68 * (1 + 0.1 * Math.sin(a * 6 + 1)); c.lineTo(x + Math.cos(a) * r, y - 0.8 * k + Math.sin(a) * r * 0.86); }
    c.closePath(); fs(c, '#eefa8a', '#8aa820', 1 * k);
    c.strokeStyle = '#7a9a18'; c.lineWidth = 1.2 * k; c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i <= 26; i++) { const a = i * 0.42, r = 0.4 * k + i * 0.17 * k; c.lineTo(x + Math.cos(a) * r, y - 1 * k + Math.sin(a) * r * 0.86); } c.stroke();
  },
  scallion(c, x, y, k) { // 一捆：白根 + 细长绿管
    c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const bx = x + i * 1.6 * k;
      c.strokeStyle = '#1f6b26'; c.lineWidth = 3.2 * k; c.beginPath(); c.moveTo(bx, y + 1 * k); c.lineTo(bx + i * 1.4 * k, y - 11 * k); c.stroke();
      c.strokeStyle = '#3fb84a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(bx, y + 1 * k); c.lineTo(bx + i * 1.4 * k, y - 11 * k); c.stroke();
      c.strokeStyle = '#8a8a7a'; c.lineWidth = 3.2 * k; c.beginPath(); c.moveTo(bx, y + 1 * k); c.lineTo(bx, y + 9 * k); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(bx, y + 1 * k); c.lineTo(bx, y + 9 * k); c.stroke();
    }
    c.fillStyle = '#d94a3a'; c.fillRect(x - 5 * k, y + 2 * k, 10 * k, 2 * k);
    c.strokeStyle = '#d8c8a0'; c.lineWidth = 0.6 * k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * 1.6 * k, y + 9 * k); c.lineTo(x + i * 1.6 * k + i * 0.6 * k, y + 11 * k); c.stroke(); }
  },
  carrot(c, x, y, k) { // 橙色倒三角 + 绿缨
    for (const a of [-0.5, -0.15, 0.2, 0.5]) leaf(c, x, y - 6 * k, 9 * k, 2.4 * k, a, '#4fae32', LN, 0.8 * k);
    c.beginPath(); c.moveTo(x - 5 * k, y - 6 * k); c.quadraticCurveTo(x, y - 8 * k, x + 5 * k, y - 6 * k); c.quadraticCurveTo(x + 3 * k, y + 4 * k, x, y + 11 * k); c.quadraticCurveTo(x - 3 * k, y + 4 * k, x - 5 * k, y - 6 * k); c.closePath();
    const g = c.createLinearGradient(x - 5 * k, 0, x + 5 * k, 0); g.addColorStop(0, '#ffa23a'); g.addColorStop(1, '#e8701a');
    fs(c, g, '#8a3a08', 1.1 * k);
    c.strokeStyle = '#b8500e'; c.lineWidth = 0.8 * k; for (const yy of [-2, 2, 6]) { c.beginPath(); c.moveTo(x - 2.5 * k, y + yy * k); c.lineTo(x - 0.5 * k, y + (yy + 0.5) * k); c.stroke(); }
  },
  potato(c, x, y, k) { // 土黄椭圆、有小点
    const one = (px, py, rx, ry, rot) => {
      ell(c, px, py, rx, ry, rot); fs(c, '#d8b06a', '#6a4a1c', 1.1 * k);
      ell(c, px - rx * 0.3, py - ry * 0.35, rx * 0.35, ry * 0.2, rot); fs(c, 'rgba(255,240,200,.55)');
      const R = rng(Math.round(px * 7 + py)); for (let i = 0; i < 4; i++) { circle(c, px + (R() - 0.5) * rx * 1.2, py + (R() - 0.5) * ry * 1.1, 0.8 * k); fs(c, '#8a6530'); }
    };
    one(x + 3 * k, y - 2 * k, 6.5 * k, 5 * k, 0.3); one(x - 3 * k, y + 2.5 * k, 7.5 * k, 5.5 * k, -0.2);
  },
  tomato(c, x, y, k) {
    circle(c, x, y + 1 * k, 7.5 * k);
    const g = c.createRadialGradient(x - 3 * k, y - 2 * k, 1, x, y, 9 * k); g.addColorStop(0, '#ff7a6a'); g.addColorStop(1, '#d8231c');
    fs(c, g, '#7a1210', 1.2 * k);
    star(c, x, y - 5.5 * k, 4.5 * k, 1.6 * k, 5); fs(c, '#3fa82e', LN, 0.9 * k);
    ell(c, x - 3 * k, y - 1 * k, 1.8 * k, 1.1 * k, -0.6); fs(c, 'rgba(255,255,255,.7)');
  },
  cucumber(c, x, y, k) { // 深绿长条带刺点
    c.save(); c.translate(x, y); c.rotate(-0.5);
    rr(c, -4 * k, -11 * k, 8 * k, 22 * k, 4 * k); fs(c, '#2f7a2a', '#123d10', 1.2 * k);
    c.fillStyle = '#4fa63a'; rr(c, -2.5 * k, -9 * k, 2.4 * k, 18 * k, 1.2 * k); c.fill();
    const R = rng(3); for (let i = 0; i < 8; i++) { circle(c, (R() - 0.5) * 5 * k, (R() - 0.5) * 18 * k, 0.6 * k); fs(c, '#dff7b0'); }
    ell(c, 0, -11.5 * k, 2 * k, 1.2 * k); fs(c, '#f5d23a', '#8a6a08', 0.6 * k);
    c.restore();
  },
  eggplant(c, x, y, k) { // 紫色长弯 + 绿帽
    c.beginPath(); c.moveTo(x - 3 * k, y - 7 * k);
    c.bezierCurveTo(x - 8 * k, y + 2 * k, x - 4 * k, y + 12 * k, x + 3 * k, y + 10 * k);
    c.bezierCurveTo(x + 8 * k, y + 8 * k, x + 4 * k, y - 2 * k, x + 2 * k, y - 7 * k); c.closePath();
    const g = c.createLinearGradient(x - 6 * k, 0, x + 6 * k, 0); g.addColorStop(0, '#8a4ad8'); g.addColorStop(1, '#4a1a8a');
    fs(c, g, '#2a0a50', 1.2 * k);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.4 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 3.5 * k, y - 2 * k); c.quadraticCurveTo(x - 4.5 * k, y + 4 * k, x - 1 * k, y + 7 * k); c.stroke();
    c.beginPath(); c.moveTo(x - 4.5 * k, y - 6 * k); c.lineTo(x - 1 * k, y - 3 * k); c.lineTo(x + 0.5 * k, y - 6.5 * k); c.lineTo(x + 3 * k, y - 3.5 * k); c.lineTo(x + 3.5 * k, y - 7.5 * k); c.quadraticCurveTo(x, y - 9 * k, x - 4.5 * k, y - 6 * k);
    fs(c, '#4fae32', LN, 0.9 * k);
    c.strokeStyle = '#3a7a22'; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(x - 0.5 * k, y - 8 * k); c.lineTo(x + 0.5 * k, y - 11 * k); c.stroke();
  },
  pepper(c, x, y, k) { // 亮绿方胖（三瓣）
    c.beginPath();
    c.moveTo(x - 6 * k, y - 4 * k);
    c.quadraticCurveTo(x - 7.5 * k, y + 5 * k, x - 4 * k, y + 8 * k); c.quadraticCurveTo(x - 2 * k, y + 9.5 * k, x, y + 7.5 * k);
    c.quadraticCurveTo(x + 2 * k, y + 9.5 * k, x + 4 * k, y + 8 * k); c.quadraticCurveTo(x + 7.5 * k, y + 5 * k, x + 6 * k, y - 4 * k);
    c.quadraticCurveTo(x, y - 7 * k, x - 6 * k, y - 4 * k); c.closePath();
    const g = c.createLinearGradient(x - 6 * k, 0, x + 6 * k, 0); g.addColorStop(0, '#9cf04a'); g.addColorStop(1, '#3fae1e');
    fs(c, g, '#1a5a0c', 1.2 * k);
    c.strokeStyle = 'rgba(30,100,15,.6)'; c.lineWidth = 0.9 * k; c.beginPath(); c.moveTo(x - 1.5 * k, y - 3 * k); c.quadraticCurveTo(x - 2 * k, y + 3 * k, x, y + 7 * k); c.moveTo(x + 2 * k, y - 3 * k); c.quadraticCurveTo(x + 2.5 * k, y + 3 * k, x + 1 * k, y + 7 * k); c.stroke();
    ell(c, x - 3.5 * k, y - 0.5 * k, 1.2 * k, 3 * k, 0.1); fs(c, 'rgba(255,255,255,.6)');
    c.strokeStyle = '#2f6a1a'; c.lineWidth = 2 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - 5.5 * k); c.quadraticCurveTo(x + 1 * k, y - 9 * k, x + 3 * k, y - 9.5 * k); c.stroke();
  },
  corn(c, x, y, k) { // 玉米：黄色玉米棒 + 绿皮
    c.save(); c.translate(x, y); c.rotate(-0.35);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(0, 9 * k); c.quadraticCurveTo(sx * 8 * k, 0, sx * 4 * k, -10 * k); c.quadraticCurveTo(sx * 3 * k, 0, 0, 9 * k); fs(c, '#6fbf3a', LN, 1 * k); }
    rr(c, -4.2 * k, -11 * k, 8.4 * k, 18 * k, 4 * k); fs(c, '#ffd23f', '#8a6a08', 1.2 * k);
    c.fillStyle = '#e8a818'; for (let r = 0; r < 6; r++) for (let q = 0; q < 2; q++) { c.beginPath(); c.ellipse((q ? 1.6 : -1.6) * k, (-8 + r * 2.8) * k, 1.2 * k, 1 * k, 0, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#c8a050'; c.lineWidth = 0.8 * k; for (const dx of [-1, 0, 1]) { c.beginPath(); c.moveTo(dx * k, -11 * k); c.lineTo(dx * 2 * k, -15 * k); c.stroke(); }
    c.restore();
  },
  pumpkin(c, x, y, k) { // 南瓜：橙色大扁圆 + 棱 + 绿柄
    for (const [dx, rx] of [[-5, 5.5], [5, 5.5], [0, 6.5]]) { c.beginPath(); c.ellipse(x + dx * k, y + 1 * k, rx * k, 7.5 * k, 0, 0, Math.PI * 2); fs(c, dx ? '#f08a1a' : '#ff9e2a', '#8a3a08', 1.2 * k); }
    c.strokeStyle = 'rgba(160,70,10,.6)'; c.lineWidth = 0.9 * k; for (const dx of [-3, 3]) { c.beginPath(); c.moveTo(x + dx * k, y - 5.5 * k); c.quadraticCurveTo(x + dx * 1.5 * k, y + 1 * k, x + dx * k, y + 8 * k); c.stroke(); }
    ell(c, x - 6 * k, y - 1 * k, 1.4 * k, 3 * k); fs(c, 'rgba(255,255,255,.45)');
    rr(c, x - 1.2 * k, y - 10 * k, 2.4 * k, 5 * k, 1 * k); fs(c, '#4a7a22', LN, 0.8 * k);
    leaf(c, x + 1 * k, y - 8 * k, 6 * k, 3 * k, 1.1, '#4fae32', LN, 0.7 * k);
  },
  strawberry(c, x, y, k) { // 红心形 + 白点 + 绿叶帽
    c.beginPath(); c.moveTo(x, y + 9 * k);
    c.bezierCurveTo(x - 9 * k, y + 2 * k, x - 8 * k, y - 7 * k, x - 2.5 * k, y - 5.5 * k);
    c.quadraticCurveTo(x, y - 4.5 * k, x + 2.5 * k, y - 5.5 * k);
    c.bezierCurveTo(x + 8 * k, y - 7 * k, x + 9 * k, y + 2 * k, x, y + 9 * k); c.closePath();
    const g = c.createRadialGradient(x - 2 * k, y - 2 * k, 1, x, y, 10 * k); g.addColorStop(0, '#ff6a6a'); g.addColorStop(1, '#d01a32');
    fs(c, g, '#6a0a14', 1.2 * k);
    for (const [dx, dy] of [[-3, -1], [1, -2], [4, 0], [-4, 3], [0, 2], [3, 4], [-1, 6]]) { ell(c, x + dx * k, y + dy * k, 0.7 * k, 1 * k); fs(c, '#fff6c8'); }
    for (let i = 0; i < 5; i++) leaf(c, x, y - 5 * k, 4.5 * k, 1.8 * k, -1.6 + i * 0.8, '#3fae32', LN, 0.7 * k);
  },

  // ——— 第四批中期作物（8-05）———
  wheat(c, x, y, k) { // 小麦：三根金色麦穗扎一捆
    c.lineCap = 'round';
    for (const a of [-0.35, 0, 0.35]) {
      c.save(); c.translate(x, y + 8 * k); c.rotate(a);
      c.strokeStyle = '#b8902a'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -12 * k); c.stroke();
      for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { ell(c, sd * 1.6 * k, -12 * k - i * 2.4 * k, 1.5 * k, 2.2 * k, sd * 0.4); fs(c, '#f2c64a', '#8a6410', 0.6 * k); }
      c.strokeStyle = '#d8b050'; c.lineWidth = 0.6 * k; c.beginPath(); c.moveTo(0, -23 * k); c.lineTo(0, -27 * k); c.stroke();
      c.restore();
    }
    rr(c, x - 4 * k, y + 2 * k, 8 * k, 3 * k, 1 * k); fs(c, '#c8402a', '#5a1a08', 0.7 * k);
  },
  watermelon(c, x, y, k) { // 西瓜：深绿条纹大椭圆
    c.beginPath(); c.ellipse(x, y + 1 * k, 10.5 * k, 8.5 * k, -0.15, 0, Math.PI * 2); fs(c, '#4fae3a', '#1f4a14', 1.3 * k);
    c.save(); c.beginPath(); c.ellipse(x, y + 1 * k, 10.5 * k, 8.5 * k, -0.15, 0, Math.PI * 2); c.clip();
    c.strokeStyle = '#1f6a1a'; c.lineWidth = 2 * k; for (const dx of [-7, -2.5, 2, 6.5]) { c.beginPath(); c.moveTo(x + dx * k, y - 9 * k); c.bezierCurveTo(x + (dx + 2) * k, y - 3 * k, x + (dx - 2) * k, y + 4 * k, x + dx * k, y + 10 * k); c.stroke(); }
    c.restore(); ell(c, x - 4 * k, y - 3 * k, 2.5 * k, 1.5 * k, -0.4); fs(c, 'rgba(255,255,255,.4)');
    rr(c, x + 6 * k, y - 8 * k, 1.6 * k, 3 * k, 0.8 * k); fs(c, '#5a4a1a');
  },
  chili(c, x, y, k) { // 辣椒：红色细长弯 + 绿帽
    c.beginPath(); c.moveTo(x - 3 * k, y - 7 * k); c.quadraticCurveTo(x + 6 * k, y - 6 * k, x + 4 * k, y + 2 * k); c.quadraticCurveTo(x + 2 * k, y + 9 * k, x - 4 * k, y + 11 * k); c.quadraticCurveTo(x + 0 * k, y + 3 * k, x - 3 * k, y - 7 * k); fs(c, '#e8281a', '#6a0a08', 1.1 * k);
    ell(c, x + 1 * k, y - 3 * k, 1 * k, 3 * k, 0.3); fs(c, 'rgba(255,255,255,.5)');
    c.beginPath(); c.moveTo(x - 5 * k, y - 7 * k); c.quadraticCurveTo(x - 1 * k, y - 10 * k, x + 2 * k, y - 7 * k); c.lineTo(x - 2 * k, y - 5 * k); c.closePath(); fs(c, '#3f8f28', LN, 0.8 * k);
    c.strokeStyle = '#3f8f28'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x - 1.5 * k, y - 8.5 * k); c.quadraticCurveTo(x - 2 * k, y - 12 * k, x + 1 * k, y - 13 * k); c.stroke();
  },
  garlic(c, x, y, k) { // 大蒜：白色瓣瓣 + 淡紫纹 + 尖顶 + 须根
    c.strokeStyle = '#c8b890'; c.lineWidth = 0.8 * k; for (const dx of [-3, -1, 1, 3]) { c.beginPath(); c.moveTo(x + dx * k, y + 8 * k); c.lineTo(x + dx * 1.4 * k, y + 11 * k); c.stroke(); }
    c.beginPath(); c.moveTo(x, y - 10 * k); c.bezierCurveTo(x + 13 * k, y - 4 * k, x + 11 * k, y + 9 * k, x, y + 8 * k); c.bezierCurveTo(x - 11 * k, y + 9 * k, x - 13 * k, y - 4 * k, x, y - 10 * k); fs(c, '#fbf6ee', '#7a6a5a', 1.2 * k);
    c.strokeStyle = 'rgba(160,110,180,.6)'; c.lineWidth = 0.9 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + dx * 0.3 * k, y - 8 * k); c.quadraticCurveTo(x + dx * 1.4 * k, y, x + dx * 0.8 * k, y + 7 * k); c.stroke(); }
    c.beginPath(); c.moveTo(x - 1.5 * k, y - 9 * k); c.lineTo(x, y - 14 * k); c.lineTo(x + 1.5 * k, y - 9 * k); fs(c, '#e8dcc8', '#7a6a5a', 0.8 * k);
  },
  onion(c, x, y, k) { // 洋葱：紫红圆球 + 竖纹 + 顶上绿芽
    c.beginPath(); c.moveTo(x, y - 9 * k); c.bezierCurveTo(x + 12 * k, y - 4 * k, x + 10 * k, y + 9 * k, x, y + 9 * k); c.bezierCurveTo(x - 10 * k, y + 9 * k, x - 12 * k, y - 4 * k, x, y - 9 * k);
    const g = c.createRadialGradient(x - 3 * k, y - 2 * k, 1, x, y, 11 * k); g.addColorStop(0, '#d86aa8'); g.addColorStop(1, '#8a2a6a'); fs(c, g, '#4a0a3a', 1.2 * k);
    c.strokeStyle = 'rgba(255,220,240,.45)'; c.lineWidth = 0.8 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(x, y - 8 * k); c.quadraticCurveTo(x + dx * 1.5 * k, y, x + dx * 0.5 * k, y + 8 * k); c.stroke(); }
    leaf(c, x, y - 9 * k, 6 * k, 1.6 * k, -1.8, '#5fb83a', LN, 0.6 * k); leaf(c, x, y - 9 * k, 5 * k, 1.4 * k, -1.2, '#4fae32', LN, 0.6 * k);
  },
  pea(c, x, y, k) { // 豌豆：裂开的绿豆荚 + 一排圆豆
    c.save(); c.translate(x, y); c.rotate(-0.4);
    c.beginPath(); c.moveTo(-12 * k, 0); c.quadraticCurveTo(0, -9 * k, 12 * k, -1 * k); c.quadraticCurveTo(0, 7 * k, -12 * k, 0); fs(c, '#7ecf4a', '#2a5a14', 1.2 * k);
    for (let i = 0; i < 5; i++) { circle(c, (-7 + i * 3.5) * k, -1.5 * k, 2 * k); fs(c, '#a8e86a', '#3a7a1a', 0.7 * k); }
    c.beginPath(); c.moveTo(-12 * k, 0); c.quadraticCurveTo(0, -11 * k, 12 * k, -1 * k); c.strokeStyle = '#3a7a1a'; c.lineWidth = 1 * k; c.stroke();
    c.restore();
  },
  rice(c, x, y, k0) { // 稻米：一捆垂下来的金黄稻穗
    const k = k0 * 1.35; y -= 2 * k0; x -= 3 * k0;
    c.lineCap = 'round';
    for (const a of [-0.3, 0.05, 0.35]) {
      const bx = x + a * 10 * k;
      c.strokeStyle = '#a8902a'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x, y + 10 * k); c.quadraticCurveTo(bx, y - 6 * k, bx + 7 * k, y - 4 * k); c.stroke();
      for (let i = 0; i < 5; i++) { ell(c, bx + (1 + i * 1.6) * k, y - 6 * k + i * 1.8 * k, 1.7 * k, 1.2 * k, 0.6); fs(c, '#f2d24a', '#8a6a10', 0.5 * k); }
    }
    rr(c, x - 3.5 * k, y + 5 * k, 7 * k, 2.6 * k, 1 * k); fs(c, '#c8a050', '#5a3a08', 0.6 * k);
  },
  sugarcane(c, x, y, k) { // 甘蔗：两节紫绿竹节 + 顶上叶子
    for (const [dx, a] of [[-3, -0.12], [3, 0.12]]) {
      c.save(); c.translate(x + dx * k, y + 10 * k); c.rotate(a);
      rr(c, -2.4 * k, -20 * k, 4.8 * k, 20 * k, 1.5 * k); fs(c, '#8a4a8a', '#3a1a3a', 1 * k);
      c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-1.5 * k, -19 * k, 1 * k, 18 * k);
      c.strokeStyle = '#c8a8c8'; c.lineWidth = 1 * k; for (const yy of [-7, -14]) { c.beginPath(); c.moveTo(-2.4 * k, yy * k); c.lineTo(2.4 * k, yy * k); c.stroke(); }
      leaf(c, 0, -20 * k, 8 * k, 1.6 * k, -1.2 + dx * 0.2, '#6fbf3a', LN, 0.6 * k);
      c.restore();
    }
  },
  blueberry(c, x, y, k) { // 蓝莓：四颗蓝紫圆果 + 小冠
    for (const [dx, dy, r] of [[-4.5, 2, 5], [4.5, 3, 4.6], [0, -3, 5.2], [1, 6, 4.2]]) {
      circle(c, x + dx * k, y + dy * k, r * k); const g = c.createRadialGradient(x + (dx - 1.5) * k, y + (dy - 1.5) * k, 0.5, x + dx * k, y + dy * k, r * k); g.addColorStop(0, '#8aa8f0'); g.addColorStop(1, '#3a3a9a'); fs(c, g, '#1a1a5a', 1 * k);
      star(c, x + dx * k, y + (dy - r * 0.55) * k, 1.4 * k, 0.6 * k, 5, 0); fs(c, '#2a2a6a');
    }
    leaf(c, x - 1 * k, y - 8 * k, 6 * k, 2.6 * k, -2.4, '#4fae32', LN, 0.6 * k);
  },
  grape(c, x, y, k) { // 葡萄：一串紫色圆珠 + 叶子 + 梗
    const rows = [[-6, -6, 3], [-3, -2, 3], [0, 2, 2], [0, 6, 1]];
    for (const [x0, yy, n] of rows) for (let i = 0; i < n; i++) { const px = x + (x0 + i * 6 - (n === 3 ? 0 : -3)) * k * 0.9, py = y + yy * k; circle(c, px, py, 3.4 * k); const g = c.createRadialGradient(px - 1 * k, py - 1 * k, 0.4, px, py, 3.4 * k); g.addColorStop(0, '#c08ae0'); g.addColorStop(1, '#6a2a9a'); fs(c, g, '#3a0a5a', 0.8 * k); }
    c.strokeStyle = '#6a4a1a'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x, y - 9 * k); c.quadraticCurveTo(x + 1 * k, y - 12 * k, x + 3 * k, y - 13 * k); c.stroke();
    leaf(c, x + 2 * k, y - 11 * k, 7 * k, 4 * k, -0.6, '#5fb83a', LN, 0.7 * k);
  },
  cotton(c, x, y, k) { // 棉花：白色蓬蓬棉团 + 褐色花托
    for (const [dx, dy] of [[-5, 2], [5, 2], [0, 4], [-2.5, -3], [3, -3]]) { circle(c, x + dx * k, y + dy * k - 2 * k, 5 * k); fs(c, '#ffffff', '#a8a0b8', 0.9 * k); }
    for (const a of [-0.9, 0, 0.9]) { c.save(); c.translate(x, y + 8 * k); c.rotate(a); c.beginPath(); c.moveTo(-2 * k, 0); c.lineTo(0, -6 * k); c.lineTo(2 * k, 0); c.closePath(); fs(c, '#8a5a2a', '#3a2008', 0.7 * k); c.restore(); }
    ell(c, x - 3 * k, y - 6 * k, 2 * k, 1.2 * k); fs(c, 'rgba(255,255,255,.9)');
  },
  // 果树的果子（8-05）：苹果、橙子、桃
  apple(c, x, y, k) {
    c.beginPath(); c.moveTo(x, y - 6 * k); c.bezierCurveTo(x + 11 * k, y - 11 * k, x + 12 * k, y + 8 * k, x, y + 9 * k); c.bezierCurveTo(x - 12 * k, y + 8 * k, x - 11 * k, y - 11 * k, x, y - 6 * k);
    const g = c.createRadialGradient(x - 3 * k, y - 2 * k, 1, x, y, 11 * k); g.addColorStop(0, '#ff6a5a'); g.addColorStop(1, '#c81a1a'); fs(c, g, '#5a0a0a', 1.2 * k);
    ell(c, x - 4 * k, y - 2 * k, 1.6 * k, 3 * k, 0.3); fs(c, 'rgba(255,255,255,.45)');
    c.strokeStyle = '#5a3a1a'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x, y - 6 * k); c.lineTo(x + 1 * k, y - 11 * k); c.stroke();
    leaf(c, x + 1 * k, y - 10 * k, 6 * k, 2.6 * k, -0.4, '#5fb83a', LN, 0.6 * k);
  },
  orange(c, x, y, k) {
    circle(c, x, y + 1 * k, 9.5 * k); const g = c.createRadialGradient(x - 3 * k, y - 2 * k, 1, x, y, 10 * k); g.addColorStop(0, '#ffc04a'); g.addColorStop(1, '#f07a10'); fs(c, g, '#7a3a04', 1.2 * k);
    for (const [dx, dy] of [[-3, -1], [2, 3], [4, -3], [-1, 5], [-5, 3]]) { circle(c, x + dx * k, y + dy * k, 0.5 * k); fs(c, 'rgba(160,70,0,.4)'); }
    ell(c, x - 4 * k, y - 3 * k, 2 * k, 1.4 * k, -0.5); fs(c, 'rgba(255,255,255,.45)');
    leaf(c, x + 1 * k, y - 8 * k, 6 * k, 2.6 * k, -0.6, '#3f8f28', LN, 0.6 * k);
  },
  peach(c, x, y, k) {
    c.beginPath(); c.moveTo(x, y - 9 * k); c.bezierCurveTo(x + 12 * k, y - 8 * k, x + 10 * k, y + 9 * k, x, y + 9 * k); c.bezierCurveTo(x - 10 * k, y + 9 * k, x - 12 * k, y - 8 * k, x, y - 9 * k);
    const g = c.createRadialGradient(x + 3 * k, y - 2 * k, 1, x, y, 11 * k); g.addColorStop(0, '#ff8aa0'); g.addColorStop(0.6, '#ffb8a0'); g.addColorStop(1, '#f0d070'); fs(c, g, '#8a3a2a', 1.2 * k);
    c.strokeStyle = 'rgba(200,80,80,.5)'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(x, y - 8 * k); c.quadraticCurveTo(x - 3 * k, y, x, y + 8 * k); c.stroke();
    leaf(c, x, y - 8 * k, 7 * k, 3 * k, -0.9, '#5fb83a', LN, 0.6 * k); leaf(c, x, y - 8 * k, 6 * k, 2.6 * k, -2.3, '#4fae32', LN, 0.6 * k);
  },
};

// ——— 地块上的植株（基点 x,y = 地面；k 同上；m = 成熟带果实）———
const two = (fn) => (c, x, y, k, m, sc) => { fn(c, x + 9 * k, y - 4 * k, k * sc, m); fn(c, x - 9 * k, y + 5 * k, k * sc, m); };
function trellis(c, x, y, k) {
  c.lineCap = 'round';
  for (const dx of [-13, 13]) { c.strokeStyle = '#5a3416'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x + dx * k, y + 2 * k); c.lineTo(x + dx * k, y - 34 * k); c.stroke(); c.strokeStyle = '#b07a42'; c.lineWidth = 1.6 * k; c.stroke(); }
  for (const hy of [-30, -17]) { c.strokeStyle = '#5a3416'; c.lineWidth = 2.6 * k; c.beginPath(); c.moveTo(x - 15 * k, y + hy * k); c.lineTo(x + 15 * k, y + hy * k); c.stroke(); c.strokeStyle = '#c08a50'; c.lineWidth = 1.3 * k; c.stroke(); }
}
function vine(c, x, y, k, sc, broad) {
  const R = rng(11);
  c.strokeStyle = '#3a7a22'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x - 6 * k, y); c.quadraticCurveTo(x - 12 * k, y - 18 * sc * k, x - 4 * k, y - 32 * sc * k); c.moveTo(x + 5 * k, y); c.quadraticCurveTo(x + 13 * k, y - 16 * sc * k, x + 6 * k, y - 32 * sc * k); c.stroke();
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, hy = 4 + (i / 9) * 28;
    leaf(c, x + side * (8 + R() * 6) * k, y - hy * sc * k, (broad ? 9 : 7) * k * sc, (broad ? 5 : 3.5) * k * sc, side * (0.7 + R() * 0.6), i % 3 ? LEAF : LEAF2, LN, 0.8 * k);
  }
}
const P = {
  cabbage: two((c, x, y, k, m) => { if (m) F.cabbage(c, x, y - 4 * k, k * 1.05); else { for (let i = 0; i < 5; i++) leaf(c, x, y, 9 * k, 4.5 * k, -1.2 + i * 0.6, '#4fae32', LN, 0.9 * k); } }),
  radish: two((c, x, y, k, m) => {
    for (const a of [-0.5, 0, 0.5]) leaf(c, x, y - (m ? 6 : 0) * k, 12 * k, 3.5 * k, a, LEAF, LN, 0.9 * k);
    if (m) { c.beginPath(); c.moveTo(x - 4 * k, y - 6 * k); c.lineTo(x - 4 * k, y + 1 * k); c.quadraticCurveTo(x, y + 3 * k, x + 4 * k, y + 1 * k); c.lineTo(x + 4 * k, y - 6 * k); c.quadraticCurveTo(x, y - 8 * k, x - 4 * k, y - 6 * k); fs(c, '#fbfbf2', '#6a5a5a', 1 * k); ell(c, x, y - 6.3 * k, 4 * k, 1.8 * k); fs(c, '#e8435a', '#7a1a28', 0.9 * k); }
  }),
  lettuce: two((c, x, y, k, m) => { if (m) F.lettuce(c, x, y - 5 * k, k * 1.05); else for (let i = 0; i < 6; i++) leaf(c, x, y, 8 * k, 5 * k, -1.3 + i * 0.52, '#d4ee4a', '#6a8a10', 0.9 * k); }),
  scallion: two((c, x, y, k, m) => {
    c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { const tx = x + i * 2.2 * k, h = (m ? 22 : 15) - Math.abs(i) * 2; c.strokeStyle = '#1f6b26'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x + i * 1.2 * k, y); c.lineTo(tx, y - h * k); c.stroke(); c.strokeStyle = '#43c04e'; c.lineWidth = 1.7 * k; c.stroke(); }
    if (m) { for (let i = -2; i <= 2; i++) { c.strokeStyle = '#fff'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(x + i * 1.2 * k, y + 0.5 * k); c.lineTo(x + i * 1.35 * k, y - 4 * k); c.stroke(); } }
  }),
  carrot: two((c, x, y, k, m) => {
    for (const a of [-0.6, -0.2, 0.2, 0.6]) { leaf(c, x, y - (m ? 3 : 0) * k, 13 * k, 2.2 * k, a, '#4fae32', LN, 0.8 * k); }
    if (m) { c.beginPath(); c.moveTo(x - 4.5 * k, y - 3 * k); c.quadraticCurveTo(x, y - 6 * k, x + 4.5 * k, y - 3 * k); c.lineTo(x + 3 * k, y + 2 * k); c.lineTo(x - 3 * k, y + 2 * k); c.closePath(); fs(c, '#ff9426', '#8a3a08', 1 * k); }
  }),
  potato: (c, x, y, k, m, sc) => {
    const bush = (bx, by) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ell(c, bx + Math.cos(a) * 6 * k * sc, by - 7 * k * sc + Math.sin(a) * 3.5 * k * sc, 4.5 * k * sc, 3.5 * k * sc, a); fs(c, i % 2 ? LEAF : LEAF2, LN, 0.9 * k); } ell(c, bx, by - 8 * k * sc, 4 * k * sc, 3 * k * sc); fs(c, LEAFHI, LN, 0.9 * k); };
    bush(x + 6 * k, y - 4 * k); bush(x - 6 * k, y + 2 * k);
    if (m) { F.potato(c, x + 9 * k, y + 8 * k, k * 0.7); F.potato(c, x - 12 * k, y + 9 * k, k * 0.6); }
  },
  tomato: (c, x, y, k, m, sc) => {
    trellis(c, x, y, k); vine(c, x, y, k, sc);
    if (m) for (const [dx, dy] of [[-9, -12], [7, -20], [-3, -26], [10, -9]]) F.tomato(c, x + dx * k, y + dy * k, k * 0.55);
  },
  cucumber: (c, x, y, k, m, sc) => {
    trellis(c, x, y, k); vine(c, x, y, k, sc, true);
    if (m) {
      for (const [dx, dy] of [[-8, -14], [8, -22]]) { c.save(); c.translate(x + dx * k, y + dy * k); rr(c, -2.6 * k, -2 * k, 5.2 * k, 15 * k, 2.6 * k); fs(c, '#2f7a2a', '#123d10', 1 * k); c.fillStyle = '#4fa63a'; rr(c, -1.6 * k, -1 * k, 1.5 * k, 12 * k, 0.8 * k); c.fill(); for (let i = 0; i < 4; i++) { circle(c, (i % 2 ? 1 : -1) * 1.2 * k, i * 3 * k + 1 * k, 0.5 * k); fs(c, '#dff7b0'); } c.restore(); }
      for (const [dx, dy] of [[4, -30], [-11, -24]]) { for (let i = 0; i < 5; i++) { ell(c, x + dx * k + Math.cos(i * 1.26) * 1.8 * k, y + dy * k + Math.sin(i * 1.26) * 1.8 * k, 1.5 * k, 1.5 * k); fs(c, '#ffd93a', '#8a6a08', 0.5 * k); } circle(c, x + dx * k, y + dy * k, 1 * k); fs(c, '#e8a018'); }
    }
  },
  eggplant: (c, x, y, k, m, sc) => {
    c.strokeStyle = '#4a6a2a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 22 * k * sc); c.stroke();
    const R = rng(21);
    for (let i = 0; i < 7; i++) { const side = i % 2 ? 1 : -1; leaf(c, x, y - (5 + i * 2.6) * k * sc, 12 * k * sc, 6 * k * sc, side * (0.9 + R() * 0.5), i % 3 ? '#4e9a34' : '#3d7f28', LN, 0.9 * k); }
    if (m) { c.save(); c.translate(x - 7 * k, y - 8 * k); c.rotate(0.25); F.eggplant(c, 0, 0, k * 0.75); c.restore(); c.save(); c.translate(x + 7 * k, y - 12 * k); c.rotate(-0.35); F.eggplant(c, 0, 0, k * 0.65); c.restore(); }
  },
  pepper: (c, x, y, k, m, sc) => {
    c.strokeStyle = '#3a6a22'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 20 * k * sc); c.stroke();
    for (let i = 0; i < 8; i++) { const side = i % 2 ? 1 : -1; leaf(c, x, y - (4 + i * 2.2) * k * sc, 9 * k * sc, 3.8 * k * sc, side * (0.8 + (i % 3) * 0.3), '#2f7a22', '#173d10', 0.9 * k); }
    if (m) { F.pepper(c, x - 7 * k, y - 8 * k, k * 0.62); F.pepper(c, x + 7 * k, y - 13 * k, k * 0.58); }
  },
  corn: (c, x, y, k, m, sc) => { // 高秆 + 长叶 + 顶上穗；熟了侧面挂玉米棒
    for (const dx of [-7, 7]) {
      const bx = x + dx * k, by = y + (dx > 0 ? -3 : 3) * k, h = 33 * sc;
      c.strokeStyle = '#3a7a22'; c.lineWidth = 2.6 * k; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - h * k); c.stroke(); c.strokeStyle = '#6fbf3a'; c.lineWidth = 1.4 * k; c.stroke();
      for (let i = 0; i < 4; i++) leaf(c, bx, by - (6 + i * 7) * sc * k, 12 * k * sc, 2.6 * k, (i % 2 ? 1 : -1) * 1.1, i % 2 ? LEAF : LEAF2, LN, 0.7 * k);
      if (m || sc > 0.8) { c.strokeStyle = '#d8b060'; c.lineWidth = 1 * k; for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(bx, by - h * k); c.lineTo(bx + Math.sin(a) * 6 * k, by - h * k - Math.cos(a) * 6 * k); c.stroke(); } }
      if (m) F.corn(c, bx + 4 * k, by - 18 * k, k * 0.55);
    }
  },
  pumpkin: (c, x, y, k, m, sc) => { // 地上爬藤 + 大叶；熟了一个大橙南瓜
    c.strokeStyle = '#3a7a22'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x - 16 * k, y + 4 * k); c.bezierCurveTo(x - 8 * k, y - 6 * k, x + 4 * k, y + 8 * k, x + 16 * k, y - 4 * k); c.stroke();
    for (const [dx, dy, a] of [[-12, 0, -0.6], [-2, 1, 0.3], [8, -1, -0.2], [14, -4, 0.7]]) { c.beginPath(); c.ellipse(x + dx * k, y + dy * k - 3 * sc * k, 5.5 * sc * k, 4 * sc * k, a, 0, Math.PI * 2); fs(c, LEAF, LN, 0.8 * k); }
    if (m) F.pumpkin(c, x + 1 * k, y - 4 * k, k * 1.05);
    else if (sc > 0.8) { circle(c, x + 3 * k, y - 2 * k, 2.4 * k); fs(c, '#ffd93a', '#8a6a08', 0.6 * k); }
  },
  strawberry: two((c, x, y, k, m) => {
    for (let j = 0; j < 3; j++) { const a = -0.9 + j * 0.9; c.strokeStyle = '#3a7a22'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(a) * 8 * k, y - Math.cos(a) * 6 * k); c.stroke(); for (let i = 0; i < 3; i++) { ell(c, x + Math.sin(a) * 8 * k + (i - 1) * 2.4 * k, y - Math.cos(a) * 6 * k - 2.5 * k - (i === 1 ? 1.2 : 0) * k, 2.4 * k, 2 * k); fs(c, '#4fae32', LN, 0.8 * k); } }
    if (m) { F.strawberry(c, x + 4 * k, y - 1 * k, k * 0.7); F.strawberry(c, x - 5 * k, y + 2 * k, k * 0.6); }
  }),

  // ——— 第四批中期作物（8-05）———
  wheat: (c, x, y, k, m, sc) => { // 一片细麦秆，熟了金黄麦穗
    const R = rng(31);
    for (let i = 0; i < 9; i++) {
      const bx = x + (i - 4) * 3.2 * k, by = y + ((i % 3) - 1) * 3 * k, h = (20 + R() * 6) * sc, col = m ? '#d8b040' : '#6fbf3a';
      c.strokeStyle = m ? '#b8902a' : '#3a7a22'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 1 * k, by - h * 0.6 * k, bx + 2 * k, by - h * k); c.stroke();
      for (let j = 0; j < 4; j++) { ell(c, bx + 2 * k + (j % 2 ? 1 : -1) * 0.9 * k, by - (h - 1 - j * 2) * k, 1.1 * k, 1.8 * k); fs(c, col, m ? '#8a6410' : LN, 0.4 * k); }
      leaf(c, bx, by - h * 0.35 * k, 7 * k * sc, 1.4 * k, (i % 2 ? 1 : -1) * 0.9, m ? '#c8b050' : LEAF, LN, 0.5 * k);
    }
  },
  watermelon: (c, x, y, k, m, sc) => { // 爬藤 + 卷须 + 大叶；熟了一个大西瓜
    c.strokeStyle = '#3a7a22'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x - 17 * k, y + 2 * k); c.bezierCurveTo(x - 6 * k, y - 8 * k, x + 6 * k, y + 8 * k, x + 17 * k, y - 3 * k); c.stroke();
    for (const [dx, dy, a] of [[-13, -1, -0.5], [-3, 2, 0.4], [9, 0, -0.3], [15, -4, 0.6]]) { leaf(c, x + dx * k, y + dy * k, 8 * sc * k, 4.5 * sc * k, a - 1.57, LEAF2, LN, 0.8 * k); }
    if (m) F.watermelon(c, x, y - 4 * k, k * 1.1);
    else if (sc > 0.8) { circle(c, x + 2 * k, y - 2 * k, 3 * k); fs(c, '#6fbf3a', '#1f4a14', 0.7 * k); }
  },
  chili: (c, x, y, k, m, sc) => {
    c.strokeStyle = '#3a6a22'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 20 * k * sc); c.stroke();
    for (let i = 0; i < 8; i++) { const side = i % 2 ? 1 : -1; leaf(c, x, y - (4 + i * 2.2) * k * sc, 8 * k * sc, 3 * k * sc, side * (0.8 + (i % 3) * 0.3), '#3f8f28', LN, 0.8 * k); }
    if (m) for (const [dx, dy, r] of [[-7, -9, 0.3], [6, -14, -0.4], [2, -6, 0.1]]) { c.save(); c.translate(x + dx * k, y + dy * k); c.rotate(r); F.chili(c, 0, 0, k * 0.45); c.restore(); }
  },
  garlic: two((c, x, y, k, m) => { // 细长扁叶；熟了露出白蒜头
    for (const a of [-0.5, -0.15, 0.2, 0.5]) leaf(c, x, y - 1 * k, 13 * k, 1.8 * k, -1.57 + a, '#7ecf5a', LN, 0.6 * k);
    if (m) F.garlic(c, x, y + 1 * k, k * 0.55);
  }),
  onion: two((c, x, y, k, m) => { // 中空绿管叶；熟了露出紫红洋葱
    c.lineCap = 'round';
    for (const a of [-0.3, 0, 0.3]) { c.strokeStyle = LN; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(a) * 12 * k, y - 12 * k); c.stroke(); c.strokeStyle = '#6fbf3a'; c.lineWidth = 1.8 * k; c.stroke(); }
    if (m) F.onion(c, x, y + 1 * k, k * 0.55);
  }),
  pea: (c, x, y, k, m, sc) => {
    trellis(c, x, y, k); vine(c, x, y, k, sc);
    if (m) for (const [dx, dy, r] of [[-8, -12, 0.8], [8, -20, -0.6], [-2, -27, 0.5], [10, -8, -0.9]]) { c.save(); c.translate(x + dx * k, y + dy * k); c.rotate(r + 1.2); F.pea(c, 0, 0, k * 0.5); c.restore(); }
    else if (sc > 0.8) for (const [dx, dy] of [[-6, -16], [7, -24]]) { circle(c, x + dx * k, y + dy * k, 2 * k); fs(c, '#ffffff', '#a898c8', 0.6 * k); }
  },
  rice: two((c, x, y, k, m) => { // 一丛稻：细长叶；熟了金黄稻穗垂下来
    for (let i = 0; i < 6; i++) { const a = -0.6 + i * 0.24; leaf(c, x, y, 14 * k, 1.5 * k, -1.57 + a, m ? '#b8b040' : '#6fbf3a', LN, 0.5 * k); }
    if (m) for (const sd of [-1, 1]) { c.strokeStyle = '#a8902a'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sd * 2 * k, y - 16 * k, x + sd * 8 * k, y - 12 * k); c.stroke(); for (let i = 0; i < 5; i++) { ell(c, x + sd * (3 + i * 1.3) * k, y - 15 * k + i * 1 * k, 1.2 * k, 0.9 * k); fs(c, '#f2d24a', '#8a6a10', 0.4 * k); } }
  }),
  sugarcane: (c, x, y, k, m, sc) => { // 高高的紫甘蔗（没熟是绿的）+ 长叶
    for (const [dx, h] of [[-8, 34], [0, 40], [8, 32]]) {
      const bx = x + dx * k, by = y + (dx ? 2 : -2) * k, hh = h * sc;
      rr(c, bx - 2.2 * k, by - hh * k, 4.4 * k, hh * k, 1.4 * k); fs(c, m ? '#8a4a8a' : '#6aa83a', m ? '#3a1a3a' : '#2a5a14', 0.9 * k);
      c.strokeStyle = m ? '#c8a8c8' : '#a8d880'; c.lineWidth = 0.9 * k; for (let yy = 7; yy < hh; yy += 7) { c.beginPath(); c.moveTo(bx - 2.2 * k, by - yy * k); c.lineTo(bx + 2.2 * k, by - yy * k); c.stroke(); }
      for (const [a, f] of [[-0.9, 0.95], [0.8, 0.7], [-0.5, 0.45]]) leaf(c, bx, by - hh * f * k, 11 * k, 1.6 * k, -1.57 + a, LEAF, LN, 0.5 * k);
    }
  },
  blueberry: (c, x, y, k, m, sc) => { // 圆圆的小灌木；熟了挂蓝莓
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ell(c, x + Math.cos(a) * 10 * k * sc, y - 10 * k * sc + Math.sin(a) * 6 * k * sc, 5 * k * sc, 3.6 * k * sc, a); fs(c, i % 2 ? '#3f8f28' : '#2f7a22', LN, 0.7 * k); }
    ell(c, x, y - 11 * k * sc, 6 * k * sc, 4 * k * sc); fs(c, '#4fae32', LN, 0.7 * k);
    if (m) for (const [dx, dy] of [[-8, -8], [6, -12], [-2, -15], [9, -6], [0, -6]]) { circle(c, x + dx * k, y + dy * k, 2.4 * k); fs(c, '#4a5ac8', '#1a1a5a', 0.6 * k); }
  },
  grape: (c, x, y, k, m, sc) => {
    trellis(c, x, y, k); vine(c, x, y, k, sc, true);
    if (m) for (const [dx, dy] of [[-8, -12], [8, -18], [0, -26]]) F.grape(c, x + dx * k, y + dy * k, k * 0.55);
  },
  cotton: (c, x, y, k, m, sc) => { // 分叉的棉株；熟了顶上白棉团
    c.strokeStyle = '#7a5a2a'; c.lineWidth = 1.8 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 18 * sc * k); c.moveTo(x, y - 8 * sc * k); c.lineTo(x - 8 * k, y - 16 * sc * k); c.moveTo(x, y - 11 * sc * k); c.lineTo(x + 8 * k, y - 20 * sc * k); c.stroke();
    for (const [dx, dy, a] of [[-6, -10, -0.8], [6, -13, 0.8], [0, -6, 0.3], [-3, -16, -0.3]]) leaf(c, x + dx * k, y + dy * sc * k, 7 * k * sc, 4 * k * sc, a, LEAF2, LN, 0.6 * k);
    if (m) for (const [dx, dy] of [[-8, -17], [8, -21], [0, -20]]) F.cotton(c, x + dx * k, y + dy * k, k * 0.45);
  },
};

// 注册：地块上的阶段按地块宽 64 登记（锚点 = 地块中心）；收获物 / 种子袋按图标 64
const PLOT_SPEC = { size: 64, w: 88, h: 100, ax: 44, ay: 76 };
const TREES = ['apple', 'orange', 'peach'];
const CROPS = Object.keys(F).filter((id) => !TREES.includes(id));
for (const id of CROPS) {
  const fruit = F[id];
  // 收获物：size = 格子里的大小（直径）
  reg(`crop.${id}`, ICON, (c, x, y, s) => fruit(c, x, y, s / 24));
  // 种子袋
  reg(`seed.${id}`, ICON, (c, x, y, s) => {
    const k = s / 40;
    c.beginPath(); c.moveTo(x - 13 * k, y - 12 * k); c.lineTo(x + 13 * k, y - 12 * k); c.lineTo(x + 15 * k, y + 16 * k); c.quadraticCurveTo(x, y + 19 * k, x - 15 * k, y + 16 * k); c.closePath();
    fs(c, '#f2e2b8', '#6a4a1c', 1.5 * k);
    c.beginPath(); c.moveTo(x - 13 * k, y - 12 * k); c.lineTo(x - 11 * k, y - 18 * k); c.lineTo(x + 11 * k, y - 18 * k); c.lineTo(x + 13 * k, y - 12 * k); c.closePath();
    fs(c, '#d8c08a', '#6a4a1c', 1.5 * k);
    c.strokeStyle = '#a8874a'; c.lineWidth = 1 * k; c.beginPath(); for (let i = -10; i <= 10; i += 4) { c.moveTo(x + i * k, y - 17 * k); c.lineTo(x + i * k, y - 13 * k); } c.stroke();
    circle(c, x, y + 3 * k, 12 * k); fs(c, '#ffffff', '#c8b07a', 1 * k);
    fruit(c, x, y + 3 * k, k * 0.95);
  });
  // 4 个阶段
  const plant = P[id];
  reg(`crop.${id}.0`, PLOT_SPEC, (c, x, y, s) => {
    const k = s / 64;
    ell(c, x, y + 1 * k, 9 * k, 4 * k); fs(c, 'rgba(90,50,20,.55)');
    for (const [dx, dy] of [[-4, 0], [2, -1.5], [4, 1.5]]) { ell(c, x + dx * k, y + dy * k, 1.7 * k, 1.2 * k); fs(c, '#3a2210'); }
  });
  reg(`crop.${id}.1`, PLOT_SPEC, (c, x, y, s) => {
    const k = s / 48;
    const sprout = (px, py) => { c.strokeStyle = '#3a7a22'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 5 * k); c.stroke(); leaf(c, px, py - 4 * k, 6 * k, 3 * k, -0.9, '#9be86a', LN, 0.8 * k); leaf(c, px, py - 4 * k, 6 * k, 3 * k, 0.9, '#9be86a', LN, 0.8 * k); };
    sprout(x + 9 * k, y - 4 * k); sprout(x - 9 * k, y + 5 * k);
  });
  reg(`crop.${id}.2`, PLOT_SPEC, (c, x, y, s) => { const k = s / 42; plant(c, x, y, k * 0.8, false, 0.85); });
  reg(`crop.${id}.3`, PLOT_SPEC, (c, x, y, s) => { const k = s / 42; plant(c, x, y, k, true, 1); });
}
// ——— 果树（8-05，果园岛）：tree.<id>.0 小树苗、.1 长成没果、.2 挂满果子；收获物 crop.<id>、树苗袋 seed.<id> ———
const TREE_LEAF = { apple: ['#4fae32', '#3f8f28'], orange: ['#2f8a2a', '#22701e'], peach: ['#6fbf3a', '#4fa632'] };
function tree(c, x, y, k, id, stage) {
  ell(c, x, y + 1 * k, 16 * k, 5 * k); fs(c, 'rgba(40,30,10,.3)');
  if (stage === 0) { c.strokeStyle = '#6a4a1a'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 18 * k); c.stroke(); for (const a of [-0.8, 0.8, 0]) leaf(c, x, y - 16 * k, 8 * k, 4 * k, -1.57 + a, TREE_LEAF[id][0], LN, 0.7 * k); return; }
  // 树干
  c.beginPath(); c.moveTo(x - 4 * k, y); c.quadraticCurveTo(x - 2 * k, y - 18 * k, x - 6 * k, y - 26 * k); c.lineTo(x + 6 * k, y - 26 * k); c.quadraticCurveTo(x + 2 * k, y - 18 * k, x + 4 * k, y); c.closePath(); fs(c, '#8a5a2a', '#3a2008', 1.2 * k);
  // 树冠：几团圆
  const [l1, l2] = TREE_LEAF[id];
  for (const [dx, dy, r] of [[-12, -30, 11], [12, -30, 11], [0, -40, 13], [-6, -24, 10], [7, -24, 10]]) { circle(c, x + dx * k, y + dy * k, r * k); fs(c, dy < -30 ? l1 : l2, LN, 1.1 * k); }
  circle(c, x - 4 * k, y - 44 * k, 5 * k); fs(c, 'rgba(255,255,255,.18)');
  if (id === 'peach' && stage === 1) for (const [dx, dy] of [[-10, -34], [8, -40], [2, -28], [12, -26]]) { for (let i = 0; i < 5; i++) { circle(c, x + dx * k + Math.cos(i * 1.256) * 1.8 * k, y + dy * k + Math.sin(i * 1.256) * 1.8 * k, 1.5 * k); fs(c, '#ffc8d8'); } }
  if (stage === 2) for (const [dx, dy] of [[-12, -30], [10, -34], [0, -42], [-5, -22], [8, -22], [-14, -40]]) F[id](c, x + dx * k, y + dy * k, k * 0.42);
}
const TREE_SPEC = { size: 64, w: 100, h: 130, ax: 50, ay: 108 };
for (const id of TREES) {
  for (let st = 0; st < 3; st++) reg(`tree.${id}.${st}`, TREE_SPEC, (c, x, y, s) => tree(c, x, y, s / 48, id, st));
  reg(`crop.${id}`, ICON, (c, x, y, s) => F[id](c, x, y, s / 24));
  reg(`seed.${id}`, ICON, (c, x, y, s) => { const k = s / 40; rr(c, x - 9 * k, y + 2 * k, 18 * k, 14 * k, 3 * k); fs(c, '#c87a3a', '#5a2a08', 1.3 * k); ell(c, x, y + 3 * k, 9 * k, 3 * k); fs(c, '#6a4020'); c.strokeStyle = '#6a4a1a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y + 2 * k); c.lineTo(x, y - 12 * k); c.stroke(); for (const a of [-0.8, 0.8, 0]) leaf(c, x, y - 10 * k, 7 * k, 3.4 * k, -1.57 + a, TREE_LEAF[id][0], LN, 0.6 * k); F[id](c, x + 8 * k, y - 10 * k, k * 0.4); });
}
export const TREE_IDS = TREES;
// 成熟作物：轻轻晃的角度（绕地块中心转）、闪光（每 3 秒一下，返回 0～1 的亮度，0 不画）
export const cropSway = (t, x) => Math.sin(t / 520 + x * 0.07) * 0.035;
export function cropSparkle(t, x, y) { const ph = (t + x * 37 + y * 11) % 3000; return ph < 400 ? Math.sin((ph / 400) * Math.PI) : 0; }
// 闪光位置：相对地块中心 (+0.15·地块宽, −0.48·地块宽)
reg('fx.sparkle', { size: 32, w: 36, h: 36 }, (c, x, y, s) => { const k = s / 12; star(c, x, y, 6 * k, 1.5 * k, 4, 0); fs(c, '#ffffff'); circle(c, x, y, 1.6 * k); fs(c, '#fff8a0'); });
export const CROP_IDS = CROPS;
