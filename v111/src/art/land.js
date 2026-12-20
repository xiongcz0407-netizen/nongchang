// 地面（开发2）：绿岛、土崖、枯荒地、紫雾、地块。(x, y) = 中心；size = 一块地块的菱形宽。
// 绿岛 / 枯荒地 / 紫雾大小跟地图走，不进素材表：场景自己画到地图离屏画布（drawIsland / drawWaste），紫雾每帧现画（drawMist，几十个渐变圆）。
// 地块进素材表：plot（干）、plot.wet（湿）、plot.need（缺水气泡，界面上下跳）、plot.expand（扩地虚线）。
import { reg, circle, fs } from './draw.js';
import { diamond, poly, rng, ell, ISO } from './iso.js';

// 绿岛：opt { cols, rows }（按地块格数，沿两条等距轴），下面带两层土崖；草地上有小草丛和小花（固定位置）
export function drawIsland(c, x, y, s, t, o) {
  const cols = o.cols || 8, rows = o.rows || 8;
  const ux = s / 2, uy = s / 4; // 沿 u 轴每格 (+ux,+uy)，沿 v 轴每格 (-ux,+uy)
  // 以中心为原点：u∈[-cols/2, cols/2]，v∈[-rows/2, rows/2]；Q(u,v) → 屏幕
  const Q = (u, v) => [x + (u - v) * ux, y + (u + v) * uy];
  const a = cols / 2, b = rows / 2, r = 0.45; // r = 圆角（格）
  const top = [Q(-a + r, -b), Q(a - r, -b), Q(a, -b + r), Q(a, b - r), Q(a - r, b), Q(-a + r, b), Q(-a, b - r), Q(-a, -b + r)];
  const cliff1 = s * 0.18, cliff2 = s * 0.34;
  // 土崖（只看得见前面两条边：右前 u=a、左前 v=b）
  const front = [Q(a, -b + r), Q(a, b - r), Q(a - r, b), Q(-a + r, b), Q(-a, b - r)];
  const band = (h0, h1, fill, line) => {
    c.beginPath();
    front.forEach(([px, py], i) => (i ? c.lineTo(px, py + h0) : c.moveTo(px, py + h0)));
    for (let i = front.length - 1; i >= 0; i--) c.lineTo(front[i][0], front[i][1] + h1);
    c.closePath(); fs(c, fill, line, 2);
  };
  band(cliff1, cliff2, '#7a4a26', '#3d220f');
  band(0, cliff1, '#a96a36', '#3d220f');
  // 崖面石头纹
  const R = rng(7);
  c.strokeStyle = 'rgba(60,30,10,.45)'; c.lineWidth = 1.5;
  for (let i = 0; i < front.length - 1; i++) {
    const [x0, y0] = front[i], [x1, y1] = front[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (s * 0.6)));
    for (let k = 0; k < n; k++) {
      const f = (k + 0.3 + R() * 0.4) / n, px = x0 + (x1 - x0) * f, py = y0 + (y1 - y0) * f;
      c.beginPath(); c.moveTo(px - s * 0.08, py + cliff1 * (0.4 + R() * 0.4)); c.lineTo(px + s * 0.08, py + cliff1 * (0.4 + R() * 0.4)); c.stroke();
      c.beginPath(); c.moveTo(px - s * 0.06, py + cliff1 + (cliff2 - cliff1) * 0.5); c.lineTo(px + s * 0.05, py + cliff1 + (cliff2 - cliff1) * 0.55); c.stroke();
    }
  }
  // 草地
  poly(c, top);
  const g = c.createLinearGradient(0, y - b * uy * 2, 0, y + b * uy * 2);
  g.addColorStop(0, '#8fdc5c'); g.addColorStop(1, '#5fb83c');
  fs(c, g, '#2f6a1c', 2.5);
  // 草地边一圈亮边
  c.save(); poly(c, top); c.clip();
  c.strokeStyle = 'rgba(200,255,150,.5)'; c.lineWidth = s * 0.06; poly(c, top); c.stroke();
  // 小草丛、小花
  const G = rng(31);
  const n = Math.round(cols * rows * 0.9);
  for (let i = 0; i < n; i++) {
    const u = -a + 0.3 + G() * (cols - 0.6), v = -b + 0.3 + G() * (rows - 0.6);
    const [px, py] = Q(u, v), k = s / 64;
    if (o.skip && o.skip(u, v)) continue;
    if (G() < 0.7) {
      c.strokeStyle = '#3f8f26'; c.lineWidth = 1.5 * k; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px - 3 * k, py); c.lineTo(px - 4 * k, py - 5 * k); c.moveTo(px, py); c.lineTo(px, py - 7 * k); c.moveTo(px + 3 * k, py); c.lineTo(px + 4 * k, py - 5 * k); c.stroke();
    } else {
      const col = ['#fff7a8', '#ffb3d1', '#ffffff'][Math.floor(G() * 3)];
      for (let j = 0; j < 4; j++) { circle(c, px + Math.cos(j * 1.57) * 2.2 * k, py - 3 * k + Math.sin(j * 1.57) * 1.2 * k, 1.8 * k); fs(c, col); }
      circle(c, px, py - 3 * k, 1.3 * k); fs(c, '#f5a623');
    }
  }
  c.restore();
}

// 枯荒地：铺满 opt { w, h } 的矩形（中心 x,y）；灰褐底 + 深色斑 + 裂缝 + 枯草
export function drawWaste(c, x, y, s, t, o) {
  const w = o.w || s * 8, h = o.h || s * 8, x0 = x - w / 2, y0 = y - h / 2;
  if (o.wrap) { // 无缝花纹：平铺底色 + 同一套花样在 9 个位置各画一次（出边的从对边绕回来）
    c.fillStyle = '#7d7262'; c.fillRect(x0, y0, w, h);
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) drawWaste(c, x + dx, y + dy, s, t, { ...o, wrap: false, noBase: true });
    c.restore(); return;
  }
  if (!o.noBase) {
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, '#8b7f6e'); g.addColorStop(1, '#6f6455');
    c.fillStyle = g; c.fillRect(x0, y0, w, h);
  }
  const R = rng(o.seed || 99), k = s / 64;
  const area = (w * h) / (s * s);
  for (let i = 0; i < area * 1.2; i++) { ell(c, x0 + R() * w, y0 + R() * h, (10 + R() * 22) * k, (5 + R() * 10) * k); fs(c, R() < 0.5 ? 'rgba(80,68,58,.35)' : 'rgba(160,145,120,.25)'); }
  c.strokeStyle = 'rgba(50,40,35,.55)'; c.lineCap = 'round';
  for (let i = 0; i < area * 0.9; i++) {
    let px = x0 + R() * w, py = y0 + R() * h, a = R() * 6.28;
    c.lineWidth = (1 + R() * 1.2) * k; c.beginPath(); c.moveTo(px, py);
    for (let j = 0; j < 4; j++) { a += (R() - 0.5) * 1.4; px += Math.cos(a) * 9 * k; py += Math.sin(a) * 4.5 * k; c.lineTo(px, py); if (R() < 0.3) { c.moveTo(px, py); c.lineTo(px + Math.cos(a + 1) * 6 * k, py + Math.sin(a + 1) * 3 * k); c.moveTo(px, py); } }
    c.stroke();
  }
  c.strokeStyle = '#5a4a36'; c.lineWidth = 1.3 * k;
  for (let i = 0; i < area * 0.6; i++) {
    const px = x0 + R() * w, py = y0 + R() * h;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px - 4 * k, py - 6 * k); c.moveTo(px, py); c.lineTo(px + 1 * k, py - 8 * k); c.moveTo(px, py); c.lineTo(px + 5 * k, py - 5 * k); c.stroke();
  }
}

// 紫雾：opt { w, h }，沿四边一圈半透明暗紫团，随 t 慢慢飘
export function drawMist(c, x, y, s, t, o) {
  const w = o.w || s * 8, h = o.h || s * 8, x0 = x - w / 2, y0 = y - h / 2;
  const R = rng(5), n = Math.round((w + h) / (s * 0.5));
  for (let i = 0; i < n; i++) {
    const side = i % 4, f = R(), ph = R() * 6.28, r = s * (0.7 + R() * 0.8);
    const drift = Math.sin(t / 3000 + ph) * s * 0.3;
    const px = side === 0 ? x0 + f * w + drift : side === 1 ? x0 + f * w - drift : side === 2 ? x0 + Math.sin(ph) * s * 0.2 : x0 + w - Math.sin(ph) * s * 0.2;
    const py = side === 0 ? y0 + Math.cos(ph) * s * 0.2 : side === 1 ? y0 + h - Math.cos(ph) * s * 0.2 : side === 2 ? y0 + f * h + drift : y0 + f * h - drift;
    const g = c.createRadialGradient(px, py, 0, px, py, r);
    const a = 0.38 + 0.12 * Math.sin(t / 2000 + ph);
    g.addColorStop(0, `rgba(90,60,130,${a})`); g.addColorStop(1, 'rgba(90,60,130,0)');
    c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

// 地块：opt { wet, need, t }。干 = 土色；湿 = 深一号 + 一道亮光；need = 头上蓝水滴气泡在跳
function plot(c, x, y, s, t, o) {
  const h = s * ISO, th = s * 0.07;
  // 厚度（土边）
  c.beginPath(); c.moveTo(x - s / 2, y); c.lineTo(x, y + h / 2); c.lineTo(x + s / 2, y); c.lineTo(x + s / 2, y + th); c.lineTo(x, y + h / 2 + th); c.lineTo(x - s / 2, y + th); c.closePath();
  fs(c, o.wet ? '#4f2f17' : '#7a4c27', '#3a2210', 1.5);
  diamond(c, x, y, s * 0.98, h * 0.98);
  const g = c.createLinearGradient(x, y - h / 2, x, y + h / 2);
  if (o.wet) { g.addColorStop(0, '#7a4a28'); g.addColorStop(1, '#5c351b'); } else { g.addColorStop(0, '#c99060'); g.addColorStop(1, '#a8703f'); }
  fs(c, g, '#3a2210', 1.5);
  // 垄沟 3 条（沿 u 轴）
  c.save(); diamond(c, x, y, s * 0.98, h * 0.98); c.clip();
  c.strokeStyle = o.wet ? 'rgba(40,20,8,.45)' : 'rgba(110,65,30,.55)'; c.lineWidth = s * 0.035; c.lineCap = 'round';
  for (let i = 1; i <= 3; i++) {
    const v = -0.5 + i / 4;
    const ax = x + (-0.5 - v) * s / 2, ay = y + (-0.5 + v) * h / 2;
    const bx = x + (0.5 - v) * s / 2, by = y + (0.5 + v) * h / 2;
    c.beginPath(); c.moveTo(ax + (bx - ax) * 0.12, ay + (by - ay) * 0.12); c.lineTo(ax + (bx - ax) * 0.88, ay + (by - ay) * 0.88); c.stroke();
  }
  if (o.wet) { // 亮光
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = s * 0.04;
    c.beginPath(); c.moveTo(x - s * 0.22, y - h * 0.05); c.lineTo(x - s * 0.05, y - h * 0.22); c.stroke();
    c.beginPath(); c.moveTo(x + s * 0.02, y + h * 0.05); c.lineTo(x + s * 0.1, y - h * 0.03); c.stroke();
  }
  c.restore();
}

reg('plot', { size: 64, w: 72, h: 44, ax: 36, ay: 18 }, (c, x, y, s) => plot(c, x, y, s, 0, {}));
reg('plot.wet', { size: 64, w: 72, h: 44, ax: 36, ay: 18 }, (c, x, y, s) => plot(c, x, y, s, 0, { wet: true }));

// 缺水气泡（画在作物上面）：白圆泡 + 蓝水滴，上下跳
reg('plot.need', { size: 64, w: 44, h: 44, ax: 22, ay: 64 }, (c, x, y, s, t) => {
  const by = y - s * 0.62, r = s * 0.17; // 上下跳：界面贴图时 y 减 plotNeedBob(t)
  c.beginPath(); c.arc(x, by, r, 0, Math.PI * 2); c.moveTo(x - r * 0.35, by + r * 0.9); c.lineTo(x, by + r * 1.45); c.lineTo(x + r * 0.35, by + r * 0.9);
  fs(c, '#ffffff', '#1f4f8f', 2);
  const k = r * 1.25;
  c.beginPath(); c.moveTo(x, by - k * 0.55); c.bezierCurveTo(x + k * 0.1, by - k * 0.3, x + k * 0.42, by, x + k * 0.4, by + k * 0.2); c.arc(x, by + k * 0.18, k * 0.4, 0, Math.PI); c.bezierCurveTo(x - k * 0.42, by, x - k * 0.1, by - k * 0.3, x, by - k * 0.55); c.closePath();
  fs(c, '#2f9cf5', '#114a8f', 1.5);
});

// 扩地：虚线空地 + 中间加号
reg('plot.expand', { size: 64, w: 72, h: 40, ax: 36, ay: 20 }, (c, x, y, s, t) => {
  const h = s * ISO;
  diamond(c, x, y, s * 0.94, h * 0.94); fs(c, 'rgba(255,255,255,.18)');
  c.save(); c.setLineDash([6, 5]); diamond(c, x, y, s * 0.94, h * 0.94); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); c.restore();
  c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = s * 0.06;
  c.beginPath(); c.moveTo(x - s * 0.1, y); c.lineTo(x + s * 0.1, y); c.moveTo(x, y - s * 0.07); c.lineTo(x, y + s * 0.07); c.stroke();
});

/** 缺水气泡上下跳的高度（地块宽 s 时） */
export const plotNeedBob = (t, s = 64) => Math.abs(Math.sin(t / 260)) * s * 0.1;

/** 木桥（8-05 果园岛）：从 (x0,y0) 到 (x1,y1) 的等距木板桥（沿 u 方向），s = 地块宽；两边扶栏 + 柱子 */
export function drawBridge(c, x0, y0, x1, y1, s) {
  const k = s / 64, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, half = 13 * k;
  const n = Math.max(4, Math.round(len / (7 * k)));
  // 桥下影子
  poly(c, [[x0 + nx * half, y0 + ny * half + 8 * k], [x1 + nx * half, y1 + ny * half + 8 * k], [x1 - nx * half, y1 - ny * half + 8 * k], [x0 - nx * half, y0 - ny * half + 8 * k]]); fs(c, 'rgba(20,20,40,.25)');
  // 两根托梁
  for (const sd of [-1, 1]) { c.strokeStyle = '#5a3416'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x0 + nx * half * sd, y0 + ny * half * sd + 3 * k); c.lineTo(x1 + nx * half * sd, y1 + ny * half * sd + 3 * k); c.stroke(); }
  // 木板
  for (let i = 0; i < n; i++) {
    const f0 = i / n, f1 = (i + 0.85) / n, ax = x0 + dx * f0, ay = y0 + dy * f0, bx = x0 + dx * f1, by = y0 + dy * f1;
    poly(c, [[ax + nx * half, ay + ny * half], [bx + nx * half, by + ny * half], [bx - nx * half, by - ny * half], [ax - nx * half, ay - ny * half]]); fs(c, i % 2 ? '#c88a48' : '#b87a3a', 'rgba(60,30,10,.8)', 1);
  }
  // 扶栏 + 柱子
  for (const sd of [-1, 1]) {
    const px = nx * half * sd, py = ny * half * sd;
    for (let i = 0; i <= 3; i++) { const f = i / 3, bx = x0 + dx * f + px, by = y0 + dy * f + py; c.fillStyle = '#6a3a16'; c.fillRect(bx - 1.6 * k, by - 12 * k, 3.2 * k, 12 * k); }
    c.strokeStyle = '#8a5a2a'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(x0 + px, y0 + py - 11 * k); c.lineTo(x1 + px, y1 + py - 11 * k); c.stroke();
    c.strokeStyle = 'rgba(255,220,170,.5)'; c.lineWidth = 0.8 * k; c.stroke();
  }
}
