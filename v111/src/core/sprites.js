// 素材表 + 预渲染（1-05）：画面层（src/art/，开发2）把每个素材 id 登记进来，加载页一次画到离屏画布，玩的时候只贴图。
// 登记：registerArt(id, { w, h, ax, ay, draw(ctx, w, h) })
//   w, h   素材大小（CSS 像素）；ax, ay 锚点（贴图时 (x, y) 对准的点，默认底边中点 w/2, h）
//   draw   在 (0,0)～(w,h) 里画；会按像素比放大画，界面上清楚
//   要动的东西（走路 2 帧、冒烟）登记成几个 id（例 'npc.a.walk0' 'npc.a.walk1'），或者不登记、每帧现画（少用）
// 用：drawSprite(ctx, id, x, y, scale)；没预渲染好（node 测试 / 漏登记）时直接现画，不报错。
const table = new Map();
const cache = new Map();
let dprUsed = 1;
let makeCanvas = (w, h) => {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return null;
};
export const _setCanvasMaker = (f) => { makeCanvas = f; };

export function registerArt(id, a) {
  if (!a || typeof a.draw !== 'function' || !(a.w > 0) || !(a.h > 0)) throw new Error(`素材 ${id} 要有 w、h、draw`);
  table.set(id, { ax: a.w / 2, ay: a.h, ...a });
  cache.delete(id);
}
export const hasArt = (id) => table.has(id);
export const artIds = () => [...table.keys()];
export const artInfo = (id) => table.get(id) || null;

/** 加载页：全部画到离屏画布。onProgress(done, total)；每 20 个让一下，进度条能动 */
export async function prerenderAll(dpr = 1, onProgress = () => {}) {
  dprUsed = Math.min(2, dpr || 1);
  const ids = artIds(); let i = 0, bad = [];
  for (const id of ids) {
    try { renderOne(id); } catch (e) { bad.push(id); console.warn('[素材] 画不出来', id, e); }
    if (++i % 20 === 0) { onProgress(i, ids.length); await new Promise((r) => setTimeout(r, 0)); }
  }
  onProgress(ids.length, ids.length);
  return { n: ids.length, bad };
}
function renderOne(id) {
  const a = table.get(id);
  const c = makeCanvas(Math.ceil(a.w * dprUsed), Math.ceil(a.h * dprUsed));
  if (!c) return null;
  const g = c.getContext('2d');
  g.setTransform(dprUsed, 0, 0, dprUsed, 0, 0);
  a.draw(g, a.w, a.h);
  cache.set(id, c);
  return c;
}
/** 贴一个素材：锚点对准 (x, y)。返回是否画了 */
export function drawSprite(ctx, id, x, y, scale = 1) {
  const a = table.get(id); if (!a) return false;
  const c = cache.get(id);
  const w = a.w * scale, h = a.h * scale, l = x - a.ax * scale, t = y - a.ay * scale;
  if (c) { ctx.drawImage(c, l, t, w, h); return true; }
  ctx.save(); ctx.translate(l, t); ctx.scale(scale, scale); a.draw(ctx, a.w, a.h); ctx.restore(); // 没预渲染：现画
  return true;
}
export const prerendered = () => cache.size;
export function _resetArt() { table.clear(); cache.clear(); }
