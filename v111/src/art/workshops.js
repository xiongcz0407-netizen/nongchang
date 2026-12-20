// 加工坊（开发2，8-05，设计08 第六节）：bld.mill 磨坊、bld.cheese 奶酪坊、bld.jam 果酱坊、bld.dessert 甜品屋（每栋 opt.lv 0～4，高等级多装饰）
// 加工品图标：item.flour 面粉、item.milk 牛奶、item.cheese 奶酪、item.jam 果酱、item.cake 蛋糕、item.bread 面包、item.pie 派
// 画法同 buildings.js：(x, y) = 占地菱形中心，size = 占地宽。
import { reg, ICON, rr, circle, fs, star } from './draw.js';
import { box, gableRoof, facePatch, onLeft, onRight, poly, ell, diamond } from './iso.js';

const LINE = 'rgba(45,22,8,.9)';
const shadow = (c, x, y, w) => { diamond(c, x, y + w * 0.02, w * 1.08); fs(c, 'rgba(20,40,10,.25)'); };
function win(c, x, y, w, face, u0, u1, h0, h1, frame) {
  facePatch(c, x, y, w, face, u0, u1, h0, h1); fs(c, '#8fd8ff', frame, 1.5);
  facePatch(c, x, y, w, face, u0 + (u1 - u0) * 0.12, u0 + (u1 - u0) * 0.4, h1 - (h1 - h0) * 0.45, h1 - (h1 - h0) * 0.12); fs(c, 'rgba(255,255,255,.55)');
}
function door(c, x, y, w, H, col) { facePatch(c, x, y, w, 'L', 0.42, 0.68, 0, H * 0.66); fs(c, col, LINE, 1.5); }
function sign(c, x, y, w, H, k, draw) { const [gx, gy] = onLeft(x, y, w, 0.55, H * 0.86); circle(c, gx, gy - 2 * k, 9 * k); fs(c, '#fff8e0', LINE, 1.3); draw(gx, gy - 2 * k); }
function flowers(c, x, y, w, k) { for (const u of [0.08, 0.22, 0.86]) { const [px, py] = onLeft(x, y, w, u, 0); for (let i = 0; i < 5; i++) { circle(c, px + Math.cos(i * 1.256) * 2.2 * k, py - 3 * k + Math.sin(i * 1.256) * 2.2 * k, 1.8 * k); fs(c, i % 2 ? '#ff7ab0' : '#ffd23f'); } } }
function lvDeco(c, x, y, w, H, k, lv) { // 高等级：1 花盆、2 旗子、3 金边、4 金星牌
  if (lv >= 1) flowers(c, x, y, w, k);
  if (lv >= 2) { const [px, py] = onRight(x, y, w, 0.92, H); c.strokeStyle = '#5a3416'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 26 * k); c.stroke(); poly(c, [[px, py - 26 * k], [px + 14 * k, py - 22 * k], [px, py - 18 * k]]); fs(c, '#e8413b', LINE, 1); }
  if (lv >= 3) { facePatch(c, x, y, w, 'L', 0, 1, H * 0.96, H); fs(c, '#ffd23f', LINE, 0.8); facePatch(c, x, y, w, 'R', 0, 1, H * 0.96, H); fs(c, '#e8b020', LINE, 0.8); }
  if (lv >= 4) { const [px, py] = onRight(x, y, w, 0.45, H * 0.92); star(c, px, py, 8 * k, 3.5 * k); fs(c, '#ffd23f', '#7a3a06', 1.2); }
}

// 磨坊：石头圆塔（方盒做）+ 尖顶 + 四片风车叶
function mill(c, x, y, s, t, opt) {
  const k = s / 112, w = s * 0.62, H = s * 0.62, lv = opt.lv || 0;
  shadow(c, x, y, s * 0.8);
  box(c, x, y, w, H, { top: '#d8d0c0', left: '#e8e0d0', right: '#c0b6a2' });
  c.strokeStyle = 'rgba(110,100,80,.45)'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { const h = (H * i) / 5; for (const f of [onLeft, onRight]) { const [a, b] = f(x, y, w, 0.02, h), [d, e] = f(x, y, w, 0.98, h); c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); } }
  door(c, x, y, w, H, '#8a4f22'); win(c, x, y, w, 'R', 0.35, 0.65, H * 0.5, H * 0.78, '#6a4a2a');
  // 尖顶
  const top = y - H; poly(c, [[x - w / 2 * 1.1, top], [x, top - s * 0.32], [x + w / 2 * 1.1, top], [x, top + w / 4 * 1.1]]); fs(c, '#c8603a', LINE, 1.5);
  poly(c, [[x, top - s * 0.32], [x + w / 2 * 1.1, top], [x, top + w / 4 * 1.1]]); fs(c, '#a8482a', LINE, 1.5);
  if (lv >= 2) { const [px, py] = onRight(x, y, w, 0.75, 0); box(c, px + s * 0.12, py + s * 0.02, s * 0.3, s * 0.2, { top: '#c88a48', left: '#e8b878', right: '#a86a30' }, 1.2); for (const dx of [-6, 2]) { ell(c, px + s * 0.12 + dx * k, py + s * 0.04, 4 * k, 5 * k); fs(c, '#f4ecd8', '#7a6a4a', 1); } } // 2 级：旁边多一个粮仓 + 面粉袋
  lvDeco(c, x, y, w, H, k, lv);
  // 风车叶：轴在左面上部，转角 = opt.rot（静态图 0.3）
  const [hx, hy] = onLeft(x, y, w, 0.5, H * 0.95), rot = opt.rot ?? 0.3;
  for (let i = 0; i < 4; i++) {
    c.save(); c.translate(hx, hy); c.rotate(rot + i * Math.PI / 2);
    c.strokeStyle = '#5a3416'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -40 * k); c.stroke();
    rr(c, 1 * k, -40 * k, 9 * k, 30 * k, 1.5 * k); fs(c, '#fff8e8', LINE, 1);
    if ((opt.lv || 0) >= 3) { c.fillStyle = '#e8413b'; c.fillRect(1.5 * k, -39 * k, 3 * k, 28 * k); } // 3 级：红条风车叶
    c.strokeStyle = 'rgba(120,90,50,.6)'; c.lineWidth = 0.8 * k; for (const yy of [-34, -26, -18]) { c.beginPath(); c.moveTo(1 * k, yy * k); c.lineTo(10 * k, yy * k); c.stroke(); }
    c.restore();
  }
  circle(c, hx, hy, 4 * k); fs(c, '#8a5a2a', LINE, 1.2);
}
// 奶酪坊：奶油黄墙 + 蓝屋顶 + 奶酪牌 + 门口牛奶桶
function cheese(c, x, y, s, t, opt) {
  const k = s / 112, w = s * 0.8, H = s * 0.42, lv = opt.lv || 0;
  shadow(c, x, y, s);
  box(c, x, y, w, H, { top: '#fff0b8', left: '#fff4c8', right: '#e8d49a' });
  door(c, x, y, w, H, '#6a8ac8'); win(c, x, y, w, 'L', 0.1, 0.32, H * 0.38, H * 0.75, '#3a5a9a'); win(c, x, y, w, 'R', 0.3, 0.7, H * 0.38, H * 0.75, '#3a5a9a');
  gableRoof(c, x, y, w, H, s * 0.22, { front: '#4a8ae0', back: '#2a62b8', gable: '#fff4c8' });
  sign(c, x, y, w, H, k, (gx, gy) => { poly(c, [[gx - 6 * k, gy + 4 * k], [gx + 6 * k, gy + 4 * k], [gx + 6 * k, gy - 1 * k], [gx - 6 * k, gy - 4 * k]]); fs(c, '#ffd23f', LINE, 1); circle(c, gx - 2 * k, gy + 1 * k, 1.2 * k); fs(c, '#e8a818'); circle(c, gx + 3 * k, gy + 2 * k, 0.9 * k); fs(c, '#e8a818'); });
  const [bx, by] = onLeft(x, y, w, 0.82, 0); rr(c, bx - 5 * k, by - 14 * k, 10 * k, 14 * k, 2 * k); fs(c, '#d8dce8', LINE, 1.2); ell(c, bx, by - 14 * k, 5 * k, 1.8 * k); fs(c, '#fff', LINE, 1);
  if (lv >= 2) { const [qx, qy] = onLeft(x, y, w, 0.15, 0); for (let i = 0; i < 3; i++) { ell(c, qx, qy - 3 * k - i * 5 * k, 8 * k, 3 * k); fs(c, '#ffd23f', LINE, 1); } } // 2 级：门口一摞奶酪轮
  lvDeco(c, x, y, w, H, k, lv);
}
// 果酱坊：粉墙 + 紫屋顶 + 果酱罐牌 + 门口一筐草莓
function jam(c, x, y, s, t, opt) {
  const k = s / 112, w = s * 0.78, H = s * 0.44, lv = opt.lv || 0;
  shadow(c, x, y, s);
  box(c, x, y, w, H, { top: '#ffd8e8', left: '#ffe0ec', right: '#e8b8cc' });
  door(c, x, y, w, H, '#a84a7a'); win(c, x, y, w, 'L', 0.1, 0.32, H * 0.38, H * 0.75, '#7a2a5a'); win(c, x, y, w, 'R', 0.3, 0.7, H * 0.38, H * 0.75, '#7a2a5a');
  gableRoof(c, x, y, w, H, s * 0.22, { front: '#9a5ad8', back: '#7a3ab8', gable: '#ffe0ec' });
  sign(c, x, y, w, H, k, (gx, gy) => { rr(c, gx - 4.5 * k, gy - 3 * k, 9 * k, 9 * k, 2 * k); fs(c, '#d8283a', LINE, 1); rr(c, gx - 5 * k, gy - 6 * k, 10 * k, 3 * k, 1 * k); fs(c, '#fff', LINE, 0.8); });
  if (lv >= 2) { const p0 = onLeft(x, y, w, 0.08, H * 0.82), p1 = onLeft(x, y, w, 0.36, H * 0.82), d = [s * 0.05, s * 0.05]; for (let i = 0; i < 4; i++) { const f0 = i / 4, f1 = (i + 1) / 4, a = [p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], b = [p0[0] + (p1[0] - p0[0]) * f1, p0[1] + (p1[1] - p0[1]) * f1]; poly(c, [a, b, [b[0] - d[0], b[1] + d[1]], [a[0] - d[0], a[1] + d[1]]]); fs(c, i % 2 ? '#fff' : '#9a5ad8', LINE, 1); } } // 2 级：窗上紫白雨棚
  if (lv >= 3) { const [qx, qy] = onRight(x, y, w, 0.5, 0); rr(c, qx - 16 * k, qy - 10 * k, 32 * k, 4 * k, 1 * k); fs(c, '#a86a30', LINE, 1); for (let i = 0; i < 4; i++) { rr(c, qx - 14 * k + i * 8 * k, qy - 18 * k, 6 * k, 8 * k, 1.5 * k); fs(c, ['#d8283a', '#7a2ab8', '#ff8a2a', '#3a4ac8'][i], LINE, 0.8); } } // 3 级：果酱架
  const [bx, by] = onLeft(x, y, w, 0.84, 0); ell(c, bx, by - 3 * k, 8 * k, 4 * k); fs(c, '#c88a48', LINE, 1.1); for (const dx of [-4, 0, 4]) { circle(c, bx + dx * k, by - 6 * k, 2.6 * k); fs(c, '#e8283a', '#6a0a14', 0.8); }
  lvDeco(c, x, y, w, H, k, lv);
}
// 甜品屋：白墙 + 粉红屋顶 + 红白条纹雨棚 + 蛋糕牌
function dessert(c, x, y, s, t, opt) {
  let k = s / 112; const w = s * 0.82, H = s * 0.46, lv = opt.lv || 0;
  shadow(c, x, y, s);
  box(c, x, y, w, H, { top: '#fff', left: '#fffaf4', right: '#e8ddd0' });
  facePatch(c, x, y, w, 'L', 0, 1, 0, H * 0.12); fs(c, '#ff9ab8', LINE, 1); facePatch(c, x, y, w, 'R', 0, 1, 0, H * 0.12); fs(c, '#e87a9a', LINE, 1);
  door(c, x, y, w, H, '#d85a8a'); win(c, x, y, w, 'L', 0.08, 0.34, H * 0.36, H * 0.7, '#a83a6a'); win(c, x, y, w, 'R', 0.2, 0.45, H * 0.36, H * 0.7, '#a83a6a'); win(c, x, y, w, 'R', 0.55, 0.8, H * 0.36, H * 0.7, '#a83a6a');
  // 条纹雨棚
  const p0 = onLeft(x, y, w, 0.05, H * 0.8), p1 = onLeft(x, y, w, 0.95, H * 0.8), d = [s * 0.05, s * 0.05];
  for (let i = 0; i < 7; i++) { const f0 = i / 7, f1 = (i + 1) / 7, a = [p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], b = [p0[0] + (p1[0] - p0[0]) * f1, p0[1] + (p1[1] - p0[1]) * f1]; poly(c, [a, b, [b[0] - d[0], b[1] + d[1]], [a[0] - d[0], a[1] + d[1]]]); fs(c, i % 2 ? '#fff' : '#ff5a8a', LINE, 1); }
  gableRoof(c, x, y, w, H, s * 0.2, { front: '#ff8ab0', back: '#e86a94', gable: '#fffaf4' });
  // 屋顶上一个大蛋糕招牌（3 级起更大）
  const cs = lv >= 3 ? 1.4 : 1; k *= cs; const cx = x - s * 0.02, cy = y - H - s * 0.24 - (cs - 1) * 8; rr(c, cx - 9 * k, cy - 4 * k, 18 * k, 10 * k, 2 * k); fs(c, '#ffe8b8', LINE, 1.2); rr(c, cx - 9 * k, cy - 6 * k, 18 * k, 4 * k, 2 * k); fs(c, '#ff8ab0', LINE, 1); circle(c, cx, cy - 9 * k, 2.6 * k); fs(c, '#e8283a', LINE, 1);
  k /= cs;
  if (lv >= 2) { const [tx, ty] = onLeft(x, y, w, 0.15, 0); const ux = tx - 8 * k, uy = ty + 10 * k; c.strokeStyle = '#5a3416'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(ux, uy); c.lineTo(ux, uy - 22 * k); c.stroke(); c.beginPath(); c.moveTo(ux - 14 * k, uy - 18 * k); c.quadraticCurveTo(ux, uy - 30 * k, ux + 14 * k, uy - 18 * k); c.closePath(); fs(c, '#ff5a8a', LINE, 1); ell(c, ux, uy - 2 * k, 8 * k, 3 * k); fs(c, '#fff', LINE, 1); } // 2 级：门口遮阳伞小桌
  lvDeco(c, x, y, w, H, k, lv);
}
const SPEC = { size: 112, w: 150, h: 170, ax: 75, ay: 128 };
for (const [id, fn] of [['mill', mill], ['cheese', cheese], ['jam', jam], ['dessert', dessert]]) for (let lv = 0; lv < 5; lv++) reg(lv ? `bld.${id}.${lv}` : `bld.${id}`, { ...SPEC, h: id === 'mill' ? 190 : 170, ay: id === 'mill' ? 148 : 128, opt: { lv } }, fn);

// ——— 加工品图标 ———
const I = {
  flour(c, x, y, k) { c.beginPath(); c.moveTo(x - 9 * k, y + 10 * k); c.lineTo(x - 8 * k, y - 4 * k); c.quadraticCurveTo(x, y - 9 * k, x + 8 * k, y - 4 * k); c.lineTo(x + 9 * k, y + 10 * k); c.closePath(); fs(c, '#f4ecd8', '#7a6a4a', 1.2 * k); c.strokeStyle = '#a8874a'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x - 7 * k, y - 4 * k); c.lineTo(x + 7 * k, y - 4 * k); c.stroke(); for (const a of [-0.4, 0, 0.4]) { c.save(); c.translate(x, y + 3 * k); c.rotate(a); ell(c, 0, -3 * k, 1.4 * k, 2.4 * k); fs(c, '#e8b84a', '#8a6410', 0.5 * k); c.restore(); } },
  milk(c, x, y, k) { rr(c, x - 6 * k, y - 6 * k, 12 * k, 16 * k, 2 * k); fs(c, '#ffffff', '#5a6a8a', 1.2 * k); poly(c, [[x - 6 * k, y - 6 * k], [x, y - 12 * k], [x + 6 * k, y - 6 * k]]); fs(c, '#4a8ae0', '#2a4a8a', 1 * k); rr(c, x - 6 * k, y + 1 * k, 12 * k, 4 * k, 0); fs(c, '#4a8ae0'); },
  cheese(c, x, y, k) { poly(c, [[x - 10 * k, y + 7 * k], [x + 10 * k, y + 7 * k], [x + 10 * k, y - 1 * k], [x - 10 * k, y - 7 * k]]); fs(c, '#ffd23f', '#8a6408', 1.2 * k); poly(c, [[x - 10 * k, y - 7 * k], [x + 10 * k, y - 1 * k], [x + 12 * k, y - 4 * k], [x - 7 * k, y - 9 * k]]); fs(c, '#ffe27a', '#8a6408', 1 * k); for (const [dx, dy, r] of [[-4, 2, 2], [3, 3, 1.5], [6, 0, 1.2], [-1, -2, 1]]) { circle(c, x + dx * k, y + dy * k, r * k); fs(c, '#e8a818'); } },
  jam(c, x, y, k) { rr(c, x - 8 * k, y - 4 * k, 16 * k, 14 * k, 3 * k); fs(c, '#d8283a', '#5a0a14', 1.2 * k); ell(c, x - 3 * k, y + 2 * k, 1.6 * k, 4 * k); fs(c, 'rgba(255,255,255,.45)'); rr(c, x - 9 * k, y - 8 * k, 18 * k, 5 * k, 2 * k); fs(c, '#fff', '#8a6a6a', 1 * k); c.fillStyle = '#e8413b'; for (let i = 0; i < 4; i++) c.fillRect(x - 8 * k + i * 4.5 * k, y - 8 * k, 2 * k, 5 * k); rr(c, x - 5 * k, y, 10 * k, 6 * k, 1 * k); fs(c, '#fff8e0', '#8a6a4a', 0.6 * k); },
  cake(c, x, y, k) { ell(c, x, y + 8 * k, 12 * k, 3 * k); fs(c, '#d8dce8', '#6a6a8a', 1 * k); rr(c, x - 10 * k, y - 4 * k, 20 * k, 12 * k, 2 * k); fs(c, '#ffe8b8', '#8a5a2a', 1.2 * k); rr(c, x - 10 * k, y - 6 * k, 20 * k, 5 * k, 2 * k); fs(c, '#ff9ab8', '#a83a6a', 1 * k); c.fillStyle = '#ff9ab8'; for (const dx of [-7, -1, 5]) { c.beginPath(); c.arc(x + dx * k, y - 1 * k, 2 * k, 0, Math.PI); c.fill(); } circle(c, x, y - 9 * k, 2.6 * k); fs(c, '#e8283a', '#5a0a0a', 0.8 * k); },
  bread(c, x, y, k) { c.beginPath(); c.ellipse(x, y + 2 * k, 12 * k, 7 * k, -0.15, 0, Math.PI * 2); const g = c.createLinearGradient(0, y - 5 * k, 0, y + 9 * k); g.addColorStop(0, '#e8a050'); g.addColorStop(1, '#b8702a'); fs(c, g, '#5a3008', 1.2 * k); c.strokeStyle = '#f8d8a0'; c.lineWidth = 1.6 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + (dx - 2) * k, y - 2 * k); c.lineTo(x + (dx + 2) * k, y + 2 * k); c.stroke(); } },
  pie(c, x, y, k) { ell(c, x, y + 3 * k, 12 * k, 6 * k); fs(c, '#c88a48', '#5a3008', 1.2 * k); ell(c, x, y + 1 * k, 10 * k, 4.6 * k); fs(c, '#8a2a6a', '#4a0a3a', 0.8 * k); c.strokeStyle = '#f2c070'; c.lineWidth = 1.8 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + dx * k - 2 * k, y - 3 * k); c.lineTo(x + dx * k + 2 * k, y + 5 * k); c.stroke(); } c.beginPath(); c.moveTo(x - 9 * k, y + 1 * k); c.lineTo(x + 9 * k, y + 1 * k); c.stroke(); },
};
for (const id of Object.keys(I)) reg(`item.${id}`, ICON, (c, x, y, s) => I[id](c, x, y, s / 24));
export const WORKSHOP_IDS = ['mill', 'cheese', 'jam', 'dessert'];
