// 出图的动作帧（开发2，13-03）：assets/frames/<组>/<id>.webp 是一条横的帧带，meta.json 记每条的格子大小和锚点。
// tools/frames_build.py 从 美术/动作帧、美术/英雄会动 生成（缩小、裁边、脚底对齐）。
//   hw.<英雄> 走路 4 帧（朝右）   ha.<英雄> 出手 4 帧（第 2 帧出手）
//   ma.<小怪> 出手 4 帧（朝左）   bo.<BOSS> 6 帧（0↔1 待机、2→5 出招）；世界 BOSS 是 bo.wboss_<id>
//   sm.<summon_*|form_*> 召唤物 / 变身 4 帧（朝右）
//   fx.<特效> 4 帧（blend: lighter 的叠加画）   pj.<arrow|rock|orb|fire> 飞行物 1 张
// 没加载好的时候 drawFrame 返回 false，调用的地方退回代码画。
import { requestDraw } from '../core/scenes.js';
const BODY = { hw: 150, ha: 150, ma: 130, bo: 210, wb: 300, vl: 120 }; // 生成时身体（第 0 帧）缩到的高度，画的时候按这个换算
// 13-07：召唤物 / 变身每个生成高度不一样（tools/frames_build.py 的 SM_H）
const SM_BODY = { summon_goose: 110, summon_gosling: 72, summon_beehive: 110, summon_bee: 62, summon_straw_circle: 140, form_giant_frog: 185, form_poison_frog: 160, form_tin_iron: 165 };
let meta = null, metaP = null, base = 'assets/frames/';
const imgs = new Map();   // key → { img, ok }
const bgs = new Map();    // name → { img, ok }
const hasDom = () => typeof window !== 'undefined' && typeof Image !== 'undefined' && typeof fetch === 'function';

/** 读 meta.json（只读一次） */
export function loadFrameMeta(b = base) {
  if (metaP) return metaP;
  base = b;
  if (!hasDom()) return (metaP = Promise.resolve(null));
  metaP = fetch(base + 'meta.json').then((r) => (r.ok ? r.json() : null)).then((m) => { meta = m; return m; }).catch(() => null);
  return metaP;
}
export const frameMeta = (key) => (meta && meta[key]) || null;
const src = (key) => { const [g, ...rest] = key.split('.'); return `${base}${g}/${rest.join('.')}.webp`; };
/** 开始下载这些帧带（要用之前调；重复调没事） */
export function wantFrames(keys) {
  if (!hasDom()) return;
  loadFrameMeta().then(() => {
    for (const k of keys) {
      if (imgs.has(k) || !frameMeta(k)) continue;
      const img = new Image(), e = { img, ok: false };
      img.onload = () => { e.ok = true; requestDraw(); };
      img.src = src(k); imgs.set(k, e);
    }
  });
}
/** 全部帧带都下（进游戏后空闲时调，打仗不用等） */
export function wantAllFrames() { loadFrameMeta().then((m) => { if (m) wantFrames(Object.keys(m)); }); }
export const frameReady = (key) => { const e = imgs.get(key); return !!(e && e.ok); };
/** 身体高度 → 缩放：想让身体画成 h 像素高 */
export function bodyScale(key, h) {
  const g = key.split('.')[0], k = g === 'bo' && key.startsWith('bo.wboss_') ? 'wb' : g;
  if (g === 'sm') return h / (SM_BODY[key.slice(3)] || 130);
  return h / (BODY[k] || 150);
}
/**
 * 画第 i 帧，锚点（角色 = 脚底中点，特效 = 中心）对准 (x, y)。scale = 帧带像素 → 屏幕的倍数。
 * opt: { flip（左右翻）, alpha, blend（'lighter'）, sy（纵向再乘，呼吸用）, rot（弧度，绕锚点） }
 */
export function drawFrame(ctx, key, i, x, y, scale, opt = {}) {
  const m = frameMeta(key), e = imgs.get(key);
  if (!m || !e || !e.ok) return false;
  const f = ((i % m.n) + m.n) % m.n;
  ctx.save();
  ctx.translate(x, y);
  if (opt.rot) ctx.rotate(opt.rot);
  ctx.scale(opt.flip ? -scale : scale, scale * (opt.sy || 1));
  if (opt.alpha != null) ctx.globalAlpha *= opt.alpha;
  if (opt.blend || m.blend) ctx.globalCompositeOperation = opt.blend || m.blend;
  ctx.drawImage(e.img, f * m.cw, 0, m.cw, m.ch, -m.ax, -m.ay, m.cw, m.ch);
  ctx.restore();
  return true;
}

/** 战斗背景（assets/bg/battle_<1～5|wboss|siege>.webp）：盖满画面（按宽铺、居中），没好返回 false */
export function drawBg(ctx, name, view) {
  const img = bgImage(name); if (!img) return false;
  const iw = img.width, ih = img.height, k = Math.max(view.w / iw, view.h / ih), w = iw * k, h = ih * k;
  ctx.drawImage(img, (view.w - w) / 2, (view.h - h) / 2, w, h);
  return true;
}
/** 背景盖满一个矩形（裁掉多的），没好返回 false */
export function drawBgIn(ctx, name, r, align = 0.5) {
  const img = bgImage(name); if (!img) return false;
  const iw = img.width, ih = img.height, k = Math.max(r.w / iw, r.h / ih), w = iw * k, h = ih * k;
  ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.drawImage(img, r.x + (r.w - w) / 2, r.y + (r.h - h) * align, w, h); ctx.restore();
  return true;
}
/** 背景图（没开始下就开始下）；好了返回图，没好返回 null */
export function bgImage(name) {
  if (!hasDom()) return null;
  let e = bgs.get(name);
  if (!e) { const img = new Image(); e = { img, ok: false }; img.onload = () => { e.ok = true; requestDraw(); }; img.src = `assets/bg/${name}.webp`; bgs.set(name, e); }
  return e.ok ? e.img : null;
}
/** 测试用：假装某些帧带已经加载好（node 里没有 Image） */
export function _fakeFrames(m) { meta = m; metaP = Promise.resolve(m); for (const k of Object.keys(m)) imgs.set(k, { img: { width: 1, height: 1 }, ok: true }); }
