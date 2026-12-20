// 怪（开发2，4-01）：枯萎系，暗紫灰 + 发光眼睛（设计02 第二节）。素材 id 照 monsters.json：mon.<id>、mon.<id>.atk。
// 脚底锚点；size = 身高（小怪 48，BOSS 96）。
// 物品图标（第二批）：item.meat / egg / soil / skillbook / heroexp / ticket / ticketShard / soul
import { reg, ICON, rr, star, circle, fs } from './draw.js';
import { ell, leaf } from './iso.js';

const OL = '#1a1024', GLOW = '#c8ff5a';
function eyes(c, pts, r, col = GLOW) {
  for (const [x, y] of pts) { c.save(); c.shadowColor = col; c.shadowBlur = r * 3; circle(c, x, y, r); fs(c, col); c.restore(); circle(c, x, y, r * 0.45); fs(c, '#ffffff'); }
}
const shadow = (c, k, w = 12) => { ell(c, 0, 0, w * k, 3.4 * k); fs(c, 'rgba(0,0,0,.3)'); };

const M = {
  wither_tree(c, k, atk) { // 枯树精：树干身体 + 枯枝手 + 发光眼
    shadow(c, k, 14);
    c.beginPath(); c.moveTo(-10 * k, 0); c.quadraticCurveTo(-12 * k, -20 * k, -8 * k, -38 * k); c.lineTo(8 * k, -38 * k); c.quadraticCurveTo(12 * k, -20 * k, 10 * k, 0); c.closePath(); fs(c, '#5a4a5a', OL, 1.5 * k);
    c.strokeStyle = 'rgba(30,20,40,.5)'; c.lineWidth = 1.2 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(dx * k, -4 * k); c.quadraticCurveTo((dx + 2) * k, -20 * k, dx * k, -34 * k); c.stroke(); }
    c.strokeStyle = OL; c.lineWidth = 4.4 * k; c.lineCap = 'round';
    const arm = (sx, up) => { c.beginPath(); c.moveTo(sx * 8 * k, -26 * k); c.lineTo(sx * 18 * k, (up ? -40 : -20) * k); c.lineTo(sx * 22 * k, (up ? -46 : -24) * k); c.moveTo(sx * 17 * k, (up ? -38 : -21) * k); c.lineTo(sx * 21 * k, (up ? -34 : -16) * k); c.stroke(); };
    arm(-1, false); arm(1, atk); c.strokeStyle = '#6a5a6a'; c.lineWidth = 2.4 * k; arm(-1, false); arm(1, atk);
    for (const a of [-0.7, 0, 0.6]) { c.strokeStyle = '#4a3a4a'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(a * 6 * k, -38 * k); c.lineTo(a * 14 * k, -48 * k); c.stroke(); }
    eyes(c, [[-4 * k, -28 * k], [4 * k, -28 * k]], 2.4 * k);
    c.strokeStyle = GLOW; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(-4 * k, -19 * k); for (let i = 0; i <= 4; i++) c.lineTo((-4 + i * 2) * k, (-19 + (i % 2 ? 2 : 0)) * k); c.stroke();
  },
  mud(c, k, atk) { // 泥巴怪：一坨会动的泥 + 嘴
    shadow(c, k, 15);
    c.beginPath(); c.moveTo(-15 * k, 0); c.quadraticCurveTo(-18 * k, -14 * k, -10 * k, -24 * k); c.quadraticCurveTo(-4 * k, (atk ? -36 : -32) * k, 3 * k, -28 * k); c.quadraticCurveTo(12 * k, -30 * k, 14 * k, -18 * k); c.quadraticCurveTo(18 * k, -8 * k, 15 * k, 0); c.closePath(); fs(c, '#6a5040', OL, 1.5 * k);
    for (const [x, y, r] of [[-8, -8, 2.4], [8, -6, 2], [2, -16, 1.6]]) { circle(c, x * k, y * k, r * k); fs(c, '#5a4030'); }
    eyes(c, [[-5 * k, -20 * k], [5 * k, -20 * k]], 2.6 * k);
    ell(c, 0, -11 * k, (atk ? 6 : 5) * k, (atk ? 4 : 2) * k); fs(c, '#2a1a1a', OL, 1 * k);
    for (const [dx, dy] of [[-10, 0], [10, 0], [-14, -2]]) { ell(c, dx * k, dy * k, 3 * k, 1.4 * k); fs(c, '#6a5040'); }
  },
  crow(c, k, atk) { // 乌鸦：飞在半空
    const fy = -20 * k;
    shadow(c, k, 8);
    const wing = atk ? -0.9 : -0.3;
    for (const sx of [-1, 1]) { c.save(); c.translate(sx * 5 * k, fy - 2 * k); c.rotate(sx * wing); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sx * 14 * k, -10 * k, sx * 20 * k, -4 * k); c.lineTo(sx * 16 * k, 0); c.lineTo(sx * 18 * k, 3 * k); c.quadraticCurveTo(sx * 8 * k, 4 * k, 0, 4 * k); c.closePath(); fs(c, '#2a2438', OL, 1.2 * k); c.restore(); }
    ell(c, 0, fy, 7 * k, 8 * k); fs(c, '#3a3248', OL, 1.4 * k);
    circle(c, 0, fy - 9 * k, 5.5 * k); fs(c, '#3a3248', OL, 1.3 * k);
    c.beginPath(); c.moveTo(-2 * k, fy - 8 * k); c.lineTo(0, fy - (atk ? 1 : 3) * k); c.lineTo(2 * k, fy - 8 * k); fs(c, '#d8b030', OL, 0.8 * k);
    eyes(c, [[-2.4 * k, fy - 11 * k], [2.4 * k, fy - 11 * k]], 1.4 * k, '#ff5a5a');
  },
  skel_scarecrow(c, k, atk) { // 骷髅稻草人：十字木架 + 破衣 + 骷髅头
    shadow(c, k, 10);
    c.strokeStyle = '#4a3a2a'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -38 * k); c.moveTo(-16 * k, (atk ? -34 : -28) * k); c.lineTo(16 * k, -28 * k); c.stroke();
    c.beginPath(); c.moveTo(-9 * k, -30 * k); c.lineTo(9 * k, -30 * k); c.lineTo(11 * k, -10 * k); c.lineTo(6 * k, -13 * k); c.lineTo(2 * k, -8 * k); c.lineTo(-3 * k, -13 * k); c.lineTo(-8 * k, -9 * k); c.lineTo(-11 * k, -12 * k); c.closePath(); fs(c, '#5a4a6a', OL, 1.3 * k);
    for (const sx of [-1, 1]) { c.strokeStyle = '#c8a050'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(sx * 16 * k, -28 * k); c.lineTo(sx * 20 * k, -25 * k); c.moveTo(sx * 16 * k, -28 * k); c.lineTo(sx * 19 * k, -31 * k); c.stroke(); }
    circle(c, 0, -38 * k, 7.5 * k); fs(c, '#e8e0d0', OL, 1.3 * k);
    for (const sx of [-1, 1]) { circle(c, sx * 3 * k, -39 * k, 2.4 * k); fs(c, '#1a1024'); }
    eyes(c, [[-3 * k, -39 * k], [3 * k, -39 * k]], 1.2 * k);
    c.fillStyle = '#1a1024'; for (let i = -2; i <= 2; i++) c.fillRect((i * 1.6 - 0.5) * k, -34 * k, 1 * k, 2 * k);
    ell(c, 0, -45 * k, 10 * k, 2.6 * k); fs(c, '#8a6a3a', OL, 1 * k); c.beginPath(); c.arc(0, -45 * k, 6 * k, Math.PI, 0); fs(c, '#8a6a3a', OL, 1 * k);
  },
  slime(c, k, atk) { // 紫雾史莱姆：半透明紫色水滴 + 雾
    shadow(c, k, 13);
    const h = atk ? 30 : 26, w = atk ? 12 : 14;
    c.beginPath(); c.moveTo(-w * k, 0); c.quadraticCurveTo(-w * 1.1 * k, -h * 0.7 * k, 0, -h * k); c.quadraticCurveTo(w * 1.1 * k, -h * 0.7 * k, w * k, 0); c.closePath();
    const g = c.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, 'rgba(190,130,255,.95)'); g.addColorStop(1, 'rgba(110,50,180,.95)'); fs(c, g, OL, 1.4 * k);
    ell(c, -5 * k, -18 * k, 2.4 * k, 4 * k, 0.3); fs(c, 'rgba(255,255,255,.55)');
    eyes(c, [[-4 * k, -12 * k], [4 * k, -12 * k]], 2.2 * k);
    for (const [x, y, r] of [[-14, -22, 4], [14, -26, 3], [0, -34, 3.5]]) { circle(c, x * k, y * k, r * k); fs(c, 'rgba(150,100,200,.35)'); }
  },
  wither_king(c, k, atk) { // 枯树王（BOSS）：大树冠 + 王冠 + 根须
    shadow(c, k, 22);
    for (const sx of [-1, 1]) for (const i of [0, 1]) { c.strokeStyle = OL; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(sx * 8 * k, -4 * k); c.quadraticCurveTo(sx * (16 + i * 6) * k, 0, sx * (22 + i * 6) * k, (atk ? -4 : 2) * k); c.stroke(); c.strokeStyle = '#5a4a5a'; c.lineWidth = 2 * k; c.stroke(); }
    c.beginPath(); c.moveTo(-14 * k, 0); c.quadraticCurveTo(-16 * k, -24 * k, -12 * k, -44 * k); c.lineTo(12 * k, -44 * k); c.quadraticCurveTo(16 * k, -24 * k, 14 * k, 0); c.closePath(); fs(c, '#4a3a4a', OL, 1.8 * k);
    for (const [x, y, r] of [[-14, -52, 12], [12, -54, 13], [0, -62, 14], [-22, -44, 8], [22, -44, 8]]) { circle(c, x * k, y * k, r * k); fs(c, '#3a2a48', OL, 1.4 * k); }
    for (const [x, y] of [[-12, -56], [8, -60], [18, -48], [-4, -66]]) { leaf(c, x * k, y * k, 5 * k, 2 * k, 0.6, '#6a5a3a', OL, 0.6 * k); }
    c.beginPath(); c.moveTo(-9 * k, -68 * k); c.lineTo(-9 * k, -76 * k); c.lineTo(-4.5 * k, -71 * k); c.lineTo(0, -78 * k); c.lineTo(4.5 * k, -71 * k); c.lineTo(9 * k, -76 * k); c.lineTo(9 * k, -68 * k); c.closePath(); fs(c, '#d8a830', OL, 1.2 * k);
    eyes(c, [[-6 * k, -32 * k], [6 * k, -32 * k]], 3.4 * k);
    c.strokeStyle = GLOW; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(-7 * k, -20 * k); for (let i = 0; i <= 7; i++) c.lineTo((-7 + i * 2) * k, (-20 + (i % 2 ? 3 : 0) + (atk ? 2 : 0)) * k); c.stroke();
  },
  straw_monster(c, k, atk) { // 稻草怪（BOSS）：巨大稻草堆 + 破帽 + 镰刀
    shadow(c, k, 22);
    c.beginPath(); c.moveTo(-20 * k, 0); c.quadraticCurveTo(-24 * k, -30 * k, -10 * k, -52 * k); c.quadraticCurveTo(0, -58 * k, 10 * k, -52 * k); c.quadraticCurveTo(24 * k, -30 * k, 20 * k, 0); c.closePath(); fs(c, '#a8883a', OL, 1.8 * k);
    c.strokeStyle = '#d8b860'; c.lineWidth = 1.4 * k; for (let i = -16; i <= 16; i += 4) { c.beginPath(); c.moveTo(i * k, -2 * k); c.quadraticCurveTo((i * 0.8) * k, -26 * k, (i * 0.5) * k, -50 * k); c.stroke(); }
    c.beginPath(); c.moveTo(-14 * k, -26 * k); c.lineTo(14 * k, -26 * k); c.lineTo(16 * k, -12 * k); c.lineTo(-16 * k, -12 * k); c.closePath(); fs(c, '#5a3a6a', OL, 1.2 * k);
    eyes(c, [[-6 * k, -40 * k], [6 * k, -40 * k]], 3.2 * k, '#ff7a3a');
    c.beginPath(); c.moveTo(-8 * k, -33 * k); c.quadraticCurveTo(0, (atk ? -27 : -30) * k, 8 * k, -33 * k); c.strokeStyle = OL; c.lineWidth = 2 * k; c.stroke();
    ell(c, 0, -54 * k, 20 * k, 5 * k, -0.1); fs(c, '#4a3a2a', OL, 1.4 * k); c.beginPath(); c.moveTo(-10 * k, -55 * k); c.lineTo(-6 * k, -70 * k); c.lineTo(8 * k, -68 * k); c.lineTo(10 * k, -55 * k); c.closePath(); fs(c, '#4a3a2a', OL, 1.4 * k);
    c.save(); c.translate(22 * k, -24 * k); c.rotate(atk ? 1.1 : 0.1);
    c.strokeStyle = '#5a3a1a'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(0, 14 * k); c.lineTo(0, -26 * k); c.stroke();
    c.beginPath(); c.moveTo(0, -26 * k); c.quadraticCurveTo(-18 * k, -30 * k, -24 * k, -16 * k); c.quadraticCurveTo(-14 * k, -24 * k, 0, -21 * k); c.closePath(); fs(c, '#b8c0cc', OL, 1.2 * k);
    c.restore();
  },
};
const BOSS = new Set(['wither_king', 'straw_monster']);
for (const [id, fn] of Object.entries(M)) {
  const b = BOSS.has(id), spec = b ? { size: 96, w: 150, h: 170, ax: 75, ay: 158 } : { size: 48, w: 84, h: 80, ax: 42, ay: 72 };
  const k0 = b ? 96 / 80 : 1; // BOSS 画在 80 高的框里，size 96
  reg(`mon.${id}`, spec, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, (s / (b ? 96 : 48)) * k0, false); c.restore(); });
  reg(`mon.${id}.atk`, spec, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, (s / (b ? 96 : 48)) * k0, true); c.restore(); });
}
export const MON_IDS = Object.keys(M);

// ——— 第二批物品 ———
const ITEMS = {
  meat: (c, x, y, r) => { c.save(); c.translate(x, y); c.rotate(-0.5); ell(c, -r * 0.15, 0, r * 0.62, r * 0.48); fs(c, '#d8604a', OL, r * 0.07); ell(c, -r * 0.2, -r * 0.08, r * 0.38, r * 0.26); fs(c, '#f08a70'); rr(c, r * 0.35, -r * 0.1, r * 0.5, r * 0.2, r * 0.1); fs(c, '#f8f0e0', OL, r * 0.06); circle(c, r * 0.88, -r * 0.13, r * 0.14); fs(c, '#f8f0e0', OL, r * 0.05); circle(c, r * 0.88, r * 0.1, r * 0.14); fs(c, '#f8f0e0', OL, r * 0.05); c.restore(); },
  egg: (c, x, y, r) => { c.beginPath(); c.ellipse(x, y + r * 0.08, r * 0.55, r * 0.72, 0, 0, Math.PI * 2); fs(c, '#fff4dc', OL, r * 0.07); ell(c, x - r * 0.2, y - r * 0.25, r * 0.12, r * 0.22, 0.3); fs(c, 'rgba(255,255,255,.9)'); },
  soil: (c, x, y, r) => { c.beginPath(); c.moveTo(x - r * 0.8, y + r * 0.4); c.quadraticCurveTo(x - r * 0.6, y - r * 0.5, x, y - r * 0.55); c.quadraticCurveTo(x + r * 0.6, y - r * 0.5, x + r * 0.8, y + r * 0.4); c.closePath(); fs(c, '#6a4020', OL, r * 0.07); for (const [dx, dy] of [[-0.3, 0], [0.2, -0.2], [0.35, 0.15]]) { circle(c, x + dx * r, y + dy * r, r * 0.07); fs(c, '#a8703a'); } leaf(c, x, y - r * 0.5, r * 0.5, r * 0.2, 0.5, '#6fd04a', '#1f5a12', r * 0.05); leaf(c, x, y - r * 0.5, r * 0.45, r * 0.18, -0.5, '#6fd04a', '#1f5a12', r * 0.05); },
  skillbook: (c, x, y, r) => { rr(c, x - r * 0.6, y - r * 0.75, r * 1.2, r * 1.5, r * 0.1); fs(c, '#3b6ad0', OL, r * 0.07); c.fillStyle = '#f8f0e0'; c.fillRect(x + r * 0.45, y - r * 0.68, r * 0.12, r * 1.36); star(c, x - r * 0.05, y, r * 0.32, r * 0.14); fs(c, '#ffe25a', '#8a5a08', r * 0.04); },
  heroexp: (c, x, y, r) => { c.beginPath(); c.moveTo(x - r * 0.25, y - r * 0.8); c.lineTo(x + r * 0.25, y - r * 0.8); c.lineTo(x + r * 0.25, y - r * 0.4); c.quadraticCurveTo(x + r * 0.75, y - r * 0.1, x + r * 0.7, y + r * 0.4); c.quadraticCurveTo(x + r * 0.6, y + r * 0.8, x, y + r * 0.8); c.quadraticCurveTo(x - r * 0.6, y + r * 0.8, x - r * 0.7, y + r * 0.4); c.quadraticCurveTo(x - r * 0.75, y - r * 0.1, x - r * 0.25, y - r * 0.4); c.closePath(); fs(c, 'rgba(210,240,255,.7)', OL, r * 0.07); c.beginPath(); c.moveTo(x - r * 0.62, y + r * 0.2); c.quadraticCurveTo(x, y + r * 0.05, x + r * 0.62, y + r * 0.2); c.quadraticCurveTo(x + r * 0.55, y + r * 0.72, x, y + r * 0.72); c.quadraticCurveTo(x - r * 0.55, y + r * 0.72, x - r * 0.62, y + r * 0.2); fs(c, '#4fd0ff'); star(c, x, y + r * 0.42, r * 0.2, r * 0.09); fs(c, '#fff'); rr(c, x - r * 0.32, y - r * 0.95, r * 0.64, r * 0.2, r * 0.05); fs(c, '#a8703a', OL, r * 0.05); },
  ticket: (c, x, y, r) => { rr(c, x - r * 0.75, y - r * 0.5, r * 1.5, r * 1.0, r * 0.12); fs(c, '#ffe08a', OL, r * 0.07); for (const sx of [-1, 1]) { circle(c, x + sx * r * 0.75, y, r * 0.2); fs(c, '#c8a050', OL, r * 0.05); } c.save(); c.translate(x, y); c.rotate(-0.1); c.font = `bold ${r * 0.7}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c0303a'; c.fillText('募', 0, r * 0.03); c.restore(); },
  ticketShard: (c, x, y, r) => { c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.4); c.lineTo(x + r * 0.3, y - r * 0.5); c.lineTo(x + r * 0.1, y - r * 0.05); c.lineTo(x + r * 0.55, y + r * 0.45); c.lineTo(x - r * 0.5, y + r * 0.4); c.closePath(); fs(c, '#ffe08a', OL, r * 0.07); c.strokeStyle = '#c8a050'; c.lineWidth = r * 0.06; c.setLineDash([r * 0.12, r * 0.08]); c.beginPath(); c.moveTo(x + r * 0.3, y - r * 0.5); c.lineTo(x + r * 0.1, y - r * 0.05); c.lineTo(x + r * 0.55, y + r * 0.45); c.stroke(); c.setLineDash([]); },
  soul: (c, x, y, r) => { c.save(); c.shadowColor = '#c8a0ff'; c.shadowBlur = r * 0.6; c.beginPath(); c.moveTo(x, y - r * 0.85); c.quadraticCurveTo(x + r * 0.7, y - r * 0.1, x + r * 0.45, y + r * 0.45); c.quadraticCurveTo(x, y + r * 0.85, x - r * 0.45, y + r * 0.45); c.quadraticCurveTo(x - r * 0.7, y - r * 0.1, x, y - r * 0.85); fs(c, '#b88aff', '#3a1a7a', r * 0.07); c.restore(); star(c, x, y + r * 0.1, r * 0.3, r * 0.13); fs(c, '#fff'); },
};
for (const [id, fn] of Object.entries(ITEMS)) { reg(`item.${id}`, ICON, (c, x, y, s) => fn(c, x, y, s / 2)); reg(`icon.${id}`, ICON, (c, x, y, s) => fn(c, x, y, s / 2)); } // 配置里两种写法都有（item.meat / icon.skillbook）
export const ITEM_IDS = Object.keys(ITEMS);
