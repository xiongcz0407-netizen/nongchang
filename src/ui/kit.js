// 通用界面组件（开发2）：照设计02 第五节 1 / 规则第三节 6。别的界面只用这里的组件。
// 用法（立即模式：每次 draw 重新摆一遍，同时登记可点的区域）：
//   const ui = createUI();
//   draw(ctx, view, t) { ui.begin(); ui.button(ctx, { x, y, w, h, text: '前往', onTap: () => … }); … ui.fx(ctx, view); }
//   pointer(ev) { if (ui.pointer(ev)) return; …地图拖动… }   // 点到组件就返回 true
//   update() { return ui.busy(); }                           // 飘字 / 按下动画还在就继续画
import { drawArt } from '../art/index.js';
import { rr, circle, fs } from '../art/draw.js';
import { requestDraw } from '../core/scenes.js';
import { sfx, unlockAudio } from './sound.js';

export const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

// 配色（照疯狂水世界）
export const C = {
  frame: '#2c2766', frameHi: '#4a3fa3', frameDark: '#16133a',
  title: '#7a4fe0', titleHi: '#a37bff', titleDark: '#4d2aa6',
  inner: '#e6defa', card: '#f6f2ff', cardLine: '#cdbff2',
  ink: '#3a2a66', inkSoft: '#7d6fa8', red: '#e8413b', white: '#fff', outline: '#1d1540',
};
const BTN = {
  blue:   { top: '#6fd0ff', bot: '#1f8af0', edge: '#123a7a', shade: '#1468c4' },
  red:    { top: '#ff8a78', bot: '#e23a32', edge: '#6b1410', shade: '#b8241e' },
  yellow: { top: '#ffe77a', bot: '#f5b316', edge: '#6b4306', shade: '#c98a08' },
  green:  { top: '#9cf06a', bot: '#3fbf2e', edge: '#1d5a12', shade: '#2f9a22' },
  gray:   { top: '#d6d4de', bot: '#9b98aa', edge: '#4a4758', shade: '#7c798c' },
};

// ——— 文字 ———
/** 一段话按宽度折行（字号不缩）；标点不放行首。返回行数组 */
export function wrapText(ctx, str, w, size, weight = 'bold') {
  ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; const out = []; let cur = '';
  for (const ch of str) { if (ctx.measureText(cur + ch).width > w && cur) { out.push(cur); cur = ch; } else cur += ch; }
  if (cur) out.push(cur); ctx.restore();
  for (let i = 1; i < out.length; i++) while (/^[，。；：、！？」）]/.test(out[i])) { out[i - 1] += out[i][0]; out[i] = out[i].slice(1); }
  return out.filter(Boolean);
}
/** 白色粗字 + 深描边（默认），opt: { size, color, stroke, align, base, weight, maxW } */
export function text(ctx, s, x, y, o = {}) {
  const size = o.size || 16;
  ctx.save();
  ctx.font = `${o.weight || 'bold'} ${size}px ${FONT}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.base || 'middle';
  if (o.maxW) { const w = ctx.measureText(s).width; if (w > o.maxW) ctx.font = `${o.weight || 'bold'} ${Math.floor(size * o.maxW / w)}px ${FONT}`; }
  if (o.stroke !== null) {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.strokeStyle = o.stroke || C.outline; ctx.lineWidth = o.lw || Math.max(2, size * 0.2);
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = o.color || C.white;
  ctx.fillText(s, x, y);
  ctx.restore();
}
export function measure(ctx, s, size = 16, weight = 'bold') {
  ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; const w = ctx.measureText(s).width; ctx.restore(); return w;
}
/** 大数用「万、亿」 */
export function fmtNum(n) {
  n = Math.floor(n);
  if (Math.abs(n) >= 1e8) return trim(n / 1e8) + '亿';
  if (Math.abs(n) >= 1e4) return trim(n / 1e4) + '万';
  return String(n);
}
const trim = (v) => (v >= 100 ? Math.floor(v) : Math.floor(v * 100) / 100).toString();
/** 毫秒 → 「1时40分」「3分05秒」「12秒」 */
export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  if (h) return `${h}时${m}分`;
  if (m) return `${m}分${String(ss).padStart(2, '0')}秒`;
  return `${ss}秒`;
}

// ——— 纯画（不登记点击）———
export const icon = (ctx, id, x, y, size) => drawArt(ctx, id.includes('.') ? id : 'icon.' + id, x, y, size);

/** 地图变暗（面板打开时） */
export function dim(ctx, view, a = 0.45) { ctx.save(); ctx.fillStyle = `rgba(10,6,30,${a})`; ctx.fillRect(0, 0, view.w, view.h); ctx.restore(); }

/** 红点：红圆 + 白「!」 */
export function redDot(ctx, x, y, r = 9) {
  ctx.save();
  circle(ctx, x, y + 1, r); fs(ctx, 'rgba(0,0,0,.35)');
  circle(ctx, x, y, r);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r);
  g.addColorStop(0, '#ff8f80'); g.addColorStop(1, '#e0221b');
  fs(ctx, g, '#fff', Math.max(1.5, r * 0.22));
  text(ctx, '!', x, y + 0.5, { size: r * 1.45, stroke: null, weight: '900' });
  ctx.restore();
}

/** 进度条（经验条橙色）：v = 0～1 */
export function bar(ctx, { x, y, w, h, v, color = '#ff9f1c', back = 'rgba(20,12,50,.7)' }) {
  ctx.save();
  rr(ctx, x, y, w, h, h / 2); fs(ctx, back, C.outline, 1.5);
  const fw = Math.max(0, Math.min(1, v)) * (w - 4);
  if (fw > 0) {
    rr(ctx, x + 2, y + 2, Math.max(h - 4, fw), h - 4, (h - 4) / 2);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, lighten(color)); g.addColorStop(1, color);
    fs(ctx, g);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, x + 4, y + 3, Math.max(0, fw - 4), (h - 4) * 0.35, 2); ctx.fill();
  }
  ctx.restore();
}
function lighten(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.min(255, Math.round(v + (255 - v) * 0.45));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/** 浅色卡片（面板里一行一行） */
export function card(ctx, { x, y, w, h, color = C.card, line = C.cardLine }) {
  ctx.save();
  rr(ctx, x, y + 2, w, h, 10); fs(ctx, 'rgba(60,40,120,.18)');
  rr(ctx, x, y, w, h, 10); fs(ctx, color, line, 1.5);
  ctx.restore();
}

/** 数字胶囊：深色半透明圆角条，左边图标、右边数字。返回 { x, y, w, h } */
export function pill(ctx, { x, y, h = 26, icon: ic, text: s, w, color = '#fff', align = 'left' }) {
  const iz = h + 4;
  const tw = measure(ctx, s, h * 0.6);
  w = w || Math.ceil(tw + iz * 0.75 + 14);
  if (align === 'right') x -= w;
  ctx.save();
  rr(ctx, x + iz * 0.35, y, w - iz * 0.35, h, h / 2); fs(ctx, 'rgba(18,10,48,.62)', 'rgba(255,255,255,.18)', 1);
  if (ic) icon(ctx, ic, x + iz * 0.35, y + h / 2, iz);
  text(ctx, s, x + iz * 0.35 + (w - iz * 0.35) / 2 + iz * 0.2, y + h / 2 + 0.5, { size: h * 0.6, color, lw: 3 });
  ctx.restore();
  return { x, y, w, h };
}

/** 开关（只画）：{ x, y, w, h, on, label } */
export function drawToggle(ctx, { x, y, w, h, on, label, color = '#fff' }) {
  const sw = h * 1.7, sx = x + w - sw;
  if (label) text(ctx, label, sx - 6, y + h / 2 + 1, { size: Math.round(h * 0.56), align: 'right', color, lw: 3 });
  ctx.save();
  rr(ctx, sx, y, sw, h, h / 2); fs(ctx, on ? '#3fbf2e' : '#8a86a0', C.frameDark, 2);
  ctx.beginPath(); ctx.arc(on ? sx + sw - h / 2 : sx + h / 2, y + h / 2, h / 2 - 3, 0, Math.PI * 2); fs(ctx, '#fff');
  ctx.restore();
}

/** 面板外框（不登记点击；要 ✕ 用 ui.panel） */
export function drawPanel(ctx, { x, y, w, h, title, th = 44 }) {
  ctx.save();
  // 阴影 + 深蓝紫外框
  rr(ctx, x, y + 5, w, h, 18); fs(ctx, 'rgba(8,4,24,.45)');
  rr(ctx, x, y, w, h, 18);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, C.frameHi); g.addColorStop(0.12, C.frame); g.addColorStop(1, '#221e55');
  fs(ctx, g, C.frameDark, 3);
  // 紫色标题条
  const tx = x + 8, ty = y + 7, tw = w - 16;
  rr(ctx, tx, ty, tw, th, 12);
  const tg = ctx.createLinearGradient(0, ty, 0, ty + th);
  tg.addColorStop(0, C.titleHi); tg.addColorStop(0.5, C.title); tg.addColorStop(1, C.titleDark);
  fs(ctx, tg, C.frameDark, 2);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; rr(ctx, tx + 6, ty + 3, tw - 12, th * 0.32, 8); ctx.fill();
  if (title) text(ctx, title, x + w / 2, ty + th / 2 + 1, { size: 21, lw: 4, maxW: tw - 100 });
  // 浅紫内底
  const ix = x + 8, iy = ty + th + 6, iw = w - 16, ih = h - (iy - y) - 8;
  rr(ctx, ix, iy, iw, ih, 12);
  const ig = ctx.createLinearGradient(0, iy, 0, iy + ih);
  ig.addColorStop(0, '#efe9ff'); ig.addColorStop(1, C.inner);
  fs(ctx, ig, '#120e33', 2);
  ctx.restore();
  return { x: ix + 8, y: iy + 8, w: iw - 16, h: ih - 16, close: { x: x + w - 46, y: ty + th / 2 - 17, w: 34, h: 34 } };
}

function drawClose(ctx, r, pressed) {
  const x = r.x + r.w / 2, y = r.y + r.h / 2 + (pressed ? 1 : 0), s = r.w * 0.26;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.frameDark; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke();
  ctx.strokeStyle = pressed ? '#d8ccff' : '#fff'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.restore();
}

/** 胶囊按钮（纯画）：color = blue | red | yellow | green | gray */
export function drawButton(ctx, { x, y, w, h, text: s, color = 'blue', icon: ic, size, pressed, sub }) {
  const p = BTN[color] || BTN.blue, r = h / 2, dy = pressed ? 2 : 0;
  ctx.save();
  rr(ctx, x, y + 4, w, h, r); fs(ctx, p.edge);                 // 底下厚边
  rr(ctx, x, y + dy, w, h, r);
  const g = ctx.createLinearGradient(0, y + dy, 0, y + dy + h);
  g.addColorStop(0, p.top); g.addColorStop(1, pressed ? p.shade : p.bot);
  fs(ctx, g, p.edge, 2.5);
  ctx.fillStyle = 'rgba(255,255,255,.38)'; rr(ctx, x + r * 0.5, y + dy + 3, w - r, h * 0.3, h * 0.15); ctx.fill();
  const fsz = size || Math.min(22, h * 0.46);
  let cx = x + w / 2;
  if (ic) {
    const iz = h * 0.62, tw = s ? measure(ctx, s, fsz) : 0, gap = s ? 4 : 0;
    const left = cx - (iz + gap + tw) / 2;
    icon(ctx, ic, left + iz / 2, y + dy + h / 2, iz);
    cx = left + iz + gap + tw / 2;
  }
  if (s) text(ctx, s, cx, y + dy + h / 2 + (sub ? -fsz * 0.28 : 1), { size: fsz, stroke: p.edge, lw: Math.max(3, fsz * 0.22), maxW: w - 16 });
  if (sub) text(ctx, sub, x + w / 2, y + dy + h / 2 + fsz * 0.55, { size: fsz * 0.62, stroke: p.edge, lw: 3 });
  ctx.restore();
}

/** 左下红色大箭头返回键（纯画） */
export function drawBack(ctx, r, pressed) {
  const { x, y, w, h } = r, dy = pressed ? 2 : 0;
  ctx.save();
  rr(ctx, x, y + 4, w, h, 12); fs(ctx, BTN.red.edge);
  rr(ctx, x, y + dy, w, h, 12);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, BTN.red.top); g.addColorStop(1, pressed ? BTN.red.shade : BTN.red.bot);
  fs(ctx, g, BTN.red.edge, 2.5);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; rr(ctx, x + 6, y + dy + 4, w - 12, h * 0.25, 6); ctx.fill();
  // 大箭头 ←
  const cx = x + w / 2, cy = y + dy + h / 2, s = w * 0.32;
  ctx.beginPath();
  ctx.moveTo(cx - s, cy);
  ctx.lineTo(cx - s * 0.05, cy - s * 0.85);
  ctx.lineTo(cx - s * 0.05, cy - s * 0.38);
  ctx.lineTo(cx + s, cy - s * 0.38);
  ctx.lineTo(cx + s, cy + s * 0.38);
  ctx.lineTo(cx - s * 0.05, cy + s * 0.38);
  ctx.lineTo(cx - s * 0.05, cy + s * 0.85);
  ctx.closePath();
  fs(ctx, '#fff', BTN.red.edge, 3);
  ctx.restore();
}
export function backRect(view) { const s = 58; return { x: 12, y: view.h - view.safe.bottom - s - 10, w: s, h: s }; }

/** 物品格（纯画）：绿底 + 中间素材 + 右下数量；sel = 发光虚线框；gray = 不够 / 不能选 */
export function drawSlot(ctx, { x, y, size, art, n, sel, gray, dot, t = 0, label }) {
  ctx.save();
  rr(ctx, x, y + 3, size, size, 10); fs(ctx, 'rgba(30,60,20,.35)');
  rr(ctx, x, y, size, size, 10);
  const g = ctx.createLinearGradient(0, y, 0, y + size);
  if (gray) { g.addColorStop(0, '#c9c6d3'); g.addColorStop(1, '#9a97a8'); }
  else { g.addColorStop(0, '#9be05a'); g.addColorStop(1, '#4ea82c'); }
  fs(ctx, g, gray ? '#5d5a6b' : '#25601a', 2);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, x + 4, y + 3, size - 8, size * 0.22, 6); ctx.fill();
  if (art) {
    if (gray) ctx.globalAlpha = 0.55;
    drawArt(ctx, art, x + size / 2, y + size * 0.47, size * 0.7);
    ctx.globalAlpha = 1;
  }
  if (label) text(ctx, label, x + size / 2, y + size - 9, { size: Math.max(10, size * 0.17), lw: 3 });
  if (n !== undefined && n !== null) text(ctx, typeof n === 'number' ? fmtNum(n) : n, x + size - 5, y + size - 9, { size: Math.max(11, size * 0.22), align: 'right', lw: 3 });
  if (sel) {
    ctx.save();
    ctx.shadowColor = '#fff59a'; ctx.shadowBlur = 12;
    rr(ctx, x - 3, y - 3, size + 6, size + 6, 12);
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -(t / 60) % 12;
    ctx.strokeStyle = '#fff36b'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.restore();
  }
  if (dot) redDot(ctx, x + size - 3, y + 3, 8);
  ctx.restore();
}

/** 页签（纯画）：items = [{ text, icon?, dot?, lock? }] */
export function drawTabs(ctx, { x, y, w, h, items, sel = 0, pressed = -1 }) {
  const gap = 6, tw = (w - gap * (items.length - 1)) / items.length;
  const rects = [];
  ctx.save();
  items.forEach((it, i) => {
    const tx = x + i * (tw + gap), on = i === sel, dy = pressed === i ? 1 : 0;
    rr(ctx, tx, y + 3, tw, h, 10); fs(ctx, 'rgba(30,20,70,.35)');
    rr(ctx, tx, y + dy, tw, h, 10);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (on) { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e4dcff'); } else { g.addColorStop(0, '#9e9ab4'); g.addColorStop(1, '#77738e'); }
    fs(ctx, g, on ? C.title : '#4a4660', on ? 2.5 : 1.5);
    const col = on ? C.ink : '#f3f1fa', st = on ? null : '#3d3954';
    let cx = tx + tw / 2, cy = y + dy + h / 2;
    if (it.lock) {
      icon(ctx, 'lock', cx, cy - (it.lockText ? 6 : 0), h * 0.42);
      if (it.lockText) text(ctx, it.lockText, cx, cy + h * 0.3, { size: 11, lw: 2.5 });
    } else if (it.icon && it.text) {
      icon(ctx, it.icon, cx, cy - h * 0.14, h * 0.48);
      text(ctx, it.text, cx, cy + h * 0.28, { size: Math.min(13, h * 0.26), color: col, stroke: st, lw: 2.5, maxW: tw - 4 });
    } else if (it.icon) icon(ctx, it.icon, cx, cy, h * 0.62);
    else text(ctx, it.text, cx, cy + 1, { size: Math.min(16, h * 0.42), color: col, stroke: st, lw: 3, maxW: tw - 6 });
    if (it.dot) redDot(ctx, tx + tw - 4, y + 2, 7);
    rects.push({ x: tx, y, w: tw, h });
  });
  ctx.restore();
  return rects;
}

/** 底栏（纯画）：深紫条 + 一排大图标页签。items = [{ text, icon, lock, lockText, dot }]，返回每格的框 */
export const NAV_H = 66;
export function navRect(view) { const h = NAV_H + view.safe.bottom; return { x: 0, y: view.h - h, w: view.w, h }; }
export function drawNav(ctx, view, { items, sel = 0, pressed = -1 }) {
  const r = navRect(view), n = items.length, cw = view.w / n, rects = [];
  ctx.save();
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, '#4a3fa3'); g.addColorStop(0.08, C.frame); g.addColorStop(1, '#1d1945');
  ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(r.x, r.y, r.w, 2);
  items.forEach((it, i) => {
    const x = i * cw, on = i === sel, dy = pressed === i ? 2 : 0, cy = r.y + 6 + dy;
    if (on) { rr(ctx, x + 4, r.y + 4, cw - 8, NAV_H - 8, 12); const gg = ctx.createLinearGradient(0, r.y, 0, r.y + NAV_H); gg.addColorStop(0, '#a37bff'); gg.addColorStop(1, '#6a3fd0'); fs(ctx, gg, '#e8dcff', 2); }
    if (it.lock) ctx.globalAlpha = 0.55;
    icon(ctx, it.icon, x + cw / 2, cy + 20, on ? 40 : 34);
    ctx.globalAlpha = 1;
    if (it.lock) { icon(ctx, 'lock', x + cw / 2 + 12, cy + 28, 20); text(ctx, it.lockText || '', x + cw / 2, cy + 48, { size: 12, color: '#d8d0f0', lw: 3 }); }
    else text(ctx, it.text, x + cw / 2, cy + 48, { size: 14, lw: 3, color: on ? '#fff' : '#e8e2ff' });
    if (it.dot) redDot(ctx, x + cw / 2 + 18, cy + 4, 8);
    rects.push({ x, y: r.y, w: cw, h: NAV_H });
  });
  ctx.restore();
  return rects;
}

// ——— 飘字 / toast（全局，哪个界面都能调）———
const fxList = [];
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** 屏幕中上方一条提示，红色 = 出错（「仓库满了」） */
export function toast(s, o = {}) { if (o.color === 'red') sfx('error'); fxList.push({ kind: 'toast', s, at: nowMs(), dur: o.dur || 1600, color: o.color || '', icon: o.icon }); poke(); }
/** 从 (x,y) 往上飘的字（「+15」金币 / 经验），to = {x,y} 时飞向目标 */
export function flyText(s, x, y, o = {}) { fxList.push({ kind: 'fly', s, x, y, to: o.to, at: nowMs() + (o.delay || 0), dur: o.dur || 900, color: o.color || '#fff', icon: o.icon, size: o.size || 18 }); poke(); }
export const fxBusy = () => fxList.length > 0;
let poke = () => requestDraw();
export function drawFx(ctx, view) {
  const t = nowMs();
  for (let i = fxList.length - 1; i >= 0; i--) if (t - fxList[i].at > fxList[i].dur) fxList.splice(i, 1);
  let ty = view.safe.top + 110;
  ctx.save();
  for (const f of fxList) {
    const k = (t - f.at) / f.dur;
    if (k < 0) continue;
    if (f.kind === 'toast') {
      const a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
      ctx.globalAlpha = a;
      const s = f.s, w = Math.min(view.w - 40, measure(ctx, s, 17) + (f.icon ? 70 : 44)), h = 40, x = (view.w - w) / 2, y = ty - (1 - Math.min(1, k / 0.1)) * 10;
      rr(ctx, x, y, w, h, 20); fs(ctx, f.color === 'red' ? 'rgba(170,20,30,.88)' : 'rgba(18,10,48,.85)', 'rgba(255,255,255,.35)', 1.5);
      if (f.icon) icon(ctx, f.icon, x + 24, y + h / 2, 26);
      text(ctx, s, x + w / 2 + (f.icon ? 12 : 0), y + h / 2 + 1, { size: 17, lw: 3 });
      ty += 48;
    } else {
      const e = 1 - (1 - k) * (1 - k);
      let x = f.x, y = f.y - e * 46;
      if (f.to) { x = f.x + (f.to.x - f.x) * e; y = f.y + (f.to.y - f.y) * e - Math.sin(e * Math.PI) * 40; }
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      const sc = k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : 1.1 - Math.min(0.1, (k - 0.15));
      const sz = f.size * sc;
      if (f.icon) {
        const tw = measure(ctx, f.s, sz);
        icon(ctx, f.icon, x - tw / 2 - sz * 0.45, y, sz * 1.1);
        text(ctx, f.s, x + sz * 0.15, y, { size: sz, color: f.color, lw: 4 });
      } else text(ctx, f.s, x, y, { size: sz, color: f.color, lw: 4 });
    }
  }
  ctx.restore();
}

// ——— 数字滚着涨（设计05 第二节 3：金币、经验不是一下跳）———
const rolls = new Map();
/** 顶栏等处显示的数字：目标变了就在 dur 毫秒里滚过去；返回现在该显示的值 */
export function rollNum(key, target, dur = 400) {
  const t = nowMs(); let r = rolls.get(key);
  if (!r) { r = { from: target, to: target, at: t }; rolls.set(key, r); }
  if (r.to !== target) { const cur = r.from + (r.to - r.from) * Math.min(1, (t - r.at) / dur); r.from = cur; r.to = target; r.at = t; }
  const k = Math.min(1, (t - r.at) / dur), e = 1 - (1 - k) ** 3;
  return Math.round(r.from + (r.to - r.from) * e);
}
export const rollBusy = (dur = 400) => { const t = nowMs(); for (const r of rolls.values()) if (r.from !== r.to && t - r.at < dur) return true; return false; };

// ——— 带点击的界面对象 ———
let _lastUi = null;
/** 这一帧最后开画的那个界面（新手引导用） */
export const lastUi = () => _lastUi;
export function createUI(opt = {}) {
  const redraw = opt.redraw || (() => requestDraw());
  let hits = [];           // { id, x, y, w, h, onTap, block }
  let navTop = null, navPrev = null; // 14-02：底栏顶（这一帧 / 上一帧）
  let press = null;        // { id, x, y, at }
  let lastPressAt = 0;
  const rel = new Map();   // 松手回弹：id → 时间
  /** 按下缩小、松手回弹：返回缩放 */
  const scaleOf = (id) => { if (isP(id)) return 0.93; const r = rel.get(id); if (r === undefined) return 1; const k = (nowMs() - r) / 240; if (k >= 1) { rel.delete(id); return 1; } return 1 + Math.sin(k * Math.PI) * 0.09 * (1 - k); };
  const around = (ctx, r, sc, fn) => { if (sc === 1) return fn(); ctx.save(); const cx = r.x + r.w / 2, cy = r.y + r.h / 2; ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy); fn(); ctx.restore(); };
  const reg = (id, r, onTap, extra) => { hits.push({ id, ...r, onTap, ...extra }); return r; };
  const isP = (id) => press && press.id === id && press.inside;
  let auto = 0;
  const aid = (o, k) => o.id || `${k}#${auto++}`;

  const ui = {
    /** 每次 draw 开头调 */
    begin() { hits = []; auto = 0; _lastUi = ui; navPrev = navTop; navTop = null; }, // 13-15：引导层找「这一帧画的那个界面」的点击区
    /** 登记一块可点区域（自己画的东西用） */
    hit(id, r, onTap) { return reg(id, r, onTap); },
    /** 挡住下面的点击（弹窗用）；onTap = 点空白处 */
    block(r, onTap) { return reg('_block#' + hits.length, r, onTap, { block: true }); },
    pressed: (id) => isP(id),

    button(ctx, o) {
      const id = aid(o, 'btn');
      around(ctx, o, scaleOf(id), () => drawButton(ctx, { ...o, pressed: isP(id) }));
      return reg(id, o, o.disabled ? null : o.onTap);
    },
    /** 开关：左边字、右边绿 / 灰小拨片 */
    toggle(ctx, o) {
      const id = aid(o, 'tog');
      around(ctx, o, scaleOf(id), () => drawToggle(ctx, o));
      return reg(id, o, o.onTap);
    },
    /** 返回键的位置：这个界面有底栏（这一帧或上一帧画过）就放在底栏上面 */
    backRect(view) { const r = backRect(view), nt = navTop ?? navPrev; return nt != null && r.y + r.h > nt - 4 ? { ...r, y: nt - r.h - 8 } : r; },
    back(ctx, view, onTap) {
      const r = ui.backRect(view), id = '_back';
      around(ctx, r, scaleOf(id), () => drawBack(ctx, r, isP(id)));
      return reg(id, r, onTap);
    },
    /** 面板 + 右上 ✕；返回内容区 { x, y, w, h } */
    panel(ctx, o) {
      const inner = drawPanel(ctx, o);
      reg('_panel#' + hits.length, o, null, { block: true });
      if (o.onClose) { const id = '_close'; drawClose(ctx, inner.close, isP(id)); reg(id, inner.close, o.onClose); }
      return inner;
    },
    slot(ctx, o) {
      const id = aid(o, 'slot');
      around(ctx, { x: o.x, y: o.y, w: o.size, h: o.size }, scaleOf(id), () => drawSlot(ctx, o));
      return reg(id, { x: o.x, y: o.y, w: o.size, h: o.size }, o.onTap);
    },
    tabs(ctx, o) {
      const base = aid(o, 'tabs');
      const pi = o.items.findIndex((_, i) => isP(`${base}:${i}`));
      const rects = drawTabs(ctx, { ...o, pressed: pi });
      rects.forEach((r, i) => reg(`${base}:${i}`, r, o.items[i].lock || !o.onTap ? null : () => o.onTap(i)));
      return rects;
    },
    /** 底栏：onTap(i)；锁住的点了调 onLocked(i)（可不给） */
    nav(ctx, view, o) {
      const base = o.id || '_nav';
      const pi = o.items.findIndex((_, i) => isP(`${base}:${i}`));
      const rects = drawNav(ctx, view, { ...o, pressed: pi }); navTop = navRect(view).y; // 14-02：记下底栏在哪，返回键放它上面
      reg(base + ':bg', navRect(view), null, { block: true });
      rects.forEach((r, i) => reg(`${base}:${i}`, r, o.items[i].lock ? (o.onLocked ? () => o.onLocked(i) : null) : () => o.onTap && o.onTap(i)));
      return navRect(view);
    },
    /** 确认框：盖全屏，title / text / ok / cancel / okColor */
    confirm(ctx, view, o) {
      dim(ctx, view, 0.5);
      ui.block({ x: 0, y: 0, w: view.w, h: view.h }, o.onCancel);
      const w = Math.min(330, view.w - 40), h = o.h || 220, x = (view.w - w) / 2, y = (view.h - h) / 2 - 20;
      const inner = ui.panel(ctx, { x, y, w, h, title: o.title || '提示', onClose: o.onCancel });
      const lines = String(o.text || '').split('\n');
      const lh = 26, ty = inner.y + (inner.h - 56 - lines.length * lh) / 2 + lh / 2;
      lines.forEach((l, i) => text(ctx, l, x + w / 2, ty + i * lh, { size: 18, color: C.ink, stroke: null, maxW: inner.w - 10 }));
      if (o.draw) o.draw(ctx, inner);
      const bw = (inner.w - 16) / 2, by = inner.y + inner.h - 46;
      if (o.cancel !== null) {
        ui.button(ctx, { id: '_cf_no', x: inner.x, y: by, w: bw, h: 44, text: o.cancel || '取消', color: 'yellow', onTap: o.onCancel });
        ui.button(ctx, { id: '_cf_ok', x: inner.x + bw + 16, y: by, w: bw, h: 44, text: o.ok || '确定', color: o.okColor || 'blue', icon: o.okIcon, onTap: o.onOk });
      } else ui.button(ctx, { id: '_cf_ok', x: inner.x + inner.w / 4, y: by, w: inner.w / 2, h: 44, text: o.ok || '好的', color: o.okColor || 'blue', onTap: o.onOk });
    },
    /** 飘字层，放在 draw 最后 */
    fx(ctx, view) { drawFx(ctx, view); },
    /** 还有动画（飘字 / 刚按下）就返回 true */
    busy() { return fxBusy() || rel.size > 0 || rollBusy() || nowMs() - lastPressAt < 150; },

    /** 场景 pointer(ev) 里先调；点到组件返回 true（地图就别拖了） */
    pointer(ev) {
      const top = (x, y) => { for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } return null; };
      if (ev.type === 'down') {
        unlockAudio(); // 浏览器规矩：第一次点屏幕后才能出声
        if (ev.pointers && ev.pointers.length > 1) { press = null; return false; }
        const h = top(ev.x, ev.y);
        if (!h) return false;
        press = { id: h.id, x: ev.x, y: ev.y, inside: !!h.onTap, h };
        if (h.onTap) { lastPressAt = nowMs(); redraw(); }
        return true;
      }
      if (!press) return false;
      if (ev.type === 'move') {
        const h = press.h, inside = ev.x >= h.x - 8 && ev.x <= h.x + h.w + 8 && ev.y >= h.y - 8 && ev.y <= h.y + h.h + 8;
        if (inside !== press.inside && h.onTap) { press.inside = inside; redraw(); }
        return true;
      }
      if (ev.type === 'up' || ev.type === 'cancel') {
        const p = press; press = null;
        if (p.h.onTap) { lastPressAt = nowMs(); rel.set(p.id, nowMs()); redraw(); }
        if (ev.type === 'up' && p.inside && p.h.onTap) { if (!p.h.quiet) sfx('tap'); p.h.onTap(ev); }
        return true;
      }
      return false;
    },
    /** 测试用 */
    _hits: () => hits,
  };
  return ui;
}

/** 测试 / 预览用：换掉重画函数（预览页没有主循环） */
export function _setPoke(fn) { poke = fn; }
