// 建筑（开发2）：等距方盒（顶亮 / 左中 / 右暗）+ 屋顶 + 门窗。(x, y) = 占地菱形中心，size = 占地菱形宽。
//   bld.orders 订单板、bld.store 仓库（opt.lv 0～3）、bld.house 小木屋、bld.kitchen 厨房（opt.lv 0～2，烟随 t 飘）
// 素材 id 照开发1 的 buildings.json；升级外观登记成 `${id}.${lv}`（0 级就是原 id，用 index.js 的 bldId 取）。
// 厨房的烟不进预渲染：登记信息里 smoke = 烟囱口相对锚点的位置（按 size 算），界面每帧调 drawSmoke 现画。
import { reg, rr, circle, fs, star } from './draw.js';
import { box, gableRoof, facePatch, onLeft, onRight, poly, ell, diamond } from './iso.js';

const LINE = 'rgba(45,22,8,.9)';
function shadow(c, x, y, w) { diamond(c, x, y + w * 0.02, w * 1.08); fs(c, 'rgba(20,40,10,.25)'); }
function planks(c, x, y, w, face, H, n, col) {
  c.strokeStyle = col; c.lineWidth = 1;
  const f = face === 'L' ? onLeft : onRight;
  for (let i = 1; i < n; i++) { const h = (H * i) / n; const [ax, ay] = f(x, y, w, 0.02, h), [bx, by] = f(x, y, w, 0.98, h); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
}
function windowOn(c, x, y, w, face, u0, u1, h0, h1, frame = '#6a3a16') {
  facePatch(c, x, y, w, face, u0, u1, h0, h1); fs(c, '#8fd8ff', frame, 1.6);
  const f = face === 'L' ? onLeft : onRight, um = (u0 + u1) / 2, hm = (h0 + h1) / 2;
  c.strokeStyle = frame; c.lineWidth = 1.4; c.beginPath();
  let [a, b] = f(x, y, w, um, h0); c.moveTo(a, b); [a, b] = f(x, y, w, um, h1); c.lineTo(a, b);
  [a, b] = f(x, y, w, u0, hm); c.moveTo(a, b); [a, b] = f(x, y, w, u1, hm); c.lineTo(a, b); c.stroke();
  facePatch(c, x, y, w, face, u0 + (u1 - u0) * 0.1, u0 + (u1 - u0) * 0.35, h1 - (h1 - h0) * 0.45, h1 - (h1 - h0) * 0.1); fs(c, 'rgba(255,255,255,.6)');
}
function crate(c, x, y, w) { box(c, x, y, w, w * 0.55, { top: '#e8b878', left: '#c88a48', right: '#a86a30' }, 1.2); c.strokeStyle = 'rgba(90,50,20,.7)'; c.lineWidth = 1; const [a, b] = onLeft(x, y, w, 0.5, 0), [d, e] = onLeft(x, y, w, 0.5, w * 0.55); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }

// 订单板：两根木柱 + 木牌（钉 3 张白纸单）+ 小顶
function orders(c, x, y, s, t, o) {
  const lv = (o && o.lv) || 0;
  shadow(c, x, y, s * 0.7);
  const k = s / 64, w = s * 0.75;
  // 柱子（在左面那条线上）
  for (const u of [0.12, 0.88]) { const [px, py] = onLeft(x, y + w * 0.1, w, u, 0); c.fillStyle = '#6a3a16'; c.fillRect(px - 2.5 * k, py - 46 * k, 5 * k, 46 * k); c.strokeStyle = LINE; c.lineWidth = 1.2; c.strokeRect(px - 2.5 * k, py - 46 * k, 5 * k, 46 * k); }
  // 木牌
  const yy = y + w * 0.1;
  facePatch(c, x, yy, w, 'L', 0.02, 0.98, 14 * k, 42 * k); fs(c, '#d9a05a', LINE, 1.6);
  c.strokeStyle = 'rgba(120,70,30,.6)'; c.lineWidth = 1;
  for (const h of [21, 28, 35]) { const [a, b] = onLeft(x, yy, w, 0.03, h * k), [d, e] = onLeft(x, yy, w, 0.97, h * k); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
  // 3 张纸
  [[0.1, 0.36, 18, 38], [0.4, 0.64, 16, 36], [0.68, 0.92, 19, 39]].forEach(([u0, u1, h0, h1], i) => {
    facePatch(c, x, yy, w, 'L', u0, u1, h0 * k, h1 * k); fs(c, i === 1 ? '#fff7d8' : '#ffffff', '#8a7a6a', 1);
    c.strokeStyle = '#b0a090'; c.lineWidth = 0.9;
    for (let j = 1; j <= 3; j++) { const h = (h1 - 4 - j * 4) * k; const [a, b] = onLeft(x, yy, w, u0 + 0.03, h), [d, e] = onLeft(x, yy, w, u1 - 0.04, h); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
    const [px, py] = onLeft(x, yy, w, (u0 + u1) / 2, (h1 - 1.5) * k); circle(c, px, py, 1.4 * k); fs(c, '#e0302a');
  });
  // 小顶
  const [a1, b1] = onLeft(x, yy, w, -0.06, 44 * k), [a2, b2] = onLeft(x, yy, w, 1.06, 44 * k);
  poly(c, [[a1, b1], [a2, b2], [a2 + 4 * k, b2 - 6 * k], [a1 + 4 * k, b1 - 6 * k]]); fs(c, '#8a4a1e', LINE, 1.4);
  if (lv >= 1) { // 7 张单：木牌两边各钉一张小纸 + 顶上小铃铛
    for (const [u, h0, h1] of [[-0.1, 22, 34], [1.02, 20, 32]]) { const [px, py] = onLeft(x, yy, w, u, h0 * k); const [qx, qy] = onLeft(x, yy, w, u + 0.12, h1 * k); poly(c, [[px, py], [px + 9 * k, py - 4 * k], [qx, qy], [qx - 9 * k, qy + 4 * k]]); fs(c, '#fff7d8', '#8a7a6a', 1); }
    const [bx, by] = onLeft(x, yy, w, 0.5, 50 * k); c.strokeStyle = '#6a3a16'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(bx, by - 4 * k); c.lineTo(bx, by); c.stroke(); c.beginPath(); c.arc(bx, by + 4 * k, 4 * k, Math.PI, 0); c.lineTo(bx + 4.5 * k, by + 5 * k); c.lineTo(bx - 4.5 * k, by + 5 * k); c.closePath(); fs(c, '#ffd23f', LINE, 1);
  }
  if (lv >= 2) { // 8 张单：顶上金边 + 红旗
    const [a3, b3] = onLeft(x, yy, w, -0.06, 44 * k), [a4, b4] = onLeft(x, yy, w, 1.06, 44 * k); c.strokeStyle = '#ffd23f'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(a3 + 4 * k, b3 - 6 * k); c.lineTo(a4 + 4 * k, b4 - 6 * k); c.stroke();
    const fx = a4 + 4 * k, fy = b4 - 6 * k, wv = Math.sin((t || 0) / 300) * 2 * k; c.strokeStyle = '#5a3a1a'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 18 * k); c.stroke(); poly(c, [[fx, fy - 18 * k], [fx + 12 * k, fy - 15 * k + wv], [fx, fy - 11 * k]]); fs(c, '#e8413b', LINE, 1);
  }
}
for (let lv = 0; lv < 3; lv++) reg(lv ? `bld.orders.${lv}` : 'bld.orders', { size: 64, w: 84, h: 100, ax: 42, ay: 78, opt: { lv } }, orders);

// 仓库：蓝顶木屋 + 大双开门 + 木箱；lv1 侧棚、lv2 二层窗、lv3 屋顶旗
function store(c, x, y, s, t, o) {
  const lv = o.lv || 0, w = s * 0.86, H = s * (lv >= 2 ? 0.42 : 0.32), k = s / 128;
  shadow(c, x, y, s);
  if (lv >= 5) { // 后面一座圆筒粮仓
    const gx = x - s * 0.36, gy = y - s * 0.2, gr = s * 0.11, gh = s * 0.5;
    rr(c, gx - gr, gy - gh, gr * 2, gh, 2); { const g = c.createLinearGradient(gx - gr, 0, gx + gr, 0); g.addColorStop(0, '#e8eef6'); g.addColorStop(1, '#9aa4b4'); fs(c, g, LINE, 1.4); }
    c.strokeStyle = 'rgba(80,90,110,.5)'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(gx - gr, gy - gh + gh * i / 5); c.lineTo(gx + gr, gy - gh + gh * i / 5); c.stroke(); }
    c.beginPath(); c.moveTo(gx - gr * 1.1, gy - gh); c.quadraticCurveTo(gx, gy - gh - gr * 1.5, gx + gr * 1.1, gy - gh); c.closePath(); fs(c, '#e8413b', LINE, 1.4);
  }
  if (lv >= 1) { // 侧棚（右后）
    const sx = x + s * 0.3, sy = y - s * 0.15, sw = s * 0.42;
    box(c, sx, sy, sw, s * 0.2, { top: '#d8a868', left: '#c88a48', right: '#9a6430' });
    gableRoof(c, sx, sy, sw, s * 0.2, s * 0.08, { front: '#4f9cf0', back: '#3a7ad0', gable: '#c88a48' }, 0.15);
  }
  box(c, x, y, w, H, { top: '#d8a868', left: '#e2b070', right: '#b87e42' });
  planks(c, x, y, w, 'L', H, 5, 'rgba(140,90,40,.5)'); planks(c, x, y, w, 'R', H, 5, 'rgba(110,70,30,.5)');
  // 大双开门（左面）
  facePatch(c, x, y, w, 'L', 0.3, 0.7, 0, H * 0.72); fs(c, '#8a4f22', LINE, 1.8);
  c.strokeStyle = '#5a3010'; c.lineWidth = 1.6; c.beginPath();
  let [a, b] = onLeft(x, y, w, 0.5, 0); c.moveTo(a, b); [a, b] = onLeft(x, y, w, 0.5, H * 0.72); c.lineTo(a, b);
  [a, b] = onLeft(x, y, w, 0.3, 0); c.moveTo(a, b); [a, b] = onLeft(x, y, w, 0.5, H * 0.72); c.lineTo(a, b);
  [a, b] = onLeft(x, y, w, 0.7, 0); c.moveTo(a, b); [a, b] = onLeft(x, y, w, 0.5, H * 0.72); c.lineTo(a, b); c.stroke();
  if (lv >= 2) { windowOn(c, x, y, w, 'L', 0.35, 0.65, H * 0.8, H * 0.96); windowOn(c, x, y, w, 'R', 0.3, 0.7, H * 0.6, H * 0.9); }
  else windowOn(c, x, y, w, 'R', 0.35, 0.65, H * 0.4, H * 0.75);
  const r = gableRoof(c, x, y, w, H, s * 0.2, { front: '#4f9cf0', back: '#3a7ad0', gable: '#d8a868' });
  // 屋顶瓦线
  c.strokeStyle = 'rgba(20,60,130,.55)'; c.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) { const f = i / 4; c.beginPath(); c.moveTo(r.L[0] + (r.A[0] - r.L[0]) * f, r.L[1] + (r.A[1] - r.L[1]) * f); c.lineTo(r.B[0] + (r.Z[0] - r.B[0]) * f, r.B[1] + (r.Z[1] - r.B[1]) * f); c.stroke(); }
  // 门口木箱
  crate(c, x - s * 0.36, y + s * 0.2, s * 0.16); crate(c, x - s * 0.24, y + s * 0.27, s * 0.13);
  if (lv >= 4) { // 门口木桶 + 麻袋
    for (const [dx, dy] of [[0.36, 0.24], [0.46, 0.18]]) { const bx = x + s * dx, by = y + s * dy; rr(c, bx - 7 * k, by - 16 * k, 14 * k, 16 * k, 4 * k); fs(c, '#a8703a', LINE, 1.2); c.strokeStyle = '#5a3a1a'; c.lineWidth = 1.4 * k; for (const h of [-12, -4]) { c.beginPath(); c.moveTo(bx - 7 * k, by + h * k); c.lineTo(bx + 7 * k, by + h * k); c.stroke(); } }
    const sx = x - s * 0.44, sy = y + s * 0.08; ell(c, sx, sy - 7 * k, 8 * k, 9 * k); fs(c, '#e8d8b0', LINE, 1.2); c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(sx - 4 * k, sy - 15 * k); c.lineTo(sx + 4 * k, sy - 15 * k); c.stroke();
  }
  if (lv >= 6) { // 金屋脊
    c.strokeStyle = '#ffd23f'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(r.A[0], r.A[1]); c.lineTo(r.Z ? r.Z[0] : r.B[0], r.Z ? r.Z[1] : r.B[1]); c.stroke();
    c.strokeStyle = '#fff4a0'; c.lineWidth = 1 * k; c.stroke();
  }
  if (lv >= 3) { // 旗
    const [fx, fy] = r.A; c.strokeStyle = '#5a3a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 26 * k * 2); c.stroke();
    const wv = Math.sin(t / 300) * 3 * k; poly(c, [[fx, fy - 52 * k], [fx + 22 * k, fy - 46 * k + wv], [fx, fy - 38 * k]]); fs(c, '#ffd23f', LINE, 1.2);
  }
}

// 小木屋：棕木墙 + 三角顶 + 圆窗 + 门
reg('bld.house', { size: 64, w: 80, h: 84, ax: 40, ay: 64 }, (c, x, y, s) => {
  const w = s * 0.82, H = s * 0.34;
  shadow(c, x, y, s * 0.9);
  box(c, x, y, w, H, { top: '#c08a52', left: '#b87a42', right: '#8f5a2a' });
  planks(c, x, y, w, 'L', H, 4, 'rgba(80,40,10,.55)'); planks(c, x, y, w, 'R', H, 4, 'rgba(60,30,8,.55)');
  facePatch(c, x, y, w, 'L', 0.38, 0.68, 0, H * 0.75); fs(c, '#6a3a16', LINE, 1.6);
  const [kx, ky] = onLeft(x, y, w, 0.62, H * 0.38); circle(c, kx, ky, 1.6); fs(c, '#ffd23f');
  // 圆窗（右面）
  const [wx, wy] = onRight(x, y, w, 0.5, H * 0.55);
  ell(c, wx, wy, s * 0.07, s * 0.08); fs(c, '#8fd8ff', '#5a2a0a', 2);
  c.strokeStyle = '#5a2a0a'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(wx - s * 0.07, wy + s * 0.02); c.lineTo(wx + s * 0.07, wy - s * 0.02); c.moveTo(wx, wy - s * 0.08); c.lineTo(wx, wy + s * 0.08); c.stroke();
  const r = gableRoof(c, x, y, w, H, s * 0.3, { front: '#a0522d', back: '#7a3a1c', gable: '#c08a52' }, 0.18);
  c.strokeStyle = 'rgba(60,20,5,.5)'; c.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) { const f = i / 4; c.beginPath(); c.moveTo(r.L[0] + (r.A[0] - r.L[0]) * f, r.L[1] + (r.A[1] - r.L[1]) * f); c.lineTo(r.B[0] + (r.Z[0] - r.B[0]) * f, r.B[1] + (r.Z[1] - r.B[1]) * f); c.stroke(); }
});

// 厨房：奶油墙 + 红顶 + 砖烟囱冒烟；lv1 门口红白遮阳棚、lv2 第二个烟囱
function kitchen(c, x, y, s, t, o) {
  const lv = o.lv || 0, w = s * 0.86, H = s * 0.33, k = s / 128;
  shadow(c, x, y, s);
  box(c, x, y, w, H, { top: '#f2e0c0', left: '#f5e6c8', right: '#d8c09a' });
  // 墙脚砖
  facePatch(c, x, y, w, 'L', 0, 1, 0, H * 0.14); fs(c, '#b8664a', LINE, 1); facePatch(c, x, y, w, 'R', 0, 1, 0, H * 0.14); fs(c, '#9a5038', LINE, 1);
  facePatch(c, x, y, w, 'L', 0.42, 0.68, 0, H * 0.72); fs(c, '#8a4f22', LINE, 1.6);
  windowOn(c, x, y, w, 'L', 0.1, 0.32, H * 0.35, H * 0.75, '#7a2a1a');
  windowOn(c, x, y, w, 'R', 0.25, 0.5, H * 0.35, H * 0.75, '#7a2a1a'); windowOn(c, x, y, w, 'R', 0.6, 0.85, H * 0.35, H * 0.75, '#7a2a1a');
  if (lv >= 1) { // 遮阳棚
    const p0 = onLeft(x, y, w, 0.34, H * 0.82), p1 = onLeft(x, y, w, 0.76, H * 0.82);
    const d = [s * 0.06, s * 0.05];
    for (let i = 0; i < 5; i++) {
      const f0 = i / 5, f1 = (i + 1) / 5;
      const a = [p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], b = [p0[0] + (p1[0] - p0[0]) * f1, p0[1] + (p1[1] - p0[1]) * f1];
      poly(c, [a, b, [b[0] - d[0], b[1] + d[1]], [a[0] - d[0], a[1] + d[1]]]); fs(c, i % 2 ? '#ffffff' : '#e8413b', LINE, 1);
    }
  }
  // 烟囱（在屋顶后面，先画）
  const chim = (cx, cy) => {
    box(c, cx, cy, s * 0.11, s * 0.2, { top: '#5a2a1a', left: '#c0603e', right: '#94442a' }, 1.3);
    c.strokeStyle = 'rgba(90,30,15,.6)'; c.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const h = s * 0.05 * i; c.beginPath(); c.moveTo(cx - s * 0.055, cy - h); c.lineTo(cx, cy + s * 0.0275 - h); c.lineTo(cx + s * 0.055, cy - h); c.stroke(); }
  };
  const r = gableRoof(c, x, y, w, H, s * 0.2, { front: '#e8413b', back: '#b82a24', gable: '#f2e0c0' });
  c.strokeStyle = 'rgba(110,15,10,.55)'; c.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) { const f = i / 4; c.beginPath(); c.moveTo(r.L[0] + (r.A[0] - r.L[0]) * f, r.L[1] + (r.A[1] - r.L[1]) * f); c.lineTo(r.B[0] + (r.Z[0] - r.B[0]) * f, r.B[1] + (r.Z[1] - r.B[1]) * f); c.stroke(); }
  chim(x + s * 0.1, y - s * 0.48);
  if (lv >= 2) chim(x - s * 0.16, y - s * 0.36);
  if (lv >= 3) { // 门口小餐桌 + 两把凳子 + 红灯笼
    const tx = x - s * 0.38, ty = y + s * 0.22; ell(c, tx, ty - 10 * k, 12 * k, 5 * k); fs(c, '#ffffff', LINE, 1.2); c.fillStyle = '#e8413b'; for (let i = -2; i <= 2; i++) c.fillRect(tx + i * 4.5 * k - 1.2 * k, ty - 13 * k, 2.4 * k, 6 * k); c.fillStyle = '#6a3a16'; c.fillRect(tx - 1.5 * k, ty - 6 * k, 3 * k, 7 * k);
    for (const dx of [-16, 16]) { ell(c, tx + dx * k, ty - 3 * k, 4 * k, 2 * k); fs(c, '#c08a50', LINE, 1); c.fillStyle = '#6a3a16'; c.fillRect(tx + dx * k - 1 * k, ty - 2 * k, 2 * k, 4 * k); }
    const [lx, ly] = onLeft(x, y, w, 0.9, H * 0.9); c.strokeStyle = LINE; c.lineWidth = 1; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly + 4 * k); c.stroke(); ell(c, lx, ly + 9 * k, 4.5 * k, 5.5 * k); fs(c, '#e8302a', LINE, 1); c.fillStyle = '#ffd23f'; c.fillRect(lx - 2 * k, ly + 3 * k, 4 * k, 1.4 * k);
  }
  if (lv >= 4) { // 金星招牌 + 金屋脊
    c.strokeStyle = '#ffd23f'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(r.A[0], r.A[1]); c.lineTo(r.Z ? r.Z[0] : r.B[0], r.Z ? r.Z[1] : r.B[1]); c.stroke();
    const [sx, sy] = onRight(x, y, w, 0.5, H * 1.05); star(c, sx, sy - 8 * k, 9 * k, 4 * k); fs(c, '#ffd23f', '#8a5a08', 1.4); circle(c, sx, sy - 8 * k, 2.4 * k); fs(c, '#fff8c0');
  }
  // 门牌：小锅
  const [gx, gy] = onLeft(x, y, w, 0.55, H * 0.88); rr(c, gx - 8 * k, gy - 6 * k, 16 * k, 10 * k, 3 * k); fs(c, '#ffd23f', LINE, 1.2);
  ell(c, gx, gy - 1 * k, 4 * k, 2.4 * k); fs(c, '#5a4a4a');
}

for (let lv = 0; lv < 7; lv++) reg(lv ? `bld.store.${lv}` : 'bld.store', { size: 128, w: 168, h: 210, ax: 84, ay: 165, opt: { lv } }, store);
const SMOKE = [[[0.1, -0.72]], [[0.1, -0.72]], [[0.1, -0.72], [-0.16, -0.6]], [[0.1, -0.72], [-0.16, -0.6]], [[0.1, -0.72], [-0.16, -0.6]]];
for (let lv = 0; lv < 5; lv++) reg(lv ? `bld.kitchen.${lv}` : 'bld.kitchen', { size: 128, w: 160, h: 150, ax: 80, ay: 115, opt: { lv }, smoke: SMOKE[lv] }, kitchen);

/** 厨房的烟：(x, y) = 建筑锚点，size = 建筑占地宽，pts = 登记信息里的 smoke；3 个半透明圆上飘 */
export function drawSmoke(c, x, y, size, t, pts) {
  const k = size / 128;
  for (const [fx, fy] of pts || []) {
    const cx = x + fx * size, cy = y + fy * size;
    for (let i = 0; i < 3; i++) {
      const p = ((t / 1800) + i / 3) % 1, sy = cy - p * size * 0.35, sx = cx + Math.sin(p * 5 + i) * 6 * k + p * 10 * k;
      circle(c, sx, sy, (6 + p * 10) * k); fs(c, `rgba(240,240,245,${0.75 * (1 - p)})`);
    }
  }
}

// 留言板（6-02）：一根木桩 + 斜顶小木牌，上面钉着几张彩色纸条
reg('bld.board', { size: 48, w: 64, h: 76, ax: 32, ay: 62 }, (c, x, y, s) => {
  const k = s / 48;
  ell(c, x, y, 16 * k, 5 * k); fs(c, 'rgba(30,40,20,.28)');
  rr(c, x - 2.5 * k, y - 30 * k, 5 * k, 31 * k, 1.5 * k); fs(c, '#8a5a2a', '#3a2008', 1 * k);
  // 牌子
  rr(c, x - 19 * k, y - 50 * k, 38 * k, 26 * k, 3 * k); fs(c, '#c8893a', '#3a2008', 1.4 * k);
  c.strokeStyle = 'rgba(90,50,10,.35)'; c.lineWidth = 0.8 * k; for (const dy of [-43, -36, -30]) { c.beginPath(); c.moveTo(x - 17 * k, y + dy * k); c.lineTo(x + 17 * k, y + dy * k); c.stroke(); }
  // 小斜顶
  c.beginPath(); c.moveTo(x - 23 * k, y - 49 * k); c.lineTo(x, y - 58 * k); c.lineTo(x + 23 * k, y - 49 * k); c.lineTo(x + 21 * k, y - 46 * k); c.lineTo(x, y - 54 * k); c.lineTo(x - 21 * k, y - 46 * k); c.closePath(); fs(c, '#d8432a', '#5a1a08', 1.2 * k);
  // 纸条
  const note = (nx, ny, a, col) => { c.save(); c.translate(x + nx * k, y + ny * k); c.rotate(a); rr(c, -6 * k, -5 * k, 12 * k, 10 * k, 1 * k); fs(c, col, 'rgba(60,40,20,.5)', 0.6 * k); c.fillStyle = 'rgba(80,80,120,.5)'; c.fillRect(-4 * k, -2 * k, 8 * k, 0.9 * k); c.fillRect(-4 * k, 0.6 * k, 6 * k, 0.9 * k); circle(c, 0, -4 * k, 1.1 * k); fs(c, '#e8352a'); c.restore(); };
  note(-10, -39, -0.15, '#fff8c8'); note(2, -41, 0.1, '#d8f0ff'); note(12, -34, -0.08, '#ffd8e8'); note(-4, -31, 0.12, '#e0ffd0');
});
