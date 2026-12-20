// 人物（开发2）：居民 npc.0 / npc.1 / npc.2（红 / 蓝 / 黄衣服）、农场主头像 avatar.farmer。
// 居民：(x, y) = 脚底，size = 身高 40；每种衣服登记 5 帧：npc.<0～2>.idle / walk0 / walk1 / hoe0 / hoe1（朝右；朝左界面 flip）
import { reg, rr, circle, fs } from './draw.js';
import { ell } from './iso.js';

const SKIN = '#ffd3a8', OL = '#3a2414';
const CLOTH = [
  { shirt: '#e8513b', pants: '#5a4ab0', hat: '#f2c75a' },
  { shirt: '#3b8cf0', pants: '#6a4a2a', hat: '#e8e2d0' },
  { shirt: '#f5b316', pants: '#3a6a3a', hat: '#c0392b' },
];

function npc(c, x, y, s, t, o, cl) {
  const k = s / 40, f = o.frame || 0, dir = o.dir || 1, act = o.act || 'idle';
  c.save(); c.translate(x, y); c.scale(dir, 1);
  ell(c, 0, 0, 9 * k, 3 * k); fs(c, 'rgba(20,40,10,.3)');
  // 腿：走路两帧交替
  const step = act === 'walk' ? (f ? 1 : -1) * 3.5 * k : 0;
  c.lineCap = 'round';
  for (const [lx, d] of [[-3, step], [3, -step]]) { c.strokeStyle = OL; c.lineWidth = 4.6 * k; c.beginPath(); c.moveTo(lx * k, -12 * k); c.lineTo(lx * k + d, -1 * k); c.stroke(); c.strokeStyle = cl.pants; c.lineWidth = 3 * k; c.stroke(); }
  // 身体（梯形）
  c.beginPath(); c.moveTo(-6 * k, -11 * k); c.lineTo(6 * k, -11 * k); c.lineTo(5 * k, -24 * k); c.lineTo(-5 * k, -24 * k); c.closePath(); fs(c, cl.shirt, OL, 1.4 * k);
  // 手 + 锄头
  if (act === 'hoe') {
    const up = f ? 1 : 0, a = up ? -1.15 : -0.45, L = 20 * k;
    c.save(); c.translate(3 * k, -20 * k); c.rotate(a);
    c.strokeStyle = '#7a4a1e'; c.lineWidth = 2.2 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.stroke();
    c.beginPath(); c.moveTo(L, -1 * k); c.lineTo(L, 7 * k); c.lineTo(L - 5 * k, 6 * k); c.closePath(); fs(c, '#b8c0cc', OL, 1 * k);
    c.restore();
    c.strokeStyle = OL; c.lineWidth = 3.6 * k; c.beginPath(); c.moveTo(4 * k, -22 * k); c.lineTo(3 * k + Math.cos(a) * 4 * k, -20 * k + Math.sin(a) * 4 * k); c.stroke();
    c.strokeStyle = SKIN; c.lineWidth = 2.2 * k; c.stroke();
  } else {
    const sw = act === 'walk' ? (f ? 1 : -1) * 3 * k : 0;
    for (const [hx, d] of [[-6.5, sw], [6.5, -sw]]) { c.strokeStyle = OL; c.lineWidth = 3.6 * k; c.beginPath(); c.moveTo(hx * k * 0.8, -22 * k); c.lineTo(hx * k + d, -14 * k); c.stroke(); c.strokeStyle = SKIN; c.lineWidth = 2.2 * k; c.stroke(); }
  }
  // 圆头 + 帽子
  const bob = act === 'walk' && f ? -0.8 * k : 0;
  circle(c, 0, -30 * k + bob, 7 * k); fs(c, SKIN, OL, 1.4 * k);
  circle(c, 2.5 * k, -30.5 * k + bob, 0.9 * k); fs(c, OL);
  ell(c, 4 * k, -27.5 * k + bob, 1.6 * k, 1 * k); fs(c, 'rgba(255,120,120,.5)');
  ell(c, 0, -35 * k + bob, 9 * k, 2.6 * k); fs(c, cl.hat, OL, 1.2 * k);
  c.beginPath(); c.arc(0, -35 * k + bob, 5.5 * k, Math.PI, 0); fs(c, cl.hat, OL, 1.2 * k);
  c.restore();
}
const FRAMES = { idle: ['idle', 0], walk0: ['walk', 0], walk1: ['walk', 1], hoe0: ['hoe', 0], hoe1: ['hoe', 1] };
CLOTH.forEach((cl, i) => { for (const [f, [act, frame]] of Object.entries(FRAMES)) reg(`npc.${i}.${f}`, { size: 40, w: 64, h: 56, ax: 30, ay: 50, opt: { act, frame } }, (c, x, y, s, t, o) => npc(c, x, y, s, t, o, cl)); });

// 农场主头像：方形框里，草帽 + 圆脸 + 胡子。(x, y) = 中心，size = 边长
reg('avatar.farmer', { size: 60, w: 64, h: 64 }, (c, x, y, s) => {
  const k = s / 60;
  rr(c, x - 30 * k, y - 30 * k, 60 * k, 60 * k, 10 * k);
  const g = c.createLinearGradient(0, y - 30 * k, 0, y + 30 * k); g.addColorStop(0, '#8fd8ff'); g.addColorStop(1, '#4fa6e8');
  fs(c, g, '#ffd23f', 3.5 * k);
  c.save(); rr(c, x - 28 * k, y - 28 * k, 56 * k, 56 * k, 9 * k); c.clip();
  // 衣服（背带裤）
  ell(c, x, y + 32 * k, 22 * k, 14 * k); fs(c, '#e8513b', OL, 1.5 * k);
  c.fillStyle = '#3b6ad0'; c.fillRect(x - 12 * k, y + 20 * k, 24 * k, 12 * k); c.fillRect(x - 11 * k, y + 15 * k, 3 * k, 8 * k); c.fillRect(x + 8 * k, y + 15 * k, 3 * k, 8 * k);
  // 脸
  circle(c, x, y + 2 * k, 15 * k); fs(c, SKIN, OL, 1.6 * k);
  ell(c, x - 13 * k, y + 3 * k, 3 * k, 4 * k); fs(c, SKIN, OL, 1.2 * k); ell(c, x + 13 * k, y + 3 * k, 3 * k, 4 * k); fs(c, SKIN, OL, 1.2 * k);
  circle(c, x - 5.5 * k, y + 1 * k, 1.8 * k); fs(c, OL); circle(c, x + 5.5 * k, y + 1 * k, 1.8 * k); fs(c, OL);
  ell(c, x - 9 * k, y + 6 * k, 3 * k, 1.8 * k); fs(c, 'rgba(255,110,110,.5)'); ell(c, x + 9 * k, y + 6 * k, 3 * k, 1.8 * k); fs(c, 'rgba(255,110,110,.5)');
  ell(c, x, y + 5 * k, 2.4 * k, 2 * k); fs(c, '#f0a878', OL, 1 * k);
  // 胡子
  c.beginPath(); c.moveTo(x - 8 * k, y + 9 * k); c.quadraticCurveTo(x - 4 * k, y + 6 * k, x, y + 8.5 * k); c.quadraticCurveTo(x + 4 * k, y + 6 * k, x + 8 * k, y + 9 * k); c.quadraticCurveTo(x + 4 * k, y + 12 * k, x, y + 10.5 * k); c.quadraticCurveTo(x - 4 * k, y + 12 * k, x - 8 * k, y + 9 * k); fs(c, '#6a3a16', OL, 1 * k);
  // 草帽
  ell(c, x, y - 9 * k, 25 * k, 7 * k); fs(c, '#f2c75a', '#8a5a10', 1.6 * k);
  c.beginPath(); c.moveTo(x - 13 * k, y - 10 * k); c.quadraticCurveTo(x - 13 * k, y - 25 * k, x, y - 25 * k); c.quadraticCurveTo(x + 13 * k, y - 25 * k, x + 13 * k, y - 10 * k); c.closePath(); fs(c, '#f5d070', '#8a5a10', 1.6 * k);
  c.fillStyle = '#e8413b'; c.fillRect(x - 13 * k, y - 14 * k, 26 * k, 4 * k);
  c.strokeStyle = 'rgba(140,90,20,.5)'; c.lineWidth = 0.9 * k;
  for (const dx of [-8, -3, 2, 7]) { c.beginPath(); c.moveTo(x + dx * k, y - 23 * k); c.lineTo(x + dx * k + 1 * k, y - 15 * k); c.stroke(); }
  c.restore();
});

// 居民头像（订单卡片用）face.0～5：3 种帽子色 × 有没有胡子 / 腮红。(x, y) = 中心，size = 直径
for (let i = 0; i < 6; i++) {
  const cl = CLOTH[i % 3], beard = i >= 3;
  reg(`face.${i}`, { size: 48, w: 56, h: 56 }, (c, x, y, s) => {
    const k = s / 48;
    circle(c, x, y, 23 * k); fs(c, '#d8ccf5', '#5a4a8a', 1.5 * k);
    c.save(); circle(c, x, y, 22 * k); c.clip();
    ell(c, x, y + 26 * k, 18 * k, 12 * k); fs(c, cl.shirt, OL, 1.4 * k);
    circle(c, x, y + 2 * k, 13 * k); fs(c, SKIN, OL, 1.5 * k);
    circle(c, x - 4.5 * k, y + 1 * k, 1.7 * k); fs(c, OL); circle(c, x + 4.5 * k, y + 1 * k, 1.7 * k); fs(c, OL);
    ell(c, x - 8 * k, y + 5.5 * k, 2.6 * k, 1.6 * k); fs(c, 'rgba(255,110,110,.5)'); ell(c, x + 8 * k, y + 5.5 * k, 2.6 * k, 1.6 * k); fs(c, 'rgba(255,110,110,.5)');
    if (beard) { c.beginPath(); c.arc(x, y + 6 * k, 6 * k, 0.1, Math.PI - 0.1); fs(c, '#6a3a16', OL, 1 * k); }
    else { c.beginPath(); c.arc(x, y + 6 * k, 3 * k, 0.2, Math.PI - 0.2); c.strokeStyle = OL; c.lineWidth = 1.3 * k; c.stroke(); }
    ell(c, x, y - 9 * k, 18 * k, 4.5 * k); fs(c, cl.hat, OL, 1.2 * k);
    c.beginPath(); c.arc(x, y - 9 * k, 11 * k, Math.PI, 0); fs(c, cl.hat, OL, 1.2 * k);
    c.restore();
  });
}

// AI 邻居头像 face.ai.0～7（6-01 / 5-03）：发型、发色、肤色、配饰各不一样，底圈是暖橙色（和好友的淡紫底分开）
const AI_LOOK = [
  { skin: '#ffd9b8', hair: '#3a2a1a', style: 'bun', acc: 'apron', shirt: '#e86a8a' },        // 豆豆妈：盘头
  { skin: '#e8b88a', hair: '#1a1a1a', style: 'short', acc: 'towel', shirt: '#4a8ae0' },      // 牛二哥：头巾
  { skin: '#ffe0c8', hair: '#e8e8e8', style: 'bald', acc: 'glasses', shirt: '#8a6ad0' },    // 老顽童：秃顶 + 眼镜
  { skin: '#ffd9b8', hair: '#8a3a1a', style: 'pigtails', acc: 'bow', shirt: '#ffb02a' },    // 扎两个辫子 + 蝴蝶结
  { skin: '#d8a070', hair: '#2a1a0a', style: 'curly', acc: null, shirt: '#3fae5a' },          // 卷发
  { skin: '#ffe0c8', hair: '#c8a050', style: 'short', acc: 'cap', shirt: '#e84a3a' },         // 鸭舌帽
  { skin: '#ffd9b8', hair: '#5a5a5a', style: 'long', acc: 'flower', shirt: '#6ac8d8' },      // 长发 + 花
  { skin: '#e8c090', hair: '#e8e8e8', style: 'short', acc: 'beard', shirt: '#9a6a3a' },       // 白胡子老爷爷
];
AI_LOOK.forEach((L, i) => reg(`face.ai.${i}`, { size: 48, w: 56, h: 56 }, (c, x, y, s) => {
  const k = s / 48;
  circle(c, x, y, 23 * k); fs(c, '#ffd8a8', '#a8602a', 1.5 * k);
  c.save(); circle(c, x, y, 22 * k); c.clip();
  ell(c, x, y + 26 * k, 18 * k, 12 * k); fs(c, L.shirt, OL, 1.4 * k);
  if (L.acc === 'apron') { rr(c, x - 6 * k, y + 16 * k, 12 * k, 10 * k, 2 * k); fs(c, '#fff', OL, 0.8 * k); }
  // 后面的头发
  if (L.style === 'long') { rr(c, x - 14 * k, y - 8 * k, 28 * k, 24 * k, 8 * k); fs(c, L.hair, OL, 1.2 * k); }
  if (L.style === 'pigtails') { circle(c, x - 15 * k, y + 4 * k, 5 * k); fs(c, L.hair, OL, 1.1 * k); circle(c, x + 15 * k, y + 4 * k, 5 * k); fs(c, L.hair, OL, 1.1 * k); }
  circle(c, x, y + 2 * k, 13 * k); fs(c, L.skin, OL, 1.5 * k);
  // 前面的头发
  if (L.style === 'bun') { circle(c, x, y - 15 * k, 6 * k); fs(c, L.hair, OL, 1.1 * k); c.beginPath(); c.arc(x, y + 1 * k, 13 * k, Math.PI * 1.05, -0.05); c.quadraticCurveTo(x, y - 5 * k, x - 12.5 * k, y - 2 * k); fs(c, L.hair, OL, 1.1 * k); }
  else if (L.style === 'short' || L.style === 'long' || L.style === 'pigtails') { c.beginPath(); c.arc(x, y + 1 * k, 13.5 * k, Math.PI * 1.02, -0.02); c.lineTo(x + 10 * k, y - 4 * k); c.quadraticCurveTo(x, y - 7 * k, x - 10 * k, y - 4 * k); c.closePath(); fs(c, L.hair, OL, 1.1 * k); }
  else if (L.style === 'curly') { for (let j = 0; j < 7; j++) { const a = Math.PI * (1.05 + j * 0.15); circle(c, x + Math.cos(a) * 12 * k, y + 1 * k + Math.sin(a) * 12 * k, 4.5 * k); fs(c, L.hair, OL, 0.9 * k); } }
  else if (L.style === 'bald') { circle(c, x - 12 * k, y - 1 * k, 3.5 * k); fs(c, L.hair, OL, 0.9 * k); circle(c, x + 12 * k, y - 1 * k, 3.5 * k); fs(c, L.hair, OL, 0.9 * k); }
  // 脸
  circle(c, x - 4.5 * k, y + 2 * k, 1.7 * k); fs(c, OL); circle(c, x + 4.5 * k, y + 2 * k, 1.7 * k); fs(c, OL);
  ell(c, x - 8 * k, y + 6.5 * k, 2.6 * k, 1.6 * k); fs(c, 'rgba(255,110,110,.5)'); ell(c, x + 8 * k, y + 6.5 * k, 2.6 * k, 1.6 * k); fs(c, 'rgba(255,110,110,.5)');
  if (L.acc === 'beard') { c.beginPath(); c.moveTo(x - 8 * k, y + 5 * k); c.quadraticCurveTo(x, y + 20 * k, x + 8 * k, y + 5 * k); c.quadraticCurveTo(x, y + 9 * k, x - 8 * k, y + 5 * k); fs(c, '#f4f4f4', OL, 1 * k); }
  else { c.beginPath(); c.arc(x, y + 7 * k, 3 * k, 0.2, Math.PI - 0.2); c.strokeStyle = OL; c.lineWidth = 1.3 * k; c.stroke(); }
  // 配饰
  if (L.acc === 'glasses') { c.strokeStyle = OL; c.lineWidth = 1.2 * k; circle(c, x - 4.5 * k, y + 2 * k, 3.6 * k); c.stroke(); circle(c, x + 4.5 * k, y + 2 * k, 3.6 * k); c.stroke(); c.beginPath(); c.moveTo(x - 1 * k, y + 2 * k); c.lineTo(x + 1 * k, y + 2 * k); c.stroke(); }
  if (L.acc === 'bow') { c.beginPath(); c.moveTo(x + 8 * k, y - 10 * k); c.lineTo(x + 15 * k, y - 15 * k); c.lineTo(x + 15 * k, y - 5 * k); c.closePath(); c.moveTo(x + 8 * k, y - 10 * k); c.lineTo(x + 1 * k, y - 15 * k); c.lineTo(x + 1 * k, y - 5 * k); c.closePath(); fs(c, '#ff4a7a', OL, 1 * k); circle(c, x + 8 * k, y - 10 * k, 2 * k); fs(c, '#ff8aa8', OL, 0.8 * k); }
  if (L.acc === 'towel') { rr(c, x - 14 * k, y - 11 * k, 28 * k, 7 * k, 3 * k); fs(c, '#fff', OL, 1.1 * k); c.fillStyle = '#4a8ae0'; c.fillRect(x - 13 * k, y - 8.5 * k, 26 * k, 1.6 * k); }
  if (L.acc === 'cap') { c.beginPath(); c.arc(x, y - 4 * k, 13 * k, Math.PI, 0); fs(c, '#e84a3a', OL, 1.2 * k); ell(c, x + 10 * k, y - 4 * k, 9 * k, 2.6 * k); fs(c, '#c8302a', OL, 1 * k); }
  if (L.acc === 'flower') { for (let j = 0; j < 5; j++) { const a = j * 1.256; circle(c, x - 10 * k + Math.cos(a) * 3 * k, y - 8 * k + Math.sin(a) * 3 * k, 2.4 * k); fs(c, '#fff', OL, 0.6 * k); } circle(c, x - 10 * k, y - 8 * k, 1.8 * k); fs(c, '#ffd21a'); }
  c.restore();
}));
