// 世界 BOSS 7 个 + 世界地图小件（开发2，第五批 10-01 / 10-03，设计09 第四、五节）。不等开发1 逻辑先画；id 给开发1 9-04 配置用。
// wboss.<id> / wboss.<id>.atk：脚底锚点，size 160（画法里身高约 100 单位，k = size / 100）。
// 地图：map.village / map.town / map.castle（村 / 镇 / 城，等距小房子；没主灰顶，`.wheat / .orchard / .plow / .dew` = 归属颜色）、map.flag.<阵营>、fx.warfire.0～2（战火三帧）。
import { reg, rr, star, circle, fs } from './draw.js';
import { ell, leaf, poly, box, gableRoof } from './iso.js';

const OL = '#1a1024';
function eyes(c, pts, r, col) { for (const [x, y] of pts) { c.save(); c.shadowColor = col; c.shadowBlur = r * 3; circle(c, x, y, r); fs(c, col); c.restore(); circle(c, x, y, r * 0.42); fs(c, '#fff'); } }
const shadow = (c, k, w) => { ell(c, 0, 0, w * k, 7 * k); fs(c, 'rgba(0,0,0,.32)'); };
const stroke = (c, pts, w, col) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = OL; c.lineWidth = w + 2.4; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

const B = {
  beetle(c, k, atk) { // 巨型甲虫：油绿发亮的大甲壳 + 一根大角 + 6 条腿（抗：减物理）
    shadow(c, k, 46);
    for (const [sx, dy] of [[-1, 0], [1, 0]]) for (const [lx, ly] of [[-26, -8], [0, -4], [24, -8]]) stroke(c, [[lx * k, (ly - 10) * k], [(lx + sx * 14) * k, (ly - 2) * k], [(lx + sx * 18) * k, (ly + 6 + dy) * k]], 3.2 * k, '#2a2a3a');
    ell(c, 0, -30 * k, 44 * k, 28 * k); { const g = c.createLinearGradient(0, -58 * k, 0, -2 * k); g.addColorStop(0, '#5ae08a'); g.addColorStop(0.5, '#1f8a5a'); g.addColorStop(1, '#0f4a3a'); fs(c, g, OL, 2.2 * k); }
    c.strokeStyle = 'rgba(10,40,30,.7)'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(0, -58 * k); c.lineTo(0, -3 * k); c.stroke();
    ell(c, -16 * k, -42 * k, 12 * k, 5 * k, -0.4); fs(c, 'rgba(255,255,255,.35)');
    const hy = atk ? -64 : -56; ell(c, 40 * k, -28 * k, 14 * k, 12 * k); fs(c, '#2a2a3a', OL, 2 * k);
    c.beginPath(); c.moveTo(44 * k, -36 * k); c.quadraticCurveTo(60 * k, (hy - 4) * k, 52 * k, (hy - 18) * k); c.quadraticCurveTo(52 * k, (hy - 2) * k, 38 * k, -36 * k); c.closePath(); fs(c, '#3a3a4a', OL, 1.8 * k);
    eyes(c, [[46 * k, -30 * k], [36 * k, -32 * k]], 2.6 * k, '#ffd23f');
  },
  vine(c, k, atk) { // 枯藤怪：一团扭曲枯藤 + 中间一张树皮脸 + 两根长藤鞭（抗：减法术）
    shadow(c, k, 40);
    for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; stroke(c, [[0, -20 * k], [Math.cos(a) * 26 * k, -20 * k + Math.sin(a) * 30 * k], [Math.cos(a) * 34 * k, -4 * k]], 5 * k, i % 2 ? '#6a5030' : '#7a6040'); }
    ell(c, 0, -46 * k, 26 * k, 30 * k); fs(c, '#6a5030', OL, 2 * k);
    c.strokeStyle = 'rgba(40,25,10,.6)'; c.lineWidth = 1.4 * k; for (const dx of [-14, -4, 8, 16]) { c.beginPath(); c.moveTo(dx * k, -74 * k); c.quadraticCurveTo((dx + 4) * k, -46 * k, dx * k, -18 * k); c.stroke(); }
    ell(c, 0, -40 * k, 9 * k, 6 * k); fs(c, '#1a0e08');
    eyes(c, [[-10 * k, -54 * k], [10 * k, -54 * k]], 3.4 * k, '#a8ff3a');
    const wy = atk ? -96 : -80; for (const sx of [-1, 1]) stroke(c, [[sx * 20 * k, -60 * k], [sx * 44 * k, (wy + 10) * k], [sx * 30 * k, wy * k], [sx * 50 * k, (wy - 6) * k]], 3.4 * k, '#7a6040');
    for (const [x, y] of [[-18, -72], [16, -76], [24, -38], [-26, -30]]) leaf(c, x * k, y * k, 7 * k, 3 * k, 0.6, '#8a7a3a', OL, 0.8 * k);
  },
  tin_scarecrow(c, k, atk) { // 铁皮稻草人：铁皮桶身、铆钉、十字木架、破草帽、举大镰刀（抗：减暴击）
    shadow(c, k, 30);
    rr(c, -4 * k, -34 * k, 8 * k, 34 * k, 2 * k); fs(c, '#6a4a2a', OL, 1.6 * k);
    rr(c, -22 * k, -66 * k, 44 * k, 36 * k, 8 * k); { const g = c.createLinearGradient(-22 * k, 0, 22 * k, 0); g.addColorStop(0, '#dfe6ee'); g.addColorStop(0.6, '#9aa6b8'); g.addColorStop(1, '#6a7688'); fs(c, g, OL, 2 * k); }
    for (const yy of [-60, -36]) for (const xx of [-16, -6, 6, 16]) { circle(c, xx * k, yy * k, 1.6 * k); fs(c, '#4a5262'); }
    c.strokeStyle = '#b8682a'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(-18 * k, -44 * k); c.lineTo(-10 * k, -48 * k); c.lineTo(-2 * k, -44 * k); c.stroke();
    rr(c, -46 * k, -62 * k, 92 * k, 7 * k, 3 * k); fs(c, '#7a5a3a', OL, 1.6 * k);
    c.strokeStyle = '#f2c75a'; c.lineWidth = 1.6 * k; for (const sx of [-1, 1]) for (const d of [0, 3]) { c.beginPath(); c.moveTo(sx * 46 * k, (-60 + d) * k); c.lineTo(sx * 54 * k, (-62 + d * 2) * k); c.stroke(); }
    circle(c, 0, -80 * k, 15 * k); fs(c, '#c8d0dc', OL, 2 * k); c.strokeStyle = '#4a5262'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(-8 * k, -72 * k); c.lineTo(8 * k, -72 * k); c.stroke();
    eyes(c, [[-5 * k, -82 * k], [5 * k, -82 * k]], 2.6 * k, '#ff5a3a');
    ell(c, 0, -92 * k, 24 * k, 6 * k); fs(c, '#b8963a', OL, 1.6 * k); c.beginPath(); c.arc(0, -92 * k, 13 * k, Math.PI, 0); fs(c, '#c8a64a', OL, 1.6 * k); poly(c, [[6 * k, -104 * k], [12 * k, -98 * k], [4 * k, -98 * k]]); fs(c, '#1a1024');
    c.save(); c.translate(50 * k, -58 * k); c.rotate(atk ? -0.9 : 0); stroke(c, [[0, 30 * k], [0, -30 * k]], 3 * k, '#6a4a2a'); c.beginPath(); c.moveTo(0, -30 * k); c.quadraticCurveTo(-26 * k, -40 * k, -34 * k, -18 * k); c.quadraticCurveTo(-20 * k, -30 * k, 0, -24 * k); c.closePath(); fs(c, '#c8d0dc', OL, 1.6 * k); c.restore();
  },
  bog_frog(c, k, atk) { // 沼泽巨蛙：胖绿蛙、背上长苔和蘑菇、大嘴吐舌（抗：减治疗）
    shadow(c, k, 46);
    for (const sx of [-1, 1]) { ell(c, sx * 34 * k, -8 * k, 16 * k, 9 * k); fs(c, '#3a7a2a', OL, 1.8 * k); }
    ell(c, 0, -34 * k, 44 * k, 32 * k); { const g = c.createRadialGradient(-10 * k, -50 * k, 4 * k, 0, -34 * k, 46 * k); g.addColorStop(0, '#8ad05a'); g.addColorStop(1, '#2f6a22'); fs(c, g, OL, 2.2 * k); }
    ell(c, 0, -22 * k, 30 * k, 16 * k); fs(c, '#d8e8a0', OL, 1.4 * k);
    for (const [x, y, r] of [[-20, -58, 6], [10, -62, 5], [26, -50, 4]]) { circle(c, x * k, y * k, r * k); fs(c, '#5a8a3a', OL, 1 * k); }
    for (const [x, y] of [[-26, -60], [18, -64]]) { rr(c, (x - 1.5) * k, (y - 6) * k, 3 * k, 6 * k, 1 * k); fs(c, '#f2e8d0', OL, 0.8 * k); ell(c, x * k, (y - 6) * k, 6 * k, 3.6 * k); fs(c, '#c0303a', OL, 1 * k); }
    for (const sx of [-1, 1]) { circle(c, sx * 20 * k, -64 * k, 12 * k); fs(c, '#4f9a32', OL, 2 * k); }
    eyes(c, [[-20 * k, -64 * k], [20 * k, -64 * k]], 5 * k, '#ffd23f');
    c.beginPath(); c.moveTo(-28 * k, -40 * k); c.quadraticCurveTo(0, atk ? -16 * k : -32 * k, 28 * k, -40 * k); c.strokeStyle = OL; c.lineWidth = 2.4 * k; c.stroke();
    if (atk) stroke(c, [[0, -30 * k], [30 * k, -30 * k], [60 * k, -40 * k]], 5 * k, '#ff6a8a');
  },
  city_guard(c, k, atk) { // 荒城守卫：生锈全身铠甲、大盾 + 长枪、盔缝蓝火（抗：减远程）
    shadow(c, k, 34);
    for (const sx of [-1, 1]) { rr(c, (sx * 10 - 6) * k, -30 * k, 12 * k, 30 * k, 3 * k); fs(c, '#7a7468', OL, 1.6 * k); }
    rr(c, -24 * k, -72 * k, 48 * k, 44 * k, 10 * k); { const g = c.createLinearGradient(0, -72 * k, 0, -28 * k); g.addColorStop(0, '#a89c88'); g.addColorStop(1, '#5a5448'); fs(c, g, OL, 2 * k); }
    for (const [x, y, r] of [[-12, -50, 4], [10, -60, 3], [6, -40, 3.4]]) { circle(c, x * k, y * k, r * k); fs(c, 'rgba(160,80,30,.7)'); }
    for (const sx of [-1, 1]) { ell(c, sx * 26 * k, -70 * k, 12 * k, 8 * k); fs(c, '#8a8070', OL, 1.6 * k); }
    rr(c, -16 * k, -104 * k, 32 * k, 32 * k, 10 * k); fs(c, '#8a8070', OL, 2 * k); c.fillStyle = '#1a1024'; c.fillRect(-12 * k, -92 * k, 24 * k, 4 * k);
    c.save(); c.shadowColor = '#5ad0ff'; c.shadowBlur = 10 * k; c.fillStyle = '#9ae8ff'; c.fillRect(-9 * k, -91.4 * k, 6 * k, 2.6 * k); c.fillRect(3 * k, -91.4 * k, 6 * k, 2.6 * k); c.restore();
    c.beginPath(); c.moveTo(0, -104 * k); c.quadraticCurveTo(-14 * k, -120 * k, -22 * k, -108 * k); fs(c, '#8a2a2a', OL, 1.2 * k);
    c.save(); c.translate(34 * k, -50 * k); c.rotate(atk ? 1.1 : 0.05); stroke(c, [[0, 50 * k], [0, -60 * k]], 3 * k, '#6a4a2a'); poly(c, [[0, -76 * k], [6 * k, -60 * k], [-6 * k, -60 * k]]); fs(c, '#c8d0dc', OL, 1.4 * k); c.restore();
    c.beginPath(); c.moveTo(-50 * k, -76 * k); c.lineTo(-22 * k, -80 * k); c.lineTo(-22 * k, -26 * k); c.quadraticCurveTo(-36 * k, -14 * k, -50 * k, -28 * k); c.closePath(); fs(c, '#6a6458', OL, 2 * k);
    star(c, -36 * k, -50 * k, 8 * k, 3.4 * k); fs(c, '#a88a3a', OL, 1 * k);
  },
  mist_dragon(c, k, atk) { // 紫雾龙：盘起来的紫龙，雾气翅膀，嘴里含紫火（抗：减火 / 法术）
    shadow(c, k, 50);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 10 * k, -56 * k); c.quadraticCurveTo(sx * 70 * k, -110 * k, sx * 74 * k, -50 * k); c.quadraticCurveTo(sx * 56 * k, -64 * k, sx * 48 * k, -44 * k); c.quadraticCurveTo(sx * 36 * k, -58 * k, sx * 10 * k, -40 * k); c.closePath(); fs(c, 'rgba(150,90,220,.75)', OL, 1.6 * k); }
    stroke(c, [[-40 * k, -6 * k], [-14 * k, -16 * k], [20 * k, -8 * k], [44 * k, -18 * k], [54 * k, -34 * k]], 14 * k, '#7a4ac8');
    ell(c, 0, -40 * k, 24 * k, 30 * k); { const g = c.createLinearGradient(0, -70 * k, 0, -10 * k); g.addColorStop(0, '#b07af0'); g.addColorStop(1, '#5a2aa0'); fs(c, g, OL, 2 * k); }
    ell(c, 0, -32 * k, 12 * k, 20 * k); fs(c, '#e0c8ff', OL, 1.2 * k);
    const hy = atk ? -88 : -80; ell(c, 6 * k, hy * k, 18 * k, 14 * k); fs(c, '#8a5ad8', OL, 2 * k);
    for (const sx of [-1, 1]) { poly(c, [[(6 + sx * 8) * k, (hy - 10) * k], [(6 + sx * 16) * k, (hy - 26) * k], [(6 + sx * 4) * k, (hy - 12) * k]]); fs(c, '#f2e8d0', OL, 1 * k); }
    eyes(c, [[-2 * k, (hy - 2) * k], [12 * k, (hy - 2) * k]], 3 * k, '#ff5adf');
    if (atk) for (let i = 0; i < 4; i++) { circle(c, (26 + i * 10) * k, (hy + 6 + i * 2) * k, (8 - i) * k); fs(c, `rgba(220,120,255,${0.8 - i * 0.15})`); }
    else { circle(c, 22 * k, (hy + 6) * k, 4 * k); fs(c, '#e88aff'); }
  },
  wither_shadow(c, k, atk) { // 枯潮之影：飘着的黑紫影子，身上枯叶和裂纹，一只大手（抗：全都减一点，最难）
    const y0 = atk ? -6 : 0; shadow(c, k, 36);
    c.beginPath(); c.moveTo(-34 * k, (y0 - 10) * k); for (let i = 0; i <= 8; i++) { const x = -34 + i * 8.5; c.lineTo(x * k, (y0 - (i % 2 ? 2 : 12)) * k); } c.quadraticCurveTo(44 * k, (y0 - 70) * k, 0, (y0 - 106) * k); c.quadraticCurveTo(-44 * k, (y0 - 70) * k, -34 * k, (y0 - 10) * k); { const g = c.createLinearGradient(0, (y0 - 106) * k, 0, y0 * k); g.addColorStop(0, '#5a2a7a'); g.addColorStop(1, 'rgba(30,10,40,.6)'); fs(c, g, OL, 2 * k); }
    c.strokeStyle = '#ff7a3a'; c.lineWidth = 1.4 * k; for (const [a, b, d, e] of [[-12, -60, 0, -48], [0, -48, -6, -34], [10, -72, 18, -56]]) { c.beginPath(); c.moveTo(a * k, (b + y0) * k); c.lineTo(d * k, (e + y0) * k); c.stroke(); }
    for (const [x, y, a] of [[-20, -40, 0.6], [22, -30, -0.4], [-6, -86, 1.2], [26, -70, 0.2]]) leaf(c, x * k, (y + y0) * k, 7 * k, 3 * k, a, '#8a6a3a', OL, 0.8 * k);
    eyes(c, [[-10 * k, (y0 - 78) * k], [10 * k, (y0 - 78) * k]], 4.4 * k, '#ff5a3a');
    c.beginPath(); c.arc(0, (y0 - 66) * k, 8 * k, 0.2, Math.PI - 0.2); c.strokeStyle = '#ff5a3a'; c.lineWidth = 1.6 * k; c.stroke();
    const hx = atk ? 56 : 42, hy = y0 - (atk ? 70 : 50); stroke(c, [[20 * k, (y0 - 60) * k], [hx * k, hy * k]], 8 * k, '#4a2068');
    for (let i = 0; i < 4; i++) { const a = -1.2 + i * 0.5; stroke(c, [[hx * k, hy * k], [(hx + Math.cos(a) * 14) * k, (hy + Math.sin(a) * 14) * k]], 3 * k, '#4a2068'); }
  },
};
const SPEC = { size: 160, w: 280, h: 260, ax: 140, ay: 234 };
for (const [id, fn] of Object.entries(B)) {
  reg(`wboss.${id}`, SPEC, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, s / 100, false); c.restore(); });
  reg(`wboss.${id}.atk`, SPEC, (c, x, y, s) => { c.save(); c.translate(x, y); fn(c, s / 100, true); c.restore(); });
}
/** 7 天轮换的顺序（设计09 第四节），名字给预览 / 开发1 配置参考 */
export const WBOSS = [['beetle', '巨型甲虫'], ['vine', '枯藤怪'], ['tin_scarecrow', '铁皮稻草人'], ['bog_frog', '沼泽巨蛙'], ['city_guard', '荒城守卫'], ['mist_dragon', '紫雾龙'], ['wither_shadow', '枯潮之影']];

// ——— 世界地图小件 ———
/** 4 个势力的颜色（地块、旗、城的屋顶） */
/** id、名字、颜色跟开发1 world.json 的 alliances 一样（9-04 起 id 用 wheat / orchard / plow / dew） */
export const REALM = { wheat: { name: '麦浪谷', col: '#f2c14e', dark: '#8a6a10' }, orchard: { name: '果林岭', col: '#e5603b', dark: '#7a1a10' }, plow: { name: '铁犁堡', col: '#7d8ca3', dark: '#2a3448' }, dew: { name: '星露湾', col: '#5aa0e6', dark: '#104a7a' } };
const roof = (o) => (o && o.col) || '#9a8a7a';
/** 村镇城每个归属登记一个：map.<kind>（没主，灰顶）、map.<kind>.<阵营> */
function regMap(kind, spec, fn) { reg(`map.${kind}`, { ...spec, opt: {} }, fn); for (const [id, r] of Object.entries(REALM)) reg(`map.${kind}.${id}`, { ...spec, opt: { col: r.col } }, fn); }
function house(c, x, y, w, H, rc) { box(c, x, y, w, H, { top: '#e8d8b8', left: '#f2e2c2', right: '#cbb48e' }, 1.2); gableRoof(c, x, y, w, H, w * 0.3, { front: rc, back: rc, gable: '#e8d8b8' }, 0.12); }
regMap('village', { size: 40, w: 60, h: 56, ax: 30, ay: 42 }, (c, x, y, s, t, o) => { const k = s / 40; ell(c, x, y, 18 * k, 7 * k); fs(c, 'rgba(0,0,0,.25)'); house(c, x - 7 * k, y - 2 * k, 14 * k, 7 * k, roof(o)); house(c, x + 8 * k, y + 3 * k, 12 * k, 6 * k, roof(o)); });
regMap('town', { size: 52, w: 76, h: 76, ax: 38, ay: 58 }, (c, x, y, s, t, o) => { const k = s / 52; ell(c, x, y, 26 * k, 9 * k); fs(c, 'rgba(0,0,0,.25)'); rr(c, x - 24 * k, y - 6 * k, 48 * k, 8 * k, 3 * k); fs(c, '#a89c88', OL, 1); house(c, x - 10 * k, y - 4 * k, 16 * k, 10 * k, roof(o)); house(c, x + 10 * k, y - 2 * k, 14 * k, 8 * k, roof(o)); box(c, x, y + 2 * k, 10 * k, 20 * k, { top: '#c8bca8', left: '#d8ccb8', right: '#a89c88' }, 1.2); poly(c, [[x - 6 * k, y - 18 * k], [x, y - 30 * k], [x + 6 * k, y - 18 * k]]); fs(c, roof(o), OL, 1); });
regMap('castle', { size: 72, w: 110, h: 110, ax: 55, ay: 80 }, (c, x, y, s, t, o) => {
  const k = s / 72; ell(c, x, y, 38 * k, 13 * k); fs(c, 'rgba(0,0,0,.3)');
  box(c, x, y, 56 * k, 12 * k, { top: '#b8ac98', left: '#c8bca8', right: '#988c78' }, 1.4);
  for (const [dx, dy] of [[-24, 0], [24, 0], [0, -12], [0, 12]]) { box(c, x + dx * k, y + dy * k - 2 * k, 10 * k, 22 * k, { top: '#c8bca8', left: '#d8ccb8', right: '#a89c88' }, 1.2); poly(c, [[x + (dx - 6) * k, y + (dy - 26) * k], [x + dx * k, y + (dy - 38) * k], [x + (dx + 6) * k, y + (dy - 26) * k]]); fs(c, roof(o), OL, 1); }
  house(c, x, y - 6 * k, 22 * k, 16 * k, roof(o)); star(c, x, y - 42 * k, 6 * k, 2.6 * k); fs(c, '#ffd23f', '#8a5a08', 1);
});
for (const [id, r] of Object.entries(REALM)) reg(`map.flag.${id}`, { size: 32, w: 40, h: 44, ax: 10, ay: 40 }, (c, x, y, s, t) => { const k = s / 32, wv = Math.sin((t || 0) / 260) * 2 * k; c.strokeStyle = '#4a3020'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34 * k); c.stroke(); c.beginPath(); c.moveTo(x, y - 34 * k); c.quadraticCurveTo(x + 10 * k, y - 36 * k + wv, x + 22 * k, y - 32 * k); c.lineTo(x + 22 * k, y - 20 * k); c.quadraticCurveTo(x + 10 * k, y - 24 * k - wv, x, y - 22 * k); c.closePath(); fs(c, r.col, r.dark, 1.2 * k); circle(c, x + 11 * k, y - 28 * k, 3 * k); fs(c, '#fff'); });
for (let f = 0; f < 3; f++) reg(`fx.warfire.${f}`, { size: 32, w: 44, h: 52, ax: 22, ay: 44 }, (c, x, y, s) => {
  const k = s / 32, h = [1, 1.15, 0.9][f];
  for (const [dx, sc, col] of [[-6, 0.7, '#ff6a1a'], [6, 0.75, '#ff8a1a'], [0, 1, '#ffb030']]) { c.beginPath(); c.moveTo(x + (dx - 7 * sc) * k, y); c.quadraticCurveTo(x + (dx - 9 * sc) * k, y - 16 * sc * h * k, x + (dx + (f - 1) * 2) * k, y - 30 * sc * h * k); c.quadraticCurveTo(x + (dx + 9 * sc) * k, y - 16 * sc * h * k, x + (dx + 7 * sc) * k, y); c.closePath(); fs(c, col, '#8a2a08', 1); }
  c.beginPath(); c.moveTo(x - 3 * k, y); c.quadraticCurveTo(x - 4 * k, y - 10 * h * k, x, y - 16 * h * k); c.quadraticCurveTo(x + 4 * k, y - 10 * h * k, x + 3 * k, y); fs(c, '#fff4a0');
  for (const [dx, dy] of [[-10, -34], [8, -40], [2, -44]]) { circle(c, x + (dx + f) * k, y + (dy - f * 2) * k, (3 - f * 0.6) * k); fs(c, 'rgba(80,70,70,.45)'); }
});
