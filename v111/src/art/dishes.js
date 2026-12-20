// 菜（开发2）：dish.<id>，仓库 / 厨房格子用；(x, y) = 中心，size = 格子里的大小。
import { reg, ICON, rr, circle, fs } from './draw.js';
import { ell, leaf, rng } from './iso.js';

function plate(c, x, y, k) {
  ell(c, x, y + 4 * k, 16 * k, 7 * k); fs(c, '#d8d4e6', '#5a5470', 1.2 * k);
  ell(c, x, y + 3 * k, 12 * k, 5 * k); fs(c, '#ffffff', '#b8b2cc', 0.9 * k);
}
function bowl(c, x, y, k, soup) {
  c.beginPath(); c.moveTo(x - 14 * k, y - 1 * k); c.quadraticCurveTo(x - 13 * k, y + 12 * k, x, y + 12 * k); c.quadraticCurveTo(x + 13 * k, y + 12 * k, x + 14 * k, y - 1 * k); c.closePath();
  const g = c.createLinearGradient(0, y, 0, y + 12 * k); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8d6ee');
  fs(c, g, '#3a4a6a', 1.2 * k);
  c.fillStyle = '#4f8ae0'; c.fillRect(x - 13 * k, y + 2.5 * k, 26 * k, 1.6 * k);
  ell(c, x, y - 1 * k, 14 * k, 4.5 * k); fs(c, soup || '#f6f2ea', '#3a4a6a', 1.2 * k);
}
function steam(c, x, y, k) {
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6 * k; c.lineCap = 'round';
  for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + dx * k, y); c.bezierCurveTo(x + (dx - 3) * k, y - 4 * k, x + (dx + 3) * k, y - 6 * k, x + dx * k, y - 10 * k); c.stroke(); }
}

const D = {
  stir_cabbage(c, x, y, k) { // 炒青菜：盘子 + 一堆绿叶
    plate(c, x, y, k);
    const R = rng(4);
    for (let i = 0; i < 9; i++) leaf(c, x + (R() - 0.5) * 14 * k, y + 4 * k + (R() - 0.5) * 3 * k, 8 * k, 4 * k, (R() - 0.5) * 2.6, i % 2 ? '#5fbf3a' : '#3f9a2a', '#1f4a14', 0.8 * k);
    for (let i = 0; i < 4; i++) { ell(c, x + (R() - 0.5) * 12 * k, y + 2 * k + (R() - 0.5) * 3 * k, 2 * k, 1.2 * k, R()); fs(c, '#f5f0d0', '#8a8a6a', 0.5 * k); }
    steam(c, x, y - 4 * k, k);
  },
  cold_radish(c, x, y, k) { // 凉拌萝卜：白条 + 红辣椒碎 + 绿葱花
    plate(c, x, y, k);
    const R = rng(8);
    for (let i = 0; i < 10; i++) { c.save(); c.translate(x + (R() - 0.5) * 16 * k, y + 2 * k + (R() - 0.5) * 4 * k); c.rotate((R() - 0.5) * 1.8); rr(c, -5 * k, -1 * k, 10 * k, 2.2 * k, 1 * k); fs(c, '#fbf7ec', '#8a7a7a', 0.6 * k); c.restore(); }
    for (let i = 0; i < 6; i++) { circle(c, x + (R() - 0.5) * 14 * k, y + 1 * k + (R() - 0.5) * 4 * k, 0.9 * k); fs(c, i % 2 ? '#e0302a' : '#4fbf3a'); }
  },
  salad(c, x, y, k) { // 生菜沙拉：碗 + 黄绿卷叶 + 葱段
    bowl(c, x, y, k, '#cfee70');
    const R = rng(12);
    for (let i = 0; i < 7; i++) { ell(c, x + (R() - 0.5) * 18 * k, y - 3 * k + (R() - 0.5) * 3 * k, 4.5 * k, 3.2 * k, R() * 3); fs(c, i % 2 ? '#b8e64e' : '#93d03a', '#4f7a16', 0.8 * k); }
    for (let i = 0; i < 5; i++) { circle(c, x + (R() - 0.5) * 16 * k, y - 3 * k + (R() - 0.5) * 3 * k, 1.2 * k); fs(c, '#2f9a3a', '#ffffff', 0.5 * k); }
  },
  carrot_juice(c, x, y, k) { // 胡萝卜汁：玻璃杯 + 橙汁 + 吸管
    c.beginPath(); c.moveTo(x - 9 * k, y - 12 * k); c.lineTo(x - 7 * k, y + 12 * k); c.lineTo(x + 7 * k, y + 12 * k); c.lineTo(x + 9 * k, y - 12 * k); c.closePath();
    fs(c, 'rgba(220,240,255,.6)', '#4a5a7a', 1.2 * k);
    c.beginPath(); c.moveTo(x - 8.4 * k, y - 6 * k); c.lineTo(x - 7 * k, y + 12 * k); c.lineTo(x + 7 * k, y + 12 * k); c.lineTo(x + 8.4 * k, y - 6 * k); c.closePath();
    const g = c.createLinearGradient(0, y - 6 * k, 0, y + 12 * k); g.addColorStop(0, '#ffb24a'); g.addColorStop(1, '#f07a14'); fs(c, g);
    c.strokeStyle = '#e8435a'; c.lineWidth = 2 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 2 * k, y + 6 * k); c.lineTo(x + 5 * k, y - 16 * k); c.lineTo(x + 9 * k, y - 18 * k); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - 6 * k, y - 4 * k, 1.6 * k, 13 * k);
    circle(c, x - 8 * k, y - 12 * k, 3.2 * k); fs(c, '#ff9426', '#8a3a08', 0.8 * k);
    leaf(c, x - 9 * k, y - 14 * k, 5 * k, 1.8 * k, -0.4, '#4fae32', '#1f4a14', 0.6 * k);
  },
  potato_shreds(c, x, y, k) { // 土豆丝：盘子 + 黄细丝 + 葱花
    plate(c, x, y, k);
    const R = rng(17);
    c.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const px = x + (R() - 0.5) * 18 * k, py = y + 3 * k + (R() - 0.5) * 5 * k, a = (R() - 0.5) * 2; c.strokeStyle = '#a88420'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(px - Math.cos(a) * 5 * k, py - Math.sin(a) * 2 * k); c.lineTo(px + Math.cos(a) * 5 * k, py + Math.sin(a) * 2 * k); c.stroke(); c.strokeStyle = '#ffe07a'; c.lineWidth = 1.1 * k; c.stroke(); }
    for (let i = 0; i < 5; i++) { circle(c, x + (R() - 0.5) * 14 * k, y + 1 * k + (R() - 0.5) * 4 * k, 1 * k); fs(c, '#3fb84a'); }
    steam(c, x, y - 3 * k, k);
  },
  tomato_soup(c, x, y, k) { // 番茄汤：碗 + 红汤 + 番茄块 + 葱花
    bowl(c, x, y, k, '#e8432a');
    const R = rng(23);
    for (let i = 0; i < 5; i++) { ell(c, x + (R() - 0.5) * 18 * k, y - 1 * k + (R() - 0.5) * 3 * k, 2.4 * k, 1.4 * k, R()); fs(c, '#ff7a5a', '#8a1a10', 0.6 * k); }
    for (let i = 0; i < 6; i++) { circle(c, x + (R() - 0.5) * 18 * k, y - 1 * k + (R() - 0.5) * 3 * k, 0.9 * k); fs(c, '#4fbf3a'); }
    steam(c, x, y - 6 * k, k);
  },
  tomato_egg(c, x, y, k) { // 番茄炒蛋：盘子 + 黄蛋块 + 红番茄块 + 葱花
    plate(c, x, y, k);
    const R = rng(31);
    for (let i = 0; i < 7; i++) { c.save(); c.translate(x + (R() - 0.5) * 18 * k, y + 2 * k + (R() - 0.5) * 5 * k); c.rotate(R() * 3); c.scale(1.35, 1.35); c.beginPath(); c.moveTo(-4 * k, 0); c.quadraticCurveTo(-2 * k, -4 * k, 2 * k, -3 * k); c.quadraticCurveTo(5 * k, 0, 2 * k, 2.5 * k); c.quadraticCurveTo(-2 * k, 3 * k, -4 * k, 0); fs(c, i % 3 ? '#ffd83a' : '#ffe98a', '#9a7a10', 0.7 * k); c.restore(); }
    for (let i = 0; i < 6; i++) { c.save(); c.translate(x + (R() - 0.5) * 17 * k, y + 1 * k + (R() - 0.5) * 5 * k); c.rotate(R() * 3); c.beginPath(); c.moveTo(-3.5 * k, 1.5 * k); c.lineTo(0, -3 * k); c.lineTo(3.5 * k, 1.5 * k); c.closePath(); fs(c, '#e8352a', '#7a1010', 0.7 * k); ell(c, 0, 0, 1.2 * k, 0.7 * k); fs(c, '#ff9a7a'); c.restore(); }
    for (let i = 0; i < 4; i++) { circle(c, x + (R() - 0.5) * 14 * k, y + (R() - 0.5) * 4 * k, 0.9 * k); fs(c, '#3fb84a'); }
    steam(c, x, y - 4 * k, k);
  },
  potato_stew(c, x, y, k) { // 土豆炖肉：碗 + 酱色汤 + 黄土豆块 + 红褐肉块
    bowl(c, x, y, k, '#9a5a2a');
    const R = rng(37);
    const cube = (px, py, s0, top, side) => { c.beginPath(); c.moveTo(px - s0, py); c.lineTo(px, py - s0 * 0.5); c.lineTo(px + s0, py); c.lineTo(px, py + s0 * 0.5); c.closePath(); fs(c, top, '#3a2008', 0.6 * k); c.beginPath(); c.moveTo(px - s0, py); c.lineTo(px, py + s0 * 0.5); c.lineTo(px, py + s0 * 1.1); c.lineTo(px - s0, py + s0 * 0.6); c.closePath(); fs(c, side, '#3a2008', 0.6 * k); };
    for (let i = 0; i < 4; i++) cube(x + (i - 1.5) * 6.5 * k + (R() - 0.5) * 2 * k, y - 3 * k + (i % 2) * 2.5 * k, 3.2 * k, '#ffd25a', '#d8a030');
    for (let i = 0; i < 3; i++) cube(x + (i - 1) * 7 * k + 3 * k, y - 1 * k - (i % 2) * 2 * k, 2.8 * k, '#a8462a', '#6a2414');
    for (let i = 0; i < 4; i++) { circle(c, x + (R() - 0.5) * 18 * k, y - 2 * k + (R() - 0.5) * 3 * k, 0.9 * k); fs(c, '#4fbf3a'); }
    steam(c, x, y - 7 * k, k);
  },
  corn_cake(c, x, y, k) { // 玉米烙：盘子 + 金黄圆饼（切了一刀）+ 玉米粒
    plate(c, x, y, k);
    c.save(); c.translate(x, y + 2 * k);
    c.beginPath(); c.moveTo(0, 0); c.ellipse(0, 0, 13 * k, 6.5 * k, 0, 0.35, Math.PI * 2 - 0.25); c.closePath();
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 13 * k); g.addColorStop(0, '#ffe36a'); g.addColorStop(0.8, '#f2b62a'); g.addColorStop(1, '#c8801a'); fs(c, g, '#7a4a08', 1 * k);
    const R = rng(41);
    for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 11; const px = Math.cos(a) * r * k, py = Math.sin(a) * r * 0.48 * k; if (a > -0.25 && a < 0.35 && r > 2) continue; ell(c, px, py, 1.3 * k, 0.9 * k); fs(c, '#ffd21a', '#b8860a', 0.4 * k); }
    // 切出去的那一角
    c.translate(2.5 * k, 0.5 * k); c.beginPath(); c.moveTo(0, 0); c.ellipse(0, 0, 12 * k, 6 * k, 0, -0.25, 0.35); c.closePath(); fs(c, '#f6c23a', '#7a4a08', 1 * k);
    for (const [px, py] of [[6, 0.5], [9, 1.5], [8, -0.8]]) { ell(c, px * k, py * k, 1.2 * k, 0.8 * k); fs(c, '#ffd21a', '#b8860a', 0.4 * k); }
    c.restore();
  },
  pumpkin_porridge(c, x, y, k) { // 南瓜粥：碗 + 橙色粥 + 南瓜块 + 葱花，冒热气
    bowl(c, x, y, k, '#ffa532');
    const R = rng(43);
    c.strokeStyle = 'rgba(255,230,160,.8)'; c.lineWidth = 1 * k; c.beginPath(); c.ellipse(x, y - 1 * k, 7 * k, 2.2 * k, 0, 0.3, Math.PI * 1.7); c.stroke();
    for (let i = 0; i < 4; i++) { rr(c, x + (R() - 0.5) * 16 * k - 1.8 * k, y - 2.5 * k + (R() - 0.5) * 2.5 * k, 3.6 * k, 2.6 * k, 0.8 * k); fs(c, '#ff7a14', '#8a3a04', 0.5 * k); }
    for (let i = 0; i < 6; i++) { circle(c, x + (R() - 0.5) * 18 * k, y - 1 * k + (R() - 0.5) * 3 * k, 0.9 * k); fs(c, '#3fae32'); }
    steam(c, x, y - 7 * k, k);
  },
};
for (const id of Object.keys(D)) reg(`dish.${id}`, ICON, (c, x, y, s) => D[id](c, x, y, s / 34));
export const DISH_IDS = Object.keys(D);
