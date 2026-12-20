// 荒野关卡 / 战斗的场景底（开发2）：按章节画——1 枯林、2 旧村、3 废矿、4 沼泽、5 荒城（8-06）。画一次缓存到离屏画布（wild.js）。
import { rng } from './iso.js';

/** 第 1 章 枯林（4-04 原来那张） */
function ch1(ctx, w, h) {

  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a4a6a'); g.addColorStop(0.45, '#7a6a5a'); g.addColorStop(1, '#5a4a3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const R = rng(77);
  ctx.strokeStyle = 'rgba(40,30,30,.5)'; ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) { let x = R() * w, y = h * 0.3 + R() * h * 0.7, a = R() * 6.28; ctx.lineWidth = 1 + R() * 1.5; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { a += (R() - 0.5) * 1.4; x += Math.cos(a) * 14; y += Math.sin(a) * 6; ctx.lineTo(x, y); } ctx.stroke(); }
  const tree = (x, y, s) => { ctx.strokeStyle = '#2a2030'; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 60 * s); ctx.moveTo(x, y - 36 * s); ctx.lineTo(x - 22 * s, y - 64 * s); ctx.moveTo(x, y - 46 * s); ctx.lineTo(x + 26 * s, y - 76 * s); ctx.moveTo(x + 14 * s, y - 60 * s); ctx.lineTo(x + 30 * s, y - 58 * s); ctx.stroke(); };
  tree(36, h * 0.32, 1.1); tree(w - 40, h * 0.3, 1.3); tree(w * 0.6, h * 0.22, 0.7); tree(w * 0.2, h * 0.2, 0.6);
  for (let i = 0; i < 14; i++) { const x = (i / 13) * w, y = (i % 2 ? h * 0.12 : h * 0.95), r = 60 + R() * 40; const mg = ctx.createRadialGradient(x, y, 0, x, y, r); mg.addColorStop(0, 'rgba(110,70,160,.35)'); mg.addColorStop(1, 'rgba(110,70,160,0)'); ctx.fillStyle = mg; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
}
/** 第 2 章 旧村：枯林底 + 远处倒塌的木房子、破篱笆 */
function ch2(ctx, w, h) {
  ch1(ctx, w, h);
  const house = (x, y, s) => { ctx.fillStyle = 'rgba(40,28,36,.8)'; ctx.beginPath(); ctx.moveTo(x - 30 * s, y); ctx.lineTo(x - 30 * s, y - 34 * s); ctx.lineTo(x - 4 * s, y - 56 * s); ctx.lineTo(x + 18 * s, y - 40 * s); ctx.lineTo(x + 30 * s, y - 30 * s); ctx.lineTo(x + 30 * s, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,180,90,.25)'; ctx.fillRect(x - 18 * s, y - 24 * s, 10 * s, 10 * s); };
  house(w * 0.78, h * 0.24, 1); house(w * 0.12, h * 0.42, 0.7);
  ctx.strokeStyle = 'rgba(50,34,30,.85)'; ctx.lineWidth = 3; for (let i = 0; i < 7; i++) { const x = 20 + i * 18, tilt = (i % 3) * 4; ctx.beginPath(); ctx.moveTo(x, h * 0.58); ctx.lineTo(x + tilt, h * 0.58 - 22); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(16, h * 0.58 - 12); ctx.lineTo(140, h * 0.58 - 8); ctx.stroke();
}
/** 第 3 章 废矿：灰褐岩壁 + 木支架矿洞口 + 矿车轨道 + 矿灯 */
function ch3(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a3440'); g.addColorStop(0.4, '#5a5048'); g.addColorStop(1, '#3a3430'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const R = rng(33);
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 14 + R() * 30; ctx.fillStyle = `rgba(${90 + R() * 30},${80 + R() * 20},${80 + R() * 20},.35)`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, R() * 3, 0, Math.PI * 2); ctx.fill(); }
  // 矿洞口
  const cave = (x, y, s) => { ctx.fillStyle = '#120e14'; ctx.beginPath(); ctx.moveTo(x - 30 * s, y); ctx.lineTo(x - 30 * s, y - 40 * s); ctx.quadraticCurveTo(x, y - 60 * s, x + 30 * s, y - 40 * s); ctx.lineTo(x + 30 * s, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(x - 30 * s, y); ctx.lineTo(x - 30 * s, y - 44 * s); ctx.lineTo(x + 30 * s, y - 44 * s); ctx.lineTo(x + 30 * s, y); ctx.stroke(); ctx.save(); ctx.shadowColor = '#ffb03a'; ctx.shadowBlur = 14; ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(x + 34 * s, y - 40 * s, 4 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore(); };
  cave(w * 0.22, h * 0.24, 1); cave(w * 0.8, h * 0.2, 0.7);
  // 轨道
  ctx.strokeStyle = 'rgba(30,24,20,.8)'; ctx.lineWidth = 3; for (const dx of [-14, 14]) { ctx.beginPath(); ctx.moveTo(w * 0.22 + dx, h * 0.24); ctx.quadraticCurveTo(w * 0.4 + dx, h * 0.5, w * 0.1 + dx * 2, h); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(90,60,30,.7)'; ctx.lineWidth = 4; for (let i = 0; i < 16; i++) { const t = i / 16, x = w * 0.22 + (w * 0.4 - w * 0.22) * 2 * t * (1 - t) + (w * 0.1 - w * 0.22) * t * t, y = h * 0.24 + (h - h * 0.24) * t; ctx.beginPath(); ctx.moveTo(x - 18 - t * 12, y); ctx.lineTo(x + 18 + t * 12, y); ctx.stroke(); }
  for (let i = 0; i < 10; i++) { const x = (i / 9) * w, y = i % 2 ? h * 0.1 : h * 0.96, r = 60 + R() * 40, mg = ctx.createRadialGradient(x, y, 0, x, y, r); mg.addColorStop(0, 'rgba(120,80,60,.3)'); mg.addColorStop(1, 'rgba(120,80,60,0)'); ctx.fillStyle = mg; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
}
/** 第 4 章 沼泽：暗绿底 + 一摊摊发光的绿水 + 芦苇 + 枯树桩 */
function ch4(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a3a34'); g.addColorStop(0.45, '#3a4a32'); g.addColorStop(1, '#2a3424'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const R = rng(44);
  for (let i = 0; i < 9; i++) { const x = R() * w, y = h * 0.15 + R() * h * 0.8, rx = 40 + R() * 50; const pg = ctx.createRadialGradient(x, y, 0, x, y, rx); pg.addColorStop(0, 'rgba(120,200,110,.55)'); pg.addColorStop(1, 'rgba(40,80,50,.15)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.35, 0, 0, Math.PI * 2); ctx.fill(); for (let j = 0; j < 3; j++) { ctx.strokeStyle = 'rgba(200,255,180,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + (R() - 0.5) * rx, y + (R() - 0.5) * 8, 3 + R() * 3, 0, Math.PI * 2); ctx.stroke(); } }
  for (let i = 0; i < 30; i++) { const x = R() * w, y = h * 0.2 + R() * h * 0.78, hh = 14 + R() * 24; ctx.strokeStyle = 'rgba(110,130,60,.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - hh / 2, x + (R() - 0.5) * 8, y - hh); ctx.stroke(); if (R() < 0.4) { ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.ellipse(x + 1, y - hh + 3, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); } }
  const stump = (x, y, s) => { ctx.fillStyle = '#2a2026'; ctx.beginPath(); ctx.moveTo(x - 12 * s, y); ctx.lineTo(x - 8 * s, y - 30 * s); ctx.lineTo(x - 2 * s, y - 24 * s); ctx.lineTo(x + 4 * s, y - 36 * s); ctx.lineTo(x + 10 * s, y - 28 * s); ctx.lineTo(x + 12 * s, y); ctx.closePath(); ctx.fill(); };
  stump(40, h * 0.3, 1.2); stump(w - 46, h * 0.26, 1.4); stump(w * 0.55, h * 0.18, 0.8);
  for (let i = 0; i < 14; i++) { const x = (i / 13) * w, y = i % 2 ? h * 0.1 : h * 0.95, r = 70 + R() * 40, mg = ctx.createRadialGradient(x, y, 0, x, y, r); mg.addColorStop(0, 'rgba(90,140,90,.3)'); mg.addColorStop(1, 'rgba(90,140,90,0)'); ctx.fillStyle = mg; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
}
/** 第 5 章 荒城：紫黑天 + 远处破城墙和塔 + 碎石板路 + 浓紫雾 */
function ch5(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1a3a'); g.addColorStop(0.35, '#4a3a5a'); g.addColorStop(1, '#3a2e3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const R = rng(55);
  ctx.fillStyle = 'rgba(20,12,28,.85)';
  ctx.beginPath(); ctx.moveTo(0, h * 0.26); for (let x = 0; x <= w; x += 26) { const top = h * 0.2 - (Math.floor(x / 26) % 2 ? 0 : 10) - (x > w * 0.6 && x < w * 0.72 ? 50 : 0) + (x > w * 0.3 && x < w * 0.4 ? 20 : 0); ctx.lineTo(x, top); ctx.lineTo(x + 13, top); } ctx.lineTo(w, h * 0.26); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.shadowColor = '#ff5adf'; ctx.shadowBlur = 16; ctx.fillStyle = '#ff8af0'; ctx.beginPath(); ctx.arc(w * 0.66, h * 0.1, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(30,20,36,.5)'; ctx.lineWidth = 1.4;
  for (let r = 0; r < 14; r++) { const y = h * 0.3 + r * (h * 0.05); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); for (let x = (r % 2) * 22; x < w; x += 44) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h * 0.05); ctx.stroke(); } }
  for (let i = 0; i < 18; i++) { ctx.fillStyle = 'rgba(70,60,80,.8)'; const x = R() * w, y = h * 0.3 + R() * h * 0.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6 + R() * 8, y - 3); ctx.lineTo(x + 10, y + 4); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < 16; i++) { const x = (i / 15) * w, y = i % 2 ? h * 0.14 : h * 0.95, r = 70 + R() * 50, mg = ctx.createRadialGradient(x, y, 0, x, y, r); mg.addColorStop(0, 'rgba(140,70,200,.4)'); mg.addColorStop(1, 'rgba(140,70,200,0)'); ctx.fillStyle = mg; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
}
const BG = { 1: ch1, 2: ch2, 3: ch3, 4: ch4, 5: ch5 };
export function drawChapterBg(ctx, w, h, ch = 1) { (BG[ch] || ch1)(ctx, w, h); }
