// 动物 + 守护兽 + 围栏（开发2，8-04，设计08 第五节）。
// 建筑（等距，(x,y) = 占地中心，size = 占地宽）：bld.coop 鸡舍、bld.barn 牛棚、bld.pigsty 猪圈、bld.kennel 狗窝（各带一圈木栅栏 + 小房子），bld.feedmill 饲料机。
// 动物（脚底锚点，size = 身高）：animal.chicken / cow / pig / sheep（狗窝放羊，牧羊犬是守护兽），各 .0 / .1 两帧（走路 / 低头）。
// 守护兽 guard.goose / ox / pig / dog（比普通动物大、戴头领红围巾 + 小金冠）。物品：item.feed 饲料、item.essence 草料精华、item.milk（workshops.js 已有）。
import { reg, ICON, rr, star, circle, fs } from './draw.js';
import { box, gableRoof, facePatch, onLeft, onRight, poly, ell, diamond } from './iso.js';

const LINE = 'rgba(45,22,8,.9)', OL = '#2a1a10';
const shadow = (c, x, y, w) => { diamond(c, x, y + w * 0.02, w * 1.08); fs(c, 'rgba(20,40,10,.25)'); };

/** 一圈木栅栏（菱形四条边上一根根柱子 + 两道横杆）；front = 只画前两条边（后两条边先画） */
function fence(c, x, y, w, back) {
  const hw = w / 2, hh = w / 4, P = [[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]], H = w * 0.09;
  const edges = back ? [[3, 0], [0, 1]] : [[1, 2], [2, 3]];
  for (const [a, b] of edges) {
    const [x0, y0] = P[a], [x1, y1] = P[b], n = 7;
    for (const hk of [0.45, 0.85]) { c.strokeStyle = '#6a3a16'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x0, y0 - H * hk); c.lineTo(x1, y1 - H * hk); c.stroke(); c.strokeStyle = '#d8a060'; c.lineWidth = 1; c.stroke(); }
    for (let i = 0; i <= n; i++) { const f = i / n, px = x0 + (x1 - x0) * f, py = y0 + (y1 - y0) * f; rr(c, px - 1.6, py - H, 3.2, H, 1); fs(c, '#c88a48', LINE, 0.8); }
  }
}
/** 围栏 + 角上一个小房子：roof / wall 颜色 */
function pen(c, x, y, s, t, opt, look) {
  const w = s * 0.95, k = s / 96;
  shadow(c, x, y, w);
  diamond(c, x, y, w); fs(c, look.ground);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, rx = Math.cos(a) * w * 0.22, ry = Math.sin(a) * w * 0.08; ell(c, x + rx, y + ry, 3 * k, 1.4 * k); fs(c, look.dot); }
  fence(c, x, y, w, true);
  // 小房子在后角
  const hx = x - w * 0.18, hy = y - w * 0.12, hw = w * 0.34, H = w * 0.2;
  box(c, hx, hy, hw, H, { top: look.wall, left: look.wall, right: look.wallDark }, 1.2);
  facePatch(c, hx, hy, hw, 'L', 0.35, 0.7, 0, H * 0.7); fs(c, '#3a2010', LINE, 1);
  gableRoof(c, hx, hy, hw, H, s * 0.14, { front: look.roof, back: look.roofDark, gable: look.wall });
  if (look.sign) look.sign(c, ...onRight(hx, hy, hw, 0.5, H * 0.6), k);
  // 食槽
  const [tx, ty] = [x + w * 0.14, y + w * 0.06]; rr(c, tx - 8 * k, ty - 3 * k, 16 * k, 5 * k, 2 * k); fs(c, '#8a5a2a', LINE, 1); rr(c, tx - 7 * k, ty - 3 * k, 14 * k, 2 * k, 1 * k); fs(c, '#e8c060');
  fence(c, x, y, w, false);
}
const PENS = {
  coop: { ground: '#c8b070', dot: '#e8d890', wall: '#fff0d0', wallDark: '#d8c098', roof: '#e8413b', roofDark: '#b82a24', sign: (c, x, y, k) => { ell(c, x, y, 3.4 * k, 4 * k); fs(c, '#fffaf0', LINE, 1); } },
  barn: { ground: '#8fbf5a', dot: '#b8e080', wall: '#c8402a', wallDark: '#9a2a1a', roof: '#6a4a3a', roofDark: '#4a3020', sign: (c, x, y, k) => { c.strokeStyle = '#fff'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x - 4 * k, y - 4 * k); c.lineTo(x + 4 * k, y + 4 * k); c.moveTo(x + 4 * k, y - 4 * k); c.lineTo(x - 4 * k, y + 4 * k); c.stroke(); } },
  pigsty: { ground: '#9a7a5a', dot: '#7a5a3a', wall: '#d8b088', wallDark: '#b08a60', roof: '#c8803a', roofDark: '#9a5a20', sign: null },
  kennel: { ground: '#9fcf6a', dot: '#c8e890', wall: '#e8c080', wallDark: '#c09a5a', roof: '#4a8ae0', roofDark: '#2a62b8', sign: (c, x, y, k) => { circle(c, x, y, 3 * k); fs(c, '#ffd23f', LINE, 0.8); } },
};
for (const [id, look] of Object.entries(PENS)) reg(`bld.${id}`, { size: 96, w: 130, h: 120, ax: 65, ay: 80 }, (c, x, y, s, t, o) => pen(c, x, y, s, t, o, look));
// 没建的：半透明虚线框 + 锤子（点了开建造）
reg('bld.pen.empty', { size: 96, w: 130, h: 80, ax: 65, ay: 50 }, (c, x, y, s) => { const w = s * 0.95; diamond(c, x, y, w); c.save(); c.setLineDash([6, 5]); fs(c, 'rgba(255,255,255,.18)', 'rgba(255,255,255,.75)', 2); c.restore(); });

// 饲料机：铁皮漏斗 + 小木台 + 管子
reg('bld.feedmill', { size: 70, w: 100, h: 120, ax: 50, ay: 90 }, (c, x, y, s) => {
  const k = s / 70, w = s * 0.7;
  shadow(c, x, y, s * 0.8);
  box(c, x, y, w, s * 0.26, { top: '#c8803a', left: '#d8904a', right: '#a8602a' }, 1.4);
  const ty = y - s * 0.26;
  rr(c, x - 4 * k, ty - 30 * k, 8 * k, 30 * k, 2 * k); fs(c, '#8a90a8', LINE, 1.2);
  c.beginPath(); c.moveTo(x - 18 * k, ty - 62 * k); c.lineTo(x + 18 * k, ty - 62 * k); c.lineTo(x + 6 * k, ty - 30 * k); c.lineTo(x - 6 * k, ty - 30 * k); c.closePath(); fs(c, '#b0b8c8', LINE, 1.4);
  ell(c, x, ty - 62 * k, 18 * k, 5 * k); fs(c, '#e8c060', LINE, 1.2);
  for (const dx of [-8, 0, 7]) { ell(c, x + dx * k, ty - 63 * k, 2.4 * k, 1.4 * k); fs(c, '#ffd23f'); }
  c.strokeStyle = '#6a7088'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x + 4 * k, ty - 12 * k); c.quadraticCurveTo(x + 20 * k, ty - 10 * k, x + 22 * k, ty + 2 * k); c.stroke();
  rr(c, x + 14 * k, ty + 2 * k, 16 * k, 8 * k, 2 * k); fs(c, '#c88a48', LINE, 1); ell(c, x + 22 * k, ty + 2 * k, 7 * k, 2 * k); fs(c, '#e8c060');
});

// ——— 动物（脚底锚点，k = size/32）———
function chicken(c, x, y, k, f) { ell(c, x, y, 7 * k, 2 * k); fs(c, 'rgba(0,0,0,.2)'); const dy = f ? 2 * k : 0; ell(c, x, y - 7 * k, 8 * k, 6.5 * k); fs(c, '#fffaf0', OL, 1.1 * k); circle(c, x + 6 * k, y - 13 * k + dy, 4.2 * k); fs(c, '#fffaf0', OL, 1.1 * k); c.beginPath(); c.moveTo(x + 4 * k, y - 17 * k + dy); c.lineTo(x + 6 * k, y - 20 * k + dy); c.lineTo(x + 8 * k, y - 17 * k + dy); fs(c, '#e8413b'); c.beginPath(); c.moveTo(x + 10 * k, y - 13 * k + dy); c.lineTo(x + 13 * k, y - 12 * k + dy); c.lineTo(x + 10 * k, y - 11 * k + dy); fs(c, '#ffb020'); circle(c, x + 7 * k, y - 14 * k + dy, 0.9 * k); fs(c, OL); c.beginPath(); c.moveTo(x - 8 * k, y - 8 * k); c.lineTo(x - 12 * k, y - 13 * k); c.lineTo(x - 7 * k, y - 11 * k); fs(c, '#fffaf0', OL, 1 * k); c.strokeStyle = '#ffb020'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x - 2 * k, y - 1 * k); c.lineTo(x - 2 * k, y); c.moveTo(x + 2 * k, y - 1 * k); c.lineTo(x + 2 * k + (f ? 1 : 0) * k, y); c.stroke(); }
function cow(c, x, y, k, f) { ell(c, x, y, 12 * k, 3 * k); fs(c, 'rgba(0,0,0,.2)'); for (const dx of [-7, -3, 4, 8]) { rr(c, x + dx * k - 1.4 * k, y - 8 * k, 2.8 * k, 8 * k, 1 * k); fs(c, '#f8f4ec', OL, 0.9 * k); } rr(c, x - 11 * k, y - 18 * k, 22 * k, 12 * k, 5 * k); fs(c, '#f8f4ec', OL, 1.2 * k); ell(c, x - 4 * k, y - 13 * k, 4 * k, 3 * k); fs(c, '#2a2020'); ell(c, x + 5 * k, y - 15 * k, 3 * k, 2.4 * k); fs(c, '#2a2020'); const hy = f ? 3 * k : 0; rr(c, x + 8 * k, y - 22 * k + hy, 9 * k, 9 * k, 3 * k); fs(c, '#f8f4ec', OL, 1.1 * k); rr(c, x + 11 * k, y - 16 * k + hy, 7 * k, 4 * k, 2 * k); fs(c, '#ffb8c0', OL, 0.8 * k); circle(c, x + 12 * k, y - 19 * k + hy, 0.9 * k); fs(c, OL); c.beginPath(); c.moveTo(x + 9 * k, y - 22 * k + hy); c.lineTo(x + 8 * k, y - 26 * k + hy); c.moveTo(x + 15 * k, y - 22 * k + hy); c.lineTo(x + 16 * k, y - 26 * k + hy); c.strokeStyle = '#e8d8a0'; c.lineWidth = 1.6 * k; c.stroke(); }
function pig(c, x, y, k, f) { ell(c, x, y, 10 * k, 2.6 * k); fs(c, 'rgba(0,0,0,.2)'); for (const dx of [-5, 4]) { rr(c, x + dx * k - 1.6 * k, y - 4 * k, 3.2 * k, 4 * k, 1 * k); fs(c, '#ffa8b8', OL, 0.9 * k); } ell(c, x, y - 9 * k, 11 * k, 7 * k); fs(c, '#ffb8c8', OL, 1.2 * k); const hy = f ? 2 * k : 0; circle(c, x + 9 * k, y - 11 * k + hy, 5.6 * k); fs(c, '#ffb8c8', OL, 1.1 * k); ell(c, x + 13 * k, y - 10 * k + hy, 2.6 * k, 2 * k); fs(c, '#ff8aa0', OL, 0.8 * k); circle(c, x + 10 * k, y - 13 * k + hy, 0.9 * k); fs(c, OL); c.beginPath(); c.moveTo(x + 6 * k, y - 15 * k + hy); c.lineTo(x + 5 * k, y - 19 * k + hy); c.lineTo(x + 9 * k, y - 16 * k + hy); fs(c, '#ff8aa0', OL, 0.8 * k); c.strokeStyle = '#ff8aa0'; c.lineWidth = 1.2 * k; c.beginPath(); c.arc(x - 12 * k, y - 10 * k, 2 * k, 0, Math.PI * 1.6); c.stroke(); }
function sheep(c, x, y, k, f) { ell(c, x, y, 10 * k, 2.6 * k); fs(c, 'rgba(0,0,0,.2)'); for (const dx of [-5, 4]) { rr(c, x + dx * k - 1.2 * k, y - 5 * k, 2.4 * k, 5 * k, 1 * k); fs(c, '#3a3030'); } for (const [dx, dy] of [[-6, -9], [0, -11], [6, -9], [-3, -6], [3, -6]]) { circle(c, x + dx * k, y + dy * k, 5 * k); fs(c, '#fffaf4', OL, 0.9 * k); } const hy = f ? 2 * k : 0; ell(c, x + 10 * k, y - 11 * k + hy, 3.6 * k, 4.4 * k); fs(c, '#3a3030', OL, 0.9 * k); circle(c, x + 11 * k, y - 12 * k + hy, 0.8 * k); fs(c, '#fff'); }
const ANIM = { chicken, cow, pig, sheep };
for (const [id, fn] of Object.entries(ANIM)) for (const f of [0, 1]) reg(`animal.${id}.${f}`, { size: 32, w: 48, h: 40, ax: 24, ay: 34 }, (c, x, y, s) => fn(c, x, y, s / 32, f));
/** 哪栋房子养什么 */
export const PEN_ANIMAL = { coop: 'chicken', barn: 'cow', pigsty: 'pig', kennel: 'sheep' };

// ——— 守护兽（脚底锚点，k = size/48；头领：红围巾 + 小金冠）———
function leader(c, x, y, k) { c.beginPath(); c.moveTo(x - 5 * k, y); c.lineTo(x - 5 * k, y - 5 * k); c.lineTo(x - 2.5 * k, y - 2 * k); c.lineTo(x, y - 6 * k); c.lineTo(x + 2.5 * k, y - 2 * k); c.lineTo(x + 5 * k, y - 5 * k); c.lineTo(x + 5 * k, y); c.closePath(); fs(c, '#ffd23f', OL, 1 * k); }
const scarf = (c, x, y, k, w = 8) => { rr(c, x - w * k, y - 2 * k, w * 2 * k, 4 * k, 2 * k); fs(c, '#e8413b', OL, 0.9 * k); c.beginPath(); c.moveTo(x + (w - 3) * k, y + 1 * k); c.lineTo(x + (w + 2) * k, y + 7 * k); c.lineTo(x + (w - 1) * k, y + 7 * k); fs(c, '#e8413b', OL, 0.9 * k); };
const GUARD = {
  goose(c, x, y, k) { ell(c, x, y, 12 * k, 3 * k); fs(c, 'rgba(0,0,0,.25)'); ell(c, x - 2 * k, y - 12 * k, 13 * k, 10 * k); fs(c, '#ffffff', OL, 1.4 * k); c.beginPath(); c.moveTo(x + 6 * k, y - 16 * k); c.quadraticCurveTo(x + 10 * k, y - 34 * k, x + 4 * k, y - 38 * k); c.lineTo(x + 10 * k, y - 38 * k); c.quadraticCurveTo(x + 16 * k, y - 30 * k, x + 12 * k, y - 14 * k); fs(c, '#ffffff', OL, 1.4 * k); circle(c, x + 7 * k, y - 38 * k, 6 * k); fs(c, '#ffffff', OL, 1.2 * k); c.beginPath(); c.moveTo(x + 12 * k, y - 39 * k); c.lineTo(x + 19 * k, y - 37 * k); c.lineTo(x + 12 * k, y - 35 * k); fs(c, '#ff9a1a', OL, 1 * k); circle(c, x + 9 * k, y - 40 * k, 1.2 * k); fs(c, OL); for (const dx of [-5, 2]) { c.strokeStyle = '#ff9a1a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x + dx * k, y - 3 * k); c.lineTo(x + dx * k, y); c.stroke(); } ell(c, x - 6 * k, y - 13 * k, 7 * k, 4 * k, -0.3); fs(c, '#e8eef8', OL, 0.8 * k); scarf(c, x + 9 * k, y - 28 * k, k, 5); leader(c, x + 7 * k, y - 43 * k, k); },
  ox(c, x, y, k) { ell(c, x, y, 16 * k, 3.6 * k); fs(c, 'rgba(0,0,0,.25)'); for (const dx of [-10, -5, 6, 11]) { rr(c, x + dx * k - 2 * k, y - 10 * k, 4 * k, 10 * k, 1.5 * k); fs(c, '#b8782a', OL, 1 * k); } rr(c, x - 14 * k, y - 26 * k, 28 * k, 18 * k, 7 * k); fs(c, '#c8883a', OL, 1.4 * k); rr(c, x + 10 * k, y - 32 * k, 13 * k, 13 * k, 4 * k); fs(c, '#c8883a', OL, 1.3 * k); rr(c, x + 15 * k, y - 24 * k, 9 * k, 6 * k, 3 * k); fs(c, '#e8b888', OL, 0.9 * k); circle(c, x + 15 * k, y - 28 * k, 1.2 * k); fs(c, OL); for (const sx of [-1, 1]) { c.strokeStyle = '#fff0c8'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(x + (16 + sx * 5) * k, y - 32 * k); c.quadraticCurveTo(x + (16 + sx * 10) * k, y - 36 * k, x + (16 + sx * 9) * k, y - 40 * k); c.stroke(); } scarf(c, x + 14 * k, y - 20 * k, k, 6); leader(c, x + 16 * k, y - 37 * k, k); },
  pig(c, x, y, k) { ell(c, x, y, 14 * k, 3.4 * k); fs(c, 'rgba(0,0,0,.25)'); for (const dx of [-7, 6]) { rr(c, x + dx * k - 2 * k, y - 6 * k, 4 * k, 6 * k, 1.5 * k); fs(c, '#2a2228', OL, 1 * k); } ell(c, x, y - 13 * k, 15 * k, 10 * k); fs(c, '#3a3038', OL, 1.4 * k); circle(c, x + 12 * k, y - 16 * k, 8 * k); fs(c, '#3a3038', OL, 1.3 * k); ell(c, x + 18 * k, y - 14 * k, 3.4 * k, 2.6 * k); fs(c, '#ff9ab0', OL, 1 * k); circle(c, x + 13 * k, y - 19 * k, 1.2 * k); fs(c, '#fff'); c.beginPath(); c.moveTo(x + 8 * k, y - 22 * k); c.lineTo(x + 7 * k, y - 27 * k); c.lineTo(x + 12 * k, y - 23 * k); fs(c, '#3a3038', OL, 1 * k); scarf(c, x + 10 * k, y - 9 * k, k, 6); leader(c, x + 12 * k, y - 25 * k, k); },
  dog(c, x, y, k) { ell(c, x, y, 13 * k, 3.2 * k); fs(c, 'rgba(0,0,0,.25)'); for (const dx of [-7, -3, 4, 8]) { rr(c, x + dx * k - 1.6 * k, y - 9 * k, 3.2 * k, 9 * k, 1.4 * k); fs(c, '#f8f4ec', OL, 0.9 * k); } rr(c, x - 11 * k, y - 20 * k, 22 * k, 12 * k, 6 * k); fs(c, '#3a2a20', OL, 1.3 * k); rr(c, x - 4 * k, y - 18 * k, 12 * k, 9 * k, 4 * k); fs(c, '#f8f4ec'); circle(c, x + 11 * k, y - 26 * k, 7 * k); fs(c, '#3a2a20', OL, 1.3 * k); ell(c, x + 14 * k, y - 22 * k, 5 * k, 3.4 * k); fs(c, '#f8f4ec', OL, 0.9 * k); circle(c, x + 18 * k, y - 23 * k, 1.4 * k); fs(c, OL); circle(c, x + 12 * k, y - 28 * k, 1.2 * k); fs(c, OL); c.beginPath(); c.moveTo(x + 6 * k, y - 30 * k); c.lineTo(x + 5 * k, y - 22 * k); c.lineTo(x + 9 * k, y - 26 * k); fs(c, '#2a1a10', OL, 0.9 * k); c.strokeStyle = '#3a2a20'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x - 11 * k, y - 16 * k); c.quadraticCurveTo(x - 18 * k, y - 20 * k, x - 16 * k, y - 26 * k); c.stroke(); scarf(c, x + 9 * k, y - 20 * k, k, 6); leader(c, x + 11 * k, y - 34 * k, k); },
};
for (const [id, fn] of Object.entries(GUARD)) reg(`guard.${id}`, { size: 48, w: 80, h: 72, ax: 34, ay: 64 }, (c, x, y, s) => fn(c, x, y, s / 48));
export const GUARD_IDS = Object.keys(GUARD);

// ——— 物品 ———
reg('item.feed', ICON, (c, x, y, s) => { const k = s / 30; c.beginPath(); c.moveTo(x - 10 * k, y + 11 * k); c.lineTo(x - 9 * k, y - 6 * k); c.quadraticCurveTo(x, y - 12 * k, x + 9 * k, y - 6 * k); c.lineTo(x + 10 * k, y + 11 * k); c.closePath(); fs(c, '#d8b070', OL, 1.2 * k); ell(c, x, y - 6 * k, 8 * k, 3 * k); fs(c, '#e8c040', OL, 0.8 * k); for (const [dx, dy] of [[-3, -7], [2, -6], [-1, -5], [4, -7]]) { ell(c, x + dx * k, y + dy * k, 1.4 * k, 1 * k); fs(c, '#ffd23f'); } rr(c, x - 6 * k, y + 1 * k, 12 * k, 6 * k, 1 * k); fs(c, '#fff8e0', OL, 0.6 * k); c.strokeStyle = '#3fae32'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(x - 3 * k, y + 4 * k); c.lineTo(x + 3 * k, y + 4 * k); c.stroke(); });
reg('item.essence', ICON, (c, x, y, s) => { const k = s / 30; c.save(); c.shadowColor = '#9cf06a'; c.shadowBlur = 8 * k; c.beginPath(); c.moveTo(x, y - 12 * k); c.bezierCurveTo(x + 10 * k, y - 6 * k, x + 8 * k, y + 10 * k, x, y + 11 * k); c.bezierCurveTo(x - 8 * k, y + 10 * k, x - 10 * k, y - 6 * k, x, y - 12 * k); fs(c, '#7ad84a', OL, 1.2 * k); c.restore(); c.strokeStyle = '#d8ffb0'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(x, y - 9 * k); c.lineTo(x, y + 9 * k); for (const yy of [-4, 1, 6]) { c.moveTo(x, y + yy * k); c.lineTo(x + 4 * k, y + (yy - 3) * k); c.moveTo(x, y + yy * k); c.lineTo(x - 4 * k, y + (yy - 3) * k); } c.stroke(); star(c, x + 7 * k, y - 8 * k, 3 * k, 1.2 * k); fs(c, '#fff'); });
