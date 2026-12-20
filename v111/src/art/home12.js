// 12-09（开发1 先画占位，开发2 / 设计出图后换）：鱼、木头、烤鱼、鱼汤、鱼塘、拾荒车、沙漏、蓝图、强化石、万能碎片、钻石、农舍币。
import { reg, ICON, rr, circle, fs, star } from './draw.js';
import { diamond, box } from './iso.js';

const O = '#3a2a1a';
function fish(c, x, y, r, col = '#5aa0e6') {
  c.beginPath(); c.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2); fs(c, col, O, Math.max(1, r * 0.08));
  c.beginPath(); c.moveTo(x + r * 0.85, y); c.lineTo(x + r * 1.35, y - r * 0.45); c.lineTo(x + r * 1.35, y + r * 0.45); c.closePath(); fs(c, col, O, Math.max(1, r * 0.08));
  circle(c, x - r * 0.5, y - r * 0.1, r * 0.1); fs(c, '#1a1a2a');
}
reg('item.fish', ICON, (c, x, y, s) => fish(c, x - s * 0.06, y, s * 0.3));
reg('item.wood', ICON, (c, x, y, s) => {
  const r = s / 2;
  for (const [dx, dy] of [[-0.3, 0.2], [0.3, 0.2], [0, -0.2]]) { rr(c, x + dx * r - r * 0.45, y + dy * r - r * 0.17, r * 0.9, r * 0.34, r * 0.15); fs(c, '#b07038', O, 1.4); circle(c, x + dx * r + r * 0.42, y + dy * r, r * 0.15); fs(c, '#e8c08a', O, 1); }
});
function plate(c, x, y, k) { c.beginPath(); c.ellipse(x, y + 4 * k, 16 * k, 7 * k, 0, 0, Math.PI * 2); fs(c, '#ffffff', '#5a5470', 1.2 * k); }
reg('dish.grill_fish', ICON, (c, x, y, s) => { const k = s / 34; plate(c, x, y, k); fish(c, x - 2 * k, y + 2 * k, 9 * k, '#c8803a'); c.strokeStyle = '#6a3a1a'; c.lineWidth = 1 * k; for (const dx of [-5, -1, 3]) { c.beginPath(); c.moveTo(x + dx * k, y - 2 * k); c.lineTo(x + (dx + 2) * k, y + 6 * k); c.stroke(); } });
reg('dish.fish_soup', ICON, (c, x, y, s) => {
  const k = s / 34;
  c.beginPath(); c.moveTo(x - 14 * k, y - 1 * k); c.quadraticCurveTo(x, y + 18 * k, x + 14 * k, y - 1 * k); c.closePath(); fs(c, '#ffffff', '#3a4a6a', 1.2 * k);
  c.beginPath(); c.ellipse(x, y - 1 * k, 14 * k, 4.5 * k, 0, 0, Math.PI * 2); fs(c, '#f4ecd8', '#3a4a6a', 1.2 * k);
  fish(c, x - 2 * k, y - 1 * k, 5 * k, '#e8d0a8');
});
reg('bld.pond', { size: 70, w: 100, h: 90, ax: 50, ay: 60 }, (c, x, y, s) => {
  diamond(c, x, y, s * 1.1); fs(c, '#8a6a3a', O, 1.4);
  diamond(c, x, y, s * 0.9); fs(c, '#4fa8e8', '#2a6aa0', 1.2);
  fish(c, x - s * 0.1, y - s * 0.02, s * 0.08, '#ffb040');
  rr(c, x + s * 0.3, y - s * 0.35, s * 0.06, s * 0.3, 2); fs(c, '#8a5a2a', O, 1);
});
reg('bld.cart', { size: 70, w: 100, h: 90, ax: 50, ay: 70 }, (c, x, y, s) => {
  box(c, x, y - s * 0.12, s * 0.6, s * 0.22, { top: '#d8a060', left: '#b07038', right: '#905828' }, 1.4);
  for (const dx of [-0.22, 0.22]) { circle(c, x + dx * s, y + s * 0.06, s * 0.1); fs(c, '#5a4a3a', O, 1.4); circle(c, x + dx * s, y + s * 0.06, s * 0.03); fs(c, '#c8b080'); }
  rr(c, x - s * 0.1, y - s * 0.42, s * 0.2, s * 0.1, 3); fs(c, '#9a9aa8', O, 1);
});
reg('item.hourglass', ICON, (c, x, y, s) => {
  const r = s / 2;
  c.beginPath(); c.moveTo(x - r * 0.45, y - r * 0.7); c.lineTo(x + r * 0.45, y - r * 0.7); c.lineTo(x, y); c.lineTo(x + r * 0.45, y + r * 0.7); c.lineTo(x - r * 0.45, y + r * 0.7); c.lineTo(x, y); c.closePath(); fs(c, '#e8f4ff', O, 1.4);
  c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.62); c.lineTo(x + r * 0.3, y + r * 0.62); c.lineTo(x, y + r * 0.2); c.closePath(); fs(c, '#f0c040');
  for (const dy of [-0.78, 0.7]) { rr(c, x - r * 0.55, y + dy * r, r * 1.1, r * 0.12, 2); fs(c, '#a0602a', O, 1); }
});
reg('item.blueprint', ICON, (c, x, y, s) => {
  const r = s / 2; rr(c, x - r * 0.7, y - r * 0.55, r * 1.4, r * 1.1, r * 0.08); fs(c, '#2a6ad0', '#14306a', 1.4);
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.2; c.strokeRect(x - r * 0.4, y - r * 0.25, r * 0.5, r * 0.5); c.beginPath(); c.moveTo(x - r * 0.4, y - r * 0.25); c.lineTo(x - r * 0.15, y - r * 0.45); c.lineTo(x + r * 0.1, y - r * 0.25); c.stroke();
});
reg('item.enhStone', ICON, (c, x, y, s) => { const r = s / 2; c.beginPath(); c.moveTo(x, y - r * 0.7); c.lineTo(x + r * 0.6, y); c.lineTo(x, y + r * 0.7); c.lineTo(x - r * 0.6, y); c.closePath(); fs(c, '#ff9a3a', O, 1.4); star(c, x + r * 0.3, y - r * 0.4, r * 0.14, r * 0.05); fs(c, '#fff'); });
reg('item.shard.S', ICON, (c, x, y, s) => { const r = s / 2; c.beginPath(); c.moveTo(x - r * 0.2, y - r * 0.7); c.lineTo(x + r * 0.5, y - r * 0.2); c.lineTo(x + r * 0.1, y + r * 0.7); c.lineTo(x - r * 0.55, y + r * 0.1); c.closePath(); fs(c, '#ff8a2a', O, 1.4); star(c, x, y, r * 0.22, r * 0.09); fs(c, '#fff6c0'); });
reg('icon.diamond', ICON, (c, x, y, s) => { const r = s / 2; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.2); c.lineTo(x - r * 0.3, y - r * 0.55); c.lineTo(x + r * 0.3, y - r * 0.55); c.lineTo(x + r * 0.6, y - r * 0.2); c.lineTo(x, y + r * 0.65); c.closePath(); fs(c, '#ff4a6a', '#6a0a2a', 1.4); c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.2); c.lineTo(x + r * 0.6, y - r * 0.2); c.stroke(); });
reg('icon.fhCoin', ICON, (c, x, y, s) => { const r = s / 2; circle(c, x, y, r * 0.6); fs(c, '#7ac85a', '#2a5a1a', 1.6); c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.1); c.lineTo(x, y - r * 0.25); c.lineTo(x + r * 0.3, y + r * 0.1); c.lineTo(x + r * 0.3, y + r * 0.3); c.lineTo(x - r * 0.3, y + r * 0.3); c.closePath(); fs(c, '#fff6d0', '#2a5a1a', 1); });
// 12-10：竞技场、竞技币、核芯材料（占位）
reg('icon.arena', ICON, (c, x, y, s) => { const r = s / 2; for (const a of [-0.6, 0.6]) { c.save(); c.translate(x, y); c.rotate(a); rr(c, -r * 0.08, -r * 0.8, r * 0.16, r * 1.2, r * 0.05); fs(c, '#e0e4f0', O, 1.4); rr(c, -r * 0.3, r * 0.35, r * 0.6, r * 0.12, 3); fs(c, '#c8803a', O, 1); c.restore(); } });
reg('icon.arenaCoin', ICON, (c, x, y, s) => { const r = s / 2; circle(c, x, y, r * 0.6); fs(c, '#e86a3a', '#6a2a0a', 1.6); star(c, x, y, r * 0.3, r * 0.12); fs(c, '#ffe08a'); });
reg('item.coreMat', ICON, (c, x, y, s) => { const r = s / 2; circle(c, x, y, r * 0.5); fs(c, '#6ad0e8', '#1a4a6a', 1.6); circle(c, x, y, r * 0.2); fs(c, '#ffffff'); });
// 12-11：藏品、农舍、专武（占位）
reg('icon.relic', ICON, (c, x, y, s) => { const r = s / 2; rr(c, x - r * 0.5, y - r * 0.2, r, r * 0.7, r * 0.1); fs(c, '#c8a060', O, 1.4); c.beginPath(); c.ellipse(x, y - r * 0.2, r * 0.5, r * 0.18, 0, 0, Math.PI * 2); fs(c, '#e0c080', O, 1.2); star(c, x, y + r * 0.15, r * 0.18, r * 0.07); fs(c, '#fff6c0'); });
reg('bld.farmhouse', { size: 70, w: 100, h: 110, ax: 50, ay: 80 }, (c, x, y, s) => { box(c, x, y, s * 0.7, s * 0.35, { top: '#f0d8a8', left: '#e8c890', right: '#c8a070' }, 1.4); c.beginPath(); c.moveTo(x - s * 0.42, y - s * 0.35); c.lineTo(x, y - s * 0.75); c.lineTo(x + s * 0.42, y - s * 0.35); c.closePath(); fs(c, '#d8503a', O, 1.4); rr(c, x - s * 0.06, y - s * 0.12, s * 0.12, s * 0.17, 2); fs(c, '#8a5a2a', O, 1); });
reg('icon.sw', ICON, (c, x, y, s) => { const r = s / 2; c.save(); c.translate(x, y); c.rotate(-0.7); rr(c, -r * 0.09, -r * 0.85, r * 0.18, r * 1.3, r * 0.05); fs(c, '#ffd23f', O, 1.4); rr(c, -r * 0.32, r * 0.42, r * 0.64, r * 0.13, 3); fs(c, '#c84a2a', O, 1); c.restore(); star(c, x + r * 0.45, y - r * 0.5, r * 0.16, r * 0.06); fs(c, '#fff'); });
