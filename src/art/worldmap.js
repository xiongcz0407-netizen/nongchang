// 世界地图底图（开发2，10-01）：4 个势力的地按离老家远近分块、各有地貌（麦浪谷麦田、果林岭果树、铁犁堡石山、星露湾水湾），外面一圈海，中间丰收城广场。
// drawWorldBg(ctx, w, h, homes, center)：homes = { 势力: [x, y] }、center = [x, y]（地图坐标 390 × 680，按 w / 390 缩放）。很重，场景里画一次缓存。
import { circle, fs } from './draw.js';
import { ell, leaf } from './iso.js';
import { REALM } from './wboss.js';

const TINT = { wheat: ['#d8c25a', '#c4ad44'], orchard: ['#8ac85a', '#74b048'], plow: ['#9aa08a', '#868c78'], dew: ['#7ac8a8', '#64b494'] };
function rnd(seed) { let x = seed; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
export function drawWorldBg(c, w, h, homes, center = [195, 352]) {
  const [ccx, ccy] = center;
  const k = w / 390, R = rnd(20261218);
  // 海
  const sea = c.createLinearGradient(0, 0, 0, h); sea.addColorStop(0, '#3a7ab8'); sea.addColorStop(1, '#2a5a98'); c.fillStyle = sea; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1.2 * k; for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h; c.beginPath(); c.arc(x, y, 6 * k, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  // 陆地外形（圆角大岛，边缘波浪）
  const N = 64, cx = w / 2, cy = h / 2;
  const land = () => { c.beginPath(); for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, rx = w * 0.48, ry = h * 0.47, wob = 1 + Math.sin(a * 7) * 0.02 + Math.sin(a * 13 + 1) * 0.015; const x = cx + Math.cos(a) * rx * wob * (1 + 0.06 * Math.abs(Math.cos(a * 2))), y = cy + Math.sin(a) * ry * wob; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
  c.save(); c.fillStyle = '#e8d8a0'; c.translate(0, 6 * k); land(); c.fill(); c.restore(); // 沙滩边
  c.save(); land(); c.clip();
  // 按离哪个老家近上色（粗格子）
  const step = 6 * k, ids = Object.keys(homes);
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    let best = null, bd = 1e9, second = 1e9;
    for (const id of ids) { const [hx, hy] = homes[id], d = Math.hypot(x / k - hx, (y / k - hy) * 0.8); if (d < bd) { second = bd; bd = d; best = id; } else if (d < second) second = d; }
    const near = Math.hypot(x / k - ccx, (y / k - ccy) * 0.9) < 70;
    c.fillStyle = near ? '#b8d878' : TINT[best][((x / step + y / step) | 0) % 2 && R() < 0.3 ? 1 : 0];
    c.fillRect(x, y, step + 0.5, step + 0.5);
    if (second - bd < 5 && !near) { c.fillStyle = 'rgba(60,40,20,.25)'; c.fillRect(x, y, step + 0.5, step + 0.5); } // 势力交界一道暗线
  }
  // 地貌
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h; let best = null, bd = 1e9; for (const id of ids) { const [hx, hy] = homes[id], d = Math.hypot(x / k - hx, (y / k - hy) * 0.8); if (d < bd) { bd = d; best = id; } }
    if (Math.hypot(x / k - ccx, (y / k - ccy) * 0.9) < 80) continue;
    const s = (0.7 + R() * 0.5) * k;
    if (best === 'wheat') { c.strokeStyle = 'rgba(160,120,30,.6)'; c.lineWidth = 1.2 * s; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(x - 7 * s, y + j * 3 * s); c.lineTo(x + 7 * s, y + j * 3 * s - 3 * s); c.stroke(); } }
    else if (best === 'orchard') { ell(c, x, y + 4 * s, 5 * s, 1.6 * s); fs(c, 'rgba(0,0,0,.2)'); c.fillStyle = '#6a4a2a'; c.fillRect(x - 1 * s, y - 2 * s, 2 * s, 6 * s); circle(c, x, y - 5 * s, 5.5 * s); fs(c, '#3f9a32', '#24581c', 0.8 * s); if (R() < 0.6) { circle(c, x - 2 * s, y - 5 * s, 1.2 * s); fs(c, '#e8413b'); circle(c, x + 2.4 * s, y - 3.4 * s, 1.2 * s); fs(c, '#e8413b'); } }
    else if (best === 'plow') { c.beginPath(); c.moveTo(x - 9 * s, y + 4 * s); c.lineTo(x - 2 * s, y - 9 * s); c.lineTo(x + 2 * s, y - 4 * s); c.lineTo(x + 5 * s, y - 7 * s); c.lineTo(x + 10 * s, y + 4 * s); c.closePath(); fs(c, '#7a7e70', '#4a4e44', 0.8 * s); c.beginPath(); c.moveTo(x - 4 * s, y - 5 * s); c.lineTo(x - 2 * s, y - 9 * s); c.lineTo(x, y - 6 * s); fs(c, '#f2f2ea'); }
    else { if (R() < 0.5) { ell(c, x, y, 9 * s, 4 * s); fs(c, '#4a9ad0', '#2a6a9a', 0.8 * s); ell(c, x - 2 * s, y - 1 * s, 3 * s, 1 * s); fs(c, 'rgba(255,255,255,.5)'); } else leaf(c, x, y, 6 * s, 2 * s, -1.2, '#3fa07a', '#1f5a44', 0.6 * s); }
  }
  // 中间广场
  ell(c, ccx * k, ccy * k, 60 * k, 44 * k); fs(c, '#d8c8a0', 'rgba(120,90,50,.5)', 2 * k);
  ell(c, ccx * k, ccy * k, 44 * k, 30 * k); fs(c, 'rgba(255,255,255,.15)');
  c.restore();
  c.lineWidth = 2.4 * k; c.strokeStyle = '#7a5a2a'; land(); c.stroke();
  // 势力老家：大旗 + 名字底座（名字由场景写）
  for (const [id, [hx, hy]] of Object.entries(homes)) { ell(c, hx * k, hy * k + 6 * k, 26 * k, 10 * k); fs(c, REALM[id].col, REALM[id].dark, 2 * k); }
}
