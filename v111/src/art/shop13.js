// 13-13（开发2）商城 / 邮箱的小图：代码画兜底，H09 出图（vip.badge.0～12、card.month_small / big、icon.passchest）下好后自动盖掉。
// 钻石 6 档（shop.dm6…dm648）只有代码画：钻石越多堆越高。商城图标 icon.shop、VIP 图标 icon.vip。
import { reg, ICON, rr, circle, fs, star } from './draw.js';
import { drawArt } from './index.js'; // 只在画的时候用

const O = '#3a2a1a';
function gem(c, x, y, r, col = '#ff4a6a', dark = '#9a1a3a') {
  c.beginPath(); c.moveTo(x - r, y - r * 0.25); c.lineTo(x - r * 0.55, y - r * 0.75); c.lineTo(x + r * 0.55, y - r * 0.75); c.lineTo(x + r, y - r * 0.25); c.lineTo(x, y + r * 0.85); c.closePath(); fs(c, col, dark, Math.max(1, r * 0.12));
  c.beginPath(); c.moveTo(x - r * 0.55, y - r * 0.75); c.lineTo(x - r * 0.2, y - r * 0.25); c.lineTo(x + r * 0.2, y - r * 0.25); c.lineTo(x + r * 0.55, y - r * 0.75); c.closePath(); fs(c, 'rgba(255,255,255,.45)');
}
// 钻石 6 档：1 / 3 / 5 / 7 / 9 / 12 颗，后两档放在小箱子里
const DM = [[6, 1], [30, 3], [68, 5], [128, 7], [328, 9], [648, 12]];
for (const [p, n] of DM) reg(`shop.dm${p}`, { size: 80, w: 96, h: 96 }, (c, x, y, s) => {
  const r = s * 0.13, box = p >= 328;
  if (box) { rr(c, x - s * 0.42, y + s * 0.02, s * 0.84, s * 0.34, s * 0.06); fs(c, '#b07038', O, 2); rr(c, x - s * 0.42, y + s * 0.02, s * 0.84, s * 0.08, s * 0.04); fs(c, '#ffd24a', O, 1.5); }
  const rows = [[0, 1], [0.5, 2], [1, 3], [1.5, 3], [2, 3]]; let k = 0;
  for (let ri = 0; k < n && ri < 6; ri++) { const m = Math.min(4 - (ri > 2 ? 1 : 0), n - k); for (let j = 0; j < m && k < n; j++, k++) { const gx = x + (j - (m - 1) / 2) * r * 1.6, gy = y + (box ? 0 : s * 0.22) - ri * r * 1.1; gem(c, gx, gy, r); } }
  void rows;
});
// VIP 徽章兜底：盾牌，数字由界面画在上面
for (let i = 0; i <= 12; i++) reg(`vip.badge.${i}`, ICON, (c, x, y, s) => {
  const r = s * 0.42, col = i >= 10 ? '#e8413b' : i >= 7 ? '#ffb020' : i >= 4 ? '#a06ae8' : i >= 1 ? '#4a8ad8' : '#9a96a8';
  c.beginPath(); c.moveTo(x - r * 0.85, y - r * 0.8); c.lineTo(x + r * 0.85, y - r * 0.8); c.lineTo(x + r * 0.85, y + r * 0.05); c.quadraticCurveTo(x + r * 0.8, y + r * 0.7, x, y + r); c.quadraticCurveTo(x - r * 0.8, y + r * 0.7, x - r * 0.85, y + r * 0.05); c.closePath(); fs(c, col, O, Math.max(1.5, s * 0.04));
  c.beginPath(); c.ellipse(x, y - r * 0.05, r * 0.55, r * 0.42, 0, 0, Math.PI * 2); fs(c, '#fff8ea', O, 1.2);
  if (i >= 7) { star(c, x, y - r * 0.95, r * 0.25, r * 0.11); fs(c, '#ffe25a', O, 1); }
});
// 月卡卡面兜底
for (const [k, col, dark] of [['small', '#6ab8f0', '#1a4a7a'], ['big', '#ffb020', '#8a4a06']]) reg(`card.month_${k}`, { size: 100, w: 120, h: 110 }, (c, x, y, s) => {
  const w = s * 1.0, h = s * 0.66; rr(c, x - w / 2, y - h / 2, w, h, s * 0.08); fs(c, col, dark, 2);
  rr(c, x - w / 2 + s * 0.06, y - h / 2 + s * 0.06, w - s * 0.12, h * 0.3, s * 0.05); fs(c, 'rgba(255,255,255,.45)');
  gem(c, x + w * 0.28, y + h * 0.12, s * 0.12); text30(c, x - w * 0.16, y + h * 0.12, s);
});
function text30(c, x, y, s) { c.save(); c.font = `900 ${Math.round(s * 0.24)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#3a2a1a'; c.strokeText('30', x, y); c.fillStyle = '#fff'; c.fillText('30', x, y); c.restore(); }
// 战令宝箱兜底
reg('icon.passchest', ICON, (c, x, y, s) => drawArt(c, 'icon.chest.gold', x, y, s));
// 商城（小推车上一颗钻石）、VIP
reg('icon.shop', ICON, (c, x, y, s) => {
  const r = s * 0.4;
  rr(c, x - r * 0.85, y - r * 0.1, r * 1.7, r * 0.8, r * 0.15); fs(c, '#ffb020', O, Math.max(1.4, s * 0.035));
  c.beginPath(); c.moveTo(x - r * 0.95, y - r * 0.1); c.lineTo(x - r * 0.75, y - r * 0.5); c.lineTo(x + r * 0.75, y - r * 0.5); c.lineTo(x + r * 0.95, y - r * 0.1); c.closePath(); fs(c, '#e8413b', O, Math.max(1.2, s * 0.03));
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * r * 0.35, y - r * 0.5); c.lineTo(x + i * r * 0.38, y - r * 0.1); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s * 0.03); c.stroke(); }
  gem(c, x, y + r * 0.25, r * 0.32);
});
reg('icon.vip', ICON, (c, x, y, s) => drawArt(c, 'vip.badge.5', x, y, s));
// 配置里有、图里没有的：专武材料、传说碎片自选
reg('item.swMat', ICON, (c, x, y, s) => drawArt(c, 'icon.sw', x, y, s));
reg('item.pickShardA', ICON, (c, x, y, s) => drawArt(c, 'item.shard.S', x, y, s));
// 14-01 右边一列「更多 / 收起」：三个点 / 往右的箭头
reg('icon.more', ICON, (c, x, y, s) => { for (const d of [-1, 0, 1]) { circle(c, x + d * s * 0.24, y, s * 0.1); fs(c, '#fff', O, Math.max(1, s * 0.03)); } });
reg('icon.less', ICON, (c, x, y, s) => { const r = s * 0.28; c.beginPath(); c.moveTo(x - r * 0.5, y - r); c.lineTo(x + r * 0.6, y); c.lineTo(x - r * 0.5, y + r); c.lineWidth = Math.max(3, s * 0.12); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = O; c.stroke(); c.lineWidth = Math.max(2, s * 0.07); c.strokeStyle = '#fff'; c.stroke(); });
