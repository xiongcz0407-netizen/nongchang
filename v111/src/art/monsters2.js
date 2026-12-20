// 第 3～5 章的怪（开发2，8-06，设计08 第十节）：废矿 / 沼泽 / 荒城，每章 3 种小怪 + 1 个 BOSS（第 5 章 BOSS 枯潮之心 = V1.0 终点）。
// 画法同 monsters.js：mon.<id>、mon.<id>.atk，脚底锚点；小怪 size 48，BOSS 96。id 先按英文起，开发1 7-06 配置照这个写。
import { reg, rr, star, circle, fs } from './draw.js';
import { ell, leaf, poly } from './iso.js';

const OL = '#1a1024';
function eyes(c, pts, r, col = '#c8ff5a') { for (const [x, y] of pts) { c.save(); c.shadowColor = col; c.shadowBlur = r * 3; circle(c, x, y, r); fs(c, col); c.restore(); circle(c, x, y, r * 0.45); fs(c, '#fff'); } }
const shadow = (c, k, w = 12) => { ell(c, 0, 0, w * k, 3.4 * k); fs(c, 'rgba(0,0,0,.3)'); };
const line = (c, pts, w, col) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = OL; c.lineWidth = w + 2; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

const M = {
  // ——— 第 3 章 废矿（掉铁矿）———
  rock_golem(c, k, atk) { // 石头人：几块灰石头叠成，裂缝里橙光
    shadow(c, k, 15);
    for (const [x, y, r] of [[-6, -6, 7], [6, -6, 7], [0, -22, 11], [0, -38, 7]]) { circle(c, x * k, y * k, r * k); fs(c, '#7a7488', OL, 1.4 * k); }
    for (const sx of [-1, 1]) { circle(c, sx * (atk && sx > 0 ? 18 : 15) * k, (atk && sx > 0 ? -32 : -22) * k, 5 * k); fs(c, '#6a6478', OL, 1.2 * k); }
    c.strokeStyle = '#ff9a3a'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(-4 * k, -26 * k); c.lineTo(-1 * k, -20 * k); c.lineTo(3 * k, -24 * k); c.lineTo(5 * k, -16 * k); c.stroke();
    eyes(c, [[-3 * k, -39 * k], [3 * k, -39 * k]], 1.8 * k, '#ffb03a');
  },
  mine_rat(c, k, atk) { // 矿鼠：灰老鼠戴矿灯帽、抱十字镐
    shadow(c, k, 12);
    ell(c, 0, -10 * k, 11 * k, 9 * k); fs(c, '#8a8090', OL, 1.4 * k);
    circle(c, 6 * k, -20 * k, 7 * k); fs(c, '#9a90a0', OL, 1.4 * k); circle(c, 2 * k, -27 * k, 3 * k); fs(c, '#d8a0b0', OL, 1 * k);
    rr(c, 1 * k, -28 * k, 11 * k, 4 * k, 2 * k); fs(c, '#e8b020', OL, 1 * k); c.save(); c.shadowColor = '#fff8a0'; c.shadowBlur = 8 * k; circle(c, 12 * k, -26 * k, 2 * k); fs(c, '#fff8a0'); c.restore();
    eyes(c, [[9 * k, -21 * k]], 1.6 * k, '#ff5a5a');
    c.strokeStyle = '#d8a0b0'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(-10 * k, -8 * k); c.quadraticCurveTo(-18 * k, -4 * k, -16 * k, -14 * k); c.stroke();
    c.save(); c.translate(-2 * k, -14 * k); c.rotate(atk ? -1 : -0.3); line(c, [[0, 6 * k], [0, -12 * k]], 2 * k, '#8a5a2a'); c.beginPath(); c.moveTo(-8 * k, -10 * k); c.quadraticCurveTo(0, -15 * k, 8 * k, -10 * k); c.lineTo(0, -12 * k); c.closePath(); fs(c, '#c0c8d8', OL, 1 * k); c.restore();
  },
  lantern_ghost(c, k, atk) { // 灯笼鬼：飘着的破矿灯 + 绿火
    const y0 = atk ? -6 : 0; shadow(c, k, 9);
    c.save(); c.translate(0, y0 * k);
    rr(c, -9 * k, -36 * k, 18 * k, 22 * k, 4 * k); fs(c, 'rgba(160,255,120,.35)', OL, 1.4 * k);
    c.save(); c.shadowColor = '#8aff5a'; c.shadowBlur = 12 * k; c.beginPath(); c.moveTo(-4 * k, -17 * k); c.quadraticCurveTo(-6 * k, -26 * k, 0, -32 * k); c.quadraticCurveTo(6 * k, -26 * k, 4 * k, -17 * k); c.closePath(); fs(c, '#a8ff6a'); c.restore();
    rr(c, -11 * k, -38 * k, 22 * k, 4 * k, 2 * k); fs(c, '#5a4a3a', OL, 1 * k); rr(c, -11 * k, -16 * k, 22 * k, 4 * k, 2 * k); fs(c, '#5a4a3a', OL, 1 * k);
    c.strokeStyle = '#5a4a3a'; c.lineWidth = 1.4 * k; c.beginPath(); c.arc(0, -40 * k, 5 * k, Math.PI, 0); c.stroke();
    eyes(c, [[-3 * k, -25 * k], [3 * k, -25 * k]], 1.6 * k, '#1a3a10');
    c.restore();
  },
  mine_king(c, k, atk) { // 矿洞之王（BOSS）：大石巨人，身上嵌着发光矿石，戴矿车做的头盔
    shadow(c, k, 24);
    for (const sx of [-1, 1]) { rr(c, sx * 12 * k - 6 * k, -18 * k, 12 * k, 18 * k, 4 * k); fs(c, '#5a5468', OL, 1.4 * k); }
    c.beginPath(); c.moveTo(-22 * k, -16 * k); c.lineTo(-26 * k, -46 * k); c.lineTo(-10 * k, -58 * k); c.lineTo(10 * k, -58 * k); c.lineTo(26 * k, -46 * k); c.lineTo(22 * k, -16 * k); c.closePath(); fs(c, '#6a6478', OL, 1.8 * k);
    for (const [x, y, col] of [[-10, -40, '#ff9a3a'], [8, -30, '#6ad8ff'], [-4, -24, '#ffd23a'], [14, -46, '#ff9a3a']]) { c.save(); c.shadowColor = col; c.shadowBlur = 8 * k; c.beginPath(); c.moveTo(x * k, (y - 4) * k); c.lineTo((x + 3) * k, y * k); c.lineTo(x * k, (y + 4) * k); c.lineTo((x - 3) * k, y * k); c.closePath(); fs(c, col); c.restore(); }
    for (const sx of [-1, 1]) { const up = atk && sx > 0; circle(c, sx * 30 * k, (up ? -62 : -36) * k, 9 * k); fs(c, '#5a5468', OL, 1.6 * k); }
    rr(c, -14 * k, -74 * k, 28 * k, 14 * k, 3 * k); fs(c, '#8a5a3a', OL, 1.4 * k); for (const dx of [-8, 8]) { circle(c, dx * k, -60 * k, 3 * k); fs(c, '#3a3a4a', OL, 1 * k); }
    eyes(c, [[-7 * k, -50 * k], [7 * k, -50 * k]], 3 * k, '#ffb03a');
  },
  // ——— 第 4 章 沼泽（掉洗炼石）———
  bog_frog(c, k, atk) { // 沼泽蛙：胖绿蛙 + 大嘴 + 泥点
    shadow(c, k, 14);
    ell(c, 0, -12 * k, 14 * k, 11 * k); fs(c, '#5a8a4a', OL, 1.4 * k); ell(c, 0, -8 * k, 9 * k, 6 * k); fs(c, '#c8d890');
    for (const sx of [-1, 1]) { circle(c, sx * 7 * k, -23 * k, 5 * k); fs(c, '#5a8a4a', OL, 1.2 * k); }
    eyes(c, [[-7 * k, -24 * k], [7 * k, -24 * k]], 2.4 * k, '#ffe25a');
    c.beginPath(); c.moveTo(-9 * k, -14 * k); c.quadraticCurveTo(0, (atk ? -4 : -10) * k, 9 * k, -14 * k); c.strokeStyle = OL; c.lineWidth = 1.6 * k; c.stroke();
    if (atk) { c.strokeStyle = '#e86a8a'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(0, -11 * k); c.quadraticCurveTo(10 * k, -8 * k, 20 * k, -16 * k); c.stroke(); circle(c, 20 * k, -16 * k, 2.4 * k); fs(c, '#e86a8a'); }
    for (const [x, y] of [[-8, -6], [6, -16], [-3, -18]]) { circle(c, x * k, y * k, 1.4 * k); fs(c, '#3a5a2a'); }
  },
  reed_snake(c, k, atk) { // 芦苇蛇：从泥里探出的紫绿蛇 + 芦苇
    shadow(c, k, 12);
    for (const dx of [-12, 12]) { c.strokeStyle = '#8a9a4a'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(dx * k, 0); c.lineTo((dx + 1) * k, -26 * k); c.stroke(); ell(c, (dx + 1) * k, -28 * k, 1.6 * k, 4 * k); fs(c, '#8a5a2a'); }
    const top = atk ? -40 : -34;
    line(c, [[-6 * k, 0], [6 * k, -8 * k], [-4 * k, -18 * k], [4 * k, (top + 6) * k]], 6 * k, '#6a8a5a');
    ell(c, 5 * k, top * k, 7 * k, 5 * k, 0.2); fs(c, '#6a8a5a', OL, 1.3 * k);
    eyes(c, [[3 * k, (top - 1) * k], [8 * k, (top - 0.5) * k]], 1.5 * k, '#ff5a3a');
    c.strokeStyle = '#e8413b'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(11 * k, (top + 2) * k); c.lineTo(15 * k, (top + 3) * k); c.moveTo(13 * k, (top + 2.5) * k); c.lineTo(15 * k, (top + 1) * k); c.stroke();
  },
  mosquito(c, k, atk) { // 大蚊子：飞的，透明翅膀 + 长嘴
    const y0 = -24 * k; shadow(c, k, 8);
    c.save(); c.translate(0, y0);
    for (const sx of [-1, 1]) { ell(c, sx * 7 * k, -8 * k, 8 * k, 4 * k, sx * -0.5); fs(c, 'rgba(220,240,255,.55)', OL, 0.8 * k); }
    ell(c, 0, 0, 5 * k, 9 * k); fs(c, '#4a4a5a', OL, 1.2 * k); c.strokeStyle = '#8a8aa0'; c.lineWidth = 1 * k; for (const yy of [-2, 2, 6]) { c.beginPath(); c.moveTo(-4 * k, yy * k); c.lineTo(4 * k, yy * k); c.stroke(); }
    circle(c, 0, -11 * k, 4 * k); fs(c, '#4a4a5a', OL, 1.2 * k);
    eyes(c, [[-2 * k, -12 * k], [2 * k, -12 * k]], 1.5 * k, '#ff3a3a');
    c.strokeStyle = OL; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(0, -9 * k); c.lineTo(atk ? 10 * k : 3 * k, atk ? 4 * k : 2 * k); c.stroke();
    for (const sx of [-1, 1]) for (const i of [0, 1]) { c.beginPath(); c.moveTo(sx * 3 * k, (2 + i * 4) * k); c.lineTo(sx * 9 * k, (10 + i * 4) * k); c.stroke(); }
    c.restore();
  },
  swamp_mother(c, k, atk) { // 沼泽之母（BOSS）：泥沼里冒出的大泥人，头上长满水草和睡莲
    shadow(c, k, 26);
    ell(c, 0, -4 * k, 28 * k, 8 * k); fs(c, '#4a5a3a', OL, 1.4 * k);
    c.beginPath(); c.moveTo(-20 * k, -6 * k); c.quadraticCurveTo(-26 * k, -40 * k, -10 * k, -60 * k); c.quadraticCurveTo(0, -66 * k, 10 * k, -60 * k); c.quadraticCurveTo(26 * k, -40 * k, 20 * k, -6 * k); c.closePath(); fs(c, '#5a6a4a', OL, 1.8 * k);
    for (let i = 0; i < 7; i++) { const x = (-15 + i * 5) * k; c.strokeStyle = '#3a7a3a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, -58 * k); c.quadraticCurveTo(x + (i % 2 ? 6 : -6) * k, -40 * k, x, -26 * k); c.stroke(); }
    for (const [x, y] of [[-10, -64], [8, -66]]) { ell(c, x * k, y * k, 6 * k, 2.4 * k); fs(c, '#4fae32', OL, 1 * k); for (let i = 0; i < 5; i++) { leaf(c, x * k, (y - 2) * k, 4 * k, 1.6 * k, -1.57 + (i - 2) * 0.5, '#ffb0d0', OL, 0.6 * k); } }
    for (const sx of [-1, 1]) { const up = atk && sx < 0; line(c, [[sx * 18 * k, -30 * k], [sx * 30 * k, (up ? -54 : -20) * k]], 6 * k, '#5a6a4a'); }
    eyes(c, [[-7 * k, -44 * k], [7 * k, -44 * k]], 3.4 * k, '#d8ff5a');
    ell(c, 0, -32 * k, (atk ? 8 : 6) * k, (atk ? 5 : 2.4) * k); fs(c, '#1a2a10', OL, 1.2 * k);
  },
  // ——— 第 5 章 荒城 ———
  armor_ghost(c, k, atk) { // 空盔甲：生锈铠甲里冒紫烟
    shadow(c, k, 13);
    for (const sx of [-1, 1]) { rr(c, sx * 5 * k - 3 * k, -14 * k, 6 * k, 14 * k, 2 * k); fs(c, '#7a7a8a', OL, 1.2 * k); }
    rr(c, -10 * k, -32 * k, 20 * k, 20 * k, 4 * k); fs(c, '#8a8a9a', OL, 1.4 * k); c.strokeStyle = '#a86a3a'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(-6 * k, -26 * k); c.lineTo(-2 * k, -20 * k); c.stroke();
    rr(c, -8 * k, -46 * k, 16 * k, 14 * k, 6 * k); fs(c, '#9a9aaa', OL, 1.4 * k); rr(c, -6 * k, -41 * k, 12 * k, 3 * k, 1 * k); fs(c, '#1a1024');
    eyes(c, [[-3 * k, -39.5 * k], [3 * k, -39.5 * k]], 1.4 * k, '#c88aff');
    for (let i = 0; i < 3; i++) { circle(c, (-4 + i * 4) * k, (-50 - i * 3) * k, (3 - i * 0.6) * k); fs(c, 'rgba(180,120,255,.45)'); }
    c.save(); c.translate(12 * k, -24 * k); c.rotate(atk ? -1.2 : 0.2); line(c, [[0, 0], [0, -22 * k]], 2.4 * k, '#c0c8d8'); rr(c, -4 * k, -2 * k, 8 * k, 2.4 * k, 1 * k); fs(c, '#a88a3a', OL, 0.8 * k); c.restore();
  },
  crow_knight(c, k, atk) { // 乌鸦骑士：乌鸦头 + 黑斗篷 + 长枪
    shadow(c, k, 12);
    c.beginPath(); c.moveTo(-10 * k, 0); c.lineTo(-8 * k, -28 * k); c.lineTo(8 * k, -28 * k); c.lineTo(10 * k, 0); c.closePath(); fs(c, '#2a2238', OL, 1.4 * k);
    circle(c, 0, -34 * k, 8 * k); fs(c, '#1a1424', OL, 1.4 * k);
    c.beginPath(); c.moveTo(5 * k, -35 * k); c.lineTo(15 * k, -32 * k); c.lineTo(5 * k, -30 * k); c.closePath(); fs(c, '#d8a830', OL, 1 * k);
    eyes(c, [[1 * k, -36 * k]], 1.8 * k, '#ff3a3a');
    for (const a of [-0.4, 0, 0.4]) { c.save(); c.translate(-4 * k, -41 * k); c.rotate(a - 0.6); ell(c, 0, -4 * k, 1.6 * k, 4 * k); fs(c, '#1a1424'); c.restore(); }
    c.save(); c.translate(-12 * k, -18 * k); c.rotate(atk ? 1.2 : 0.15); line(c, [[0, 16 * k], [0, -30 * k]], 2 * k, '#6a4a2a'); c.beginPath(); c.moveTo(-3 * k, -30 * k); c.lineTo(0, -38 * k); c.lineTo(3 * k, -30 * k); c.closePath(); fs(c, '#c0c8d8', OL, 1 * k); c.restore();
  },
  thorn_vine(c, k, atk) { // 枯荆棘：一团带刺的黑紫藤，中间一只眼
    shadow(c, k, 14);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5, len = (i === 2 && atk ? 34 : 24) * k; line(c, [[0, -8 * k], [Math.cos(a) * len * 0.5, -8 * k + Math.sin(a) * len * 0.5 - 4 * k], [Math.cos(a) * len, -8 * k + Math.sin(a) * len]], 3 * k, '#4a2a4a'); for (let j = 1; j < 3; j++) { const px = Math.cos(a) * len * j / 3, py = -8 * k + Math.sin(a) * len * j / 3; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 3 * k, py - 3 * k); c.lineTo(px + 1 * k, py); fs(c, '#8a5a8a'); } }
    circle(c, 0, -10 * k, 8 * k); fs(c, '#3a1a3a', OL, 1.4 * k); eyes(c, [[0, -10 * k]], 3.4 * k, '#ff5adf');
  },
  wither_heart(c, k, atk) { // 枯潮之心（第 5 章 BOSS，V1.0 终点）：一颗被枯藤缠住的巨大紫黑心脏，裂缝发光，周围紫潮
    shadow(c, k, 28);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + (atk ? 0.3 : 0); c.save(); c.globalAlpha = 0.35; ell(c, Math.cos(a) * 26 * k, -36 * k + Math.sin(a) * 16 * k, 10 * k, 6 * k, a); fs(c, '#8a4ad8'); c.restore(); }
    c.beginPath(); c.moveTo(0, -6 * k); c.bezierCurveTo(-34 * k, -26 * k, -28 * k, -66 * k, -6 * k, -58 * k); c.quadraticCurveTo(0, -54 * k, 6 * k, -58 * k); c.bezierCurveTo(28 * k, -66 * k, 34 * k, -26 * k, 0, -6 * k);
    const g = c.createRadialGradient(-6 * k, -40 * k, 2 * k, 0, -34 * k, 32 * k); g.addColorStop(0, '#9a3ab8'); g.addColorStop(1, '#2a0a3a'); fs(c, g, OL, 2 * k);
    c.save(); c.shadowColor = '#ff5adf'; c.shadowBlur = 10 * k; c.strokeStyle = '#ff8af0'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(-10 * k, -48 * k); c.lineTo(-4 * k, -38 * k); c.lineTo(-8 * k, -28 * k); c.moveTo(8 * k, -50 * k); c.lineTo(4 * k, -40 * k); c.lineTo(10 * k, -32 * k); c.stroke(); c.restore();
    for (const [x0, y0, x1, y1] of [[-30, -40, 26, -22], [-24, -18, 30, -50], [-10, -62, 14, -10]]) { c.strokeStyle = OL; c.lineWidth = 4 * k; c.beginPath(); c.moveTo(x0 * k, y0 * k); c.quadraticCurveTo(0, -36 * k, x1 * k, y1 * k); c.stroke(); c.strokeStyle = '#4a3a2a'; c.lineWidth = 2.4 * k; c.stroke(); }
    eyes(c, [[-8 * k, -42 * k], [8 * k, -42 * k]], 4 * k, '#ff5adf');
    for (const [x, y] of [[-6, -64], [6, -64]]) { c.beginPath(); c.moveTo(x * k, y * k); c.lineTo(x * 1.6 * k, (y - 10) * k); c.lineTo((x + (x < 0 ? 3 : -3)) * k, (y - 2) * k); fs(c, '#4a3a2a', OL, 1 * k); }
  },
};
const BOSS = new Set(['mine_king', 'swamp_mother', 'wither_heart']);
for (const [id, fn] of Object.entries(M)) {
  const b = BOSS.has(id), spec = b ? { size: 96, w: 150, h: 170, ax: 75, ay: 158 } : { size: 48, w: 84, h: 90, ax: 42, ay: 80 };
  const k0 = b ? 96 / 80 : 1;
  reg(`mon.${id}`, spec, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, (s / (b ? 96 : 48)) * k0, false); c.restore(); });
  reg(`mon.${id}.atk`, spec, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, (s / (b ? 96 : 48)) * k0, true); c.restore(); });
}
export const MON2_IDS = Object.keys(M);
/** 每章用哪些（预览、关卡场景用） */
export const CHAPTER_MONS = { 3: ['rock_golem', 'mine_rat', 'lantern_ghost', 'mine_king'], 4: ['bog_frog', 'reed_snake', 'mosquito', 'swamp_mother'], 5: ['armor_ghost', 'crow_knight', 'thorn_vine', 'wither_heart'] };
