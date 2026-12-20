// 静态图换出图（开发2，13-06）：assets/img/<编号>.webp 是按文件夹拼好的图集，meta.json 记每个素材 id 在哪张、哪块（tools/static_build.py 切的）。
// 图一张张下好后，把同名素材在 core/sprites.js 里重新登记成「贴这块图」，盖掉代码画；画的大小、锚点照原来代码画的格子摆，
// 所以调用的地方（drawArt(ctx, id, x, y, size)）一行都不用改。没图的、还没下好的照旧用代码画。
import { registerArt, artInfo } from '../core/sprites.js';
import { requestDraw } from '../core/scenes.js';

// 出图 id → 代码画里的 id（一张图顶几个 id）
import { NEW_ICON_ALIAS } from './newicons.js';
const ALIAS = { ...NEW_ICON_ALIAS, 'animal.chicken': ['animal.chicken.0', 'animal.chicken.1'], 'animal.cow': ['animal.cow.0', 'animal.cow.1'], 'animal.pig': ['animal.pig.0', 'animal.pig.1'], 'animal.sheep': ['animal.sheep.0', 'animal.sheep.1'] };
// 不换的：出图跟代码画画的不是一个东西（plot.need 出图是「干地 + 水滴」整块，代码里是地上冒的水滴泡泡；fx.hand / fx.pin 锚点对不上）
const SKIP = new Set(['plot.need', 'fx.hand', 'fx.pin']);
// 底下对齐的：图的底边放在锚点往下（格子底 − 锚点）× k 的地方
const BOTTOM = [['crop.', 0.3], ['tree.', 0.45], ['bld.', 0.85], ['mon.', 0.3], ['wboss.', 0.3], ['guard.', 0.3], ['animal.', 0.3], ['map.flag', 0], ['map.', 0.7], ['fx.warfire', 0]];
const replaced = new Set();
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
let started = false;

/** 一块图在代码画格子里怎么摆：返回 { x, y, w, h }（格子坐标） */
export function placeIn(id, a, iw, ih) {
  const centerKind = Math.abs(a.ax - a.w / 2) < 2 && Math.abs(a.ay - a.h / 2) < 2;
  if (centerKind) { const side = Math.min(a.w, a.h) * 0.96, k = Math.min(side / iw, side / ih); return { x: a.ax - (iw * k) / 2, y: a.ay - (ih * k) / 2, w: iw * k, h: ih * k }; }
  if (id === 'plot' || id === 'plot.wet') { const k = (a.size * 1.12) / iw; return { x: a.ax - (iw * k) / 2, y: a.ay - ih * k * 0.4, w: iw * k, h: ih * k }; }
  if (id === 'plot.expand') { const k = (a.size * 1.08) / iw; return { x: a.ax - (iw * k) / 2, y: a.ay - ih * k * 0.7, w: iw * k, h: ih * k }; }
  const bk = (BOTTOM.find(([p]) => id.startsWith(p)) || [null, 0.4])[1];
  const k = Math.min((a.w * 0.98) / iw, (a.h * 0.98) / ih), w = iw * k, h = ih * k, bottom = a.ay + (a.h - a.ay) * bk;
  if (id.startsWith('map.flag')) return { x: a.ax - w * 0.12, y: bottom - h, w, h }; // 旗杆在图左边
  return { x: a.ax - w / 2, y: bottom - h, w, h };
}
function apply(meta, sheet, img) {
  for (const [id, m] of Object.entries(meta)) {
    if (m.s !== sheet || SKIP.has(id)) continue;
    for (const tid of ALIAS[id] || [id]) {
      const a = artInfo(tid); if (!a || a.fromImg) continue;
      const r = placeIn(tid, a, m.w, m.h);
      const frame = tid === 'avatar.farmer'; // 顶栏头像：出图只有人，补一个圆角框（原来代码画带框）
      registerArt(tid, { ...a, fromImg: true, codeDraw: a.draw, draw: (g) => {
        if (frame) { const p = 3; g.save(); rrect(g, p, p, a.w - p * 2, a.h - p * 2, 12); g.fillStyle = '#5ab4ff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1b2a6b'; g.stroke(); g.clip(); g.drawImage(img, m.x, m.y, m.w, m.h, r.x, r.y + 4, r.w, r.h); g.restore(); return; }
        g.drawImage(img, m.x, m.y, m.w, m.h, r.x, r.y, r.w, r.h);
      } });
      replaced.add(tid);
    }
  }
  requestDraw();
}
/** 下全部图集（进游戏后在后台下，一张好了就换一批） */
export function loadImgArt(base = 'assets/img/') {
  if (started || typeof window === 'undefined' || typeof Image === 'undefined' || typeof fetch !== 'function') return;
  started = true;
  fetch(base + 'meta.json').then((r) => (r.ok ? r.json() : null)).then((meta) => {
    if (!meta) return;
    for (const sheet of new Set(Object.values(meta).map((m) => m.s))) { const img = new Image(); img.onload = () => apply(meta, sheet, img); img.src = `${base}${sheet}.webp`; }
  }).catch(() => {});
}
export const imgReplaced = () => replaced.size;
/** 测试用：拿一个假的图（node 里没 Image）走一遍登记 */
export function _applyForTest(meta, sheet, img) { apply(meta, sheet, img); }
