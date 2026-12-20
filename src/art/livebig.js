// 英雄大图会动（开发2，13-02；做法照 美术/英雄会动/试点脚本.py）。
// 整张图不切开，按区域平滑扭动：① 呼吸：以脚底为基准纵向伸缩，从 fadeFromY 往下渐弱到 0；② 头：多边形区域羽化后绕 pivot 转 ±deg、跟着呼吸上下；
// ③ 武器（连着手）：绕 pivot 转 ±deg。Canvas 里用三角网格：图上铺 16×16 网格，每帧按上面规则算每个顶点位移，逐三角形 setTransform + clip + drawImage。
// 参数在 src/config/rig.json 的 big（原图坐标），按 assets/big/meta.json 的 ox / oy / s 换算成这张图的坐标；没参数的英雄只呼吸（整张纵向伸缩）。
// 只在显示大图的地方用（英雄详情、抽到新英雄、大招立绘）；列表卡片用 drawHeroBig(..., { live: false }) 画静态图。
import { requestDraw } from '../core/scenes.js';
import { drawArt } from './index.js';

const N = 16; // 网格 16 × 16
let meta = null, metaP = null, rig = null;
const imgs = new Map();
const meshes = new Map(); // id → 预先算好的顶点和权重
const hasDom = () => typeof window !== 'undefined' && typeof Image !== 'undefined' && typeof fetch === 'function';

export function loadBig() {
  if (metaP) return metaP;
  if (!hasDom()) return (metaP = Promise.resolve(null));
  metaP = Promise.all([
    fetch('assets/big/meta.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('src/config/rig.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([m, r]) => { meta = m; rig = (r && r.big) || {}; return m; });
  return metaP;
}
/** 测试用：直接给 meta / rig（node 里没有 fetch 图） */
export function _setBig(m, r) { meta = m; rig = r || {}; metaP = Promise.resolve(m); meshes.clear(); }
export const bigMeta = (id) => (meta && meta[id]) || null;
function img(id) {
  let e = imgs.get(id);
  if (!e && hasDom() && bigMeta(id)) { const im = new Image(); e = { img: im, ok: false }; im.onload = () => { e.ok = true; requestDraw(); }; im.src = `assets/big/${id}.webp`; imgs.set(id, e); }
  return e && e.ok ? e.img : null;
}
export function wantBig(ids) { loadBig().then(() => ids.forEach((id) => img(id))); }

// ——— 网格 ———
/** 点到多边形边的有向距离（里面为正） */
function sdPoly(x, y, P) {
  let d = Infinity, inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[j], [bx, by] = P[i];
    if ((by > y) !== (ay > y) && x < ((ax - bx) * (y - by)) / (ay - by) + bx) inside = !inside;
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2));
    d = Math.min(d, Math.hypot(x - (ax + t * ex), y - (ay + t * ey)));
  }
  return inside ? d : -d;
}
/** 羽化后的区域权重（≈ 高斯模糊过的遮罩：边上 0.5，宽约 2.5 × sig） */
const feather = (x, y, polys, sig) => Math.max(0, ...polys.map((P) => Math.max(0, Math.min(1, 0.5 + sdPoly(x, y, P) / (2.5 * sig)))));

/** 预先算网格：顶点在这张图里的坐标 + 头 / 武器权重 + 呼吸权重。参数都换算到这张图 */
export function buildMesh(id) {
  if (meshes.has(id)) return meshes.get(id);
  const m = bigMeta(id), R = rig && rig[id];
  if (!m || !R) { meshes.set(id, null); return null; }
  const tx = (p) => [(p[0] - m.ox) * m.s, (p[1] - m.oy) * m.s], sc = m.s;
  const br = R.breath || {}, foot = ((br.footY ?? m.oy + m.h / m.s) - m.oy) * sc, fFrom = ((br.fadeFromY ?? 0) - m.oy) * sc, fTo = ((br.fadeToY ?? 0) - m.oy) * sc;
  const head = R.head && { piv: tx(R.head.pivot), deg: R.head.deg, ph: R.head.phase || 0, polys: [R.head.poly.map(tx)], sig: (R.head.sig || 8) * sc };
  const weap = R.weapon && { piv: tx(R.weapon.pivot), deg: R.weapon.deg, ph: R.weapon.phase || 0, polys: R.weapon.polys.map((P) => P.map(tx)), sig: (R.weapon.sig || 8) * sc };
  const V = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N) * m.w, y = (j / N) * m.h;
    V.push({ x, y, bw: Math.max(0, Math.min(1, (fTo - y) / Math.max(1, fTo - fFrom))), hw: head ? feather(x, y, head.polys, head.sig) : 0, ww: weap ? feather(x, y, weap.polys, weap.sig) : 0 });
  }
  const mesh = { V, foot, amp: br.amp ?? 0.014, head, weap, period: R.period || 2.4, w: m.w, h: m.h };
  meshes.set(id, mesh);
  return mesh;
}
const rot = (x, y, p, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - p[0], dy = y - p[1]; return [p[0] + dx * c - dy * s - x, p[1] + dx * s + dy * c - y]; };
/** 第 t 秒每个顶点挪到哪（这张图的坐标） */
export function warp(mesh, t) {
  const w = (2 * Math.PI * t) / mesh.period, k = mesh.amp * (0.5 + 0.5 * Math.sin(w));
  const ah = mesh.head ? (mesh.head.deg * Math.PI / 180) * Math.sin(w + mesh.head.ph) : 0, aw = mesh.weap ? (mesh.weap.deg * Math.PI / 180) * Math.sin(w + mesh.weap.ph) : 0;
  return mesh.V.map((v) => {
    let dx = 0, dy = v.bw * (v.y - mesh.foot) * k;
    if (v.hw) { const [rx, ry] = rot(v.x, v.y, mesh.head.piv, ah); dx += v.hw * rx; dy += v.hw * (ry + (mesh.head.piv[1] - mesh.foot) * k); }
    if (v.ww) { const [rx, ry] = rot(v.x, v.y, mesh.weap.piv, aw); dx += v.ww * rx; dy += v.ww * ry; }
    return [v.x + dx, v.y + dy];
  });
}
/** 一个三角形：源三角 (s0,s1,s2) 贴到目标三角 (d0,d1,d2) */
function tri(ctx, im, s0, s1, s2, d0, d1, d2) {
  const den = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]); if (!den) return;
  const a = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / den;
  const b = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / den;
  const c = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / den;
  const d = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / den;
  const e = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / den;
  const f = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / den;
  // clip 三角往外扩一点点，接缝不漏底
  const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3, g = (p) => { const vx = p[0] - cx, vy = p[1] - cy, l = Math.hypot(vx, vy) || 1; return [p[0] + (vx / l) * 0.6, p[1] + (vy / l) * 0.6]; };
  const [p0, p1, p2] = [g(d0), g(d1), g(d2)];
  ctx.save(); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath(); ctx.clip();
  ctx.transform(a, b, c, d, e, f); ctx.drawImage(im, 0, 0); ctx.restore();
}
/**
 * 画英雄大图，脚底中点对准 (x, y)，整张高 h。opt：{ live（会动，默认 true）, t（秒）, alpha, flip }
 * 图没好就退回代码画的 hero.<id>.big。返回 true = 画的是出图。
 */
export function drawHeroBig(ctx, id, x, y, h, opt = {}) {
  loadBig();
  const m = bigMeta(id), im = m && img(id);
  if (!im) { drawArt(ctx, `hero.${id}.big`, x, y, h, opt.alpha != null ? { alpha: opt.alpha } : undefined); return false; }
  const k = h / m.h, t = opt.t ?? (typeof performance !== 'undefined' ? performance.now() / 1000 : 0), live = opt.live !== false;
  ctx.save(); ctx.translate(x, y); ctx.scale(opt.flip ? -k : k, k); ctx.translate(-m.ax, -m.ay);
  if (opt.alpha != null) ctx.globalAlpha *= opt.alpha;
  const mesh = live ? buildMesh(id) : null;
  if (mesh) {
    const P = warp(mesh, t), S = mesh.V;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      tri(ctx, im, [S[a].x, S[a].y], [S[b].x, S[b].y], [S[c].x, S[c].y], P[a], P[b], P[c]);
      tri(ctx, im, [S[b].x, S[b].y], [S[d].x, S[d].y], [S[c].x, S[c].y], P[b], P[d], P[c]);
    }
  } else if (live) { // 只呼吸：以脚底为基准整张纵向伸缩
    const s = 1 + 0.012 * (0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 2.4));
    ctx.translate(m.ax, m.ay); ctx.scale(1, s); ctx.translate(-m.ax, -m.ay); ctx.drawImage(im, 0, 0);
  } else ctx.drawImage(im, 0, 0);
  ctx.restore();
  return true;
}
/** hero.<id> / hero.<id>.big 这样的 art id → 英雄 id */
export const heroIdOfArt = (art) => { const m = /^hero\.([a-z_]+)/.exec(String(art || '')); return m ? m[1] : null; };

// ——— 13-08：20 个新英雄的小图（卡片、头像、战斗兜底）用大图缩小 ———
// heroes.json 里新英雄 art 还是借老英雄的（例 hero.apprentice），artNew = hero.<自己>。大图在 assets/big/ 有的：
// 登记 artNew（大小跟代码画的英雄一样，脚底对齐），然后把 cfg 里的 art 换成 artNew。大图没下好时先画借的那个。
import { cfg } from '../core/config.js';
import { registerArt, artInfo } from '../core/sprites.js';
export function useNewHeroArt() {
  if (!hasDom()) return Promise.resolve(0);
  return loadBig().then((m) => {
    if (!m) return 0; let n = 0;
    for (const h of cfg.heroes || []) {
      if (!m[h.id]) continue;
      const target = h.artNew || h.art; if (!/^hero\./.test(target)) continue; // 老英雄也用大图缩小，跟新英雄一个样子（头像是全身）
      const old0 = artInfo(h.art) || artInfo('hero.farmer'); if (!old0) continue;
      const old = { ...old0, draw: old0.codeDraw || old0.draw };
      const bm = m[h.id], spec = { w: old.w, h: old.h, ax: old.ax, ay: old.ay, size: old.size, fromBig: true, fromImg: true };
      const reg1 = () => registerArt(target, { ...spec, draw: (g) => {
        const im = img(h.id); if (!im) { old.draw(g, old.w, old.h); return; }
        const k = (spec.h * 0.96) / bm.h, w = bm.w * k; g.drawImage(im, spec.ax - bm.ax * k, spec.ay - bm.h * k, w, bm.h * k);
      } });
      reg1(); h.art = target; n++;
      const e = (img(h.id), imgs.get(h.id)); if (e && !e.ok) e.img.addEventListener('load', () => { reg1(); requestDraw(); });
    }
    requestDraw(); return n;
  });
}
if (hasDom()) { let tries = 0; const go = () => { if ((cfg.heroes || []).length) useNewHeroArt(); else if (tries++ < 40) setTimeout(go, 250); }; setTimeout(go, 0); } // 配置读好以后
